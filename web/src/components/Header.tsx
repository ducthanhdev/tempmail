import React from 'react';
import { Globe, Send, ShieldAlert } from 'lucide-react';
import type { Lang, Translation } from '../i18n';

const LANG_OPTIONS: Lang[] = ['vi', 'en', 'ru'];

interface HeaderProps {
  t: Translation;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  sseConnected: boolean;
  isProd: boolean;
  sendingTest: boolean;
  canSendTest: boolean;
  onSendTest: () => void;
  onOpenTerms: () => void;
}

export default function Header({
  t,
  lang,
  onChangeLang,
  sseConnected,
  isProd,
  sendingTest,
  canSendTest,
  onSendTest,
  onOpenTerms,
}: HeaderProps) {
  return (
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
        <button
          onClick={onOpenTerms}
          className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-[13px] font-medium inline-flex items-center gap-1.5 backdrop-blur-md transition cursor-pointer"
        >
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">{t.rulesButton}</span>
        </button>

        {!isProd && (
          <button
            onClick={onSendTest}
            disabled={!canSendTest || sendingTest}
            className="h-9 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{sendingTest ? t.sending : t.sendTest}</span>
          </button>
        )}

        <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-900/70 border border-white/15 backdrop-blur-md">
          <Globe className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1 hidden sm:block" />
          {LANG_OPTIONS.map((code) => (
            <button
              key={code}
              onClick={() => onChangeLang(code)}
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
  );
}
