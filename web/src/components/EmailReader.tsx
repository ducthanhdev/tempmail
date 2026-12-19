import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { Translation } from '../i18n';
import type { EmailDetail } from '../types';

interface EmailReaderProps {
  t: Translation;
  email: EmailDetail | null;
  viewMode: 'html' | 'text';
  onChangeViewMode: (mode: 'html' | 'text') => void;
}

export default function EmailReader({
  t,
  email,
  viewMode,
  onChangeViewMode,
}: EmailReaderProps) {
  return (
    <div className="lg:col-span-7 flex flex-col min-h-[240px] lg:min-h-[380px]">
      {!email ? (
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
                {email.subject}
              </h3>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-white/15 shrink-0">
                {email.htmlBody && (
                  <button
                    onClick={() => onChangeViewMode('html')}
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
                  onClick={() => onChangeViewMode('text')}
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
                {t.from}: <strong className="text-slate-100">{email.fromName}</strong>{' '}
                <span className="font-mono-id">&lt;{email.fromAddress}&gt;</span>
              </span>
              <span className="font-mono-id tabular-nums">
                {new Date(email.receivedAt).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            {viewMode === 'html' && email.htmlBody ? (
              <div className="p-4 h-full min-h-[400px]">
                <iframe
                  title="Email content"
                  sandbox=""
                  srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;"></head><body style="margin:20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;background:#ffffff;">${email.htmlBody}</body></html>`}
                  className="w-full h-full min-h-[380px] rounded-xl border border-white/10 bg-white"
                />
              </div>
            ) : (
              <pre className="p-6 text-[13px] font-mono-id whitespace-pre-wrap break-words text-slate-100 leading-relaxed">
                {email.textBody || t.emptyBody}
              </pre>
            )}
          </div>
        </>
      )}
    </div>
  );
}
