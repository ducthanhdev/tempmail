import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { nanoid } from 'nanoid';

export interface InboxRecord {
  id: string;
  address: string;
  createdAt: number;
  expiresAt: number;
}

export interface EmailRecord {
  id: string;
  inboxAddress: string;
  fromAddress: string;
  fromName: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  receivedAt: number;
}

export interface EmailSummary {
  id: string;
  inboxAddress: string;
  fromAddress: string;
  fromName: string;
  subject: string;
  preview: string;
  receivedAt: number;
}

export interface SaveEmailInput {
  inboxAddress: string;
  fromAddress: string;
  fromName: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  ttlMinutes: number;
}

export function createDb(dbPath: string) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS inboxes (
      id TEXT PRIMARY KEY,
      address TEXT UNIQUE NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS emails (
      id TEXT PRIMARY KEY,
      inbox_address TEXT NOT NULL,
      from_address TEXT NOT NULL,
      from_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      text_body TEXT NOT NULL,
      html_body TEXT NOT NULL,
      received_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_emails_inbox
      ON emails(inbox_address, received_at DESC);
  `);

  const insertInboxStmt = db.prepare(`
    INSERT INTO inboxes (id, address, created_at, expires_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(address) DO UPDATE SET expires_at = excluded.expires_at
  `);

  const selectInboxStmt = db.prepare(`
    SELECT id, address, created_at as createdAt, expires_at as expiresAt
    FROM inboxes
    WHERE address = ?
  `);

  const insertEmailStmt = db.prepare(`
    INSERT INTO emails (id, inbox_address, from_address, from_name, subject, text_body, html_body, received_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const listEmailsStmt = db.prepare(`
    SELECT id, inbox_address as inboxAddress, from_address as fromAddress, from_name as fromName,
           subject, substr(text_body, 1, 140) as preview, received_at as receivedAt
    FROM emails
    WHERE inbox_address = ?
    ORDER BY received_at DESC
  `);

  const getEmailStmt = db.prepare(`
    SELECT id, inbox_address as inboxAddress, from_address as fromAddress, from_name as fromName,
           subject, text_body as textBody, html_body as htmlBody, received_at as receivedAt
    FROM emails
    WHERE id = ?
  `);

  const deleteEmailStmt = db.prepare(`DELETE FROM emails WHERE id = ?`);
  const deleteEmailsByInboxStmt = db.prepare(`DELETE FROM emails WHERE inbox_address = ?`);
  const deleteInboxStmt = db.prepare(`DELETE FROM inboxes WHERE address = ?`);

  return {
    createOrRefreshInbox(address: string, ttlMinutes: number): InboxRecord {
      const normalized = address.trim().toLowerCase();
      const now = Date.now();
      const expiresAt = now + ttlMinutes * 60_000;
      const id = nanoid(10);
      insertInboxStmt.run(id, normalized, now, expiresAt);
      return selectInboxStmt.get(normalized) as unknown as InboxRecord;
    },

    getInbox(address: string): InboxRecord | null {
      const row = selectInboxStmt.get(address.trim().toLowerCase());
      return (row as unknown as InboxRecord) || null;
    },

    saveEmail(input: SaveEmailInput): EmailSummary {
      const normalizedAddress = input.inboxAddress.trim().toLowerCase();
      const now = Date.now();

      // Ensure inbox exists and refresh its TTL on incoming mail if not yet tracked
      const existing = selectInboxStmt.get(normalizedAddress) as unknown as InboxRecord | undefined;
      if (!existing) {
        insertInboxStmt.run(nanoid(10), normalizedAddress, now, now + input.ttlMinutes * 60_000);
      }

      const id = nanoid(12);
      const textBody = input.textBody || '';
      insertEmailStmt.run(
        id,
        normalizedAddress,
        input.fromAddress,
        input.fromName,
        input.subject || '(No Subject)',
        textBody,
        input.htmlBody || '',
        now
      );

      return {
        id,
        inboxAddress: normalizedAddress,
        fromAddress: input.fromAddress,
        fromName: input.fromName,
        subject: input.subject || '(No Subject)',
        preview: textBody.replace(/\s+/g, ' ').trim().slice(0, 140),
        receivedAt: now,
      };
    },

    listEmails(address: string): EmailSummary[] {
      const rows = listEmailsStmt.all(address.trim().toLowerCase()) as unknown as EmailSummary[];
      return rows.map((r) => ({
        ...r,
        preview: (r.preview || '').replace(/\s+/g, ' ').trim(),
      }));
    },

    getEmailById(id: string): EmailRecord | null {
      const row = getEmailStmt.get(id);
      return (row as unknown as EmailRecord) || null;
    },

    deleteEmail(id: string): boolean {
      const result = deleteEmailStmt.run(id);
      return Number(result.changes) > 0;
    },

    deleteInbox(address: string): void {
      const normalized = address.trim().toLowerCase();
      deleteEmailsByInboxStmt.run(normalized);
      deleteInboxStmt.run(normalized);
    },

    cleanupExpired(): number {
      const now = Date.now();
      const expired = db
        .prepare('SELECT address FROM inboxes WHERE expires_at < ?')
        .all(now) as Array<{ address: string }>;

      for (const row of expired) {
        deleteEmailsByInboxStmt.run(row.address);
        deleteInboxStmt.run(row.address);
      }
      return expired.length;
    },

    close(): void {
      db.close();
    },
  };
}

export type TempmailDb = ReturnType<typeof createDb>;
