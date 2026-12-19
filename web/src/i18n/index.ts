import { en } from './locales/en';
import { ru } from './locales/ru';
import { vi } from './locales/vi';
import type { Lang, Translation } from './types';

export type { Lang, TermsSection, Translation } from './types';

export const TRANSLATIONS: Record<Lang, Translation> = {
  vi,
  en,
  ru,
};

export function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('min_tempmail_lang');
    if (saved === 'vi' || saved === 'en' || saved === 'ru') return saved;
  } catch {
    // ignore storage errors
  }
  const nav = (navigator.language || '').toLowerCase();
  if (nav.startsWith('vi')) return 'vi';
  if (nav.startsWith('ru')) return 'ru';
  return 'vi';
}
