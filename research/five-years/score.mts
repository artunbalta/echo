/** The count: a hundred lives, one line a claim of PLAN.md. Written before the files were opened. */
import { readFileSync, writeFileSync } from 'node:fs';
import { agree } from './play.mts';
const files = process.argv.slice(3), lives = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))) as { seed: number; rows: number[][]; known: Record<string, { things: [number, number][]; people: [number, number][] }>; world: { right: number; said: number; missing: number; invented: number; city: boolean }; moods: number[][]; kinds: Record<string, number> }[];
const K = ['genel', 'ilkgun', 'sonay', 'hafiza', 'tavan'], fit = (r: number[], k: number) => Number(!r[3 + 3 * k] && r[1 + 3 * k] >= 0.4 && r[2 + 3 * k] >= 0.25), bad = (r: number[], k: number) => r[3 + 3 * k];
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
/** Lives are the sample, not visits: each life first gets its own share. */
const across = (from: number, to: number, f: (r: number[]) => number) => { const v = lives.map((l) => mean(l.rows.filter((r) => r[0] >= from && r[0] < to).map(f))), m = mean(v), se = Math.sqrt(mean(v.map((x) => (x - m) ** 2)) / (v.length - 1)); return { m: +m.toFixed(3), lo: +(m - 1.96 * se).toFixed(3), hi: +(m + 1.96 * se).toFixed(3) }; };
const Y = 365.25, YEARS = [0, 1, 2, 3, 4], out: Record<string, unknown> = { lives: lives.length, visits: mean(lives.map((l) => l.rows.length)) };
out.fits = Object.fromEntries(K.map((k, i) => [k, YEARS.map((y) => across(y * Y, (y + 1) * Y, (r) => fit(r, i)))]));
out.wrong = Object.fromEntries(K.map((k, i) => [k, YEARS.map((y) => across(y * Y, (y + 1) * Y, (r) => bad(r, i)))]));
out.after60 = Object.fromEntries(K.map((k, i) => [k, across(60, 1827, (r) => fit(r, i))])); out.first60 = Object.fromEntries(K.map((k, i) => [k, across(0, 60, (r) => fit(r, i))]));
out.quarters = Object.fromEntries(K.map((k, i) => [k, Array.from({ length: 20 }, (_, q) => across((q * Y) / 4, ((q + 1) * Y) / 4, (r) => fit(r, i)).m)]));
out.knows = Object.keys(lives[0].known).map(Number).sort((a, b) => a - b).map((d) => { const all = lives.map((l) => l.known[d]).filter(Boolean); return { d, things: +agree(all.flatMap((x) => x.things)).toFixed(3), people: +agree(all.flatMap((x) => x.people)).toFixed(3) }; });
const lift = lives.map((l) => mean(l.moods[0]) - mean(l.moods[1])), lm = mean(lift), ls = Math.sqrt(mean(lift.map((x) => (x - lm) ** 2)) / (lift.length - 1));
out.mood = { lift: +lm.toFixed(3), lo: +(lm - 1.96 * ls).toFixed(3), hi: +(lm + 1.96 * ls).toFixed(3), better: lift.filter((x) => x > 0).length };
out.world = { people: +(lives.reduce((s, l) => s + l.world.right, 0) / lives.reduce((s, l) => s + l.world.said, 0)).toFixed(3), missing: lives.reduce((s, l) => s + l.world.missing, 0), invented: lives.reduce((s, l) => s + l.world.invented, 0), city: lives.filter((l) => l.world.city).length };
const rem = lives.flatMap((l) => l.rows), kinds: Record<string, number> = {}; for (const l of lives) for (const [k, v] of Object.entries(l.kinds)) kinds[k] = (kinds[k] ?? 0) + v;
out.reminders = { asked: rem.reduce((s, r) => s + r[16], 0), stillOpen: rem.reduce((s, r) => s + r[17], 0) }; out.kinds = kinds; out.did = +mean(rem.map((r) => r[18])).toFixed(3);
writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 0));
