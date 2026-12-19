import React from 'react';
import { Inbox, RefreshCw, Search, Trash2 } from 'lucide-react';
import type { Translation } from '../i18n';
import { formatTime, senderInitial } from '../lib/format';
import type { EmailSummary } from '../types';

interface InboxHeaderProps {
  t: Translation;
  count: number;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  refreshing: boolean;
  canRefresh: boolean;
  onRefresh: () => void;
}

export function InboxHeader({
  t,
  count,
  searchQuery,
  onSearchChange,
  refreshing,
  canRefresh,
  onRefresh,
}: InboxHeaderProps) {
  const msgLabel = count === 1 ? t.messageSingular : t.messagePlural;

  return (
    <div className="px-4 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-900/50">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/25 text-sky-300 flex items-center justify-center shrink-0">
          <Inbox className="w-4 h-4" />
        </div>
        <h2 className="text-[17px] font-semibold text-white">{t.inbox}</h2>
        <span className="whitespace-nowrap text-xs font-mono-id tabular-nums px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-slate-200 font-medium">
          {count} {msgLabel}
        </span>
      </div>

      <div className="flex items-center gap-2 w-full sm:w-auto">
        <div className="relative flex-1 sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-9 pl-8 pr-3 bg-slate-900/80 border border-white/15 rounded-xl text-[13px] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
          />
        </div>

        <button
          onClick={onRefresh}
          disabled={!canRefresh || refreshing}
          className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shrink-0 cursor-pointer"
          title={t.refresh}
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-sky-300' : 'text-slate-200'}`}
          />
          <span className="hidden sm:inline">{t.refresh}</span>
        </button>
      </div>
    </div>
  );
}

interface InboxListProps {
  t: Translation;
  emails: EmailSummary[];
  selectedId: string | null;
  searchQuery: string;
  isProd: boolean;
  inboxAddress: string;
  onSelect: (id: string) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
}

export function InboxList({
  t,
  emails,
  selectedId,
  searchQuery,
  isProd,
  inboxAddress,
  onSelect,
  onDelete,
}: InboxListProps) {
  return (
    <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col overflow-y-auto divide-y divide-white/10">
      {emails.length === 0 ? (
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
                : t.emptyProdHint(inboxAddress)}
          </p>
        </div>
      ) : (
        emails.map((item) => {
          const active = selectedId === item.id;
          return (
            <div
              key={item.id}
              onClick={() => onSelect(item.id)}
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
                        onClick={(e) => onDelete(item.id, e)}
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
  );
}
