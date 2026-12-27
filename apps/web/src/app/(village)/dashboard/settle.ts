/**
 * Whether the sums came true (C158). "With an hour of walking the work is done": said on Saturday, and on Monday a page tells that they walked and that
 * it was done. The two are put side by side here, and nobody is asked for either. What the sums said is what they said BEFORE the page that tells
 * the end of it, so nothing learned afterwards can make them look better. Where the pages leave open which way was gone, it is counted
 * only if every way would have ended alike; otherwise nothing is said of it.
 */
import { choices, flat, gap, roots, span, ways, type Choice, type Window } from './choice';
import { bits, breathe } from './hear';
import type { Profile } from './memory';
import { outcome, root } from './seal';

export type Settled = {
  id: string; /** The page the choice came from, and the one that tells its end. */ page: string; by: string; on: number; choice: Choice;
  /** Minutes that went to it; unknown where nobody said and it makes no difference. */ min?: number;
  /** As it stood before the end was told. */ was: Window; short: number; /** Whether the work got done. */ did: boolean; hit: boolean;
};
const parts = (text: string) => bits(text).flatMap(breathe).flatMap((b) => b.raw.split(/[,;]\s+|\s+(?=(?:ama|fakat|ancak|çünkü|sonra)\s)/i)), WISH = /^(\w{2,}?)(?:y?elim|y?alim|mek|mak|y?acagi[mz]|y?ecegi[mz]|(?:iy|iy)oruz)$/, GONE = ['git', 'bulus', 'cik'], LEFT = /\b(ektim|iptal (?:ettim|ettik|oldu)|erteledi[mk]|vazgecti[mk])\b/;

/** Whether they went, and for how long, in one page. */
function gone(c: Choice, text: string): { went: boolean; min?: number } | undefined {
  const f = c.facts.find((x) => x.part === 'want'); if (!f) return; const t = flat(f.quote), who = roots(flat(c.who.join(' '))), words = who.length ? who : roots(t), verb = t.trim().split(' ').map((w) => WISH.exec(w)?.[1]).filter(Boolean).map((v) => root(v!)).at(-1) ?? 'git';
  let out: { went: boolean; min?: number } | undefined;
  for (const raw of parts(text)) {
    const x = flat(raw), near = x.split(' ').some((w) => words.includes(w.slice(0, 4))); let went: boolean | undefined;
    for (const v of [verb, ...GONE]) went ??= outcome({ verb: v, words }, raw); if (went === undefined && near && LEFT.test(x)) went = false; if (went === undefined) continue;
    const s = went ? span(x) : undefined; out = { went, ...(s ? { min: s.high } : {}) };
  }
  return out;
}
/** Every choice whose end was told, the newest first. */
export function settled(p: Profile, now: number): Settled[] {
  const pages = p.items.filter((n) => n.kind === 'journal' && n.src !== 'Oyun' && !n.derived && n.text).map((n) => ({ id: n.id, at: Date.parse(n.at) || 0, text: n.text })).filter((n) => n.at <= now).sort((a, b) => a.at - b.at);
  return choices(p, now).flatMap((c): Settled[] => {
    const need = c.facts.filter((f) => f.part === 'need'), words = [...new Set(need.flatMap((f) => roots(flat((f.what ? f.what + ' ' : '') + f.quote))))], from = c.day ?? c.steps[0].at; if (!words.length) return [];
    let did: boolean | undefined, by: (typeof pages)[0] | undefined, went: ReturnType<typeof gone>;
    for (const g of pages) { if (g.at < from || g.at <= c.steps[0].at || g.id === c.steps[0].page) continue; went = gone(c, g.text) ?? went; const o = did === undefined ? parts(g.text).reduce<boolean | undefined>((r, raw) => outcome({ verb: '', words }, raw) ?? r, undefined) : undefined; if (o !== undefined) { did = o; by = g; } }
    if (did === undefined || !by) return []; const was = c.steps.filter((s) => s.at < by!.at && s.page !== by!.id).at(-1)?.now; if (!was) return [];
    const asked = c.want ? [c.want] : ways({ now: was }).filter(Boolean), all = went ? (went.went ? (went.min ? [went.min] : asked) : [0]) : [0, ...asked], short = all.map((m) => gap(was, m)); if (!short.length || new Set(short.map((s) => s > 0)).size !== 1) return [];
    return [{ id: c.id, page: need[0].page, by: by.id, on: by.at, choice: c, ...(all.length === 1 ? { min: all[0] } : {}), was, short: Math.min(...short), did, hit: did === !short[0] }];
  });
}
