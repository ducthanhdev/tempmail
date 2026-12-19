import React from 'react';
import type { Translation } from '../i18n';

interface FooterProps {
  t: Translation;
  onOpenTerms: () => void;
}

export default function Footer({ t, onOpenTerms }: FooterProps) {
  return (
    <footer className="relative z-10 bg-slate-950/50 backdrop-blur-md text-slate-400 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <span>{t.footerRights}</span>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={onOpenTerms}
            className="text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer"
          >
            {t.footerTerms}
          </button>
          <button
            onClick={onOpenTerms}
            className="text-amber-400 hover:text-amber-300 underline underline-offset-2 cursor-pointer"
          >
            {t.footerDisclaimer}
          </button>
        </div>
      </div>
    </footer>
  );
}
