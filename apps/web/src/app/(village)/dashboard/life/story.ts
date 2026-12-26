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
export const longDate = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const open = (w: string) => 'aeıioöuü'.includes(w.toLocaleLowerCase('tr-TR').at(-1)!);
const thick = (w: string) => 'aıou'.includes([...w.toLocaleLowerCase('tr-TR')].reverse().find((c) => 'aeıioöuü'.includes(c)) ?? 'e');
const mine = (w: string) => /^(Annem|Babam|Kardeşim)$/.test(w);
const his = (w: string) => (w === 'Annem' ? 'annesi' : w === 'Babam' ? 'babası' : w === 'Kardeşim' ? 'kardeşi' : w);
export const withName = (w: string) => (mine(w) ? his(w) + 'yle' : w + '’' + (open(w) ? 'y' : '') + (thick(w) ? 'la' : 'le'));
const to = (w: string) => w + '’' + (open(w) ? 'y' : '') + (thick(w) ? 'a' : 'e');
const up = (s: string) => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);

/** The turning points, as somebody watching from outside would say them. */
export function headline(n: Frame['n'][number]): string | null {
  const w = n.kim === 'ben' ? '' : n.kim, at = n.yer?.replace(/['’].*$/, '');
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
