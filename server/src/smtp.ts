import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';
import type { TempmailDb } from './db.js';
import { emailEvents } from './events.js';

export interface SmtpServerOptions {
  port: number;
  allowedDomains: string[];
  ttlMinutes: number;
  maxEmailBytes: number;
  db: TempmailDb;
}

export function createSmtpServer(options: SmtpServerOptions): SMTPServer {
  const { allowedDomains, ttlMinutes, maxEmailBytes, db } = options;

  const server = new SMTPServer({
    authOptional: true,
    disabledCommands: ['AUTH', 'STARTTLS'],
    size: maxEmailBytes,
    onRcptTo(address, _session, callback) {
      const domain = address.address.split('@')[1]?.toLowerCase();
      if (!domain || !allowedDomains.includes(domain)) {
        return callback(new Error(`550 Relay access denied for domain: ${domain || 'unknown'}`));
      }
      callback();
    },
    onData(stream, session, callback) {
      simpleParser(stream)
        .then((parsed) => {
          const fromObj = parsed.from?.value?.[0];
          const envelopeFrom =
            session.envelope.mailFrom && typeof session.envelope.mailFrom !== 'boolean'
              ? session.envelope.mailFrom.address
              : undefined;
          const fromAddress = fromObj?.address || envelopeFrom || 'unknown@localhost';
          const fromName = fromObj?.name || fromAddress.split('@')[0] || 'Unknown';
          const subject = parsed.subject || '(No Subject)';
          const textBody = parsed.text || '';
          const htmlBody = typeof parsed.html === 'string' ? parsed.html : '';

          for (const rcpt of session.envelope.rcptTo) {
            const summary = db.saveEmail({
              inboxAddress: rcpt.address,
              fromAddress,
              fromName,
              subject,
              textBody,
              htmlBody,
              ttlMinutes,
            });
            emailEvents.emitNewEmail(rcpt.address, summary);
          }
          callback();
        })
        .catch((err) => {
          callback(err instanceof Error ? err : new Error('Failed to parse email'));
        });
    },
  });

  return server;
}
