import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import type { AppConfig } from '../config.js';
import type { TempmailDb } from '../db.js';
import { emailEvents } from '../events.js';

const ADJECTIVES = ['swift', 'calm', 'bright', 'neat', 'cool', 'bold', 'warm', 'keen', 'pure', 'mint'];
const NOUNS = ['fox', 'owl', 'lynx', 'jay', 'seal', 'deer', 'hare', 'wren', 'wolf', 'bear'];

function generateRandomLocalPart(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${adj}-${noun}-${num}`;
}

function isSecretValid(provided: unknown, expected: string): boolean {
  if (typeof provided !== 'string' || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function registerApiRoutes(
  app: FastifyInstance,
  db: TempmailDb,
  config: AppConfig
): void {
  app.get('/api/health', async () => {
    return { ok: true, isProd: config.isProd };
  });

  app.get('/api/domains', async () => {
    return {
      domains: config.allowedDomains,
      ttlMinutes: config.inboxTtlMinutes,
      isProd: config.isProd,
    };
  });

  app.post<{
    Body: { customName?: string; domain?: string; randomDomain?: boolean };
  }>(
    '/api/inboxes',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
    const { customName, domain, randomDomain } = request.body || {};

    let selectedDomain = config.allowedDomains[0];
    if (domain) {
      const normalizedDomain = domain.trim().toLowerCase();
      if (!config.allowedDomains.includes(normalizedDomain)) {
        return reply.code(400).send({ error: `Domain "${domain}" is not allowed` });
      }
      selectedDomain = normalizedDomain;
    } else if (randomDomain) {
      const idx = Math.floor(Math.random() * config.allowedDomains.length);
      selectedDomain = config.allowedDomains[idx];
    }

    let localPart = generateRandomLocalPart();
    if (customName && customName.trim()) {
      const sanitized = customName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      if (!sanitized || sanitized.length < 2 || sanitized.length > 40) {
        return reply.code(400).send({ error: 'Custom email name must be 2–40 valid characters' });
      }
      localPart = sanitized;
    }

    const address = `${localPart}@${selectedDomain}`;
    const inbox = db.createOrRefreshInbox(address, config.inboxTtlMinutes);
    return reply.code(201).send(inbox);
  });

  app.get<{
    Params: { address: string };
  }>('/api/inboxes/:address/emails', async (request) => {
    const address = decodeURIComponent(request.params.address).toLowerCase();
    const inbox = db.getInbox(address);
    const emails = db.listEmails(address);
    return { inbox, emails };
  });

  app.get<{
    Params: { address: string };
  }>('/api/inboxes/:address/events', async (request, reply) => {
    const address = decodeURIComponent(request.params.address).toLowerCase();

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });

    reply.raw.write(`event: connected\ndata: ${JSON.stringify({ address })}\n\n`);

    const unsubscribe = emailEvents.onNewEmail(address, (email) => {
      reply.raw.write(`event: email\ndata: ${JSON.stringify(email)}\n\n`);
    });

    const heartbeat = setInterval(() => {
      reply.raw.write(': keepalive\n\n');
    }, 25_000);

    request.raw.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });

    return reply;
  });

  app.get<{
    Params: { id: string };
  }>('/api/emails/:id', async (request, reply) => {
    const email = db.getEmailById(request.params.id);
    if (!email) {
      return reply.code(404).send({ error: 'Email not found' });
    }
    return email;
  });

  app.delete<{
    Params: { id: string };
  }>('/api/emails/:id', async (request, reply) => {
    const deleted = db.deleteEmail(request.params.id);
    if (!deleted) {
      return reply.code(404).send({ error: 'Email not found' });
    }
    return { deleted: true };
  });

  app.delete<{
    Params: { address: string };
  }>('/api/inboxes/:address', async (request) => {
    const address = decodeURIComponent(request.params.address).toLowerCase();
    db.deleteInbox(address);
    return { deleted: true };
  });

  // Dev-only helper: sends a real SMTP email to the local SMTP server for testing
  if (!config.isProd) {
    app.post<{
      Body: { to: string; from?: string; subject?: string; text?: string; html?: string };
    }>('/api/dev/send-test', async (request, reply) => {
      const { to, from, subject, text, html } = request.body || {};
      if (!to) {
        return reply.code(400).send({ error: 'Recipient "to" address is required' });
      }

      const transporter = nodemailer.createTransport({
        host: '127.0.0.1',
        port: config.smtpPort,
        secure: false,
        ignoreTLS: true,
      });

      const code = Math.floor(100000 + Math.random() * 900000);
      await transporter.sendMail({
        from: from || '"Dev Service" <noreply@example.local>',
        to,
        subject: subject || `Your verification code is ${code}`,
        text: text || `Hello!\n\nYour one-time verification code is: ${code}\n\nThis message was sent via local SMTP (port ${config.smtpPort}).`,
        html:
          html ||
          `<div style="font-family:sans-serif;padding:16px;color:#1f2937">
            <h2 style="margin-top:0">Verification Code</h2>
            <p>Hello! Use the code below to verify your account:</p>
            <div style="font-size:28px;font-weight:700;letter-spacing:4px;background:#f3f4f6;padding:12px 18px;border-radius:8px;display:inline-block;margin:8px 0">${code}</div>
            <p style="color:#6b7280;font-size:13px;margin-top:16px">Sent via local SMTP server on port ${config.smtpPort}.</p>
          </div>`,
      });

      return { sent: true, to };
    });
  }

  // Production-ready webhook for Cloudflare Email Routing Worker
  app.post<{
    Body: {
      to: string;
      from: string;
      fromName?: string;
      subject?: string;
      text?: string;
      html?: string;
      raw?: string;
    };
  }>(
    '/api/inbound/webhook',
    {
      config: {
        rateLimit: {
          max: 300,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      if (config.isProd && config.webhookSecret === 'change-me-in-prod') {
        return reply.code(503).send({ error: 'Webhook secret is not configured for production' });
      }
      const secret = request.headers['x-webhook-secret'];
      if (!isSecretValid(secret, config.webhookSecret)) {
        return reply.code(401).send({ error: 'Unauthorized' });
      }

      const { to, from, fromName, subject, text, html, raw } = request.body || {};
      if (!to || !from) {
        return reply.code(400).send({ error: 'Missing "to" or "from"' });
      }

      const domain = to.split('@')[1]?.toLowerCase();
      if (!domain || !config.allowedDomains.includes(domain)) {
        return reply.code(403).send({ error: 'Domain not allowed' });
      }

      let resolvedFromAddress = from;
      let resolvedFromName = fromName || from.split('@')[0] || 'Unknown';
      let resolvedSubject = subject || '(No Subject)';
      let resolvedText = text || '';
      let resolvedHtml = html || '';

      if (raw && typeof raw === 'string') {
        const parsed = await simpleParser(raw);
        const fromObj = parsed.from?.value?.[0];
        resolvedFromAddress = fromObj?.address || from;
        resolvedFromName = fromObj?.name || resolvedFromName;
        resolvedSubject = parsed.subject || resolvedSubject;
        resolvedText = parsed.text || '';
        resolvedHtml = typeof parsed.html === 'string' ? parsed.html : '';
      }

      const summary = db.saveEmail({
        inboxAddress: to,
        fromAddress: resolvedFromAddress,
        fromName: resolvedFromName,
        subject: resolvedSubject,
        textBody: resolvedText,
        htmlBody: resolvedHtml,
        ttlMinutes: config.inboxTtlMinutes,
      });
      emailEvents.emitNewEmail(to, summary);

      return reply.code(201).send({ id: summary.id });
    });
}
