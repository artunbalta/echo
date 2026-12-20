export type Lang = 'en' | 'tr';
/** English unless the reader has chosen Turkish. */
export const pick = (v: string | undefined | null): Lang => (v === 'tr' ? 'tr' : 'en');
export type Say = (en: string, tr: string) => string;
export const sayIn =
  (l: Lang): Say =>
  (en, tr) =>
    l === 'tr' ? tr : en;
