try {
  process.loadEnvFile('.env');
} catch {
  // .env file is optional
}

export interface AppConfig {
  port: number;
  smtpPort: number;
  allowedDomains: string[];
  inboxTtlMinutes: number;
  webhookSecret: string;
  isProd: boolean;
  dbPath: string;
}

export function loadConfig(): AppConfig {
  const domainsRaw = process.env.ALLOWED_DOMAINS || 'tempmail.local';
  const allowedDomains = domainsRaw
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

  return {
    port: Number(process.env.PORT || 3000),
    smtpPort: Number(process.env.SMTP_PORT || 2525),
    allowedDomains: allowedDomains.length > 0 ? allowedDomains : ['tempmail.local'],
    inboxTtlMinutes: Number(process.env.INBOX_TTL_MINUTES || 60),
    webhookSecret: process.env.WEBHOOK_SECRET || 'change-me-in-prod',
    isProd: process.env.NODE_ENV === 'production',
    dbPath: process.env.DB_PATH || './data/tempmail.db',
  };
}
