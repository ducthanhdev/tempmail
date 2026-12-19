import React from 'react';
import { Check, Clock, Copy, Edit3, ShieldAlert, Shuffle } from 'lucide-react';
import type { Translation } from '../i18n';
import type { InboxRecord } from '../types';

interface HeroGeneratorProps {
  t: Translation;
  inbox: InboxRecord | null;
  domains: string[];
  currentLocalPart: string;
  currentDomain: string;
  countdown: string;
  copied: boolean;
  editingCustom: boolean;
  customName: string;
  customDomain: string;
  recentAddresses: string[];
  error: string | null;
  onCopy: () => void;
  onRandomize: () => void;
  onToggleCustom: () => void;
  onCustomNameChange: (val: string) => void;
  onCustomDomainChange: (val: string) => void;
  onCustomSubmit: (e: React.FormEvent) => void;
  onCancelCustom: () => void;
  onDomainSwitch: (domain: string) => void;
  onSwitchAddress: (address: string) => void;
  onOpenTerms: () => void;
}

export default function HeroGenerator({
  t,
  inbox,
  domains,
  currentLocalPart,
  currentDomain,
  countdown,
  copied,
  editingCustom,
  customName,
  customDomain,
  recentAddresses,
  error,
  onCopy,
  onRandomize,
  onToggleCustom,
  onCustomNameChange,
  onCustomDomainChange,
  onCustomSubmit,
  onCancelCustom,
  onDomainSwitch,
  onSwitchAddress,
  onOpenTerms,
}: HeroGeneratorProps) {
  return (
    <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10 sm:pb-12 text-center">
      <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white drop-shadow-sm">
        {t.heroTitle}
      </h1>
      <p className="mt-2.5 text-sm sm:text-base text-slate-200/90 max-w-xl mx-auto">
        {t.heroSubtitle}
      </p>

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
                      onChange={(e) => onDomainSwitch(e.target.value)}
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
          <form onSubmit={onCustomSubmit} className="flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={customName}
                onChange={(e) => onCustomNameChange(e.target.value)}
                placeholder={t.customPlaceholder}
                className="flex-1 h-12 px-4 rounded-xl bg-slate-900 border border-white/20 text-white font-mono-id text-base placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                autoFocus
              />
              <div className="flex items-center gap-1.5">
                <span className="font-mono-id text-slate-400 text-lg">@</span>
                <select
                  value={customDomain}
                  onChange={(e) => onCustomDomainChange(e.target.value)}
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
                onClick={onCancelCustom}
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

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            onClick={onCopy}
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
            onClick={onRandomize}
            className="h-12 px-5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-white font-semibold text-sm sm:text-[15px] inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
          >
            <Shuffle className="w-4 h-4 text-sky-300" />
            {t.randomize}
          </button>

          <button
            onClick={onToggleCustom}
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

        {recentAddresses.length > 1 && (
          <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">{t.recent}</span>
            {recentAddresses.map((addr) => {
              const isCurrent = inbox?.address === addr;
              return (
                <button
                  key={addr}
                  onClick={() => onSwitchAddress(addr)}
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

      <div className="mt-4 max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-300/90">
        <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>{t.disclaimerStrip}</span>
        <button
          onClick={onOpenTerms}
          className="text-amber-300 hover:text-amber-200 font-semibold underline underline-offset-2 cursor-pointer"
        >
          {t.disclaimerLink}
        </button>
      </div>
    </section>
  );
}
