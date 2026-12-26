/** The written life: seed 1, once. Every word by the model on this computer, every reading from those words. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Life, DAYS, dateOf, PEOPLE_IN_GENERAL } from './hidden.mts';
import { play, world, knows, facts, introOf, type Visit } from './play.mts';
import { write, writeIntro, readDayGemma, readIntro } from './voices.mts';
import { ACTS, plain, type Memory } from '../../apps/web/src/app/(village)/dashboard/life.ts';

const seed = Number(process.argv[2] ?? 1), until = Number(process.argv[3] ?? DAYS), out = process.argv[4]!;
const l = new Life(seed, 'Kerem'), trade = 'makine mühendisi', know = introOf(l);
const ROLE: Record<string, string> = { anne: 'annen', baba: 'baban', kardes: 'kardeşin', arkadas: 'arkadaşın', sevgili: 'sevgilin', is: 'iş arkadaşın' };
const lines = [
  `adın ${l.name}, ${l.age} yaşındasın, ${l.city} şehrinde yaşıyorsun`,
  `${l.city === 'Ankara' ? 'Ankara' : 'Eskişehir'} şehrinde makine mühendisliği okudun, ${l.age - 23 > 0 ? l.age - 23 + ' yıl önce' : 'geçen yaz'} mezun oldun`,
  `${l.firm} adlı firmada makine mühendisi olarak çalışıyorsun, birkaç aydır oradasın`,
  `evin: ${l.places.find((p) => p.kind === 'ev')!.name}`,
  ...l.people.map((p) => (p.role === 'anne' || p.role === 'baba' ? `${ROLE[p.role]} ${p.city} şehrinde yaşıyor` : `${ROLE[p.role]}: ${p.name}${p.role === 'arkadas' ? ' (' + p.via + ' arkadaşı)' : ''}${p.city !== l.city ? ', ' + p.city + ' şehrinde yaşıyor' : ''}`)),
  ...l.places.filter((p) => !['ev', 'is'].includes(p.kind)).map((p) => `sık gittiğin ${{ kafe: 'kafe', park: 'park', havuz: 'havuz', salon: 'spor salonu' }[p.kind as string]}: ${p.name}`),
  `sevdiğin şeyler: ${know.acts.map((a) => ACTS[a]).join(', ')}`,
  'bu uygulamaya hayatını düzene sokmak, kendini daha iyi anlamak için başladın',
];
const intro = await writeIntro(l, lines, l.age, trade), read = await readIntro(intro, l.name);
console.log(intro, '\n', JSON.stringify(read), '\n want', JSON.stringify(know));
type Snap = { p: [string, string, string, string][]; y: [string, string, number][]; c: string };
const frames: object[] = []; let last = '', truth = 0; const slips: Record<string, [number, number, number]> = {}, t0 = Date.now();
const mark = (key: string, want: string[], got: string[]) => { const m = slips[key] ??= [0, 0, 0], left = [...got]; for (const w of want) { m[0]++; const i = left.indexOf(w); if (i >= 0) { m[1]++; left.splice(i, 1); } } m[2] += left.length; };
const snap = (m: Memory): Snap => ({ c: m.city, p: [...m.people.values()].map((p) => [p.name, p.role, p.state === 'gitti' ? p.why ?? 'gitti' : p.state, p.city]), y: [...m.places.values()].map((s) => [s.name, s.kind, s.shut ? 1 : 0]) });
const save = (done: boolean, extra = {}) => { if (!out) return; mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify({ seed, name: l.name, age: l.age, start: dateOf(0), done, intro, know: read, looks: Object.fromEntries(l.people.map((p) => [p.name, [p.sex, p.age, p.role]])), frames, ...extra })); };
const { visits, memory } = await play(l, { until, intro: read, ask: true, guess: true, read: readDayGemma, tell: async (life, said, mood, days) => {
  const text = await write(life, said, mood, days, life.age + Math.floor(life.day / 365.25), trade), reading = await readDayGemma(text), want = facts(said, mood);
  mark('iş', want.acts.map((e) => e.a), reading.acts.map((e) => e.a)); mark('kimle', want.acts.flatMap((e) => e.who.map((w) => e.a + plain(w))), reading.acts.flatMap((e) => e.who.map((w) => e.a + plain(w))));
  mark('haber', [...new Set(want.news.map((n) => n.ne))], [...new Set(reading.news.map((n) => n.ne))]); mark('teklif', want.topics.map((t) => t.topic + t.state), reading.topics.map((t) => t.topic + t.state));
  return { text, reading };
}, onVisit: (v: Visit, life, m) => {
  const s = JSON.stringify(snap(m)), j = v.judged.hafiza;
  frames.push({ d: v.day, t: v.text, m: v.mood, a: v.reading.acts.map((e) => [e.a, e.who, e.place ?? '']), n: v.reading.news, o: v.advice && { k: v.advice.kind, a: v.advice.act, w: v.advice.who, l: v.advice.line, y: v.advice.why, fit: Number(!j.wrong && j.take >= 0.4 && j.gain >= 0.25), bad: j.wrong, did: Number(v.does) },
    h: v.reminder ? { l: v.reminder.line, y: v.reminder.why, did: Number(v.reminded!.does), open: Number(!v.reminded!.wrong) } : undefined, q: v.question && { l: v.question.line, y: v.question.why, a: v.asked!.text && v.asked!.reply ? v.asked!.text : undefined, ok: Number(v.asked!.apt) }, g: v.guess && [v.guess.hafiza.top, v.guess.hafiza.right, v.guess.hafiza.of, v.guess.ilkgun.right],
    j: Object.fromEntries(Object.entries(v.judged).map(([k, x]) => [k, [+x.take.toFixed(2), +x.gain.toFixed(2), x.wrong ? 1 : 0]])), w: s === last ? undefined : JSON.parse(s), k: frames.length % 10 === 0 ? knows(life, m) : undefined });
  last = s; if (frames.length % 20 === 0) { save(false); console.log(dateOf(v.day), frames.length, ((Date.now() - t0) / 1000 / frames.length).toFixed(1) + 's', JSON.stringify(world(life, m)), JSON.stringify(slips)); }
} });
const bare = new Life(seed, 'Kerem'); for (let d = 0; d < until; d++) bare.step();
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length, by = (x: number[]) => [0, 1, 2, 3, 4].map((y) => +mean(x.slice(Math.floor(y * 365.25), Math.floor((y + 1) * 365.25))).toFixed(3));
save(true, { slips, world: world(l, memory), mood: { with: by(l.moods), without: by(bare.moods), all: [mean(l.moods), mean(bare.moods)] }, changes: l.changes, hidden: { effect: l.effect, general: Object.fromEntries(Object.entries(PEOPLE_IN_GENERAL).map(([k, v]) => [k, v.mean])), people: l.people.map((p) => [p.name, p.role, +p.effect.toFixed(2), p.from, p.to === Infinity ? null : p.to, p.gone]) } });
console.log('done', visits.length, JSON.stringify(world(l, memory)), 'moods', mean(l.moods).toFixed(2), mean(bare.moods).toFixed(2));
