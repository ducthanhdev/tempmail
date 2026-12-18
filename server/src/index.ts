import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { loadConfig, type AppConfig } from './config.js';
import { createDb } from './db.js';
import { createSmtpServer } from './smtp.js';
import { registerApiRoutes } from './routes/api.js';

export async function startApp(overrides: Partial<AppConfig> = {}) {
  const config = { ...loadConfig(), ...overrides };
  const db = createDb(config.dbPath);

  const app = Fastify({ logger: false });
  await app.register(cors, { origin: true });

  registerApiRoutes(app, db, config);

  // Serve built frontend in production if dist/web exists
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const webDist = path.resolve(__dirname, '../../dist/web');
  if (fs.existsSync(webDist)) {
    await app.register(fastifyStatic, {
      root: webDist,
      prefix: '/',
    });
  }

  const smtpServer = createSmtpServer({
    port: config.smtpPort,
    allowedDomains: config.allowedDomains,
    ttlMinutes: config.inboxTtlMinutes,
    db,
  });

  await new Promise<void>((resolve, reject) => {
    smtpServer.on('error', reject);
    smtpServer.listen(config.smtpPort, '0.0.0.0', () => resolve());
  });

  await app.listen({ port: config.port, host: '0.0.0.0' });

  const cleanupTimer = setInterval(() => {
    db.cleanupExpired();
  }, 60_000);
  cleanupTimer.unref();

  return {
    config,
    app,
    smtpServer,
    db,
    async close() {
      clearInterval(cleanupTimer);
      await app.close();
      await new Promise<void>((resolve) => smtpServer.close(() => resolve()));
      db.close();
    },
  };
}

// Start directly when executed as entrypoint
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  startApp()
    .then(({ config }) => {
      console.log(`[min-tempmail] HTTP API listening on http://localhost:${config.port}`);
      console.log(`[min-tempmail] SMTP server listening on port ${config.smtpPort}`);
      console.log(`[min-tempmail] Allowed domains: ${config.allowedDomains.join(', ')}`);
    })
    .catch((err) => {
      console.error('[min-tempmail] Failed to start:', err);
      process.exit(1);
    });
}
