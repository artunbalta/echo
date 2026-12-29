/**
 * Ten thousand of their next years, lived week by week (C180). What they told that is still open goes one way or the other on its own day,
 * as likely as it was held. What nobody told of happens as often as it happens to people: somebody new, work, the home, health, money,
 * the world outside (`rates.ts`). No model writes a chance here and none is asked for one.
 *
 * Two horizons, and the sources for both are in `research/ufuk/SONUC.md`: the first three months are seen, scene by scene; from there to a year
 * it is only said in how many of the worlds a thing happened; past a year nothing is said. Of the ten thousand twenty are shown, picked so
 * that what they hold together is as common in the twenty as it is in all of them.
 *
 * World 4127 is the same world every time it is looked at: every die is a number made of the world, the week and what it is thrown for.
 * So stepping into one and choosing otherwise changes what hangs on the choice, and nothing else.
 */
import type { Hinge, Kit, Line, Met, Spot, Which } from './hinges';
import { MEET, SAY } from './says';
import { AT, KINDS, landOf, LONG, may, type Kind, type State, type Who } from './rates';
import { chance, comes, weighs, whenOf, type Plan, type Turn } from './worlds';
import { plain } from './life';

export const WORLDS = 10_000, WEEKS = 52, /** Weeks that are seen. */ SOON = 13, SHOWN = 20, NEVER = 255;
export const DAYS = SOON * 7, DAY = 864e5, NOT = 999;
const PER = 52 / 12, K = KINDS.length, YENI = AT.yeni;

// ── the dice ──────────────────────────────────────────────────────────────────────────
function die(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul(c + 0x165667b1, 0xc2b2ae35) ^ Math.imul(d + 0x27d4eb2f, 0x2545f491);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
/** What each die is for. */
const EVENT = 1, WHICH = 2, SIDE = 3, WHEN = 4, LUCK = 5, WIDE = 6, WARM = 7, PASS = 9, TELL = 10, PICK = 11;
const bell = (a: number, b: number, c: number, d: number) => Math.sqrt(-2 * Math.log(1 - die(a, b, c, d) + 1e-12)) * Math.cos(2 * Math.PI * die(a, b, c, d + 7919));
/** How many people somebody meets, against others like them: most of it is who they are. A sum of squares of bells, mean one. */
function warmth(seed: number, w: number, age: number): number { const n = age < 50 ? 5 : 2; let s = 0; for (let i = 0; i < n; i++) s += bell(seed, w, WARM, i) ** 2; return s / n; }
/** How far off each number may be, counted, borrowed and guessed: every world takes its own. */
const OFF = { olcum: 0.1, odunc: 0.3, tahmin: 0.5 } as const, LUCKY = 0.45;

// ── who they are, as far as it was said ───────────────────────────────────────────────
export function whoOf(p: Plan): Who {
  const g = p.ground, at = plain(g.mate ?? ''), kin = new Set([at, ...(g.young ?? []).map(plain)]);
  return { age: g.age ?? 28, woman: g.woman === undefined ? 0.5 : Number(g.woman), works: g.works ?? (g.days === 'is' || g.days === 'dukkan'), own: g.own ?? g.days === 'dukkan', studies: g.studies ?? g.days === 'kampus', love: g.love ?? (g.pair ? 'var' : ''), pair: g.pair, married: g.married ?? g.pair, kids: g.kids, near: g.near.filter((n) => !kin.has(plain(n))).length, land: landOf(g.land ?? ''), abroad: !!g.abroad, screen: !!g.screen };
}
/** What an open end is about: while it is open, the same thing does not also happen by chance. */
function hushed(h: Hinge): string[] {
  const s = [h.a, h.b], at = (...x: Spot[]) => s.some((y) => x.includes(y.at)), days = (x: string) => s.some((y) => y.days === x), out: string[] = [];
  if (days('is') || days('dukkan') || at('yeni')) out.push('degisti', 'buldu', 'birakti', 'terfi'); if (s.some((y) => y.city) || at('iskele')) out.push('sehir', 'ev', 'degisti'); if (days('kampus')) out.push('okul', 'ara'); if (days('dukkan')) out.push('kapandi'); return out;
}

/** What an open end hangs on, where it does: a rise in pay at the place they work, an exam at the school they are at. Once that place is behind them it does not come up any more. */
const hangs = (h: Hinge): '' | 'is' | 'kampus' => { const both = (x: Spot) => h.a.at === x && h.b.at === x && ![h.a, h.b].some((s) => s.city || s.days); return both('is') || both('dukkan') ? 'is' : both('kampus') ? 'kampus' : ''; };
const BEHIND: Record<string, 'is' | 'kampus'> = { birakti: 'is', cikarildi: 'is', kapandi: 'is', degisti: 'is', ara: 'kampus' };

// ── one world after another ───────────────────────────────────────────────────────────
/** Something that happened in a world, that nobody had told of. `day` from today; a kind of `rates.ts`. */
export type Hap = { t: number; day: number; k: number };
export type Start = Partial<Pick<State, 'job' | 'school' | 'couple'>>;
export class Lives {
  /** The week a kind of thing first happened in each world, by world and kind; NEVER where it did not. */ readonly first: Uint8Array;
  /** Which way each open end went, by world and end: 0 it never came up, 1 the first way, 2 the other. */ readonly told: Uint8Array;
  /** How many bad things happened, in a year. */ readonly bad: Uint8Array;
  private readonly from: number; readonly who: Who; readonly ends: { x: Hinge; /** From today; the day is known, or any day of its month. */ day: number; wide: number; on: ReturnType<typeof hangs> }[]; readonly kinds: Kind[]; private readonly months: number[]; private readonly quiet: Uint8Array; private readonly rates = new Map<number, Float64Array>(); private readonly mul = new Float64Array(K); private readonly on: boolean[];
  constructor(readonly plan: Plan, readonly now: number, readonly n = WORLDS, readonly seed = 1, readonly start: Start = {}) {
    // The weeks are numbered from long ago, not from today: what waits in a world next month is still there tomorrow, a day nearer.
    this.from = Math.floor(now / DAY / 7) % 4096; this.who = whoOf(plan); this.kinds = may(this.who); this.first = new Uint8Array(n * K).fill(NEVER); this.on = KINDS.map((k) => this.kinds.includes(k));
    const mid = new Date(now); mid.setHours(12, 0, 0, 0); const today = +mid, dayOf = (y: number, m: number, d: number) => Math.round((+new Date(y, m, d, 12) - today) / DAY);
    this.months = Array.from({ length: WEEKS }, (_, t) => new Date(today + (t * 7 + 3) * DAY).getMonth());
    this.ends = plan.order.map(({ x }) => { const [y, m, d] = x.when.split('-').map(Number); const on = hangs(x); if (d) return { x, on, day: Math.max(1, dayOf(y, m - 1, d)), wide: 0 }; const a = Math.max(1, dayOf(y, m - 1, 1)), b = Math.max(a + 1, dayOf(y, m, 0)); return { x, on, day: a, wide: b - a }; });
    // For as long as somebody waits for an answer about their work, and some weeks after, work does not also change by itself.
    this.quiet = new Uint8Array(K); for (const e of this.ends) for (const id of hushed(e.x)) { const k = AT[id]; this.quiet[k] = Math.max(this.quiet[k], Math.min(WEEKS, Math.ceil((e.day + e.wide) / 7) + 8)); }
    this.told = new Uint8Array(n * Math.max(1, this.ends.length)); this.bad = new Uint8Array(n);
    const chunk = this.ends.length; for (let w = 0; w < n; w++) { this.live(w, null, w * K, w * chunk); }
  }
  /** The ways the open ends go in world `w`, in the order they come. What is not theirs to decide leans together a little: whoever was held too hopefully in one thing was in the others. */
  ways(w: number, so = new Map<string, Which>(), days?: number[]): Map<string, Which> {
    const pull = 0.5 * bell(this.seed, w, LUCK, 1), at = new Map<string, number>();
    this.ends.forEach((e, i) => {
      if (!comes(e.x, so)) return; const day = Math.max(e.wide ? e.day + Math.floor(die(this.seed, w, WHEN, i) * e.wide) : e.day, e.x.if ? (at.get(e.x.if[0]) ?? 0) + 2 : 0); at.set(e.x.id, day); if (days) days[i] = day; if (so.has(e.x.id)) return;
      const p = chance(e.x, so, this.plan.lean), q = e.x.by === 'ben' ? p : 1 / (1 + ((1 - p) / p) * Math.exp(-pull)); so.set(e.x.id, die(this.seed, w, SIDE, i) < q ? 0 : 1);
    }); return so;
  }
  /** World `w`, week by week. `log` is what happens in it, where it is asked for; without one only what is counted is kept. `so` is what they chose themselves in it. */
  live(w: number, log: Hap[] | null, f = -1, o = -1, so?: Map<string, Which>): { so: Map<string, Which>; days: number[] } {
    const { who, seed, mul, months, quiet } = this, days: number[] = [], went = this.ways(w, so, days), luck = Math.exp(LUCKY * bell(seed, w, LUCK, 0) - LUCKY ** 2 / 2), g = warmth(seed, w, who.age);
    for (let k = 0; k < K; k++) { const x = KINDS[k], off = OFF[x.base(who)]; mul[k] = this.on[k] ? Math.exp(off * bell(seed, w, WIDE, k) - (off * off) / 2) * (x.ill ? luck : 1) * (k === YENI ? g : 1) : 0; }
    // What changes when a told thing goes its way: where their days go, and the city.
    const turns = this.ends.flatMap((e, i) => { const s = went.get(e.x.id); if (s === undefined) return []; const side = s ? e.x.b : e.x.a; if (!side.days && !side.city) return []; const later = side.from ? Math.round((+new Date(+side.from.slice(0, 4), +side.from.slice(5, 7) - 1, 1, 12) - this.now) / DAY) : 0; return [{ t: Math.floor(Math.max(days[i], later) / 7), days: side.days, city: side.city && plain(side.city) !== plain(this.plan.home) }]; });
    let works = who.works, own = who.own, studies = who.studies, love = who.love, slump = false, job = -(this.start.job ?? 14) * PER, school = -(this.start.school ?? 18) * PER, couple = -(this.start.couple ?? 30) * PER, moved = -999, left = -999, hired = -999, switched = -999, let_ = -999, hurt = -999, bad = 0;
    for (let t = 0; t < WEEKS; t++) {
      for (const x of turns) if (x.t === t) { if (x.city) moved = t; if (x.days === 'is' || x.days === 'dukkan') { if (!works) { works = true; hired = job = t; } own = x.days === 'dukkan'; if (studies) { studies = false; school = t; } } if (x.days === 'kampus' && !studies) { studies = true; school = t; } }
      // One thing after another within the week too: how long until the next, and then which of them it is.
      for (let n = 0, at = 0; n < 5; n++) {
        const r = this.at(who, works, own, studies, love, months[t], t - job, t - school, t - couple, t - moved, t - left, t - hired, t - switched, t - let_, slump), push = 1 + 0.35 * Math.exp((hurt - t) / 13); let sum = 0;
        for (let k = 0; k < K; k++) if (r[k] && t >= quiet[k]) sum += r[k] * mul[k] * (KINDS[k].ill ? push : 1);
        if (sum <= 0) break; at -= Math.log(1 - die(seed, w, EVENT, (this.from + t) * 8 + n)) / sum; if (at >= 1) break;
        let pick = die(seed, w, WHICH, (this.from + t) * 8 + n) * sum, k = 0; for (; k < K - 1; k++) { if (r[k] && t >= quiet[k]) { pick -= r[k] * mul[k] * (KINDS[k].ill ? push : 1); if (pick < 0) break; } } if (!r[k] || t < quiet[k]) break;
        if (f >= 0 && this.first[f + k] === NEVER) this.first[f + k] = t; if (log) log.push({ t, day: Math.max(1, Math.floor((t + at) * 7)), k }); if (KINDS[k].ill) { hurt = t; bad++; }
        const behind = BEHIND[KINDS[k].id]; if (behind) this.ends.forEach((e, i) => { if (e.on === behind && days[i] > (t + at) * 7) went.delete(e.x.id); else if (e.x.if && !went.has(e.x.if[0])) went.delete(e.x.id); });
        switch (KINDS[k].id) {
          case 'degisti': job = switched = t; break; case 'birakti': works = false; job = left = t; break; case 'cikarildi': works = false; job = left = let_ = t; break; case 'kapandi': works = own = false; job = left = t; break; case 'buldu': works = true; job = hired = t; break;
          case 'okul': studies = true; school = t; break; case 'ara': studies = false; school = t; break; case 'sehir': moved = t; break; case 'sevgili': love = 'var'; break; /* The curves were learnt on a home shared: only that ending changes them. */ case 'ayrilik': love = 'yok'; if (who.pair) couple = t; break; case 'durgun': slump = true; break;
        }
      }
    }
    if (o >= 0) { this.bad[w] = Math.min(255, bad); this.ends.forEach((e, i) => { const s = went.get(e.x.id); this.told[o + i] = s === undefined ? 0 : s + 1; }); } return { so: went, days };
  }
  /** How often each thing happens in a week to somebody who stands so. Most worlds stand alike, so each way of standing is worked out once. */
  private at(who: Who, works: boolean, own: boolean, studies: boolean, love: Who['love'], month: number, job: number, school: number, couple: number, moved: number, left: number, hired: number, switched: number, let_: number, slump: boolean): Float64Array {
    const m = (x: number) => Math.min(LONG, Math.floor(x / PER)), half = (x: number) => (x < 6 * PER ? 1 : 0), j = m(job), s = m(school), c = m(couple), flags = half(moved) + 2 * half(left) + 4 * half(hired) + 8 * half(switched) + 16 * half(let_) + 32 * Number(works) + 64 * Number(own) + 128 * Number(studies) + 256 * Number(slump), key = (((flags * 3 + (love === 'var' ? 2 : love ? 1 : 0)) * 12 + month) * 61 + j) * 3721 + s * 61 + c;
    let r = this.rates.get(key); if (r) return r; const st: State = { who, works, own, studies, love, month, job: j, school: s, couple: c, moved: half(moved) ? 2 : LONG, left: half(left) ? 2 : LONG, hired: half(hired) ? 2 : LONG, switched: half(switched) ? 2 : LONG, let: half(let_) ? 2 : LONG, slump };
    r = new Float64Array(K); for (let k = 0; k < K; k++) if (this.on[k]) r[k] = -Math.log(1 - Math.min(0.95, KINDS[k].rate(st))) / PER; this.rates.set(key, r); return r;
  }
  /** In how much of them a thing happened, within so many weeks. */
  share(id: string, weeks = SOON): number { const k = AT[id]; let n = 0; for (let w = 0; w < this.n; w++) if (this.first[w * K + k] < weeks) n++; return n / this.n; }
  has(w: number, k: number, weeks = SOON) { return this.first[w * K + k] < weeks; }
  side(w: number, i: number): number { return this.told[w * this.ends.length + i]; }
  /** Whether an open end falls within what is seen, wherever in its month. */
  soon(i: number) { const e = this.ends[i]; return e.day + e.wide / 2 < DAYS; }
}

// ── the twenty ────────────────────────────────────────────────────────────────────────
/** One picture of a world, `s` seconds long, `day` days from now. `what`: a kind of `rates.ts`, "tanis" for somebody met once, "etkinlik" for going out, "yuru" for a walk; `then`: what came of it. */
export type Beat = { k: 'sabah' | 'is' | 'aksam' | 'karar' | 'haber' | 'gidis' | 'varis' | 'satir' | 'olay'; s: number; day: number; at: Spot; with: string[]; text?: string; turn?: Turn; what?: string; then?: true };
export type World = {
  id: string; /** Which of the ten thousand it is. */ no: number; name: string; sub: string; /** What happened in it that nobody had told of. */ says: string;
  /** What they told, as it went in this one: all of the year. */ turns: (Turn & { day: number })[];
  /** What nobody told of. */ haps: Hap[]; film: Beat[]; /** Where their days go, and how they are, week by week. */ work: Spot[]; mood: number[]; /** The day they move to another city, and which. */ moved: number; city: string; /** Hard to look at. */ hard?: true;
};
/** Worlds that go alike in what matters most, and how many of all of them do. */
export type Story = { id: string; /** What went which way in all of them, as it is told afterwards. */ name: string; share: number; worlds: World[] };
/** One of the seldom ones, and how seldom. */
export type Rare = { name: string; share: number; world: World; hard: boolean };
/** How often: in the three months, and in the year. */
export type Often = { id: string; name: string; soon: number; year: number; base: 'olcum' | 'odunc' | 'tahmin' | 'sen'; src?: Kind['src']; hard?: true };
export type Lived = { stories: Story[]; rare: Rare[]; often: Often[]; /** All of the shown ones, the first story first. */ shown: World[]; lives: Lives; /** How many of a hundred went through three months with nothing that nobody told of. */ still: number };

const log1 = (p: number) => Math.log(Math.max(1e-4, p));
export function lived(plan: Plan, now: number, seed = 1, n = WORLDS): Lived {
  const L = new Lives(plan, now, n, seed), E = L.ends, list = plan.hinges, hard = KINDS.map((k, i) => (k.hard ? i : -1)).filter((i) => i >= 0), soft = KINDS.map((k, i) => (!k.hard && L.kinds.includes(k) ? i : -1)).filter((i) => i >= 0), bad = (w: number) => hard.some((k) => L.has(w, k));
  // What tells the stories apart: what was told and is known within these months, the weightiest first; where nothing of it is, what came by itself.
  const big = E.map((e, i) => ({ e, i })).filter(({ e, i }) => L.soon(i) && weighs(e.x, list)).sort((a, b) => (b.e.x.size ?? 2) - (a.e.x.size ?? 2) || a.e.day - b.e.day), any = big.length ? big : E.map((e, i) => ({ e, i })).filter(({ i }) => L.soon(i)), by = any.slice(0, 2);
  const groupOf = (w: number): string => {
    if (by.length) return by.map(({ i }) => L.side(w, i)).join('');
    const has = (s: string) => soft.some((k) => KINDS[k].sort === s && L.has(w, k)); return bad(w) ? 'zor' : has('is') || has('ev') ? 'is' : L.has(w, YENI) || (AT.sevgili !== undefined && L.has(w, AT.sevgili)) ? 'insan' : has('dis') ? 'dis' : has('para') || has('beden') ? 'para' : 'sakin';
  };
  const NAMES: Record<string, string> = { is: 'İşin ya da evin değişti.', insan: 'Hayatına yeni biri girdi.', dis: 'Dışarıda bir şey değişti.', para: 'Araya bir aksilik girdi.', sakin: 'Üç ay sakin geçti.' };
  const MARKS: Record<string, string[]> = { is: KINDS.filter((k) => k.sort === 'is' || k.sort === 'ev').map((k) => k.id), insan: ['yeni', 'sevgili'], dis: KINDS.filter((k) => k.sort === 'dis').map((k) => k.id), para: KINDS.filter((k) => k.sort === 'para' || k.sort === 'beden').map((k) => k.id) };
  const groups = new Map<string, number[]>(); for (let w = 0; w < n; w++) { const g = groupOf(w); if (g !== 'zor') (groups.get(g) ?? groups.set(g, []).get(g)!).push(w); }
  const all = [...groups].map(([id, ws]) => ({ id, ws, share: ws.length / n, name: by.length ? by.flatMap(({ e, i }) => { const s = L.side(ws[0], i); return s ? [(s === 1 ? e.x.a : e.x.b).then] : []; }).join(' ') : NAMES[id] })).filter((g) => g.name).sort((a, b) => b.share - a.share), kept = all.filter((g, i) => !i || g.share >= 0.02).slice(0, 5), sum = kept.reduce((s, g) => s + g.share, 0);
  // As many windows for each as it has a share, by the largest remainder.
  const want = kept.map((g) => Math.max(1, Math.floor((g.share / sum) * SHOWN))); while (want.reduce((a, b) => a + b, 0) > SHOWN) want[want.indexOf(Math.max(...want))]--; while (want.reduce((a, b) => a + b, 0) < SHOWN) { let at = 0, top = -1; kept.forEach((g, i) => { const d = (g.share / sum) * SHOWN - want[i]; if (d > top) { top = d; at = i; } }); want[at]++; }
  const taken = new Set<number>(), quota = even(L, kept.map((g, i) => few(L, g.ws.filter((w) => !bad(w)), want[i], soft, seed, taken, by.map((x) => x.i))), kept.map((g) => g.ws.filter((w) => !bad(w))), soft, seed, taken), stories = kept.map((g, i): Story => ({ id: g.id, name: g.name, share: g.share, worlds: quota[i].map((w) => told(L, w, plan, by.map((x) => x.e.x.id), undefined, by.length ? [] : MARKS[g.id])) })).filter((s) => s.worlds.length);
  // The first of each story is one in which something happened that nobody had told of: that is what is new to them.
  for (const s of stories) s.worlds.sort((a, b) => lively(b) - lively(a));
  const rare: Rare[] = [], found = (name: string, isHard: boolean, ws: number[], count: number) => { if (!ws.length || count < 1) return; const w = plainest(L, ws, seed); if (!taken.has(w)) { taken.add(w); rare.push({ name, share: count / n, hard: isHard, world: { ...told(L, w, plan, []), ...(isHard ? { hard: true as const } : {}) } }); } };
  const mine = E.map((_, i) => i).filter((i) => weighs(E[i].x, list)); if (mine.length > 1) { const best = where(n, (w) => mine.every((i) => L.side(w, i) !== 2) && mine.some((i) => L.side(w, i) === 1)); if (best.length / n < 0.25) found('Hepsi istediğin gibi gitti', false, best.filter((w) => !bad(w)), best.length); }
  for (const k of hard.filter((x) => L.kinds.includes(KINDS[x]))) { const ws = where(n, (w) => L.has(w, k)); found(KINDS[k].name, true, ws.filter((w) => hard.filter((x) => L.has(w, x)).length === 1), ws.length); }
  if (mine.length > 1) { const worst = where(n, (w) => mine.every((i) => L.side(w, i) !== 1)); if (worst.length / n < 0.25) found('Hiçbiri istediğin gibi gitmedi', true, worst.filter((w) => !bad(w)), worst.length); }
  const often: Often[] = [...E.map((e, i): Often => { let s = 0, y = 0; for (let w = 0; w < n; w++) if (L.side(w, i) === 1) { y++; if (L.soon(i)) s++; } return { id: e.x.id, name: e.x.a.name, soon: s / n, year: y / n, base: 'sen' }; }), ...L.kinds.map((k): Often => ({ id: k.id, name: k.name, soon: L.share(k.id), year: L.share(k.id, WEEKS), base: k.base(L.who), src: k.src, ...(k.hard ? { hard: true as const } : {}) }))];
  return { stories, rare: rare.sort((a, b) => Number(a.hard) - Number(b.hard) || b.share - a.share), often, shown: stories.flatMap((s) => s.worlds), lives: L, still: where(n, (w) => !KINDS.some((_, k) => L.has(w, k))).length / n };
}
const where = (n: number, is: (w: number) => boolean) => { const out: number[] = []; for (let w = 0; w < n; w++) if (is(w)) out.push(w); return out; };
const lively = (w: World) => { const n = w.film.filter((b) => b.k === 'olay' && !b.then && b.what !== 'etkinlik').length; return n >= 2 && n <= 4 ? 10 + n : n; };
/** The one with the least else going on in it. */
function plainest(L: Lives, ws: number[], seed: number): number { let best = ws[0], top = Infinity; for (let i = 0; i < Math.min(300, ws.length); i++) { const w = ws[Math.floor(die(seed, i, PICK, 77) * ws.length)]; let n = 0; for (let k = 0; k < K; k++) if (L.has(w, k)) n++; n = Math.abs(n - 2); if (n < top) { top = n; best = w; } } return best; }
/**
 * So many of these worlds that everything in them is as common among the few as among all: one after another, each the one that brings the
 * counts nearest to what they should be. Two that hold the same things are one too many.
 */
function few(L: Lives, ws: number[], want: number, soft: number[], seed: number, taken: Set<number>, by: number[]): number[] {
  if (!ws.length) return []; const ends = L.ends.map((_, i) => i).filter((i) => !by.includes(i)), F = soft.length + ends.length, bits = (w: number, out: Float64Array) => { soft.forEach((k, j) => (out[j] = Number(L.has(w, k)))); ends.forEach((i, j) => (out[soft.length + j] = Number(L.side(w, i) === 1))); return out; };
  const mean = new Float64Array(F), x = new Float64Array(F); for (const w of ws) { bits(w, x); for (let j = 0; j < F; j++) mean[j] += x[j] / ws.length; }
  const pool = [...new Set(Array.from({ length: Math.min(500, ws.length * 2) }, (_, i) => ws[Math.floor(die(seed, i, PICK, want) * ws.length)]))].filter((w) => !taken.has(w)), rows = pool.map((w) => bits(w, new Float64Array(F)).slice()), sum = new Float64Array(F), out: number[] = [], seen = new Set<string>();
  for (let n = 1; n <= want && out.length < pool.length; n++) {
    let best = -1, top = Infinity; rows.forEach((r, i) => { if (out.includes(i)) return; let s = seen.has(r.join('')) ? 3 : 0; for (let j = 0; j < F; j++) s += (sum[j] + r[j] - n * mean[j]) ** 2 / (mean[j] * (1 - mean[j]) + 0.03) / F; if (s < top) { top = s; best = i; } });
    if (best < 0) break; out.push(best); seen.add(rows[best].join('')); for (let j = 0; j < F; j++) sum[j] += rows[best][j];
  }
  for (const i of out) taken.add(pool[i]); return out.map((i) => pool[i]);
}

/** And once more over all of them: one is changed for another of its own story wherever that brings the twenty nearer to the ten thousand. */
function even(L: Lives, got: number[][], from: number[][], soft: number[], seed: number, taken: Set<number>): number[][] {
  const all = got.flat(), N = all.length, want = soft.map((k) => L.share(KINDS[k].id) * N), sum = soft.map((k) => all.filter((w) => L.has(w, k)).length), like = (w: number) => soft.map((k) => Number(L.has(w, k))).join(''), forms = got.map((g) => new Set(g.map(like))), hasOf = (w: number) => soft.map((k) => Number(L.has(w, k))), loss = (x: number, j: number) => Math.abs(x - want[j]);
  const pools = from.map((ws, g) => [...new Set(Array.from({ length: Math.min(300, ws.length) }, (_, i) => ws[Math.floor(die(seed, i, PICK, 500 + g) * ws.length)]))].map((w) => ({ w, x: hasOf(w), k: like(w) })));
  for (let pass = 0; pass < 3; pass++) got.forEach((ws, g) => ws.forEach((w, i) => {
    const old = hasOf(w); let best: (typeof pools)[number][number] | null = null, gain = 1e-9; for (const c of pools[g]) { if (taken.has(c.w) || forms[g].has(c.k)) continue; let d = 0; for (let j = 0; j < soft.length; j++) if (c.x[j] !== old[j]) d += loss(sum[j], j) - loss(sum[j] + c.x[j] - old[j], j); if (d > gain) { gain = d; best = c; } }
    if (!best) return; const b = best; soft.forEach((_, j) => (sum[j] += b.x[j] - old[j])); taken.delete(w); taken.add(b.w); forms[g].delete(like(w)); forms[g].add(b.k); ws[i] = b.w;
  })); return got;
}

// ── a world, told ─────────────────────────────────────────────────────────────────────
const long = (text: string, least = 4.6) => Math.min(8.5, Math.max(least, text.split(/\s+/).length / 3 + 1.2));
/** How it sits with them, for some weeks. */
const MOOD: Record<string, number> = { yeni: 4, eski: 4, uzak: -4, kirgin: -8, sevgili: 14, ayrilik: -20, degisti: 4, birakti: -8, cikarildi: -18, buldu: 10, terfi: 10, kapandi: -18, okul: 4, ara: -10, ev: 2, sehir: 2, grip: -7, kaza: -6, hastane: -16, tukenme: -26, aile: -14, masraf: -6, kart: -4, hirsiz: -7, ferah: 9, darlik: -14, arac: 0, rakip: -5, kural: -5, durgun: -4 };
/** World `w` as it is seen: what they told on its day, what came by itself, somebody met once, an evening out, and between them the days as they are. */
export function told(L: Lives, w: number, plan: Plan, apart: string[], so?: Map<string, Which>, marks: string[] = []): World {
  const log: Hap[] = [], { so: went, days } = L.live(w, log, -1, -1, so ? new Map(so) : undefined), life = plan.life, g = plan.ground, seed = L.seed, roll = (what: number, i: number) => die(seed, w, what, i), side = (x: Hinge) => (went.get(x.id) ? x.b : x.a);
  const turns = L.ends.flatMap(({ x }, i) => { const s = went.get(x.id); if (s === undefined) return []; const y = side(x); return [{ h: Math.max(0, plan.months.indexOf(monthOf(L.now, days[i]))), id: x.id, side: s, by: x.by, ask: x.ask, name: y.name, text: y.then, at: [x.a.at, x.b.at] as [Spot, Spot], names: [x.a.name, x.b.name] as [string, string], with: x.with, when: x.when, why: x.why, day: days[i] }]; }).sort((a, b) => a.day - b.day);
  // What they chose themselves is where they go; an offer they did not take moves nobody.
  const since = (x: Hinge, from: string | undefined) => Math.max(turns.find((t) => t.id === x.id)!.day, from ? Math.round((+new Date(+from.slice(0, 4), +from.slice(5, 7) - 1, 1, 12) - L.now) / DAY) : 0), taken = L.ends.map((e) => e.x).filter((x) => went.has(x.id)), those = (is: (x: Hinge) => boolean) => { const y = taken.filter(is), mine = y.filter((x) => x.by === 'ben'); return mine.length ? mine : y; };
  const away = those((x) => !!side(x).city && plain(side(x).city!) !== plain(plan.home)).at(-1), moved = away ? since(away, side(away).from) : NOT, work: Spot[] = new Array(SOON).fill(g.days), put = (day: number, at: Spot) => { for (let t = Math.max(0, Math.ceil(day / 7)); t < SOON; t++) work[t] = at; };
  for (const x of those((y) => !!side(y).days)) put(since(x, side(x).from), side(x).days === 'is' && (side(x).at === 'yeni' || g.days === 'is') ? 'yeni' : side(x).days!);
  const near = log.filter((e) => e.day < DAYS), ONCE = new Set<number>(), haps = near.filter((e) => !ONCE.has(e.k) && ONCE.add(e.k)); for (const e of haps) { const id = KINDS[e.k].id; if (id === 'degisti' || id === 'buldu') put(e.day, 'yeni'); if (id === 'birakti' || id === 'cikarildi' || id === 'kapandi' || id === 'ara' || id === 'tukenme') put(e.day, 'ev'); if (id === 'okul') put(e.day, 'kampus'); }
  const film = shown(turns.filter((t) => t.day < DAYS), haps, moved < DAYS ? moved : NOT, away && moved < NOT ? side(away).city! : '', plan, L.now, roll, work, L);
  const mood = Array.from({ length: SOON }, (_, t) => { let m = 70; for (const x of turns) if (x.day <= t * 7 + 6) m += ((life?.ways[x.id + '=' + x.side]?.mood ?? 3) - 3) * 9 * 0.9 ** (t - x.day / 7); for (const e of haps) if (e.day <= t * 7 + 6) m += (MOOD[KINDS[e.k].id] ?? 0) * 0.88 ** (t - e.day / 7); return Math.min(95, Math.max(30, Math.round(m))); });
  // It is called after what nobody told of, and under that what they told, as far as its story does not say it already.
  const weigh = (e: Hap) => (KINDS[e.k].hard ? 40 : marks.includes(KINDS[e.k].id) ? 20 : 0) - log1(L.share(KINDS[e.k].id)), top = [...haps].sort((a, b) => weigh(b) - weigh(a)).slice(0, 2).map((e) => KINDS[e.k]), rest = turns.filter((t) => t.day < DAYS && !apart.includes(t.id));
  return { id: 'd' + w, no: w + 1, name: top.map((k, i) => (i ? k.tag.toLocaleLowerCase('tr') : k.tag)).join(', ') || 'Sakin', sub: rest.map((t) => t.name).slice(0, 2).join(', '), says: top.map((k) => k.name + '.').join(' '), turns, haps: log, film, work, mood, moved, city: away && moved < NOT ? side(away).city! : '' };
}
const monthOf = (now: number, day: number) => { const d = new Date(now + day * DAY); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
/** What was written once for all of the worlds may still speak of the city that was not gone to in this one, or of packing where nobody left. */
const LEFT: Record<string, Spot[]> = { birakti: ['is', 'dukkan', 'yeni'], cikarildi: ['is', 'dukkan', 'yeni'], kapandi: ['dukkan', 'is'], degisti: ['is'], ara: ['kampus'], tukenme: ['is', 'yeni', 'dukkan', 'kampus'] }, IN_BED: Record<string, number> = { grip: 6, kaza: 7, hastane: 14, tukenme: 10 };
const AT_WORK = /(?<!\p{L})(iş(?:te|e|ten|yerin\p{L}*|teki)(?!\p{L})|ofis|mesai|vardiya|müdür|patron|toplantı|the office|at work|your (?:boss|manager|shift|route))/iu;
const PACKS = /(?<!\p{L})(bavul|valiz|taşın(?:d|m|ı)|pack(?:ed|ing)|suitcase|moved (?:to|into))/iu;
function shown(turns: World['turns'], haps: Hap[], moved: number, city: string, plan: Plan, now: number, roll: (what: number, i: number) => number, work: Spot[], L: Lives): Beat[] {
  const life = plan.life, kit = plan.kit, g = plan.ground, bed = (day: number) => haps.some((e) => day > e.day && day <= e.day + (IN_BED[KINDS[e.k].id] ?? 0)), so = (l: Line, day: number) => !haps.some((e) => { const id = KINDS[e.k].id, left = LEFT[id]; return left && day > e.day && (left.includes(l.at) || (id !== 'ara' && AT_WORK.test(l.text))); }), out: Beat[] = [], say = (l: Line, day: number, x: Partial<Beat> = {}): Beat => ({ k: 'satir', s: long(l.text), day, at: l.at, with: l.with, text: l.text, ...x }), last = DAYS - 1;
  for (const t of turns) { const y = life?.ways[t.id + '=' + t.side]; out.push({ k: t.by === 'ben' ? 'karar' : 'haber', s: t.by === 'ben' ? 6 : long(t.text), day: t.day, at: t.at[t.side], with: t.with, text: t.text, turn: t }); if (y) { out.push(say(y.day, t.day)); const on = Math.min(last, t.day + 9 + Math.floor(roll(TELL, t.h) * 8)); if (t.day + 9 <= last && so(y.after, on)) out.push(say(y.after, on)); } }
  if (moved < NOT) out.push({ k: 'gidis', s: 5, day: moved, at: 'iskele', with: g.near.slice(0, 3), text: city + ' için yola çıktın.' }, { k: 'varis', s: 3.6, day: Math.min(last, moved + 1), at: 'ev', with: [] });
  // What came by itself, and what came of it: never one without the other.
  haps.forEach((e, i) => {
    const kind = KINDS[e.k], id = kind.id; if (id === 'yeni') { const [m, n] = met(kit, Math.floor(roll(TELL, 40 + i) * 97)); out.push(say(m.day, e.day, { k: 'olay', what: 'yeni', s: long(m.day.text, 5.4) }), say({ text: m.stayed, at: 'kafe', with: [] }, Math.min(last, e.day + 8 + Math.floor(n * 6)), { k: 'olay', what: 'yeni', then: true })); return; }
    const all = !kind.hard && kit?.may[id]?.length ? kit.may[id] : (SAY[id] ?? []).map(([a, b]) => ({ day: { text: a, at: kind.at, with: [] }, after: { text: b, at: kind.at, with: [] } })), x = all[Math.floor(roll(TELL, 60 + e.k) * all.length)]; if (!x) return;
    out.push(say(x.day, e.day, { k: 'olay', what: id, s: long(x.day.text, 5.4) }), say(x.after, Math.min(last, e.day + 6 + Math.floor(roll(TELL, 90 + e.k) * 9)), { k: 'olay', what: id, then: true }));
  });
  // Most people who are met are met once. Not on a day that has something of its own, nor from one's bed.
  const quiet = (day: number) => { for (let n = 0; n < 12; n++) { const d = 4 + ((day - 4 + n * 7) % (last - 6)); if (!bed(d) && !out.some((b) => Math.abs(b.day - d) < 2)) return d; } return -1; };
  const once = Math.min(2, Math.floor(roll(PASS, 0) * 2.4 + 0.35)); for (let i = 0; i < once; i++) { const [m] = met(kit, Math.floor(roll(PASS, 5 + i) * 97)), day = quiet(5 + Math.floor(roll(PASS, 10 + i) * (last - 12))); if (day < 0 || out.some((b) => b.text === m.day.text)) continue; out.push(say({ ...m.day, text: m.day.text }, day, { k: 'olay', what: 'tanis' }), say({ text: m.gone, at: m.day.at, with: [] }, day, { k: 'olay', what: 'tanis', then: true })); }
  const outs = kit?.outs ?? []; if (outs.length && roll(PASS, 20) < 0.8) { const x = outs[Math.floor(roll(PASS, 21) * outs.length)], day = quiet(4 + Math.floor(roll(PASS, 22) * (last - 7))); if (day > 0) out.push(say(x, day, { k: 'olay', what: 'etkinlik' })); }
  // The days in between: no week and a half without one, more of them in the first month than after it.
  const cities = L.ends.flatMap((e) => [e.x.a, e.x.b]).filter((s) => s.city && plain(s.city) !== plain(plan.home) && plain(s.city) !== plain(city)).map((s) => plain(s.city!)), fits = (l: Line) => { const t = ' ' + plain(l.text); return !cities.some((c) => t.includes(' ' + c)) && (moved < NOT || !PACKS.test(l.text)); }, dayOn = (on: string) => Math.round((+new Date(+on.slice(0, 4), +on.slice(5, 7) - 1, +on.slice(8), 12) - now) / DAY), pool = (kit?.days ?? []).filter((l) => !l.on && fits(l)).map((l, i) => ({ l, r: roll(TELL, 200 + i) })).sort((a, b) => a.r - b.r).map((x) => x.l);
  for (const l of kit?.days ?? []) if (l.on && fits(l)) { const day = dayOn(l.on); if (day >= 0 && day <= last && !bed(day) && so(l, day)) out.push(say(l, day)); }
  let empty = 0; for (const day of [2, 7, 13, 19, 25, 34, 44, 54, 64, 74, 84]) { if (bed(day) || out.some((b) => Math.abs(b.day - day) < (day < 28 ? 3 : 5))) continue; const at = pool.findIndex((l) => so(l, day)); if (at >= 0) { out.push(say(pool.splice(at, 1)[0], day)); continue; }
    // Where none is written yet: at work, with friends, by the water, on foot, out somewhere, at home, one after the other.
    const n = (Math.floor(roll(TELL, 300) * 6) + empty++) % 6; out.push(n === 0 ? { k: 'is', s: 3.4, day, at: work[Math.min(SOON - 1, Math.floor(day / 7))], with: [] } : n === 1 ? { k: 'aksam', s: 4, day, at: 'kafe', with: g.near.slice(0, 3) } : n === 4 ? { k: 'olay', what: 'etkinlik', s: 4, day, at: 'sahne', with: [] } : { k: 'satir', s: 3.6, day, at: n === 2 ? 'iskele' : 'ev', with: [], ...(n === 3 ? { what: 'yuru' } : {}) }); }
  out.unshift({ k: 'sabah', s: 3.2, day: 0, at: 'ev', with: [] }); return out.map((b, i) => ({ b, i })).sort((a, b) => a.b.day - b.b.day || a.i - b.i).map((x) => x.b);
}
/** Somebody new: where it was, and both ways it can go from there. */
export function met(kit: Kit | undefined, i: number): [Met, number] { const all = kit?.met.length ? kit.met : MEET.map(([a, b, c]) => ({ day: { text: a, at: 'kafe' as Spot, with: [] }, gone: b, stayed: c })); return [all[i % all.length], (i % 7) / 7]; }

// ── along it ──────────────────────────────────────────────────────────────────────────
export const lasts = (w: World) => w.film.reduce((s, b) => s + b.s, 0);
/** What is on after so many seconds, and how far through it. */
export function beatAt(w: World, sec: number): { b: Beat; i: number; k: number } { let left = Math.max(0, sec); for (let i = 0; i < w.film.length; i++) { if (left < w.film[i].s) return { b: w.film[i], i, k: left / w.film[i].s }; left -= w.film[i].s; } return { b: w.film[w.film.length - 1], i: w.film.length - 1, k: 0.9999 }; }
/** The second at which picture `i` comes on, and the first picture of a day or after it. */
export const startOf = (w: World, i: number) => w.film.slice(0, i).reduce((s, b) => s + b.s, 0);
export const dayAt = (w: World, day: number) => { const i = w.film.findIndex((b) => b.day >= day); return i < 0 ? w.film.length - 1 : i; };

// ── in words ──────────────────────────────────────────────────────────────────────────
const TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
/** A day in the first four weeks, and after them only about when: further on nobody can say the day. */
export function dayName(now: number, day: number): string { const d = new Date(now + day * DAY), m = TR[d.getMonth()], n = d.getDate(); return day < 28 ? n + ' ' + m : m + (n <= 10 ? ' başı' : n <= 20 ? ' ortası' : ' sonu'); }
export const weekOf = (day: number) => Math.min(SOON, Math.floor(day / 7) + 1);
/** Of a hundred worlds. What is guessed is said in fives, and what is under one is said so. */
export function ofHundred(p: number, guess = false): string { const x = 100 * p; return x < 0.05 ? '0' : x < 1 ? '1’den az' : x > 99 ? '99' : guess && x >= 5 ? String(Math.min(95, Math.round(x / 5) * 5)) : String(Math.round(x)); }
export { whenOf };
