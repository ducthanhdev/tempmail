import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { loadConfig, type AppConfig } from './config.js';
import { createDb } from './db.js';
import { createSmtpServer } from './smtp.js';
import { registerApiRoutes } from './routes/api.js';

export async function startApp(overrides: Partial<AppConfig> = {}) {
  const config = { ...loadConfig(), ...overrides };
  const db = createDb(config.dbPath);

  const app = Fastify({
    logger: false,
    trustProxy: true,
    bodyLimit: config.maxEmailBytes,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
  });

  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin || config.allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin not allowed by CORS'), false);
      }
    },
  });

  await app.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
  });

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
    maxEmailBytes: config.maxEmailBytes,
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

// Start directly when executed as entrypoint or under PM2
const isMain =
  Boolean(process.env.pm_id) ||
  (Boolean(process.argv[1]) && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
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
