/**
 * SAID, AND NOT SO (C172). "Elif'le, Esra'yla yani" is one person, and a shop opened in a dream is no shop. Rules for the words people take things
 * back with had learned the sentences they were tried on and no others (C171). So the page is looked over once before it is read: a reader points at
 * the words that are not so in the teller's own waking life (`api/dashboard/real.ts`), and here they are taken out of what the other readers see. The
 * page itself stays as it was told, and whatever is quoted from it is quoted from there.
 */
import { clean } from './hear';
import { STOP } from './stops';

export type Unreal = { /** The sentence, counted from one. */ no: number; sort: 'geri' | 'kurgu'; /** As it stands there; nothing where it is all of the sentence. */ said: string; /** What belongs in its place. */ put: string; /** People of the teller's own life who are named in what was made up. */ folk: string[] };
export const lines = (text: string) => text.split(STOP).map((s) => s.trim()).filter(Boolean);
const words = (s: string) => [...s.matchAll(/[\p{L}\d]+(?:['’][\p{L}\d]+)*/gu)].map((m) => ({ from: m.index, to: m.index + m[0].length, w: clean(m[0]) }));
/** Where these words stand in the sentence, whatever stands between them. */
export function where(line: string, said: string): [number, number] | undefined {
  const at = words(line), want = words(said).map((x) => x.w); if (!want.length) return;
  for (let i = 0; i + want.length <= at.length; i++) if (want.every((w, k) => at[i + k].w === w)) return [at[i].from, at[i + want.length - 1].to];
  // Told to copy it as it stands, a reader still leaves out a "can you imagine" in the middle: the words in their order, with little between them.
  if (want.length < 4) return; let best: [number, number] | undefined, most = Math.ceil(want.length * 1.5) + 1;
  for (let i = 0; i < at.length; i++) { if (at[i].w !== want[0]) continue; let k = 1, j = i + 1; for (; j < at.length && k < want.length; j++) if (at[j].w === want[k]) k++; if (k === want.length && j - i < most) { best = [at[i].from, at[j - 1].to]; most = j - i; } }
  return best;
}
const note = (folk: string[]) => `(burada gerçek olmayan bir şey anlattı${folk.length ? '; içinde ' + folk.join(', ') + ' da geçti' : ''})`;
/** Each sentence that is not all so, as it was said and as it is to be read. */
export function struck(text: string, marks: Unreal[]): [string, string][] {
  const all = lines(text), now = [...all];
  for (const m of marks) {
    // A small reader miscounts: the words are looked for in the sentence it named, and then in those beside it.
    const i = m.said ? [m.no - 1, m.no, m.no - 2, m.no + 1, m.no - 3].find((k) => now[k] !== undefined && where(now[k], m.said)) : m.no - 1; if (i === undefined || now[i] === undefined) continue;
    const [a, b] = m.said ? where(now[i], m.said)! : [0, now[i].length], put = m.sort === 'kurgu' ? note(m.folk) : m.put, end = /[.!?…]+["”»)]*$/u.exec(now[i])?.[0] ?? '.'; let left = now[i].slice(0, a), right = m.said ? now[i].slice(b) : '';
    if (!put) { right = right.replace(/^["”»]?[\s,;:—–-]+/u, ' '); left = left.replace(/[\s,;:—–-]+$/u, (x) => (/[,;:]/.test(x) ? ', ' : ' ')); }
    const s = (left + put + right).replace(/\s+/g, ' ').replace(/\s+([.,!?…])/g, '$1').replace(/^[\s,;:.—–-]+/u, '').trim(); now[i] = !s || /[.!?…]["”»)]*$/u.test(s.replace(/\)$/, '')) ? s : s + end[0];
  }
  return all.flatMap((l, i): [string, string][] => (now[i] === l ? [] : [[l, now[i]]]));
}
export type Real = { /** Any part of the page as the readers are to have it. */ fix: (part: string) => string; /** From a sentence of that back to the one that was said. */ back: (quote: string) => string };
export function real(pairs: [string, string][]): Real {
  if (!pairs.length) return { fix: (s) => s, back: (s) => s }; const to = new Map(pairs);
  return {
    fix: (part) => { const all = lines(part); if (!all.some((l) => to.has(l))) return part; return all.map((l) => to.get(l) ?? l).filter((l, i, xs) => l && !(l === xs[i - 1] && l.startsWith('(burada'))).join('\n'); },
    back: (q) => { if (!q || pairs.some(([was]) => was.includes(q))) return q; const at = pairs.find(([, now]) => now === q) ?? pairs.find(([, now]) => now && (now.includes(q) || q.includes(now))); return at ? at[0].slice(0, 460) : q; },
  };
}
