/**
 * What goes on behind the diary (C144). Every time something is written, played or brought in, everything is read again from the
 * beginning: who this is, how they are, what they keep turning over. Then each of those is lived, thousands of times, beside a life
 * in which nothing changes. Nobody asks for it and nobody is asked: the answer is there before the question.
 */
import { facts, readDay, WISHES, wishes, type Said, type Self, type Stand, type Wish } from './hear';
import { prize, type Contest } from './hours';
import { ACTS, Memory, wit, type Act, type Advice } from './life';
import { shelfOf, type Item, type Profile } from './memory';
import { lineOf, past, type Past } from './past';
import { FIELDS, type Field, type Road } from './crossroads';
import { chance, times, weigh, type Asker, type Bundle, type Weighed } from './weigh';
import { either, locale, percent } from './tongue';

const DAY = 864e5, TOLD = ['journal', 'notes', 'decisions', 'goals', 'ideas', 'meetings'];
export type Thought = { wish: Wish; stand: Stand; times: number; first: number; last: number; said: { id: string; at: number; quote: string }[]; /** Written or said by them, not only heard in a room with others in it. */ own: boolean };
export type Close = { name: string; month: number };
/** How they are, out of their own pages. */
export type State = { days: number; mood?: number; before?: number; line: string; why: string[]; curve: { at: number; mood: number }[]; close: Close[]; lifts: { act: Act; lift: number; n: number }[]; late?: number; apart?: number; lift?: number; share: number; week: number; /** The one they love, and what goes with their days together. */ with?: { name: string; lift: number } };
export type Listened = { self: Self; thoughts: Thought[]; state: State; hint?: Advice; quiet?: Advice; undone?: Advice; /** What they told of everything before the diary. */ past?: Past };

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length), one = (x: number) => x.toFixed(1).replace('.', either('.', ',')), when = (n: Item) => Date.parse(n.at) || 0;
/** Read everything they have, oldest first. `deaf` is what they told us we had misheard. */
export function listen(p: Profile, now: number): Listened {
  const items = p.items.filter((n) => !n.filled && when(n) && when(n) <= now + DAY).sort((a, b) => when(a) - when(b)), people = p.items.filter((n) => n.kind === 'people' && n.id !== 'me').map((n) => n.title), self: Self = {}, thoughts = new Map<Wish, Thought>(); let told: Past | undefined;
  // The story first: whatever a page or a CV says after it is newer.
  const story = p.items.find((n) => n.story && n.text); if (story) { told = past(story.text, new Date(when(story) || now).getFullYear(), people); const g = p.hinges?.ground, year = new Date(when(story) || now).getFullYear(); if (g && (g.works !== undefined || g.studies !== undefined)) told.line = lineOf(told, year, { works: g.works, studies: g.studies, place: p.items.find((n) => shelfOf(n) === 'career' && n.derived && n.kind === 'projects')?.title }); Object.assign(self, told.self); for (const w of told.said) hold(thoughts, w, { ...story, at: new Date(when(story) || now).toISOString() }); }
  for (const n of items) {
    if (n.story) continue;
    const own = ['career', 'education', 'skills'].includes(n.kind); if (!own && !TOLD.includes(n.kind)) continue;
    const said = n.kind === 'meetings' ? '' : (own ? n.title + '. ' : '') + n.text, f = facts(said, new Date(when(n)).getFullYear(), own && n.kind !== 'skills'); if (n.kind === 'career') f.works = true;
    Object.assign(self, f);
    for (const w of own ? [] : wishes(n.text)) hold(thoughts, w, n);
  }
  const kept = [...thoughts.values()].filter((t) => !OFF.has(t.stand) && (t.own || t.times > 1) && now - t.last < 120 * DAY && t.last > (p.deaf?.[t.wish] ?? 0)).sort((a, b) => weight(b, now) - weight(a, now));
  const h = how(items.filter((n) => n.kind === 'journal'), people, now); if (told && h.state.days < 3) greet(h.state, told); return { self, thoughts: kept, ...h, ...(told ? { past: told } : {}) };
}
/** Before there are three pages to go by, how somebody is comes from what they told. */
function greet(s: State, t: Past) {
  s.line = t.line || either('I am listening.', 'Seni dinliyorum.'); s.why = []; if (t.hard[0]) s.why.push(either('What weighs on you: “' + t.hard[0] + '”', 'Seni zorlayan: “' + t.hard[0] + '”'));
}
/** Let go, or already done: nothing left to weigh. */
const OFF = new Set<Stand>(['vazgecti', 'oldu']);
function hold(m: Map<Wish, Thought>, w: Said, n: Item) {
  const had = m.get(w.wish), said = { id: n.id, at: when(n), quote: w.quote }; if (!had) { m.set(w.wish, { wish: w.wish, stand: w.stand, times: 1, first: said.at, last: said.at, said: [said], own: n.kind !== 'meetings' }); return; }
  // In a meeting it may be anybody's plan: it adds to what they said themselves, and does not overrule it.
  if (n.kind === 'meetings' && had.own) { had.times++; had.last = said.at; return; } had.own ||= n.kind !== 'meetings';
  // Somebody who let it go and is turning it over again has started again.
  if (OFF.has(had.stand) && !OFF.has(w.stand)) had.first = said.at; had.stand = w.stand === 'dusunuyor' && had.stand === 'karar' && said.at - had.last < 30 * DAY ? 'karar' : w.stand; had.times++; had.last = said.at; had.said.push(said);
}
/** What is said often and lately comes first. */
const weight = (t: Thought, now: number) => t.said.reduce((s, x) => s + 0.5 ** ((now - x.at) / (45 * DAY)), 0);

/** What does everybody good is no advice for this one, and nobody is sent for a walk with somebody they met once: only what their own days said is held out to them (C175). */
export const theirs = (a: Advice | undefined, close: string[]) => (a && !/^(?:Çoğu insana|Most people)/.test(a.why) && (!a.who || close.includes(a.who)) ? a : undefined);
function how(diary: Item[], people: string[], now: number): { state: State; hint?: Advice; quiet?: Advice; undone?: Advice } {
  const none = { days: diary.length, line: '', why: [], curve: [], close: [], lifts: [], share: 0, week: 0 }; if (!diary.length) return { state: none };
  const start = when(diary[0]), on = (t: number) => Math.floor((t - start) / DAY) + 1, m = new Memory({ city: '', people: people.map((name) => ({ name, role: 'arkadas' })), places: [], acts: [] }), byDay = new Map<number, string>(); for (const n of diary) byDay.set(on(when(n)), (byDay.get(on(when(n))) ?? '') + ' ' + n.text);
  for (const [d, t] of byDay) m.read(d, readDay(t.trim(), people));
  const today = on(now), rows = m.rows, curve = rows.map((r) => ({ at: start + (r.day - 1) * DAY, mood: r.mood })), recent = rows.filter((r) => today - r.day <= 14), late = recent.length >= 3 ? recent : rows.slice(-4), old = rows.filter((r) => !late.includes(r)), mood = mean(late.map((r) => r.mood)), before = old.length >= 4 ? mean(old.map((r) => r.mood)) : undefined;
  // A year of who they are with, and what goes with their better days; held down where there is little of it.
  const year = rows.filter((r) => today - r.day < 365), heard = Math.max(7, year.reduce((s, r, i) => s + (i ? Math.min(6, r.day - year[i - 1].day) : 3), 0)), usual = mean(year.map((r) => r.mood)), tally = new Map<string, number>(); for (const r of year) for (const w of r.who) tally.set(w, (tally.get(w) ?? 0) + 1);
  const name = (k: string) => m.who(k)?.name ?? k, close = [...tally].filter(([, n]) => n > 1).map(([k, n]) => ({ name: name(k), month: (n / heard) * 30 })).sort((a, b) => b.month - a.month), by = new Map<Act, number[]>(); for (const r of year) for (const a of r.acts) by.set(a, [...(by.get(a) ?? []), r.mood]);
  const lifts = [...by].filter(([, v]) => v.length > 2).map(([act, v]) => ({ act, n: v.length, lift: ((mean(v) - usual) * v.length) / (v.length + 5) })).sort((a, b) => b.lift - a.lift), yes = year.filter((r) => r.who.length).map((r) => r.mood), no = year.filter((r) => !r.who.length).map((r) => r.mood), k = (yes.length * no.length) / Math.max(1, yes.length + no.length);
  const lift = yes.length > 2 && no.length > 2 ? ((mean(yes) - mean(no)) * k) / (k + 5) : undefined, nights = late.filter((r) => r.acts.includes('gec')).length, share = yes.length / Math.max(1, year.length);
  const heart = year.filter((r) => r.who.includes('sevgilim') || r.who.includes('esim')).map((r) => r.mood), pairLift = heart.length > 2 ? ((mean(heart) - usual) * heart.length) / (heart.length + 5) : 0;
  const s: State = { days: rows.length, mood, before, line: '', why: [], curve, close, lifts, late: nights, apart: no.length ? mean(no) : undefined, lift, share, week: (yes.length / heard) * 7, with: Math.abs(pairLift) > 0.08 ? { name: either('your partner', 'sevgilin'), lift: pairLift } : undefined }, gone = today - rows[rows.length - 1].day, quiet = m.ask(today) ?? undefined, step = before === undefined ? 0 : mood - before;
  // A good fortnight after a better one is still good: a fall has to end somewhere low, and a rise to begin there.
  s.line = rows.length < 3 ? either('I am just getting to know you.', 'Seni yeni tanıyorum.') : gone > 21 ? either('You have not written for a while.', 'Bir süredir yazmıyorsun.') : step < -0.6 && mood < 3.5 ? either('You are in a dip.', 'Bir düşüştesin.') : step > 0.6 && before! < 3.4 ? either('You are picking up.', 'Toparlıyorsun.') : mood >= 3.7 ? either('You are doing well.', 'İyi durumdasın.') : mood >= 2.7 ? either('Neither good nor bad, somewhere in the middle.', 'Ne iyi ne kötü, ortadasın.') : either('You are going through a hard time.', 'Zor bir dönemdesin.');
  if (rows.length >= 3) {
    // Said in words and only where it moved; the line above it is drawn (C175).
    if (Math.abs(step) >= 0.3) s.why.push(either('In what you wrote lately your mood is ' + (step > 0 ? 'better' : 'lower') + ' than before.', 'Son yazdıklarında keyfin öncekinden ' + (step > 0 ? 'iyi.' : 'düşük.')));
    if (nights > 1) s.why.push(either('In the last two weeks you worked late ' + nights + ' times.', 'Son iki haftada ' + nights + ' kez geç saate kadar çalıştın.'));
    const best = lifts.find((x) => x.lift > 0.12 && x.act !== 'gec'), worst = lifts.findLast((x) => x.lift < -0.12); if (best) s.why.push(either('What does you most good: ' + ACTS[best.act] + '.' + (worst && !(nights > 1 && worst.act === 'gec') ? ' What brings you down: ' + ACTS[worst.act] + '.' : ''), 'Sana en iyi gelen: ' + ACTS[best.act] + '.' + (worst && !(nights > 1 && worst.act === 'gec') ? ' Seni düşüren: ' + ACTS[worst.act] + '.' : '')));
  } else if (!rows.length || rows.length < 3) s.why.push(either('After you write for a few more days I will tell you how it is going.', 'Birkaç gün daha yazınca nasıl gittiğini söyleyeceğim.'));
  return { state: s, hint: rows.length > 3 ? theirs(m.advise(today) ?? undefined, close.map((c) => c.name)) : undefined, quiet: quiet?.about === 'sessiz' ? quiet : undefined, undone: m.remind(today) ?? undefined };
}

// ── living it ─────────────────────────────────────────────────────────────────────────
/** What came of the people in the survey who did it, beside others like them who did not. */
export type Turn = { n: number; people: number; beside: number; gap: number; lo: number; hi: number };
export type Turns = { tasinma: Record<'pay1' | 'pay5' | 'mood1' | 'mood5', Turn>; degistir: Record<'pay1' | 'pay5' | 'mood1' | 'mood5', Turn>; birlikte: { mood1: Turn; mood5: Turn; still5: number; n: number } };
const ROAD: Partial<Record<Wish, Road>> = { doktora: 'doktora', yukseklisans: 'yukseklisans', kendi: 'kendi' };
/** Everybody they could be, given what they have said. One person where age and field are known; six where they are not. */
export function askers(s: Self, state: State, now: number): Asker[] {
  const year = new Date(now).getFullYear(), young = !!s.studies && !s.works, age = s.born ? Math.min(40, Math.max(22, year - s.born)) : undefined, ages = age ? [age] : young ? [22, 23, 24] : s.works ? [25, 27, 29, 31, 33, 35] : [22, 24, 26, 28, 30, 33], fields: Field[] = s.field ? [s.field] : FIELDS.filter((f) => f !== 'diger');
  const feel = state.days > 4 && state.mood ? [47, 67, 73, 80, 87][Math.min(4, Math.max(0, Math.round(state.mood) - 1))] : undefined, n = ages.length * fields.length === 1 ? 1 : 6;
  return Array.from({ length: n }, (_, i) => ({ who: { age: ages[i % ages.length], field: fields[(i * 3 + 1) % fields.length], partner: !!s.home, kids: s.kids ?? 0, ma: s.master, mood: feel }, land: s.land ?? 'TR', fresh: young, places: s.places ?? 5, gpa: s.gpa, grant: s.pay && s.grant ? s.grant / s.pay : undefined }));
}
/** What is kept of the lives once they have been counted. */
export type Sum = { road: Road; lives: number; total: number; ahead: number; thin: number; done: number; left: number; back: number; pay: [number, number, number][]; mood: number[]; pair: number[]; own: number[] };
export const sum = (w: Weighed): Sum => ({ road: w.road, lives: w.lives.n, total: w.total, ahead: w.ahead, thin: w.thin, done: w.done, left: w.left, back: w.back, pay: w.pay, mood: w.mood, pair: w.pair, own: w.at.map((x) => x[3]) });
/** More lives of the same road are poured into the ones already counted. */
export function pour(a: Sum | undefined, b: Sum): Sum {
  if (!a) return b; const n = a.lives + b.lives, u = a.lives / n, v = b.lives / n, mix = (x: number, y: number) => u * x + v * y, each = (x: number[], y: number[]) => x.map((q, i) => mix(q, y[i]));
  return { road: a.road, lives: n, total: mix(a.total, b.total), ahead: mix(a.ahead, b.ahead), thin: mix(a.thin, b.thin), done: mix(a.done, b.done), left: mix(a.left, b.left), back: mix(a.back, b.back), pay: a.pay.map((q, i) => each(q, b.pay[i]) as [number, number, number]), mood: each(a.mood, b.mood), pair: each(a.pair, b.pair), own: each(a.own, b.own) };
}
export const roadsOf = (l: Listened): Road[] => ['is', ...new Set(l.thoughts.flatMap((t) => ROAD[t.wish] ?? []))];
export const batch = (b: Bundle, l: Listened, now: number, k: number, n = 1000) => { const a = askers(l.self, l.state, now); return weigh(b, a.length === 1 ? a[0] : a, roadsOf(l), n, 11 + k * 1009).map(sum); };

// ── saying it ─────────────────────────────────────────────────────────────────────────
export type Card = { wish: Wish; name: string; stand: Stand; times: number; last: number; head: string; if: string; not: string; first: string; road?: Road; quote: string; id: string };
export type Ahead = { state: State; hint?: Advice; quiet?: Advice; undone?: Advice; self: Self; missing: string[]; cards: Card[]; stay?: { line: string; sum: Sum }; sums: Sum[]; lives: number; past?: Past };
/** 58’i, 40’ı, 33’ü: how a number is read out loud decides its ending. */
const ending = (n: number) => either('', '’') + either('', (n % 10 ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n % 10] : n === 100 ? 'ü' : ['ı', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][n / 10]));
const pc = (x: number) => percent(Math.round(x * 100)), of100 = (x: number) => Math.round(x * 100) + ending(Math.round(x * 100)), gapWord = (x: number) => (either(Math.abs(x) < 0.015 ? 'the same' : pc(Math.abs(x)) + (x < 0 ? ' behind' : ' ahead'), Math.abs(x) < 0.015 ? 'aynı' : pc(Math.abs(x)) + (x < 0 ? ' geride' : ' ileride'))), flat = (t: Turn) => t.lo < 0 && t.hi > 0;
/** A contest nobody has described yet: sixty teams, three prizes, an ordinary team. A hackathon is a weekend, anything else two months of evenings, and the card says that it assumed so. */
const CONTEST: Contest = { hours: 10, weeks: 8, teams: 60, prizes: 3, strong: 1 };

export function say(b: Bundle & { turns: Turns }, l: Listened, sums: Sum[], now: number): Ahead {
  const by = (r: Road) => sums.find((s) => s.road === r), is = by('is'), a = askers(l.self, l.state, now), who = a.length === 1 ? a[0] : a, near = l.state.close.slice(0, 3), T = b.turns, cards: Card[] = [];
  for (const t of l.thoughts) {
    const road = ROAD[t.wish], s = road && by(road), last = t.said[t.said.length - 1], c = { wish: t.wish, name: WISHES[t.wish], stand: t.stand, times: t.times, last: t.last, road, quote: last.quote, id: last.id };
    let head = '', yes = '', no = '', first = '';
    if (road && (!s || !is)) continue;
    if (t.wish === 'doktora' && s && is) {
      const n = l.self.places ?? 5, p = chance(b, who, 'doktora', n);
      head = either('The money you make in ten years is ' + gapWord(s.total - 1), 'On yılda toplanan paran ' + gapWord(s.total - 1)); yes = either('Of 100 people, ' + of100(s.done) + ' finish and ' + of100(s.left) + ' leave. In the first years your income is ' + times(s.pay[1][1]) + ' today’s.', '100 kişiden ' + of100(s.done) + ' bitiriyor, ' + of100(s.left) + ' bırakıyor. İlk yıllarda kazancın bugünkünün ' + times(s.pay[1][1]) + '.'); no = either('The door does not close: of 100 people who stayed at work, ' + of100(is.back) + ' went back to school within ten years.', 'Kapı kapanmıyor: işte kalan 100 kişiden ' + of100(is.back) + ' on yıl içinde okula döndü.');
      first = l.self.places ? either('Your chance of at least one offer out of ' + n + ' applications is ' + pc(p) + '.', n + ' başvurudan en az bir kabul alma şansın ' + pc(p) + '.') : either('Apply to ' + n + ' places. The chance of at least one offer is ' + pc(p) + ', and with 1 place ' + pc(chance(b, who, 'doktora', 1)) + '.', n + ' yere başvur. En az bir kabul şansı ' + pc(p) + ', 1 yere başvurursan ' + pc(chance(b, who, 'doktora', 1)) + '.');
    } else if (t.wish === 'yukseklisans' && s && is) {
      const n = l.self.places ?? 3; head = either('The money you make in ten years is ' + gapWord(s.total - 1), 'On yılda toplanan paran ' + gapWord(s.total - 1)); yes = either('Of 100 people, ' + of100(s.done) + ' finish. Five years on your income is ' + times(s.pay[5][1]) + ' today’s, and ' + times(is.pay[5][1]) + ' if you do not go.', '100 kişiden ' + of100(s.done) + ' bitiriyor. Beş yıl sonra kazancın bugünkünün ' + times(s.pay[5][1]) + ', gitmezsen ' + times(is.pay[5][1]) + '.'); no = either('You can go later too: of 100 people who stayed at work, ' + of100(is.back) + ' went back to school within ten years.', 'Sonra da gidilebiliyor: işte kalan 100 kişiden ' + of100(is.back) + ' on yıl içinde okula döndü.'); first = either('Apply to ' + n + ' places. The chance of at least one offer is ' + pc(chance(b, who, 'yukseklisans', n)) + '.', n + ' yere başvur. En az bir kabul şansı ' + pc(chance(b, who, 'yukseklisans', n)) + '.');
    } else if (t.wish === 'kendi' && s && is) {
      head = either('Of 100 people, ' + of100(s.own[5]) + ' are still in their own business in the fifth year', '100 kişiden ' + of100(s.own[5]) + ' beşinci yılda hâlâ kendi işinde'); yes = either('Of 100 people, ' + of100(s.thin) + ' lose half their income within the first three years; among those who stay at work it is ' + Math.round(is.thin * 100) + '. In the middle, the money made in ten years is ' + gapWord(s.total - 1) + ', and the best tenth pass ' + times(s.pay[10][2]) + ' today’s.', '100 kişiden ' + of100(s.thin) + ' ilk üç yılda kazancının yarısını kaybediyor; işte kalanlarda bu ' + Math.round(is.thin * 100) + '. On yılda toplanan para ortada ' + gapWord(s.total - 1) + ', en iyi onda biri bugünkünün ' + times(s.pay[10][2]) + 'nı geçiyor.'); no = either('The chance does not go away: of 100 people who stayed at work, ' + of100(is.own[10]) + ' are in their own business in the tenth year.', 'Fırsat kaçmıyor: işte kalan 100 kişiden ' + of100(is.own[10]) + ' onuncu yılda kendi işinde.'); first = either('Do not leave your job before putting three years of money aside.', 'Üç yıllık para ayırmadan işten çıkma.');
    } else if (t.wish === 'is') {
      const d = T.degistir; head = either(flat(d.pay1) ? 'Neither income nor mood clearly changes' : 'The year after, income is ' + gapWord(d.pay1.gap), flat(d.pay1) ? 'Kazanç da keyif de belirgin değişmiyor' : 'Ertesi yıl kazanç ' + gapWord(d.pay1.gap)); yes = either(d.pay1.people + ' people who changed jobs were compared with similar people who stayed. Five years on ' + (flat(d.pay5) ? 'there was still no measurable difference.' : 'their income was ' + gapWord(d.pay5.gap) + '.'), 'İş değiştiren ' + d.pay1.people + ' kişi, benzer ama işinde kalanlarla karşılaştırıldı. Beş yıl sonra da ' + (flat(d.pay5) ? 'ölçülebilir bir fark yoktu.' : 'kazançları ' + gapWord(d.pay5.gap) + '.')); no = either(l.self.works === false ? 'I have no number for the months without work.' : 'What waiting costs cannot be measured. If nothing hurries you, take your time to choose.', l.self.works === false ? 'İşsiz geçen ayların rakamı bende yok.' : 'Beklemenin parası ölçülmüyor. Acele ettiren bir şey yoksa seçerek git.');
      const late = l.state.lifts.find((x) => x.act === 'gec'); first = either(late && late.lift < -0.08 ? 'Your mood is low on the days you work late. In a new job, ask about the hours first.' : 'It is not changing jobs that makes the difference but what you change to. Write the offer side by side with your job today.', late && late.lift < -0.08 ? 'Geç saate kadar çalıştığın günler keyfin düşük. Yeni işte önce çalışma saatini sor.' : 'Farkı iş değiştirmek değil, neye değiştirdiğin yapıyor. Teklifi bugünkü işinle yan yana yaz.');
    } else if (t.wish === 'tasinma') {
      const d = T.tasinma, gone = near.filter((x) => x.month >= 0.7); head = either(flat(d.pay5) && flat(d.mood5) ? 'Moving by itself changes neither income nor mood' : 'Five years on, income is ' + gapWord(d.pay5.gap), flat(d.pay5) && flat(d.mood5) ? 'Taşınmak kendi başına ne kazancı ne keyfi değiştiriyor' : 'Beş yıl sonra kazanç ' + gapWord(d.pay5.gap)); yes = either(d.pay5.people + ' people who went to another city ' + (flat(d.pay5) ? 'earned the same as those who stayed' : 'were ' + gapWord(d.pay5.gap) + ' of those who stayed') + ' five years later. Among the ' + d.mood5.people + ' asked about their mood ' + (flat(d.mood5) ? 'there was no measurable difference.' : 'the difference was ' + one(d.mood5.gap) + ' points.') + (gone.length ? ' Who will be far away: ' + gone.map((x) => x.name + ' (' + Math.round(x.month) + (Math.round(x.month) === 1 ? ' time' : ' times') + ' a month)').join(', ') + '.' : ''), 'Başka şehre giden ' + d.pay5.people + ' kişi beş yıl sonra ' + (flat(d.pay5) ? 'kalanlarla aynı kazanıyordu' : 'kalanlardan ' + gapWord(d.pay5.gap) + 'ydi') + '. Keyfi sorulan ' + d.mood5.people + ' kişide ' + (flat(d.mood5) ? 'ölçülebilir bir fark yoktu.' : 'fark ' + one(d.mood5.gap) + ' puandı.') + (gone.length ? ' Uzakta kalacakların: ' + gone.map((x) => x.name + ' (ayda ' + Math.round(x.month) + ' kez)').join(', ') + '.' : '')); no = either('There seems to be nothing you miss out on, for money or for mood.', 'Para ya da keyif için kaçırdığın bir şey görünmüyor.'); first = gone.length && (l.state.lift ?? 0) > 0.05 ? either('The days you are with people do you good. Before you go, talk with ' + gone[0].name + ' about how often you will see each other.', 'Birileriyle olduğun günler sana iyi geliyor. Gitmeden ' + wit(gone[0].name) + ' ne sıklıkla görüşeceğinizi konuş.') : either('If you go, go for a reason: a job, a school, a person.', 'Gideceksen bir sebep için git: bir iş, bir okul, bir insan.');
    } else if (t.wish === 'birlikte') {
      const d = T.birlikte; head = either('Of 100 people who start, ' + of100(d.still5) + ' live with somebody five years on', 'Başlayan 100 kişiden ' + of100(d.still5) + ' beş yıl sonra biriyle yaşıyor'); yes = either('Compared with those who went on living alone, their mood ' + (flat(d.mood5) ? 'was not measurably different.' : 'was ' + gapWord(d.mood5.gap / 100) + '.'), 'Keyifleri, tek başına yaşamayı sürdürenlerden ' + (flat(d.mood5) ? 'ölçülebilir kadar ayrılmadı.' : gapWord(d.mood5.gap / 100) + '.')); no = either(is ? 'Of 100 people who go on like this, ' + of100(is.pair[5]) + ' live with somebody within five years anyway.' : 'No number says to hurry.', is ? 'Böyle devam eden 100 kişiden ' + of100(is.pair[5]) + ' beş yıl içinde zaten biriyle yaşıyor.' : 'Acele ettiren bir rakam yok.'); first = l.state.with ? either('On the days you are with ' + l.state.with.name + ' your mood is ' + one(Math.abs(l.state.with.lift)) + ' points ' + (l.state.with.lift > 0 ? 'higher.' : 'lower. Do not decide before you talk about it.'), cap(l.state.with.name) + ' ile olduğun günler keyfin ' + one(Math.abs(l.state.with.lift)) + ' puan ' + (l.state.with.lift > 0 ? 'yukarıda.' : 'aşağıda. Bunu konuşmadan karar verme.')) : either('Spend a few weeks in the same home first.', 'Önce birkaç haftayı aynı evde geçirin.');
    } else {
      const jam = /hackat|hackaton|ideathon|datathon/i.test(last.quote), told = !!(l.self.hours || l.self.weeks), c0 = { ...CONTEST, hours: l.self.hours ?? (jam ? 24 : CONTEST.hours), weeks: l.self.weeks ?? (jam ? 1 : CONTEST.weeks) }, hours = c0.hours * c0.weeks, meets = Math.round(hours / 3); head = either(hours + ' hours, or ' + meets + ' evenings with somebody', hours + ' saat ya da ' + meets + ' buluşma'); yes = either('With ' + c0.prizes + ' prizes for ' + c0.teams + ' teams, an average team’s chance is ' + pc(prize(c0)) + '.' + (told ? '' : jam ? ' I counted the time as one weekend.' : ' I counted the time as ' + c0.weeks + ' weeks at ' + c0.hours + ' hours a week.') + ((l.state.lift ?? 0) > 0.05 && near.length && hours > 40 ? ' In that time you see less of the people close to you, and on the days you are with somebody your mood is ' + one(l.state.lift!) + ' points higher.' : ''), c0.teams + ' takıma ' + c0.prizes + ' ödül olsa ortalama bir takımın şansı ' + pc(prize(c0)) + '.' + (told ? '' : jam ? ' Süreyi bir hafta sonu saydım.' : ' Süreyi haftada ' + c0.hours + ' saatten ' + c0.weeks + ' hafta saydım.') + ((l.state.lift ?? 0) > 0.05 && near.length && hours > 40 ? ' Bu sürede yakınlarınla daha az görüşürsün; birileriyle olduğun günler keyfin ' + one(l.state.lift!) + ' puan yukarıda.' : '')); no = either('The same hours make ' + meets + ' evenings' + (near[0] ? ', with ' + near[0].name + ' for one' : '') + '.', 'Aynı saatler ' + meets + ' buluşma eder' + (near[0] ? ', mesela ' + wit(near[0].name) : '') + '.'); first = either('Enter with ' + (near[0]?.name ?? 'a friend') + '. Then the hours count for both.', near[0] ? cap(wit(near[0].name)) + ' gir. Saatler iki tarafa da yazılır.' : 'Bir arkadaşınla gir. Saatler iki tarafa da yazılır.');
    }
    cards.push({ ...c, head: head + '.', if: yes, not: no, first });
  }
  const missing = [l.self.born ? '' : either('your age', 'yaşın'), l.self.field ? '' : either('what you study', 'okuduğun alan')].filter(Boolean);
  return { state: l.state, hint: l.hint, quiet: l.quiet, undone: l.undone, self: l.self, past: l.past, missing, cards, sums, lives: sums.reduce((s, x) => s + x.lives, 0), stay: is && { sum: is, line: either('Five years on, in the middle life, your income is ' + times(is.pay[5][1]) + ' today’s.' + (l.self.home ? '' : ' In ' + of100(is.pair[5]) + ' of 100 lives you live with somebody.'), 'Beş yıl sonra ortadaki hayatta kazancın bugünkünün ' + times(is.pay[5][1]) + '.' + (l.self.home ? '' : ' 100 hayattan ' + of100(is.pair[5]) + ' biriyle yaşıyor.')) } };
}
const cap = (s: string) => s[0].toLocaleUpperCase(locale()) + s.slice(1);
