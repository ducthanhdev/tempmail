import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Inbox,
  RefreshCw,
  Search,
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

function senderInitial(name: string, address: string): string {
  const source = (name || address || '?').trim();
  return source.charAt(0).toUpperCase();
}

export default function App() {
  const [domains, setDomains] = useState<string[]>(['tempmail.local']);
  const [isProd, setIsProd] = useState(false);
  const [inbox, setInbox] = useState<InboxRecord | null>(null);
  const [recentAddresses, setRecentAddresses] = useState<string[]>(loadRecentAddresses);
  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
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

  useEffect(() => {
    if (!inbox) return;
    setCountdown(formatCountdown(inbox.expiresAt));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(inbox.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [inbox]);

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

  const filteredEmails = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return emails;
    return emails.filter(
      (item) =>
        item.subject.toLowerCase().includes(q) ||
        item.fromName.toLowerCase().includes(q) ||
        item.fromAddress.toLowerCase().includes(q) ||
        item.preview.toLowerCase().includes(q)
    );
  }, [emails, searchQuery]);

  const currentLocalPart = inbox?.address.split('@')[0] || '';
  const currentDomain = inbox?.address.split('@')[1] || customDomain;

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-[#131416] flex flex-col">
      {/* Top 48px Chrome Bar (No bottom border rule per Framed Sheet) */}
      <header className="h-12 px-4 lg:px-5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 lg:w-[212px] shrink-0">
          {/* Custom SVG monogram mark */}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[#1b6c80] shrink-0"
          >
            <rect x="2.5" y="4.5" width="19" height="15" rx="3" stroke="currentColor" strokeWidth="1.8" />
            <path d="M3.5 6.5L12 13L20.5 6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="font-semibold text-[15px] tracking-tight text-[#131416]">
            min-tempmail
          </span>
          <span
            className={`ml-1 inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${
              sseConnected
                ? 'bg-[#dcfae5] text-[#04250e]'
                : 'bg-[#ebedee] text-[#5d5f60]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                sseConnected ? 'bg-[#1e7b4f]' : 'bg-[#8a8d91]'
              }`}
            />
            {sseConnected ? 'Live' : 'Sync'}
          </span>
        </div>

        {/* Centered Search Input inside Chrome Bar */}
        <div className="hidden md:flex flex-1 max-w-[460px] items-center relative">
          <Search className="w-3.5 h-3.5 text-[#5d5f60] absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter inbox by sender or subject..."
            className="w-full h-8 pl-8 pr-3 bg-white border border-[#e8eaec] rounded-[6px] text-[13px] text-[#131416] placeholder:text-[#8a8d91] focus:outline-none focus:border-[#1b6c80]"
          />
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!isProd && (
            <button
              onClick={handleSendTest}
              disabled={!inbox || sendingTest}
              className="h-8 px-3 rounded-[6px] bg-[#1b6c80] hover:bg-[#155768] disabled:opacity-50 text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingTest ? 'Sending...' : 'Send Test'}
            </button>
          )}
          <span className="text-[12px] font-mono-id tabular-nums text-[#5d5f60] bg-[#ebedee] px-2.5 h-7 inline-flex items-center rounded-[6px]">
            TTL {countdown}
          </span>
        </div>
      </header>

      {/* Main L-Frame Body: Left Sidebar + Inset White Sheet */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Sidebar (228px on desktop, no divider line against top bar) */}
        <aside className="lg:w-[228px] shrink-0 px-4 pb-4 lg:py-2 flex flex-col gap-5">
          {/* Active Address Summary */}
          <div>
            <div className="text-[11px] font-medium text-[#5d5f60] mb-1.5">Active address</div>
            <div className="bg-white border border-[#e8eaec] rounded-[8px] p-2.5">
              <div className="font-mono-id text-[12px] font-medium text-[#131416] break-all leading-snug">
                {inbox?.address || 'Generating...'}
              </div>
              {editingCustom && (
                <form onSubmit={handleCustomSubmit} className="mt-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="custom-name"
                      className="min-w-0 flex-1 h-7 px-2 bg-[#f4f6f8] border border-[#cdced1] rounded-[6px] text-[12px] font-mono-id focus:outline-none focus:border-[#1b6c80]"
                      autoFocus
                    />
                    <span className="text-[#5d5f60] font-mono-id text-[12px] shrink-0">@</span>
                  </div>
                  <select
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    className="w-full h-7 px-2 bg-[#f4f6f8] border border-[#cdced1] rounded-[6px] text-[12px] font-mono-id focus:outline-none focus:border-[#1b6c80]"
                  >
                    {domains.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      className="flex-1 h-7 rounded-[6px] bg-[#1b6c80] hover:bg-[#155768] text-white text-[12px] font-medium cursor-pointer"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCustom(false)}
                      className="flex-1 h-7 rounded-[6px] bg-[#ebedee] hover:bg-[#dfe2e5] text-[#131416] text-[12px] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  onClick={handleCopy}
                  disabled={!inbox}
                  className="flex-1 h-7 rounded-[6px] bg-[#131416] hover:bg-[#2a2c30] disabled:opacity-50 text-white text-[12px] font-medium inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={() => createInbox(undefined, currentDomain)}
                  title="New random address"
                  className="h-7 w-7 rounded-[6px] bg-[#ebedee] hover:bg-[#dfe2e5] text-[#131416] inline-flex items-center justify-center transition cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setEditingCustom((v) => !v)}
                  title="Customize address"
                  className={`h-7 w-7 rounded-[6px] inline-flex items-center justify-center transition cursor-pointer ${
                    editingCustom
                      ? 'bg-[#1b6c80] text-white'
                      : 'bg-[#ebedee] hover:bg-[#dfe2e5] text-[#131416]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Domain Selector */}
          <div>
            <div className="text-[11px] font-medium text-[#5d5f60] mb-1.5">
              Domains ({domains.length})
            </div>
            <div className="flex flex-col gap-0.5">
              {domains.map((dom) => {
                const active = dom === currentDomain;
                return (
                  <button
                    key={dom}
                    onClick={() => handleDomainSwitch(dom)}
                    className={`w-full text-left px-2.5 h-8 rounded-[6px] text-[13px] font-mono-id flex items-center justify-between transition cursor-pointer ${
                      active
                        ? 'bg-[#ebedee] text-[#131416] font-medium'
                        : 'text-[#5d5f60] hover:bg-[#ebedee]/60 hover:text-[#131416]'
                    }`}
                  >
                    <span className="truncate">@{dom}</span>
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-[#1b6c80] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Inboxes */}
          {recentAddresses.length > 0 && (
            <div className="hidden lg:block">
              <div className="text-[11px] font-medium text-[#5d5f60] mb-1.5">Recent inboxes</div>
              <div className="flex flex-col gap-0.5">
                {recentAddresses.map((addr) => {
                  const isCurrent = inbox?.address === addr;
                  return (
                    <button
                      key={addr}
                      onClick={() => switchToAddress(addr)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-[6px] text-[12px] font-mono-id truncate transition cursor-pointer ${
                        isCurrent
                          ? 'bg-[#ebedee] text-[#131416] font-medium'
                          : 'text-[#5d5f60] hover:bg-[#ebedee]/60 hover:text-[#131416]'
                      }`}
                      title={addr}
                    >
                      {addr}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Main Inset White Sheet (16px radius, 1px #e8eaec border, 8px inset, NO shadow) */}
        <main className="flex-1 bg-white border border-[#e8eaec] lg:rounded-[16px] lg:mr-2 lg:mb-2 flex flex-col overflow-hidden min-h-[540px]">
          {/* Sheet Title Row */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#f0f1f2] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="text-[18px] sm:text-[20px] font-semibold tracking-tight text-[#131416]">
                Inbox
              </h1>
              <span className="whitespace-nowrap text-[12px] font-mono-id tabular-nums px-2 py-0.5 rounded-[6px] bg-[#f4f6f8] text-[#5d5f60] border border-[#e8eaec]">
                {filteredEmails.length} {filteredEmails.length === 1 ? 'message' : 'messages'}
              </span>
              <span className="hidden sm:inline-flex items-center text-[13px] font-mono-id text-[#5d5f60] truncate">
                {currentLocalPart}@{currentDomain}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => inbox && fetchEmails(inbox.address)}
                disabled={!inbox || refreshing}
                className="h-8 px-3 rounded-[6px] border border-[#e8eaec] bg-white hover:bg-[#f4f6f8] disabled:opacity-60 text-[12px] font-medium text-[#131416] inline-flex items-center gap-1.5 transition cursor-pointer"
                title="Refresh inbox"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 transition-colors ${
                    refreshing ? 'animate-spin text-[#1b6c80]' : 'text-[#5d5f60]'
                  }`}
                />
                Refresh
              </button>
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="md:hidden px-4 py-2.5 border-b border-[#f0f1f2] relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#5d5f60] absolute left-7 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter inbox..."
              className="w-full h-8 pl-8 pr-3 bg-[#f4f6f8] border border-[#e8eaec] rounded-[6px] text-[13px] text-[#131416] placeholder:text-[#8a8d91] focus:outline-none focus:border-[#1b6c80]"
            />
          </div>

          {error && (
            <div className="mx-6 mt-4 text-[13px] text-[#831c1e] bg-[#ffedea] border border-[#f5c2c0] rounded-[6px] px-3 py-2">
              {error}
            </div>
          )}

          {/* Split Workspace: Message List + Message Reader */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
            {/* Message List */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#f0f1f2] flex flex-col overflow-y-auto divide-y divide-[#f0f1f2]">
              {filteredEmails.length === 0 ? (
                <div className="flex-1 min-h-[180px] lg:min-h-[320px] flex flex-col items-center justify-center text-center p-6 sm:p-8">
                  <Inbox className="w-8 h-8 text-[#cdced1] mb-3" />
                  <p className="text-[14px] font-medium text-[#131416]">
                    {searchQuery ? 'No matching emails' : 'Waiting for incoming mail'}
                  </p>
                  <p className="text-[12px] text-[#5d5f60] mt-1 max-w-[260px]">
                    {searchQuery
                      ? 'Try clearing your search filter.'
                      : !isProd
                        ? 'Click "Send Test" in the top bar or deliver via local SMTP.'
                        : `Messages sent to ${inbox?.address || 'your address'} will appear here automatically.`}
                  </p>
                </div>
              ) : (
                filteredEmails.map((item) => {
                  const active = selectedId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`px-5 py-3.5 cursor-pointer transition group relative ${
                        active ? 'bg-[#f4f6f8]' : 'hover:bg-[#f9fbfc]'
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#1b6c80]" />
                      )}
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#ebedee] text-[#131416] text-[12px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          {senderInitial(item.fromName, item.fromAddress)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[#131416] truncate">
                              {item.fromName || item.fromAddress}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[11px] font-mono-id tabular-nums text-[#5d5f60]">
                                {formatTime(item.receivedAt)}
                              </span>
                              <button
                                onClick={(e) => handleDeleteEmail(item.id, e)}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[#ffedea] text-[#5d5f60] hover:text-[#c4242a] transition cursor-pointer"
                                title="Delete message"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="text-[13px] font-medium text-[#131416] truncate mt-0.5">
                            {item.subject}
                          </div>
                          <div className="text-[12px] text-[#5d5f60] truncate mt-0.5">
                            {item.preview || '—'}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Message Reader */}
            <div className="lg:col-span-7 flex flex-col min-h-[220px] lg:min-h-[380px] bg-white">
              {!selectedEmail ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                  <ShieldCheck className="w-8 h-8 text-[#cdced1] mb-3" />
                  <p className="text-[14px] font-medium text-[#131416]">Select a message to read</p>
                  <p className="text-[12px] text-[#5d5f60] mt-1 max-w-[280px]">
                    HTML messages render inside a sandboxed frame with external tracking pixels blocked.
                  </p>
                </div>
              ) : (
                <>
                  <div className="px-6 py-4 border-b border-[#f0f1f2] flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-4">
                      <h2 className="text-[18px] font-semibold text-[#131416] leading-snug">
                        {selectedEmail.subject}
                      </h2>

                      {/* Framed-Sheet 2px Underline Tabs */}
                      <div className="flex items-center gap-4 border-b border-[#e8eaec] shrink-0">
                        {selectedEmail.htmlBody && (
                          <button
                            onClick={() => setViewMode('html')}
                            className={`pb-1.5 text-[12px] font-medium cursor-pointer transition border-b-2 -mb-px ${
                              viewMode === 'html'
                                ? 'border-[#1b6c80] text-[#131416] font-semibold'
                                : 'border-transparent text-[#5d5f60] hover:text-[#131416]'
                            }`}
                          >
                            HTML
                          </button>
                        )}
                        <button
                          onClick={() => setViewMode('text')}
                          className={`pb-1.5 text-[12px] font-medium cursor-pointer transition border-b-2 -mb-px ${
                            viewMode === 'text'
                              ? 'border-[#1b6c80] text-[#131416] font-semibold'
                              : 'border-transparent text-[#5d5f60] hover:text-[#131416]'
                          }`}
                        >
                          Plain text
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5d5f60]">
                      <span>
                        From <strong className="text-[#131416] font-medium">{selectedEmail.fromName}</strong>{' '}
                        <span className="font-mono-id">&lt;{selectedEmail.fromAddress}&gt;</span>
                      </span>
                      <span className="font-mono-id tabular-nums">
                        {new Date(selectedEmail.receivedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto bg-white">
                    {viewMode === 'html' && selectedEmail.htmlBody ? (
                      <iframe
                        title="Email content"
                        sandbox=""
                        srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;"></head><body style="margin:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#131416;">${selectedEmail.htmlBody}</body></html>`}
                        className="w-full h-full min-h-[400px] border-0 bg-white"
                      />
                    ) : (
                      <pre className="p-6 text-[13px] font-mono-id whitespace-pre-wrap break-words text-[#131416] leading-relaxed">
                        {selectedEmail.textBody || '—'}
                      </pre>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
