import { either, locale, tongue } from '../tongue';

/** A life as the film of it was written down (`public/life/kerem.json`). */
export type Frame = {
  d: number; t: string; m: number; a: [string, string[], string][]; n: { kim: string; ne: string; yer?: string }[];
  o?: { k: string; a?: string; w?: string; l: string; y: string; fit: number; bad?: string; did: number } | null;
  h?: { l: string; y: string; did: number; open: number };
  /** What was asked after, and what came back. */
  q?: { l: string; y: string; a?: string; ok: number };
  /** What it expected of this entry, and how well it told what came from what did not. */
  g?: [[string, boolean][], number, number, number];
  w?: { c: string; p: [string, string, string, string][]; y: [string, string, number][] };
};
export type Film = {
  name: string; age: number; start: string; intro: string; done: boolean; frames: Frame[]; looks: Record<string, ['f' | 'm', number, string]>;
  know: { city: string; people: { name: string; role: string; city?: string }[]; places: { name: string; kind: string }[] };
  mood?: { with: number[]; without: number[]; all: [number, number] };
};

export const dateAt = (film: Film, day: number) => new Date(Date.parse(film.start) + day * 864e5);
export const longDate = (d: Date) => d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const open = (w: string) => 'aeıioöuü'.includes(w.toLocaleLowerCase('tr-TR').at(-1)!);
const thick = (w: string) => 'aıou'.includes([...w.toLocaleLowerCase('tr-TR')].reverse().find((c) => 'aeıioöuü'.includes(c)) ?? 'e');
const mine = (w: string) => /^(Annem|Babam|Kardeşim)$/.test(w);
const his = (w: string) => (w === 'Annem' ? 'annesi' : w === 'Babam' ? 'babası' : w === 'Kardeşim' ? 'kardeşi' : w);
export const withName = (w: string) => (mine(w) ? his(w) + 'yle' : w + '’' + (open(w) ? 'y' : '') + (thick(w) ? 'la' : 'le'));
const to = (w: string) => w + '’' + (open(w) ? 'y' : '') + (thick(w) ? 'a' : 'e');
const up = (s: string) => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);

/** The same life in English (C187): only what is read is changed, so the village is built of the same things. `en` holds each sentence beside its own. */
export function inEnglish(film: Film, en: Record<string, string>): Film {
  const m = <T extends string | undefined>(s: T): T => ((s && en[s]) ?? s) as T, both = <T extends { l: string; y: string }>(x: T): T => ({ ...x, l: m(x.l), y: m(x.y) });
  return { ...film, intro: m(film.intro), know: { ...film.know, places: film.know.places.map((p) => ({ ...p, name: m(p.name) })) }, frames: film.frames.map((f) => ({ ...f, t: m(f.t), n: f.n.map((n) => ({ ...n, yer: m(n.yer) })), o: f.o && { ...both(f.o), bad: m(f.o.bad) }, h: f.h && both(f.h), q: f.q && { ...both(f.q), a: m(f.q.a) }, g: f.g && [f.g[0].map(([a, b]): [string, boolean] => [m(a), b]), f.g[1], f.g[2], f.g[3]], w: f.w && { ...f.w, y: f.w.y.map(([a, b, c]): [string, string, number] => [m(a), b, c]) } })) };
}
/** Whoever is called by what they are to him, in the language of the desk. */
export const called = (w: string) => either(({ Annem: 'Mum', Babam: 'Dad' } as Record<string, string>)[w] ?? w, w);
const theirs = (w: string) => ({ Annem: 'His mother', Babam: 'His father', Kardeşim: 'His sister' } as Record<string, string>)[w] ?? w;
const said: Record<string, (w: string, at?: string) => string | null | undefined> = {
  tanistim: (w) => w && `Met ${w}`, sevgili_olduk: (w) => w && `Got together with ${w}`, evlendik: (w) => w && `Married ${w}`, dogdu: (w) => w && `${w} was born`, sahiplendim: (w) => (w ? `A cat came home: ${w}` : null), tasindi: (w, at) => w && theirs(w) + ' moved' + (at ? ' to ' + at : ' away'),
  kustuk: (w) => w && `Fell out with ${w}`, baristik: (w) => w && `Made up with ${w}`, ayrildik: (w) => w && `Broke up with ${w}`, oldu: (w) => w && `${theirs(w)} died`, hastalandi: (w) => w && `${theirs(w)} fell ill`, iyilesti: (w) => w && `${theirs(w)} got better`,
  tasindim: (_, at) => (at ? `Moved: ${at}` : 'Moved'), ise_basladim: (_, at) => (at ? `New job: ${at}` : 'Started a new job'), isten_ayrildim: (_, at) => (at ? `Left ${at}` : 'Left the job'), sakatlandim: () => 'Got injured', iyilestim: () => 'Recovered', kapandi: (w, at) => (at || w ? `${at || w} closed` : null), yeni_yer: (w, at) => (at || w ? `Found a new place: ${at || w}` : null),
};

/** The turning points, as somebody watching from outside would say them. */
export function headline(n: Frame['n'][number]): string | null {
  const w = n.kim === 'ben' ? '' : n.kim, at = n.yer?.replace(/['’].*$/, '');
  if (tongue() === 'en') return said[n.ne]?.(w, at) || null;
  switch (n.ne) {
    case 'tanistim': return w && `${withName(w)} tanıştı`;
    case 'sevgili_olduk': return w && `${withName(w)} sevgili oldu`;
    case 'evlendik': return w && `${withName(w)} evlendi`;
    case 'dogdu': return w && `${w} doğdu`;
    case 'sahiplendim': return w ? `Eve bir kedi geldi: ${w}` : null;
    case 'tasindi': return w && (at ? `${up(his(w))} ${to(at)} taşındı` : `${up(his(w))} taşındı`);
    case 'kustuk': return w && `${withName(w)} küstü`;
    case 'baristik': return w && `${withName(w)} barıştı`;
    case 'ayrildik': return w && `${withName(w)} ayrıldı`;
    case 'oldu': return w && `${up(his(w))} öldü`;
    case 'hastalandi': return w && `${up(his(w))} hastalandı`;
    case 'iyilesti': return w && `${up(his(w))} iyileşti`;
    case 'tasindim': return at ? `Taşındı: ${at}` : 'Taşındı';
    case 'ise_basladim': return at ? `Yeni iş: ${at}` : 'Yeni işe başladı';
    case 'isten_ayrildim': return at ? `${at} işinden ayrıldı` : 'İşinden ayrıldı';
    case 'sakatlandim': return 'Sakatlandı';
    case 'iyilestim': return 'İyileşti';
    case 'kapandi': return at || w ? `${at || w} kapandı` : null;
    case 'yeni_yer': return at || w ? `Yeni bir yer buldu: ${at || w}` : null;
    default: return null;
  }
}
/** Every big thing once, at the entry that first told it: people keep talking about a move for weeks. */
export function chapters(film: Film): { i: number; day: number; text: string; big: boolean }[] {
  const seen = new Map<string, number>(), out: { i: number; day: number; text: string; big: boolean }[] = [];
  film.frames.forEach((f, i) => { for (const n of f.n) { const text = headline(n); if (!text) continue; const last = seen.get(text); seen.set(text, f.d); if (last !== undefined && f.d - last < 130) continue; out.push({ i, day: f.d, text, big: ['sevgili_olduk', 'evlendik', 'dogdu', 'ayrildik', 'oldu', 'tasindim', 'ise_basladim'].includes(n.ne) }); } });
  return out;
}
