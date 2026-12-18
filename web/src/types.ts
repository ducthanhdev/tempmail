export interface InboxRecord {
  id: string;
  address: string;
  createdAt: number;
  expiresAt: number;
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

export interface EmailDetail {
  id: string;
  inboxAddress: string;
  fromAddress: string;
  fromName: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  receivedAt: number;
}
