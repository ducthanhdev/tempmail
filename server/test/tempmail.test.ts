import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import { startApp } from '../src/index.js';

describe('min-tempmail integration', async () => {
  const TEST_HTTP_PORT = 3987;
  const TEST_SMTP_PORT = 2598;
  const WEBHOOK_SECRET = 'test-secret-123';
  const ALLOWED = ['tempmail.local', 'fastbox.local'];

  const instance = await startApp({
    port: TEST_HTTP_PORT,
    smtpPort: TEST_SMTP_PORT,
    dbPath: ':memory:',
    allowedDomains: ALLOWED,
    inboxTtlMinutes: 60,
    webhookSecret: WEBHOOK_SECRET,
    isProd: false,
  });

  after(async () => {
    await instance.close();
  });

  it('creates an inbox, receives an email via SMTP, and fetches it via REST API', async () => {
    const createRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customName: 'alice', domain: 'tempmail.local' }),
    });
    assert.equal(createRes.status, 201);
    const inbox = (await createRes.json()) as { address: string };
    assert.equal(inbox.address, 'alice@tempmail.local');

    const transporter = nodemailer.createTransport({
      host: '127.0.0.1',
      port: TEST_SMTP_PORT,
      secure: false,
      ignoreTLS: true,
    });

    await transporter.sendMail({
      from: '"Bob" <bob@example.com>',
      to: 'alice@tempmail.local',
      subject: 'Hello Alice',
      text: 'Plain text body',
      html: '<p>HTML body</p>',
    });

    const listRes = await fetch(
      `http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes/alice%40tempmail.local/emails`
    );
    assert.equal(listRes.status, 200);
    const listData = (await listRes.json()) as { emails: Array<{ id: string; subject: string }> };
    assert.equal(listData.emails.length, 1);
    assert.equal(listData.emails[0].subject, 'Hello Alice');

    const detailRes = await fetch(
      `http://127.0.0.1:${TEST_HTTP_PORT}/api/emails/${listData.emails[0].id}`
    );
    assert.equal(detailRes.status, 200);
    const detail = (await detailRes.json()) as {
      fromAddress: string;
      textBody: string;
      htmlBody: string;
    };
    assert.equal(detail.fromAddress, 'bob@example.com');
    assert.match(detail.textBody, /Plain text body/);
    assert.match(detail.htmlBody, /<p>HTML body<\/p>/);
  });

  it('supports multiple domains, rejects unknown domains, and delivers SMTP to secondary domain', async () => {
    const badRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customName: 'bob', domain: 'unknown.invalid' }),
    });
    assert.equal(badRes.status, 400);

    const randomRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ randomDomain: true }),
    });
    assert.equal(randomRes.status, 201);
    const randomInbox = (await randomRes.json()) as { address: string };
    assert.ok(ALLOWED.includes(randomInbox.address.split('@')[1]));

    const secondRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customName: 'multi', domain: 'fastbox.local' }),
    });
    assert.equal(secondRes.status, 201);

    const transporter = nodemailer.createTransport({
      host: '127.0.0.1',
      port: TEST_SMTP_PORT,
      secure: false,
      ignoreTLS: true,
    });
    await transporter.sendMail({
      from: '"Sender" <sender@example.com>',
      to: 'multi@fastbox.local',
      subject: 'Second Domain Mail',
      text: 'Delivered to fastbox.local',
    });

    const listRes = await fetch(
      `http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes/multi%40fastbox.local/emails`
    );
    const listData = (await listRes.json()) as { emails: Array<{ subject: string }> };
    assert.equal(listData.emails.length, 1);
    assert.equal(listData.emails[0].subject, 'Second Domain Mail');
  });

  it('accepts inbound email via webhook when secret matches', async () => {
    const unauthorizedRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inbound/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'webhook@tempmail.local',
        from: 'cf@example.com',
        subject: 'Webhook Test',
      }),
    });
    assert.equal(unauthorizedRes.status, 401);

    const okRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inbound/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        to: 'webhook@fastbox.local',
        from: 'cf@example.com',
        subject: 'Cloudflare Worker Mail',
        text: 'Delivered via webhook',
      }),
    });
    assert.equal(okRes.status, 201);

    const listRes = await fetch(
      `http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes/webhook%40fastbox.local/emails`
    );
    const listData = (await listRes.json()) as { emails: Array<{ subject: string }> };
    assert.equal(listData.emails.length, 1);
    assert.equal(listData.emails[0].subject, 'Cloudflare Worker Mail');

    const rawMime = [
      'From: "OTP Service" <otp@example.com>',
      'To: rawtest@tempmail.local',
      'Subject: =?UTF-8?B?TcOjIHjDoWMgdGjhu7Fj?= 482915',
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      '<p>M=C3=A3 c=E1=BB=A7a b=E1=BA=A1n l=C3=A0 <strong>482915</strong></p>',
    ].join('\r\n');

    const rawRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inbound/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        to: 'rawtest@tempmail.local',
        from: 'otp@example.com',
        raw: rawMime,
      }),
    });
    assert.equal(rawRes.status, 201);
    const { id: rawId } = (await rawRes.json()) as { id: string };
    const rawDetailRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/emails/${rawId}`);
    const rawDetail = (await rawDetailRes.json()) as {
      subject: string;
      htmlBody: string;
      fromName: string;
    };
    assert.equal(rawDetail.fromName, 'OTP Service');
    assert.equal(rawDetail.subject, 'Mã xác thực 482915');
    assert.match(rawDetail.htmlBody, /Mã của bạn là <strong>482915<\/strong>/);
  });

  it('enforces security headers and input validation', async () => {
    const healthRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(healthRes.headers.get('x-ratelimit-limit'));

    const tooLongRes = await fetch(`http://127.0.0.1:${TEST_HTTP_PORT}/api/inboxes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customName: 'a'.repeat(41), domain: 'tempmail.local' }),
    });
    assert.equal(tooLongRes.status, 400);
  });
});
