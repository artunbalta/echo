/** The film and its verdict, for the page (`/dashboard/life`). Nothing hidden goes out but the count. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { plain } from '../../apps/web/src/app/(village)/dashboard/life.ts';
const [, , herFile, crowdFile, moreFile, tallyFile, dir] = process.argv, tally = JSON.parse(readFileSync(tallyFile, 'utf8')), more = JSON.parse(readFileSync(moreFile, 'utf8')) as { years: { gain: number; best: number }[] }, f = JSON.parse(readFileSync(herFile, 'utf8')), c = JSON.parse(readFileSync(crowdFile, 'utf8'));
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length), fr = f.frames as { d: number; o?: { fit: number; bad?: string; did: number }; h?: { open: number; did: number }; q?: { ok: number } }[], given = fr.filter((x) => x.o);
mkdirSync(dir, { recursive: true });
const { hidden, slips, know, ...film } = f; for (const x of film.frames) { delete x.k; delete x.j; }
/** One spelling for the screen: "istanbul" is İstanbul, "hisar enerji" is Hisar Enerji, "Pervaz kafesi" is Pervaz kafe. What was remembered is not touched. */
const title = (x: string) => x.split(' ').map((w) => w[0].toLocaleUpperCase('tr-TR') + w.slice(1)).join(' '), names = new Map<string, string>();
const one = (raw?: string) => { if (!raw) return raw; const k = plain(raw).replace(/ firmasi$/, '').replace(/(kafe|kahve)si$/, '$1'), had = names.get(k) ?? [...names].find(([x]) => k.startsWith(x + ' ') || x.startsWith(k + ' '))?.[1]; if (had) return had; const said = raw.replace(/['’].*$/, '').replace(/ firması$/, '').trim(), v = said === said.toLocaleLowerCase('tr-TR') || /^Istanbul$/.test(said) ? title(said.replace(/^I/, 'i')) : said; names.set(k, v); return v; };
/** And of every person: "yasemin" and "Irem" are Yasemin and İrem, as they were first written. */
const people = new Map<string, string>(); for (const x of f.frames) for (const p of x.w?.p ?? []) if (!people.has(plain(p[0]))) people.set(plain(p[0]), p[0]);
const name = (raw: string) => people.get(plain(raw)) ?? raw;
type Row = { n: { yer?: string; ne: string; kim: string }[]; a: [string, string[], string][]; w?: { c: string; p: [string, string, string, string][]; y: [string, string, number][] } };
know.city = one(know.city); for (const p of know.people) p.city = one(p.city); for (const p of know.places) p.name = one(p.name);
for (const x of film.frames as Row[]) { for (const n of x.n) { n.yer = one(n.yer); n.kim = name(n.kim); } for (const e of x.a) { e[1] = e[1].map(name); e[2] = one(e[2]) ?? ''; } if (x.w) { x.w.c = one(x.w.c)!; for (const p of x.w.p) p[3] = one(p[3]) ?? ''; for (const y of x.w.y) y[0] = one(y[0])!; x.w.y = x.w.y.filter((y) => plain(y[0]) !== 'etkinlik'); } }
writeFileSync(dir + '/kerem.json', JSON.stringify({ ...film, know }));
writeFileSync(dir + '/sonuc.json', JSON.stringify({
  crowd: { lives: c.lives, quarters: c.quarters, wrong5: Object.fromEntries(['ilkgun', 'sonay', 'hafiza'].map((k) => [k, c.wrong[k][4].m])), first60: c.first60.hafiza.m, best: Math.max(...c.quarters.hafiza.slice(1, 4)), year5: c.fits.hafiza[4].m, lift: c.mood.lift, short: mean(more.years.map((y) => y.best)) / mean(more.years.map((y) => y.gain)) },
  learns: { quarters: Object.fromEntries(Object.entries(tally.guess as Record<string, { quarters: number[] }>).map(([k, v]) => [k, v.quarters])), first: tally.guess.hafiza.first30.m, years: Object.fromEntries(Object.entries(tally.guess as Record<string, { years: { m: number }[] }>).map(([k, v]) => [k, v.years.map((y) => y.m)])), better: tally.better, asks: tally.questions.year, apt: tally.questions.apt, city: [tally.quiet.city, tally.asks.city] },
  him: { visits: fr.length, fits: [0, 1, 2, 3, 4].map((y) => mean(given.filter((x) => Math.floor(x.d / 365.25) === y).map((x) => x.o!.fit))), wrong: mean(given.map((x) => Number(!!x.o!.bad))), did: mean(given.map((x) => x.o!.did)), with: f.mood?.all[0] ?? 0, without: f.mood?.all[1] ?? 0, asked: [fr.filter((x) => x.q).length, fr.filter((x) => x.q?.ok).length], people: [f.world?.right ?? 0, (f.world?.said ?? 0) + (f.world?.missing ?? 0)], reminders: [fr.filter((x) => x.h).length, fr.filter((x) => x.h?.open).length] },
}));
