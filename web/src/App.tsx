import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Edit3,
  Globe,
  Inbox,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { detectInitialLang, TRANSLATIONS, type Lang } from './i18n';
import TermsModal from './components/TermsModal';
import type { EmailDetail, EmailSummary, InboxRecord } from './types';

const RECENT_STORAGE_KEY = 'min_tempmail_recent';
const MAX_RECENT = 5;
const LANG_OPTIONS: Lang[] = ['vi', 'en', 'ru'];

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
  const [lang, setLang] = useState<Lang>(detectInitialLang);
  const t = TRANSLATIONS[lang];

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
  const [termsOpen, setTermsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSetLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem('min_tempmail_lang', next);
    } catch {
      // ignore storage errors
    }
  };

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
        setError(data.error || t.errorCreateInbox);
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
    [domains, rememberAddress, t.errorCreateInbox]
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
        setError(data.error || t.errorSendTest);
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
  const msgLabel = filteredEmails.length === 1 ? t.messageSingular : t.messagePlural;

  return (
    <div className="min-h-screen flex flex-col text-white relative">
      {/* FULL-VIEWPORT UNIFIED CAR BACKGROUND */}
      <div
        className="fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/car-bg.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 -z-10 bg-gradient-to-b from-slate-950/65 via-slate-950/72 to-slate-950/90"
        aria-hidden="true"
      />

      {/* TOP SECTION */}
      <div className="relative">
        {/* Top Navbar */}
        <header className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] flex items-center justify-center shadow-lg shadow-sky-500/25">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-white"
              >
                <rect x="2.5" y="4.5" width="19" height="15" rx="3" stroke="currentColor" strokeWidth="2" />
                <path d="M3.5 6.5L12 13L20.5 6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[16px] tracking-tight text-white">
                min-tempmail
              </span>
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  sseConnected
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                    : 'bg-white/10 text-slate-300 border-white/15'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    sseConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                  }`}
                />
                {sseConnected ? t.live : t.connecting}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Rules & Terms Button */}
            <button
              onClick={() => setTermsOpen(true)}
              className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-[13px] font-medium inline-flex items-center gap-1.5 backdrop-blur-md transition cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">{t.rulesButton}</span>
            </button>

            {/* Dev Test Button */}
            {!isProd && (
              <button
                onClick={handleSendTest}
                disabled={!inbox || sendingTest}
                className="h-9 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{sendingTest ? t.sending : t.sendTest}</span>
              </button>
            )}

            {/* 3-Language Switcher (VI | EN | RU) */}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-900/70 border border-white/15 backdrop-blur-md">
              <Globe className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1 hidden sm:block" />
              {LANG_OPTIONS.map((code) => (
                <button
                  key={code}
                  onClick={() => handleSetLang(code)}
                  className={`h-7 px-2.5 rounded-[9px] text-xs font-semibold transition cursor-pointer ${
                    lang === code
                      ? 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* CENTERED MAIL GENERATOR */}
        <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10 sm:pb-12 text-center">
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white drop-shadow-sm">
            {t.heroTitle}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-200/90 max-w-xl mx-auto">
            {t.heroSubtitle}
          </p>

          {/* Centered Generator Card */}
          <div className="mt-7 max-w-2xl mx-auto bg-slate-950/70 backdrop-blur-xl border border-white/15 rounded-2xl p-5 sm:p-7 shadow-2xl shadow-black/40 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-300">
                {t.yourEmailLabel}
              </span>
              {inbox && (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono-id tabular-nums px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-sky-200">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  {t.ttlPrefix} {countdown}
                </span>
              )}
            </div>

            {/* Email Display Box OR Custom Form */}
            {!editingCustom ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-900/90 border border-white/15 rounded-xl px-4 py-3.5">
                <div className="flex-1 min-w-0 flex items-center justify-center sm:justify-start gap-1 flex-wrap">
                  <span className="font-mono-id text-lg sm:text-2xl font-semibold text-white break-all">
                    {inbox ? currentLocalPart : t.generating}
                  </span>
                  {inbox && (
                    <>
                      <span className="font-mono-id text-lg sm:text-2xl text-slate-400">@</span>
                      {domains.length > 1 ? (
                        <select
                          aria-label="Select domain"
                          value={currentDomain}
                          onChange={(e) => handleDomainSwitch(e.target.value)}
                          className="bg-slate-800 border border-white/15 hover:border-sky-400 rounded-lg px-2 py-1 font-mono-id text-base sm:text-xl font-semibold text-sky-300 focus:outline-none focus:border-sky-400 cursor-pointer"
                        >
                          {domains.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="font-mono-id text-lg sm:text-2xl font-semibold text-sky-300">
                          {currentDomain}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleCustomSubmit} className="flex flex-col gap-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={t.customPlaceholder}
                    className="flex-1 h-12 px-4 rounded-xl bg-slate-900 border border-white/20 text-white font-mono-id text-base placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    autoFocus
                  />
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-id text-slate-400 text-lg">@</span>
                    <select
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                      className="flex-1 sm:flex-none h-12 px-3 rounded-xl bg-slate-900 border border-white/20 text-sky-300 font-mono-id text-sm focus:outline-none focus:border-sky-400"
                    >
                      {domains.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingCustom(false)}
                    className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] hover:from-[#0284c7] hover:to-[#1d4ed8] text-white text-sm font-semibold shadow-lg shadow-sky-500/25 transition cursor-pointer"
                  >
                    {t.apply}
                  </button>
                </div>
              </form>
            )}

            {/* Bold Primary Action Buttons */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                onClick={handleCopy}
                disabled={!inbox}
                className={`h-12 px-5 rounded-xl font-semibold text-sm sm:text-[15px] inline-flex items-center justify-center gap-2 shadow-lg transition active:scale-[0.98] disabled:opacity-50 cursor-pointer ${
                  copied
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/30'
                    : 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] hover:from-[#0284c7] hover:to-[#1d4ed8] text-white shadow-sky-500/30'
                }`}
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? t.copied : t.copy}
              </button>

              <button
                onClick={() => createInbox(undefined, currentDomain)}
                className="h-12 px-5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-white font-semibold text-sm sm:text-[15px] inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
              >
                <Shuffle className="w-4 h-4 text-sky-300" />
                {t.randomize}
              </button>

              <button
                onClick={() => setEditingCustom((v) => !v)}
                className={`h-12 px-5 rounded-xl border font-semibold text-sm sm:text-[15px] inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer ${
                  editingCustom
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-white/12 hover:bg-white/20 border-white/15 text-white'
                }`}
              >
                <Edit3 className="w-4 h-4 text-sky-300" />
                {t.custom}
              </button>
            </div>

            {/* Recent Inboxes Strip */}
            {recentAddresses.length > 1 && (
              <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">{t.recent}</span>
                {recentAddresses.map((addr) => {
                  const isCurrent = inbox?.address === addr;
                  return (
                    <button
                      key={addr}
                      onClick={() => switchToAddress(addr)}
                      className={`text-xs font-mono-id px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                        isCurrent
                          ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      {addr}
                    </button>
                  );
                })}
              </div>
            )}

            {error && (
              <div className="mt-3 text-sm text-rose-200 bg-rose-500/20 border border-rose-400/40 rounded-xl px-3.5 py-2">
                {error}
              </div>
            )}
          </div>

          {/* Compact Rules & Liability Notice Strip */}
          <div className="mt-4 max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-300/90">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{t.disclaimerStrip}</span>
            <button
              onClick={() => setTermsOpen(true)}
              className="text-amber-300 hover:text-amber-200 font-semibold underline underline-offset-2 cursor-pointer"
            >
              {t.disclaimerLink}
            </button>
          </div>
        </section>
      </div>

      {/* INBOX & MESSAGE READER (Unified Dark Glass) */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 flex-1 flex flex-col pb-12">
        <div className="bg-slate-950/65 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl shadow-black/40 overflow-hidden flex flex-col flex-1 min-h-[480px]">
          {/* Inbox Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-900/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/25 text-sky-300 flex items-center justify-center shrink-0">
                <Inbox className="w-4 h-4" />
              </div>
              <h2 className="text-[17px] font-semibold text-white">{t.inbox}</h2>
              <span className="whitespace-nowrap text-xs font-mono-id tabular-nums px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-slate-200 font-medium">
                {filteredEmails.length} {msgLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full h-9 pl-8 pr-3 bg-slate-900/80 border border-white/15 rounded-xl text-[13px] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                />
              </div>

              <button
                onClick={() => inbox && fetchEmails(inbox.address)}
                disabled={!inbox || refreshing}
                className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shrink-0 cursor-pointer"
                title={t.refresh}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-sky-300' : 'text-slate-200'}`} />
                <span className="hidden sm:inline">{t.refresh}</span>
              </button>
            </div>
          </div>

          {/* Split List + Reader */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
            {/* Message List */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col overflow-y-auto divide-y divide-white/10">
              {filteredEmails.length === 0 ? (
                <div className="flex-1 min-h-[190px] lg:min-h-[340px] flex flex-col items-center justify-center text-center p-6 sm:p-8">
                  <Inbox className="w-9 h-9 text-slate-500 mb-3" />
                  <p className="text-sm font-semibold text-slate-200">
                    {searchQuery ? t.emptyFilteredTitle : t.emptyTitle}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-[270px]">
                    {searchQuery
                      ? t.emptyFilteredHint
                      : !isProd
                        ? t.emptyDevHint
                        : t.emptyProdHint(inbox?.address || '')}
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
                        active ? 'bg-sky-500/15' : 'hover:bg-white/5'
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-[#0ea5e9] to-[#2563eb]" />
                      )}
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-white/10 border border-white/10 text-sky-200 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          {senderInitial(item.fromName, item.fromAddress)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-white truncate">
                              {item.fromName || item.fromAddress}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[11px] font-mono-id tabular-nums text-slate-400">
                                {formatTime(item.receivedAt)}
                              </span>
                              <button
                                onClick={(e) => handleDeleteEmail(item.id, e)}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition cursor-pointer"
                                title={t.deleteTitle}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="text-[13px] font-medium text-slate-100 truncate mt-0.5">
                            {item.subject}
                          </div>
                          <div className="text-xs text-slate-400 truncate mt-0.5">
                            {item.preview || t.noPreview}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Message Reader */}
            <div className="lg:col-span-7 flex flex-col min-h-[240px] lg:min-h-[380px]">
              {!selectedEmail ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 sm:p-8">
                  <ShieldCheck className="w-9 h-9 text-slate-500 mb-3" />
                  <p className="text-sm font-semibold text-slate-200">{t.selectTitle}</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-[300px]">{t.selectHint}</p>
                </div>
              ) : (
                <>
                  <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-col gap-2 bg-slate-900/40">
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-[18px] font-semibold text-white leading-snug">
                        {selectedEmail.subject}
                      </h3>

                      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-white/15 shrink-0">
                        {selectedEmail.htmlBody && (
                          <button
                            onClick={() => setViewMode('html')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition ${
                              viewMode === 'html'
                                ? 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {t.htmlTab}
                          </button>
                        )}
                        <button
                          onClick={() => setViewMode('text')}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition ${
                            viewMode === 'text'
                              ? 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {t.textTab}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>
                        {t.from}: <strong className="text-slate-100">{selectedEmail.fromName}</strong>{' '}
                        <span className="font-mono-id">&lt;{selectedEmail.fromAddress}&gt;</span>
                      </span>
                      <span className="font-mono-id tabular-nums">
                        {new Date(selectedEmail.receivedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto">
                    {viewMode === 'html' && selectedEmail.htmlBody ? (
                      <div className="p-4 h-full min-h-[400px]">
                        <iframe
                          title="Email content"
                          sandbox=""
                          srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;"></head><body style="margin:20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;background:#ffffff;">${selectedEmail.htmlBody}</body></html>`}
                          className="w-full h-full min-h-[380px] rounded-xl border border-white/10 bg-white"
                        />
                      </div>
                    ) : (
                      <pre className="p-6 text-[13px] font-mono-id whitespace-pre-wrap break-words text-slate-100 leading-relaxed">
                        {selectedEmail.textBody || t.emptyBody}
                      </pre>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="relative z-10 bg-slate-950/50 backdrop-blur-md text-slate-400 border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span>{t.footerRights}</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => setTermsOpen(true)}
              className="text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer"
            >
              {t.footerTerms}
            </button>
            <button
              onClick={() => setTermsOpen(true)}
              className="text-amber-400 hover:text-amber-300 underline underline-offset-2 cursor-pointer"
            >
              {t.footerDisclaimer}
            </button>
          </div>
        </div>
      </footer>

      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} t={t} />
    </div>
  );
}
