/**
 * Stepping into one of the ten thousand (C174, C180). It is the same world, with the same dice: what falls to others in it falls the same
 * way, and what is theirs to decide is asked. What hangs on their choice goes with it, and nothing else does. What they choose is kept,
 * and from it the echo learns how they lean.
 */
import type { Spot, Which } from './hinges';
import { DAYS, met, type Hap, type Lived, type World } from './lived';
import { plain } from './life';
import type { Choice } from './memory';
import { KINDS } from './rates';
import { chance, comes, monthName, PLAYED, type Plan } from './worlds';
import { either } from './tongue';

export type Dilemma = { id: string; day: number; ask: string; yes: { label: string; at: Spot }; no: { label: string; at: Spot }; /** The echo's own answer, held before theirs. */ p: number; /** What came to them on the way here. */ news: string[] };
export type Step = { day: number; id: string; ask: string; did: string; yes: boolean; p: number; then: string[] };
/** Writing to somebody they have just met: the one choice that nobody told of, and that most worlds hold. */
export const WRITES = { id: 'yeni-biri', by: 'ben', bold: 0.4, work: -0.4, p: 0.5, shifts: [] } as const;
const TOLD_LATER = either('You wrote, you met once more, then things got in the way.', 'Yazdın, bir kez daha görüştünüz, sonra araya işler girdi.');
export class Walk {
  day: number; mood: number; work: Spot; /** Whether they live in the other city by now. */ gone = false; turn = 0; readonly picks: Choice[] = []; readonly log: Step[] = []; private readonly so = new Map<string, Which>(); private readonly done = new Set<string>(); private news: string[] = []; private wrote: boolean | null = null; private readonly meets: { day: number; i: number } | null; private readonly no: number;
  constructor(readonly plan: Plan, readonly all: Lived, from: World, day: number) {
    this.no = from.no - 1; this.work = plan.ground.days; const at = from.film.filter((b) => b.k === 'olay' && !b.then && (b.what === 'yeni' || b.what === 'tanis')).map((b) => b.day), left = this.owns(day).length + at.filter((d) => d > day).length; this.day = left ? day : 0; this.mood = from.mood[Math.min(from.mood.length - 1, Math.floor(this.day / 7))];
    // What had happened before they stepped in has happened.
    for (const t of from.turns) if (t.day < this.day) this.fall(t.id, t.side, false); const first = at.find((d) => d >= this.day && d < DAYS); this.meets = first === undefined ? null : { day: first, i: from.no % 97 };
  }
  private live(): { so: Map<string, Which>; days: number[]; haps: Hap[] } { const haps: Hap[] = []; return { ...this.all.lives.live(this.no, haps, -1, -1, new Map(this.so)), haps }; }
  /** Their own choices that are still ahead in this world, in their order. */
  private owns(day: number) { const { so, days } = this.live(), L = this.all.lives; return L.ends.map((e, i) => ({ x: e.x, day: days[i] ?? 0 })).filter((e) => e.x.by === 'ben' && !this.done.has(e.x.id) && comes(e.x, so) && e.day >= day).sort((a, b) => a.day - b.day); }
  private fall(id: string, s: Which, say = true) {
    if (this.done.has(id)) return; const x = this.all.lives.ends.find((e) => e.x.id === id)!.x, side = s ? x.b : x.a, g = this.plan.ground, y = this.plan.life?.ways[id + '=' + s]; this.done.add(id); this.so.set(id, s);
    if (side.days) this.work = side.days === 'is' && (side.at === 'yeni' || g.days === 'is') ? 'yeni' : side.days; if (side.city && x.by === 'ben' && plain(side.city) !== plain(this.plan.home)) this.gone = true; this.mood = Math.min(95, Math.max(30, Math.round(this.mood + ((y?.mood ?? 3) - 3) * 9))); if (say) this.tell(this.dayOf(id), side.then);
  }
  private dayOf(id: string) { return this.live().days[this.all.lives.ends.findIndex((e) => e.x.id === id)] ?? this.day; }
  private tell(day: number, text: string) { const d = new Date(this.all.lives.now + day * 864e5); this.news.push(monthName(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), false) + ': ' + text); }
  /** What falls to them between one day and another without being asked: others' answers, and, for as long as days are seen at all, what nobody told of. The hard things are not sprung on anybody here. */
  private pass(to: number) {
    const { so, days, haps } = this.live(), all = [...this.all.lives.ends.flatMap((e, i) => (e.x.by !== 'ben' && so.has(e.x.id) && !this.done.has(e.x.id) && days[i] < to ? [{ day: days[i], f: () => this.fall(e.x.id, so.get(e.x.id)!) }] : [])), ...haps.filter((h, i) => h.day >= this.day && h.day < Math.min(to, DAYS) && !KINDS[h.k].hard && KINDS[h.k].id !== 'yeni' && haps.findIndex((x) => x.k === h.k) === i).slice(0, 3).map((h) => ({ day: h.day, f: () => this.tell(h.day, KINDS[h.k].name + '.') }))];
    for (const x of all.sort((a, b) => a.day - b.day)) x.f(); this.day = Math.max(this.day, to);
  }
  /** How many of their own choices there may be. */
  get most() { return this.log.length + this.owns(this.day).length + Number(!!this.meets && this.wrote === null); }
  /** On to the next thing that is theirs; null where there is none. */
  next(): Dilemma | null {
    const own = this.owns(this.day)[0], m = this.wrote === null ? this.meets : null; if (!own && !m) { this.pass(365); return null; }
    if (m && (!own || m.day <= own.day)) { this.pass(m.day); const [x] = met(this.plan.kit, m.i), news = [...this.news, x.day.text]; this.news = []; return { id: WRITES.id, day: m.day, ask: either('Do you write to them, to meet again?', 'Yeniden görüşmek için ona yazar mısın?'), yes: { label: either('Write', 'Yaz'), at: 'kafe' }, no: { label: either('Do not write', 'Yazma'), at: 'ev' }, p: chance({ ...WRITES, shifts: [] }, this.so, this.plan.lean), news }; }
    this.pass(own.day); const x = this.owns(this.day)[0]?.x ?? own.x, p = chance(x, this.live().so, this.plan.lean), news = this.news; this.news = []; return { id: x.id, day: this.day, ask: x.ask, yes: { label: x.a.name, at: x.a.at }, no: { label: x.b.name, at: x.b.at }, p, news };
  }
  /** Exploring a branch is not an observation of real-world behaviour. */
  record(id: string, at: number) {
    return {
      id, kind: 'plays' as const, src: 'Oyun' as const, at: new Date(at).toISOString(),
      title: either('A world you explored', 'Denediğin bir dünya'),
      text: this.log.map((x) => x.ask + ' → ' + x.did).join('\n'),
      links: ['me'], picks: [...this.picks], rehearsal: 'explore' as const,
    };
  }
  /** Their choice, and what came of it. */
  choose(q: Dilemma, yes: boolean, at: number): Step {
    const s: Which = yes ? 0 : 1; let then: string[];
    if (q.id === WRITES.id) { const [x] = met(this.plan.kit, this.meets!.i); this.wrote = yes; this.picks.push({ d: PLAYED + q.id, yes, p: q.p, at, q: WRITES.p, bold: WRITES.bold, work: WRITES.work }); then = [!yes ? x.gone : this.no % 2 ? x.stayed : TOLD_LATER]; }
    else { const x = this.all.lives.ends.find((e) => e.x.id === q.id)!.x, y = this.plan.life?.ways[x.id + '=' + s]; this.picks.push({ d: PLAYED + x.id, yes, p: q.p, at, q: x.p, bold: x.bold, work: x.work }); this.fall(x.id, s, false); then = y ? [y.day.text, y.after.text] : [(yes ? x.a : x.b).then]; }
    this.turn++; const step: Step = { day: q.day, id: q.id, ask: q.ask, did: (yes ? q.yes : q.no).label, yes, p: q.p, then }; this.log.push(step); return step;
  }
  /** What fell after their last choice. */
  rest(): string[] { const n = this.news; this.news = []; return n.slice(-3); }
}
