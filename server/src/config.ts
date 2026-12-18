try {
  process.loadEnvFile('.env');
} catch {
  // .env file is optional
}

export interface AppConfig {
  port: number;
  smtpPort: number;
  allowedDomains: string[];
  allowedOrigins: string[];
  inboxTtlMinutes: number;
  maxEmailBytes: number;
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

  const originsRaw =
    process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:3000';
  const allowedOrigins = originsRaw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const maxMb = Number(process.env.MAX_EMAIL_SIZE_MB || 5);

  return {
    port: Number(process.env.PORT || 3000),
    smtpPort: Number(process.env.SMTP_PORT || 2525),
    allowedDomains: allowedDomains.length > 0 ? allowedDomains : ['tempmail.local'],
    allowedOrigins,
    inboxTtlMinutes: Number(process.env.INBOX_TTL_MINUTES || 60),
    maxEmailBytes: Math.max(1, maxMb) * 1024 * 1024,
    webhookSecret: process.env.WEBHOOK_SECRET || 'change-me-in-prod',
    isProd: process.env.NODE_ENV === 'production',
    dbPath: process.env.DB_PATH || './data/tempmail.db',
  };
}
