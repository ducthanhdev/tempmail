import React, { useEffect } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import type { Translation } from '../i18n';

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
  t: Translation;
}

export default function TermsModal({ open, onClose, t }: TermsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] bg-slate-900/95 text-slate-100 rounded-2xl shadow-2xl shadow-black/60 border border-white/15 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-start justify-between gap-4 bg-slate-950/60">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 id="terms-modal-title" className="text-[17px] font-semibold leading-snug text-white">
                {t.termsModalTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{t.termsUpdated}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t.termsClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-5 text-[14px] leading-relaxed text-slate-300">
          <p className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-[13px] font-medium">
            {t.termsIntro}
          </p>

          {t.termsSections.map((section) => (
            <section key={section.heading}>
              <h3 className="text-[15px] font-semibold text-white mb-2">{section.heading}</h3>
              <ul className="space-y-1.5 list-disc pl-5 text-[13.5px] text-slate-300">
                {section.items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-slate-950/60 flex items-center justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 text-sm font-medium transition cursor-pointer"
          >
            {t.termsClose}
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] hover:from-[#0284c7] hover:to-[#1d4ed8] text-white text-sm font-semibold shadow-lg shadow-sky-500/25 transition cursor-pointer"
          >
            {t.termsAcknowledge}
          </button>
        </div>
      </div>
    </div>
  );
}
