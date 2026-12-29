/**
 * Envelopes (C146). "I'll go to the gym tomorrow": the moment it is said, a guess is closed on whether it will be done, and it is
 * opened by the diary itself when a later page says what came of it. The guess starts where a stranger's would, and moves only by what
 * this person did with their earlier words. Until it opens nobody is shown the number: a guess one has seen is no longer a guess.
 */
import { bits, breathe, clean, DOES } from './hear';
import type { Item, Profile, Seal } from './memory';
import { when as whenever } from './when';
import { locale } from './tongue';

const DAY = 864e5;
/** Of people who meant to do a thing, how many did: 54 of 100 in the largest count of it (Rhodes & de Bruijn 2013). It is all a stranger has. */
export const STRANGER = 0.54;
/** How many of their own promises weigh as much as that count, and how much one about something else says about this one. */
const HOLD = 6, OTHER = 0.35;

const WILL = /^(\w{2,}?)(y?acagim|y?ecegim)$/, MUST = /^(\w{2,}?)(mam|mem)$/, NEED = /^(lazim|gerek|gerekiyor|sart)$/, GOING = /^(\w{2,}?)[iu]yorum$/;
const SOON: [RegExp, (d: Date) => number][] = [
  [/\b(bugun|bu aksam|bu gece|birazdan)\b/, () => 0], [/\byarin\b/, () => 1], [/\b(hafta ?sonu|cumartesi|pazar)\b/, (d) => (7 - d.getDay()) % 7 || 7], [/\b(bu hafta)\b/, (d) => Math.max(2, (7 - d.getDay()) % 7)], [/\b(haftaya|gelecek hafta|onumuzdeki hafta)\b/, () => 10],
  [/\b(pazartesi|sali|carsamba|persembe|cuma)(ye|ya)?\b/, (d) => { const n = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi']; return ((n.indexOf(today) - d.getDay() + 7) % 7) || 7; }], [/\b(bu ay|ay sonu\w*)\b/, () => 30],
];
let today = '';
/** Being and feeling are not doing, and neither is what only happens to somebody. */
const STILL = /^(ol|kal|bil|gor|iste|dusun|bekle|hisset|unut|ozle|sev|kork|san|um|bak|diyebil|de|yasa|yaslan|sikil|gec|ihtiyac|dayan|alis|devam)$/;
const FILL = new Set('ben bana beni benim bir bu su o ve de da ki mi ile icin ama sonra artik kesin kesinlikle insallah galiba sanirim hemen biraz cok daha yine tekrar bir ara mutlaka bugun yarin aksam sabah gece ogle hafta haftaya sonu cumartesi pazar pazartesi sali carsamba persembe cuma gelecek onumuzdeki ay gun saat simdi once en de lazim gerek gerekiyor sart diye her onu onun bunu buna ona kendi kendime kadar cumaya pazartesiye saliya carsambaya persembeye'.split(' '));
/** `gid` and `git`, `ed` and `et` are one verb. */
export const root = (s: string) => { const x = s.replace(/^(gid|ed|tad)$/, (m) => ({ gid: 'git', ed: 'et', tad: 'tat' })[m]!).replace(/(?<=\w{2})[iu]$/, ''); return x.slice(0, 6); }, stem = (w: string) => w.slice(0, 5), bag = (t: string) => t.split(' ').filter((w) => w.length > 2 && !FILL.has(w)).map(stem);
const actOf = (t: string) => DOES.find(([, r]) => r.test(t))?.[0];

/** "I have to do the load test, the lab is free in the first week of February": the time said beside it is its time, where that is later than a fortnight and not a season away (C175). */
const MONTH = /\b(oca[kg]|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|arali[kg])/;
const beside = (s: string, at: number, far: number): number | undefined => { for (const c of s.split(/[,;]\s+/)) { const t = clean(c), w = MONTH.test(t) ? whenever(c, at) : undefined; if (!w) continue; const d = new Date(w.at), end = w.day ? w.at : /\bilk hafta/.test(t) ? w.at + 7 * DAY : +new Date(d.getFullYear(), d.getMonth() + 1, 0, 12); if (end > at + far * DAY && end < at + 75 * DAY) return end; } };
export type Word = Pick<Seal, 'text' | 'due' | 'verb' | 'words' | 'act'>;
/** What is promised in a page. `far` is how long a promise without a day is given. */
export function promises(text: string, at: number, far = 14): Word[] {
  const out: Word[] = [], day = new Date(at);
  let prev = '';
  for (const b of bits(text).flatMap(breathe)) for (const raw of b.raw.split(/[,;]\s+|\s+(?=(?:ama|fakat|ancak|çünkü|sonra)\s)/i)) {
    const lead = prev; prev = raw; const t = clean(raw), w = t.split(' '), last = w.length - 1; if (/[?]\s*$/.test(raw) || /\b(belki|acaba|keske|bilmiyorum|emin degilim|sansim|olursa|olsa)\b/.test(t)) continue;
    let k = -1, verb = ''; for (let i = 0; i < w.length; i++) { const a = WILL.exec(w[i]), m = MUST.exec(w[i]); if (a && !/(ma|me)$/.test(a[1]) && w[i + 1] !== 'diye') { k = i; verb = a[1]; } else if (m && NEED.test(w[i + 1] ?? '')) { k = i; verb = m[1]; } }
    if (k < 0) { const g = GOING.exec(w[last]); if (g && /\b(yarin|haftaya|hafta ?sonu|bu aksam|pazartesi|sali|carsamba|persembe|cuma|cumartesi)\b/.test(t) && /^(gid|basl|bul|bulus|gorus|cik|kos|calis|yap|git)\w*$/.test(g[1])) { k = last; verb = g[1].replace(/^basl$/, 'basla'); } }
    if (k < 0) continue; verb = root(verb.replace(/y$/, '')); // "It ends in June, I have to sort it out": what "it" is stands in the words before.
    const loose = !!lead && (/^(onu|bunu|ona|buna|onlari|onun)\b/.test(t) || !bag(w.slice(0, k).join(' ')).length), words = [...new Set(bag((loose ? clean(lead) + ' ' : '') + w.slice(0, k).join(' ')))]; if (STILL.test(verb) || (!words.length && /^(yap|et|git|al|ver|gel|cik)$/.test(verb))) continue;
    const near = (x: string) => SOON.find(([r]) => r.test(x)), of = near(t) || !loose ? t : clean(lead), when = near(of); today = /\b(pazartesi|sali|carsamba|persembe|cuma)(?:ye|ya)?\b/.exec(of)?.[1] ?? ''; const days = when ? when[1](day) : far, act = actOf(t);
    out.push({ text: short(loose ? lead.replace(/[.!?…]+$/, '') + ', ' + raw : raw), due: when ? at + days * DAY : beside(b.raw, at, far) ?? at + days * DAY, verb, words, ...(act ? { act } : {}) });
  }
  return out;
}
const short = (s: string) => { const x = s.replace(/^(ama|fakat|ancak|sonra|çünkü|bir de)\s+/i, '').replace(/[.!…\s]+$/, ''), y = x.length > 90 ? '…' + x.slice(-88).replace(/^\S*\s/, '') : x; return y[0].toLocaleUpperCase(locale()) + y.slice(1); };

const DID = /^(\w{2,}?)(d[iu]m|t[iu]m|d[iu]k|t[iu]k|mist[iu]m)$/, NOT = /^(\w{2,}?)(y?a|y?e)?(madim|medim|madik|medik|mamistim|memistim|miyorum|muyorum)$/, OVER = /^(hallet|bitir|tamamla|yap|yolla|gonder|ver|bak|basla|yetis|ugras)/, CAME = /^(bitti|yetisti|hazirlandi|tamamlandi|halloldu|cozuldu|onaylandi|cikti|gitti)$/, FELL = /^(bitmedi|olmadi|cozulmedi|cikmadi|gitmedi|yetismedi)$/;
/** Said with one verb and told with another. */
const ALIKE: Record<string, RegExp> = { ara: /^(konus|gorus)/, bulus: /^(gorus|otur|ic|ye)/, konus: /^(gorus|anlat|soyle|ac)/, yolla: /^(gonder|at|ilet)/, gonder: /^(yolla|at|ilet)/, at: /^(yolla|gonder|yaz)/, calis: /^(otur|bitir)/ };
/** What a later page says came of it: done, not done, or nothing. */
export function outcome(s: Pick<Seal, 'verb' | 'words' | 'act'>, text: string): boolean | undefined {
  let said: boolean | undefined;
  for (const b of bits(text).flatMap(breathe)) for (const raw of b.raw.split(/[,;]\s+|\s+(?=(?:ama|fakat|ancak|çünkü|sonra)\s)/i)) {
    const t = clean(raw), have = new Set(t.split(' ').map(stem)), hit = s.words.filter((x) => have.has(x) || [...have].some((h) => h.length > 3 && x.length > 3 && h.slice(0, 4) === x.slice(0, 4))).length, same = !!s.act && actOf(t) === s.act;
    for (const w of t.split(' ')) {
      if (hit > 0 && CAME.test(w)) said = true; if (hit > 0 && FELL.test(w)) said = false;
      const no = NOT.exec(w), yes = no ? null : DID.exec(w), v = root((no ?? yes)?.[1] ?? ''); if (!v) continue;
      const verb = v === s.verb || (!!no?.[2] && root(no[1] + no[2]) === s.verb) || !!ALIKE[s.verb]?.test(v) || (v.length > 2 && s.verb.length > 2 && (v.startsWith(s.verb) || s.verb.startsWith(v))), about = same || (verb && (hit > 0 || !s.words.length)) || (hit > 0 && OVER.test(v)) || (hit > 1 && !!no); if (about) said = !no;
    }
  }
  return said;
}

export type Opened = Seal & { item: string; did?: boolean; on?: number; /** Its day has gone by and no page came back to it. */ late: boolean };
/** Every envelope there is, in the order they were closed, with what the pages after it said. */
export function envelopes(p: Profile, now: number): Opened[] {
  const pages = p.items.filter((n) => (n.kind === 'journal' || (n.kind === 'notes' && !n.story)) && n.text).map((n) => ({ id: n.id, at: Date.parse(n.at) || 0, text: n.text })).sort((a, b) => a.at - b.at);
  // Whoever reads the pages says what came of a word; the rules are asked where it was not read.
  const read = p.items.filter((n) => !n.filled).flatMap((n) => (n.news ?? []).filter((x) => x.state !== 'ertelendi').map((x) => ({ of: x.of, did: x.state === 'oldu', on: Date.parse(n.at) || 0, by: n.id }))).sort((a, b) => a.on - b.on);
  return p.items.flatMap((n) => (n.seals ?? []).map((s): Opened => {
    if (s.told !== undefined) return { ...s, item: n.id, did: s.told, on: s.due, late: false };
    const r = read.find((x) => x.by !== n.id && x.on > s.at && x.of.includes(s.id)); if (r) return { ...s, item: n.id, did: r.did, on: r.on, late: false };
    for (const g of pages) { if (g.at <= s.at || g.id === n.id) continue; const o = outcome(s, g.text); if (o === true || (o === false && g.at > s.due - DAY / 2)) return { ...s, item: n.id, did: o, on: g.at, late: false }; }
    return { ...s, item: n.id, late: now > s.due + DAY };
  })).sort((a, b) => a.at - b.at);
}
/** Advice about something they have since done is no longer advice. */
export const open = <T extends { quote: string }>(tips: T[], all: Opened[]) => tips.filter((t) => !all.some((o) => o.did && o.text.split(', ').some((x) => x.length > 8 && clean(t.quote).includes(clean(x)))));
/** How likely this one is, from what they did with the others. `past` is what their story says they saw through and let go. */
export function guess(s: Pick<Seal, 'act' | 'verb'>, open: Opened[], past?: { kept: number; left: number }): number {
  let n = HOLD, y = HOLD * STRANGER; if (past) { const k = Math.min(3, past.kept) * OTHER, l = Math.min(3, past.left) * OTHER; n += k + l; y += k; }
  for (const o of open) if (o.did !== undefined) { const w = (s.act && o.act === s.act) || o.verb === s.verb ? 1 : OTHER; n += w; y += w * Number(o.did); } return y / n;
}
/** Close one on each promise of a page. The same promise made again while the first is still closed is the same promise. */
export function seal(p: Profile, text: string, at: number, id: string, far = 14, past?: { kept: number; left: number }): Seal[] {
  // This page may itself say what came of an earlier word.
  const here: Item = { id, title: '', kind: 'journal', text, at: new Date(at).toISOString(), src: 'El ile', links: [] }, all = envelopes({ ...p, items: [...p.items.filter((n) => n.id !== id), here] }, at), shut = all.filter((o) => o.did === undefined && o.due > at - DAY);
  return promises(text, at, far).filter((w) => !shut.some((o) => o.item !== id && o.verb === w.verb && (o.words.some((x) => w.words.includes(x)) || (!o.words.length && !w.words.length)))).slice(0, 6).map((w, i) => ({ id: id + '.' + i, at, ...w, p: guess(w, all, past), base: STRANGER }));
}
/** How it has done so far, beside somebody who does not know them. Off is the mean square distance from what happened: lower is closer. */
export function score(open: Opened[]) {
  const o = open.filter((x) => x.did !== undefined), far = (k: 'p' | 'base') => o.reduce((s, x) => s + (x[k] - Number(x.did)) ** 2, 0) / Math.max(1, o.length), hit = (k: 'p' | 'base') => o.filter((x) => x[k] >= 0.5 === x.did).length;
  return { n: o.length, did: o.filter((x) => x.did).length, hit: hit('p'), base: hit('base'), off: far('p'), baseOff: far('base') };
}
