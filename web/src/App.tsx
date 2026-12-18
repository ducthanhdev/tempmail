import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Edit3,
  Globe,
  Inbox,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { EmailDetail, EmailSummary, InboxRecord } from './types';

const RECENT_STORAGE_KEY = 'min_tempmail_recent';
const MAX_RECENT = 5;

function formatCountdown(expiresAt: number): string {
  const diff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function loadRecentAddresses(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [domains, setDomains] = useState<string[]>(['tempmail.local']);
  const [isProd, setIsProd] = useState(false);
  const [inbox, setInbox] = useState<InboxRecord | null>(null);
  const [recentAddresses, setRecentAddresses] = useState<string[]>(loadRecentAddresses);
  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEmail, setSelectedEmail] = useState<EmailDetail | null>(null);
  const [viewMode, setViewMode] = useState<'html' | 'text'>('html');

  const [copied, setCopied] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [editingCustom, setEditingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customDomain, setCustomDomain] = useState('tempmail.local');
  const [countdown, setCountdown] = useState('60:00');
  const [sendingTest, setSendingTest] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rememberAddress = useCallback((address: string) => {
    localStorage.setItem('min_tempmail_address', address);
    setRecentAddresses((prev) => {
      const next = [address, ...prev.filter((a) => a !== address)].slice(0, MAX_RECENT);
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const createInbox = useCallback(
    async (name?: string, domain?: string) => {
      setError(null);
      const res = await fetch('/api/inboxes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customName: name, domain }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Failed to create inbox');
        return;
      }
      const created: InboxRecord = await res.json();
      rememberAddress(created.address);
      setInbox(created);
      setCustomDomain(created.address.split('@')[1] || domains[0]);
      setEmails([]);
      setSelectedId(null);
      setSelectedEmail(null);
      setEditingCustom(false);
      setCustomName('');
    },
    [domains, rememberAddress]
  );

  const switchToAddress = useCallback(
    async (address: string) => {
      setError(null);
      const res = await fetch(`/api/inboxes/${encodeURIComponent(address)}/emails`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.inbox && data.inbox.expiresAt > Date.now()) {
        rememberAddress(data.inbox.address);
        setInbox(data.inbox);
        setCustomDomain(data.inbox.address.split('@')[1] || domains[0]);
        setEmails(data.emails || []);
        setSelectedId(null);
        setSelectedEmail(null);
        return;
      }
      const [localPart, dom] = address.split('@');
      await createInbox(localPart, dom);
    },
    [createInbox, domains, rememberAddress]
  );

  const fetchEmails = useCallback(async (address: string) => {
    setRefreshing(true);
    const minSpin = new Promise((r) => setTimeout(r, 450));
    try {
      const [res] = await Promise.all([
        fetch(`/api/inboxes/${encodeURIComponent(address)}/emails`),
        minSpin,
      ]);
      if (!res.ok) return;
      const data = await res.json();
      if (data.inbox) setInbox(data.inbox);
      setEmails(data.emails || []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Bootstrap domains & initial inbox
  useEffect(() => {
    (async () => {
      let availableDomains = ['tempmail.local'];
      const domainRes = await fetch('/api/domains');
      if (domainRes.ok) {
        const d = await domainRes.json();
        availableDomains = d.domains?.length ? d.domains : ['tempmail.local'];
        setDomains(availableDomains);
        setCustomDomain(availableDomains[0]);
        setIsProd(Boolean(d.isProd));
      }

      const saved = localStorage.getItem('min_tempmail_address');
      if (saved) {
        const savedDomain = saved.split('@')[1];
        if (savedDomain && availableDomains.includes(savedDomain)) {
          const res = await fetch(`/api/inboxes/${encodeURIComponent(saved)}/emails`);
          if (res.ok) {
            const data = await res.json();
            if (data.inbox && data.inbox.expiresAt > Date.now()) {
              setInbox(data.inbox);
              setCustomDomain(savedDomain);
              setEmails(data.emails || []);
              return;
            }
          }
        }
      }
      await createInbox(undefined, availableDomains[0]);
    })();
  }, []);

  // Countdown timer
  useEffect(() => {
    if (!inbox) return;
    setCountdown(formatCountdown(inbox.expiresAt));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(inbox.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [inbox]);

  // Real-time SSE subscription
  useEffect(() => {
    if (!inbox) return;
    const es = new EventSource(`/api/inboxes/${encodeURIComponent(inbox.address)}/events`);
    es.addEventListener('connected', () => setSseConnected(true));
    es.addEventListener('email', (event) => {
      const incoming: EmailSummary = JSON.parse((event as MessageEvent).data);
      setEmails((prev) => [incoming, ...prev.filter((e) => e.id !== incoming.id)]);
    });
    es.onerror = () => setSseConnected(false);
    return () => {
      setSseConnected(false);
      es.close();
    };
  }, [inbox?.address]);

  // Load full email when selected
  useEffect(() => {
    if (!selectedId) {
      setSelectedEmail(null);
      return;
    }
    (async () => {
      const res = await fetch(`/api/emails/${selectedId}`);
      if (res.ok) {
        const detail: EmailDetail = await res.json();
        setSelectedEmail(detail);
        setViewMode(detail.htmlBody ? 'html' : 'text');
      }
    })();
  }, [selectedId]);

  const handleCopy = async () => {
    if (!inbox) return;
    await navigator.clipboard.writeText(inbox.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDomainSwitch = async (nextDomain: string) => {
    setCustomDomain(nextDomain);
    if (!inbox) {
      await createInbox(undefined, nextDomain);
      return;
    }
    const currentLocal = inbox.address.split('@')[0];
    await createInbox(currentLocal, nextDomain);
  };

  const handleSendTest = async () => {
    if (!inbox || sendingTest) return;
    setSendingTest(true);
    setError(null);
    try {
      const res = await fetch('/api/dev/send-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: inbox.address }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Failed to send test email');
      }
    } finally {
      setSendingTest(false);
    }
  };

  const handleDeleteEmail = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await fetch(`/api/emails/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setEmails((prev) => prev.filter((item) => item.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
        setSelectedEmail(null);
      }
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createInbox(customName, customDomain);
  };

  const currentLocalPart = inbox?.address.split('@')[0] || '';
  const currentDomain = inbox?.address.split('@')[1] || customDomain;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-semibold text-base tracking-tight">min-tempmail</h1>
              <p className="text-xs text-slate-400">Multi-domain disposable inbox</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800/80 text-slate-300 border border-slate-700">
              <Globe className="w-3 h-3 text-indigo-400" />
              {domains.length} {domains.length === 1 ? 'domain' : 'domains'}
            </span>
            {!isProd && (
              <span className="px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Local Dev SMTP
              </span>
            )}
            <span
              className={`px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
                sseConnected
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  sseConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
              {sseConnected ? 'Live' : 'Connecting'}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 py-6 flex-1 flex flex-col gap-5">
        {/* Address Bar Card */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="text-xs uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-2">
                <span>Your Temporary Email</span>
                {inbox && (
                  <span className="inline-flex items-center gap-1 text-slate-300 font-mono normal-case bg-slate-800 px-2 py-0.5 rounded">
                    <Clock className="w-3 h-3 text-indigo-400" />
                    {countdown}
                  </span>
                )}
              </div>

              {!editingCustom ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <code className="text-lg sm:text-xl font-mono font-semibold text-white truncate">
                    {currentLocalPart || 'Generating...'}
                  </code>
                  {inbox && (
                    <>
                      <span className="text-lg sm:text-xl font-mono text-slate-400">@</span>
                      {domains.length > 1 ? (
                        <select
                          aria-label="Select email domain"
                          value={currentDomain}
                          onChange={(e) => handleDomainSwitch(e.target.value)}
                          className="bg-slate-950 border border-slate-700 hover:border-indigo-500 rounded-lg px-2.5 py-1 text-base sm:text-lg font-mono font-semibold text-indigo-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
                        >
                          {domains.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <code className="text-lg sm:text-xl font-mono font-semibold text-indigo-300">
                          {currentDomain}
                        </code>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <form onSubmit={handleCustomSubmit} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="custom-name"
                    className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono focus:outline-none focus:border-indigo-500"
                    autoFocus
                  />
                  <span className="text-slate-400 font-mono">@</span>
                  <select
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-mono focus:outline-none focus:border-indigo-500"
                  >
                    {domains.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium transition cursor-pointer"
                  >
                    Apply
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCustom(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-slate-300 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopy}
                disabled={!inbox}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-medium transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy'}
              </button>

              <button
                onClick={() => createInbox(undefined, currentDomain)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium transition cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                Randomize
              </button>

              <button
                onClick={() => setEditingCustom((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium transition cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Custom
              </button>

              {!isProd && (
                <button
                  onClick={handleSendTest}
                  disabled={!inbox || sendingTest}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {sendingTest ? 'Sending...' : 'Send Test Email'}
                </button>
              )}
            </div>
          </div>

          {/* Recent Inboxes Switcher */}
          {recentAddresses.length > 1 && (
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Recent:</span>
              {recentAddresses.map((addr) => {
                const isCurrent = inbox?.address === addr;
                return (
                  <button
                    key={addr}
                    onClick={() => switchToAddress(addr)}
                    className={`text-xs font-mono px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                      isCurrent
                        ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    {addr}
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <p className="mt-3 text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </section>

        {/* Inbox + Reader Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-[460px]">
          {/* Left: Email List */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-medium text-sm">
                <Inbox className="w-4 h-4 text-indigo-400" />
                <span>Inbox</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                  {emails.length}
                </span>
              </div>
              <button
                onClick={() => inbox && fetchEmails(inbox.address)}
                disabled={!inbox || refreshing}
                className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-60 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                title="Refresh"
              >
                <RefreshCw
                  className={`w-4 h-4 transition-colors ${
                    refreshing ? 'animate-spin text-indigo-400' : ''
                  }`}
                />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
              {emails.length === 0 ? (
                <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6 text-slate-500">
                  <Mail className="w-10 h-10 mb-3 opacity-40" />
                  <p className="text-sm font-medium text-slate-400">Waiting for incoming emails...</p>
                  <p className="text-xs mt-1 max-w-xs">
                    {!isProd
                      ? 'Click "Send Test Email" above or send via SMTP to localhost:2525.'
                      : 'Emails sent to your temporary address will appear here automatically.'}
                  </p>
                </div>
              ) : (
                emails.map((item) => {
                  const active = selectedId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`p-4 cursor-pointer transition group ${
                        active ? 'bg-indigo-500/10 border-l-2 border-l-indigo-500' : 'hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-medium text-slate-200 truncate">
                          {item.fromName || item.fromAddress}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-slate-500">{formatTime(item.receivedAt)}</span>
                          <button
                            onClick={(e) => handleDeleteEmail(item.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-slate-100 font-medium truncate">{item.subject}</p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">{item.preview || 'No preview'}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Email Viewer */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 flex flex-col overflow-hidden">
            {!selectedEmail ? (
              <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center text-slate-500 p-6 text-center">
                <ShieldCheck className="w-10 h-10 mb-3 opacity-40" />
                <p className="text-sm font-medium text-slate-400">Select an email to read</p>
                <p className="text-xs mt-1">HTML emails are rendered inside a sandboxed iframe.</p>
              </div>
            ) : (
              <>
                <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold text-white">{selectedEmail.subject}</h2>
                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 shrink-0 text-xs">
                      {selectedEmail.htmlBody && (
                        <button
                          onClick={() => setViewMode('html')}
                          className={`px-2.5 py-1 rounded cursor-pointer transition ${
                            viewMode === 'html' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          HTML
                        </button>
                      )}
                      <button
                        onClick={() => setViewMode('text')}
                        className={`px-2.5 py-1 rounded cursor-pointer transition ${
                          viewMode === 'text' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Text
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      From: <strong className="text-slate-200">{selectedEmail.fromName}</strong>{' '}
                      &lt;{selectedEmail.fromAddress}&gt;
                    </span>
                    <span>{new Date(selectedEmail.receivedAt).toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex-1 bg-white text-slate-900 overflow-auto">
                  {viewMode === 'html' && selectedEmail.htmlBody ? (
                    <iframe
                      title="Email content"
                      sandbox=""
                      srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;"></head><body>${selectedEmail.htmlBody}</body></html>`}
                      className="w-full h-full min-h-[380px] border-0 bg-white"
                    />
                  ) : (
                    <pre className="p-5 text-sm font-mono whitespace-pre-wrap break-words text-slate-800 bg-white min-h-full">
                      {selectedEmail.textBody || '(Empty body)'}
                    </pre>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
