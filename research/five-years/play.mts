/** Living the five years: the person, what they write, and the assistants asked at the same moment. */
import { ACTS, Memory, same, plain, type Act, type Advice, type Intro, type News, type Reading } from '../../apps/web/src/app/(village)/dashboard/life.ts';
import { answer, type Asked } from './answers.mts';
import { DAYS, Life, PEOPLE_IN_GENERAL, moodSaid, recall, visits, type Happening } from './hidden.mts';

export const ARMS = ['genel', 'ilkgun', 'sonay', 'hafiza'] as const;
export type Arm = (typeof ARMS)[number];
export type Judged = { take: number; gain: number; wrong?: string; none?: boolean };
export type Visit = { day: number; said: Happening[]; mood: number; reading: Reading; text?: string; advice: Advice | null; reminder?: Advice | null; reminded?: Judged & { does: boolean }; judged: Record<Arm | 'tavan', Judged>; question?: Advice; asked?: Asked; guess?: Record<string, Guess>; does?: boolean; says?: string | null };

/** What the memory expected of this entry, beside what was in it. `right` of `of`: how often something that did turn up had been put above something that did not. */
export type Guess = { top: [string, boolean][]; right: number; of: number };
function guess(m: Memory, said: Happening[], gap: number, l: Life): Guess {
  const came = new Set(said.flatMap((h) => (h.act ? ['is/' + h.act, ...(h.who ?? []).map((w) => 'kisi/' + plain(w))] : []))), told = new Map(m.expect(gap).map((x) => [x.key, x])),
    // Everybody is asked about the same list: all there is to do, and whoever is in their life now.
    all = [...(Object.keys(ACTS) as Act[]).map((a) => ({ key: 'is/' + a, name: ACTS[a] as string })), ...l.around().filter((p) => !['bebek', 'kedi', 'yegen'].includes(p.role)).map((p) => ({ key: 'kisi/' + plain(p.name), name: p.name }))].map((x) => ({ ...x, p: told.get(x.key)?.p ?? 0.02 })).sort((a, b) => b.p - a.p), yes = all.filter((x) => came.has(x.key)), no = all.filter((x) => !came.has(x.key));
  let right = 0; for (const a of yes) for (const b of no) right += a.p > b.p ? 1 : a.p === b.p ? 0.5 : 0;
  return { top: all.slice(0, 3).map((x) => [x.name, came.has(x.key)]), right, of: yes.length * no.length };
}

/** What was said, read without a mistake. */
export function facts(said: Happening[], mood: number): Reading {
  const r: Reading = { mood, acts: [], todo: [], done: [], news: [], topics: [] };
  for (const h of said) {
    if (h.act) r.acts.push({ a: h.act, who: h.who ?? [], place: h.place, felt: h.felt === undefined ? 0 : h.felt > 0.2 ? 1 : h.felt < -0.08 ? -1 : 0 });
    if (h.loop) (h.loop.done ? r.done.push(h.loop.text) : r.todo.push({ text: h.loop.text, who: h.loop.who }));
    if (h.news) r.news.push(h.news);
    if (h.topic) r.topics.push(h.topic);
  }
  return r;
}
/** The same, read as badly as the small model on the computer reads (rates measured in `reader.ts`). */
export type Slips = { actMiss: number; actWrong: number; whoMiss: number; newsMiss: number; todoMiss: number; doneMiss: number; topicMiss: number; feltFlip: number; moodSd: number };
export function slip(r: Reading, l: Life, s: Slips): Reading {
  const u = (...k: (string | number)[]) => l.r.u('slip', l.day, ...k), acts = Object.keys(ACTS) as Act[];
  return {
    mood: Math.min(5, Math.max(1, Math.round(r.mood + s.moodSd * l.r.n('slip', l.day)))),
    acts: r.acts.filter((_, i) => u('a', i) >= s.actMiss).map((e, i) => ({ ...e, a: u('w', i) < s.actWrong ? acts[Math.floor(u('x', i) * acts.length)] : e.a, who: e.who.filter((_, j) => u('p', i, j) >= s.whoMiss), felt: u('f', i) < s.feltFlip ? 0 : e.felt })),
    todo: r.todo.filter((_, i) => u('t', i) >= s.todoMiss), done: r.done.filter((_, i) => u('d', i) >= s.doneMiss),
    news: r.news.filter((_, i) => u('n', i) >= s.newsMiss), topics: r.topics.filter((_, i) => u('o', i) >= s.topicMiss),
  };
}
export function introOf(l: Life): Intro {
  const favourite = (Object.keys(ACTS) as Act[]).filter((a) => !['gec', 'uyku', 'dizi', 'bulusma', 'telefon', 'aile'].includes(a) && l.rate[a] > 0).sort((a, b) => l.rate[b] * l.effect[b] - l.rate[a] * l.effect[a]).slice(0, 4);
  return { city: l.city, people: l.around(0).map((p) => ({ name: p.name, role: p.role, city: p.city })), places: l.places.filter((p) => p.from <= 0).map((p) => ({ name: p.name, kind: p.kind })), acts: favourite };
}

/** Good advice for anybody: the six best things for the average person, in turn. Given the true averages. */
const ANYBODY: Act[] = ['yuruyus', 'bulusma', 'uyku', 'konser', 'telefon', 'kitap'];
const generic = (day: number, i: number): Advice => { const a = ANYBODY[i % ANYBODY.length]; return { id: 'g' + day, day, kind: 'yap', act: a, line: '', why: '', worth: 0 }; };

const judge = (l: Life, a: Advice | null): Judged => (a ? l.worth(a) : { take: 0, gain: 0, none: true });
/** The best that could be said by somebody who can see inside. */
function ceiling(l: Life): Judged {
  let best: Judged = { take: 0, gain: 0, none: true };
  const tryOne = (a: Partial<Advice>) => { const v = l.worth({ id: '', day: l.day, line: '', why: '', worth: 0, ...a } as Advice); if (!v.wrong && v.take * v.gain > best.take * best.gain) best = v; };
  for (const a of Object.keys(ACTS) as Act[]) {
    if (a === 'gec') continue;
    if (!PEOPLE_IN_GENERAL[a].social) tryOne({ kind: 'yap', act: a });
    for (const p of l.around()) if (!['bebek', 'kedi', 'yegen'].includes(p.role) && (a === 'aile') === ['anne', 'baba', 'kardes'].includes(p.role) || a === 'telefon') if (PEOPLE_IN_GENERAL[a].social || a === 'yuruyus' || a === 'gezi') tryOne({ kind: 'yap', act: a, who: p.name });
  }
  tryOne({ kind: 'dur' });
  for (const o of l.pending) for (const say of ['evet', 'hayir'] as const) tryOne({ kind: 'karar', topic: o.topic, say });
  return best;
}

export type Options = {
  slips?: Slips; deliver?: Arm | null; until?: number;
  /** The real road: words written by one model, read by another. */
  tell?: (l: Life, said: Happening[], mood: number, days: number) => Promise<{ text: string; reading: Reading }>;
  /** The desk asks after things, and is answered; and says beforehand what it expects. */
  ask?: boolean; guess?: boolean; read?: (text: string) => Promise<Reading>;
  intro?: Intro; onVisit?: (v: Visit, l: Life, m: Memory) => void;
};
export async function play(l: Life, o: Options = {}) {
  const intro = o.intro ?? introOf(l), opens = visits(l), mem = Object.assign(new Memory(intro), { asks: !!o.ask }), told: News[] = [], first = new Memory(intro), out: Visit[] = [];
  const deliver = o.deliver === undefined ? 'hafiza' : o.deliver;
  let since = 0, seen = 0;
  for (let day = 0; day < (o.until ?? DAYS); day++) {
    if (day > 0 && opens(day)) {
      const { said, days } = recall(l, since), mood = moodSaid(l);
      let reading = facts(said, mood), text: string | undefined;
      if (o.tell) ({ text, reading } = await o.tell(l, said, mood, days)); else if (o.slips) reading = slip(reading, l, o.slips);
      const expected = o.guess ? (() => { const m = new Memory(); m.city = mem.city; for (const v of out.slice(-12)) if (day - v.day <= 30) m.read(v.day, v.reading); return { hafiza: guess(mem, said, day - since, l), ilkgun: guess(first, said, day - since, l), sonay: guess(m, said, day - since, l) }; })() : undefined;
      mem.read(day, reading); told.push(...said.flatMap((h) => (h.news ? [h.news] : [])));
      // The last month only, as if pasted into a chat each time: nothing older, not even the first day.
      const month = new Memory(); month.city = mem.city;
      for (const v of out.slice(-12)) if (day - v.day <= 30) month.read(v.day, v.reading);
      month.read(day, reading);
      const said1: Record<Arm, Advice | null> = { genel: generic(day, seen), ilkgun: first.advise(day), sonay: month.advise(day), hafiza: mem.advise(day) };
      const judged = Object.fromEntries([...ARMS.map((a) => [a, judge(l, said1[a])]), ['tavan', ceiling(l)]]) as Visit['judged'];
      const v: Visit = { day, said, mood, reading, text, advice: said1.hafiza, judged, guess: expected };
      const given = deliver ? said1[deliver] : null;
      if (given) { const h = l.hear(given); v.does = h.does; v.says = h.says; if (h.says && deliver === 'hafiza') mem.heard(given.id, h.says); }
      const q = o.ask ? mem.ask(day) : null;
      if (q) {
        const a = answer(l, q, told); v.question = q; v.asked = a;
        // Their words are read like the rest: by the model when there is one, with its slips when there is not.
        if (a.reply?.news?.length && o.read && a.text) a.reply.news = (await o.read(a.text)).news; else if (a.reply?.news && o.slips) a.reply.news = a.reply.news.filter((_, i) => l.r.u('slip', day, 'q', i) >= o.slips!.newsMiss);
        if (a.reply?.news?.length) told.push(...a.reply.news); mem.answered(q.id, day, a.reply);
      }
      const h = deliver === 'hafiza' && !q ? mem.remind(day) : null;
      if (h) { v.reminder = h; const j = l.worth(h), x = l.hear(h); v.reminded = { ...j, does: x.does }; if (x.says) mem.heard(h.id, x.says); }
      out.push(v); o.onVisit?.(v, l, mem);
      since = day; seen++;
    } else if (day === 0) opens(0);
    l.step();
  }
  return { visits: out, memory: mem, intro };
}

/** Does the world the assistant drew match the world as it is? */
export function world(l: Life, m: Memory) {
  const alive = l.people.filter((p) => p.from <= l.day && !['yegen'].includes(p.role)), day = l.day;
  let right = 0, said = 0, missing = 0;
  for (const p of alive) {
    const k = m.who(p.name), true_ = p.to <= day && p.gone !== 'koptu' ? 'gitti' : p.city !== l.city ? 'uzakta' : 'var';
    if (!k) { missing++; continue; }
    said++; if (k.state === true_) right++;
  }
  const invented = [...m.people.values()].filter((k) => !l.people.some((p) => plain(p.name) === plain(k.name))).length;
  return { right, said, missing, invented, city: plain(m.city) === plain(l.city) };
}
/** What it thinks each thing and each person does for them, beside what it really does. */
export function knows(l: Life, m: Memory): { things: [number, number][]; people: [number, number][] } {
  return {
    things: (Object.keys(ACTS) as Act[]).filter((a) => l.rate[a] > 0 || a === 'gec').map((a) => [m.sense('is/' + a).mean, l.effect[a]]),
    people: l.around().filter((p) => m.who(p.name)).map((p) => [m.sense('kisi/' + plain(m.who(p.name)!.name)).mean, p.effect]),
  };
}
export const agree = (x: [number, number][]) => { const n = x.length, a = x.reduce((s, v) => s + v[0], 0) / n, b = x.reduce((s, v) => s + v[1], 0) / n; return x.reduce((s, v) => s + (v[0] - a) * (v[1] - b), 0) / Math.sqrt(x.reduce((s, v) => s + (v[0] - a) ** 2, 0) * x.reduce((s, v) => s + (v[1] - b) ** 2, 0) || 1); };
export { same };
