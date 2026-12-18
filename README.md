# min-tempmail

Lightweight, self-hosted temporary email web app in **TypeScript / Node.js + SQLite + React**.
Works out of the box in **Local/Dev** (no domain required) and is ready for **Production** via direct SMTP (port 25) or Cloudflare Email Routing webhook.

## Quick Start (Local Dev)

```bash
npm install
npm run dev
```

- Web UI: `http://localhost:5173`
- HTTP API: `http://localhost:3000`
- Local SMTP receiver: `localhost:2525`

Click **Send Test Email** on the UI to send a real SMTP email through `localhost:2525` and watch it arrive in real time via SSE.

## Production Deployment (When You Have a Domain)

1. Set `NODE_ENV=production`, `ALLOWED_DOMAINS=yourdomain.com`, and `WEBHOOK_SECRET=<strong-secret>` in `.env`.
2. Build and start:
   ```bash
   npm run build
   npm start
   ```
3. Choose how to receive real emails:
   - **Option A (Cloudflare Email Routing — Recommended, no port 25 needed):** Point your domain's MX records to Cloudflare Email Routing and forward parsed emails via `POST /api/inbound/webhook` with header `x-webhook-secret`.
   - **Option B (Direct VPS SMTP):** Set `SMTP_PORT=25` (with appropriate permissions/port forwarding) and point your domain's `MX` record to your VPS IP.

## Tests

```bash
npm test
```
