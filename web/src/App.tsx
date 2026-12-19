import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmailReader from './components/EmailReader';
import Footer from './components/Footer';
import Header from './components/Header';
import HeroGenerator from './components/HeroGenerator';
import { InboxHeader, InboxList } from './components/InboxPanel';
import TermsModal from './components/TermsModal';
import { detectInitialLang, TRANSLATIONS, type Lang } from './i18n';
import {
  formatCountdown,
  loadRecentAddresses,
  MAX_RECENT,
  saveRecentAddresses,
} from './lib/format';
import type { EmailDetail, EmailSummary, InboxRecord } from './types';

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
      saveRecentAddresses(next);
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
    await createInbox(inbox.address.split('@')[0], nextDomain);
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

  return (
    <div className="min-h-screen flex flex-col text-white relative">
      <div
        className="fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/car-bg.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 -z-10 bg-gradient-to-b from-slate-950/65 via-slate-950/72 to-slate-950/90"
        aria-hidden="true"
      />

      <div className="relative">
        <Header
          t={t}
          lang={lang}
          onChangeLang={handleSetLang}
          sseConnected={sseConnected}
          isProd={isProd}
          sendingTest={sendingTest}
          canSendTest={Boolean(inbox)}
          onSendTest={handleSendTest}
          onOpenTerms={() => setTermsOpen(true)}
        />

        <HeroGenerator
          t={t}
          inbox={inbox}
          domains={domains}
          currentLocalPart={currentLocalPart}
          currentDomain={currentDomain}
          countdown={countdown}
          copied={copied}
          editingCustom={editingCustom}
          customName={customName}
          customDomain={customDomain}
          recentAddresses={recentAddresses}
          error={error}
          onCopy={handleCopy}
          onRandomize={() => createInbox(undefined, currentDomain)}
          onToggleCustom={() => setEditingCustom((v) => !v)}
          onCustomNameChange={setCustomName}
          onCustomDomainChange={setCustomDomain}
          onCustomSubmit={handleCustomSubmit}
          onCancelCustom={() => setEditingCustom(false)}
          onDomainSwitch={handleDomainSwitch}
          onSwitchAddress={switchToAddress}
          onOpenTerms={() => setTermsOpen(true)}
        />
      </div>

      <main className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 flex-1 flex flex-col pb-12">
        <div className="bg-slate-950/65 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl shadow-black/40 overflow-hidden flex flex-col flex-1 min-h-[480px]">
          <InboxHeader
            t={t}
            count={filteredEmails.length}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            refreshing={refreshing}
            canRefresh={Boolean(inbox)}
            onRefresh={() => inbox && fetchEmails(inbox.address)}
          />

          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
            <InboxList
              t={t}
              emails={filteredEmails}
              selectedId={selectedId}
              searchQuery={searchQuery}
              isProd={isProd}
              inboxAddress={inbox?.address || ''}
              onSelect={setSelectedId}
              onDelete={handleDeleteEmail}
            />

            <EmailReader
              t={t}
              email={selectedEmail}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
            />
          </div>
        </div>
      </main>

      <Footer t={t} onOpenTerms={() => setTermsOpen(true)} />
      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} t={t} />
    </div>
  );
}
