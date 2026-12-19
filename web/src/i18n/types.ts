export type Lang = 'vi' | 'en' | 'ru';

export interface TermsSection {
  heading: string;
  items: string[];
}

export interface Translation {
  langName: string;
  live: string;
  connecting: string;
  rulesButton: string;
  sendTest: string;
  sending: string;
  heroTitle: string;
  heroSubtitle: string;
  yourEmailLabel: string;
  generating: string;
  ttlPrefix: string;
  copy: string;
  copied: string;
  randomize: string;
  custom: string;
  customPlaceholder: string;
  apply: string;
  cancel: string;
  recent: string;
  disclaimerStrip: string;
  disclaimerLink: string;
  inbox: string;
  messageSingular: string;
  messagePlural: string;
  searchPlaceholder: string;
  refresh: string;
  emptyTitle: string;
  emptyFilteredTitle: string;
  emptyFilteredHint: string;
  emptyDevHint: string;
  emptyProdHint: (addr: string) => string;
  selectTitle: string;
  selectHint: string;
  htmlTab: string;
  textTab: string;
  from: string;
  deleteTitle: string;
  noPreview: string;
  emptyBody: string;
  footerRights: string;
  footerTerms: string;
  footerDisclaimer: string;
  errorCreateInbox: string;
  errorSendTest: string;
  termsModalTitle: string;
  termsUpdated: string;
  termsIntro: string;
  termsClose: string;
  termsAcknowledge: string;
  termsSections: TermsSection[];
}
