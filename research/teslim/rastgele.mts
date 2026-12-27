/** Made-up plans of every shape, with what our own program says of each. `node --import tsx ../../research/teslim/rastgele.mts <how many> <out folder>` from apps/web. */
import { writeFileSync } from 'node:fs';
import { end, plus, run, type Hand, type Job, type Plan, type Shut } from '../../apps/web/src/lib/desk/teslim';
const n = Number(process.argv[2] ?? 2000), out = process.argv[3]; let s = Number(process.argv[4] ?? 20261227); const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), may = (p: number) => r() < p, pick = <T,>(a: T[]) => a[int(0, a.length - 1)];
const plans: Plan[] = [], said: unknown[] = [];
for (let k = 0; k < n; k++) {
  const start = plus('2027-01-11', int(0, 6)), day = () => plus(start, int(0, 24)), deals = ['x', 'y', 'z'].slice(0, int(1, 3)), hands: Hand[] = [];
  if (may(0.35)) hands.push({ id: 'T', min: int(4, 20) * 30 });
  for (let i = 0; i < int(1, 4); i++) {
    const shut: Shut[] = []; for (let j = 0; j < (may(0.5) ? int(1, 4) : 0); j++) { const d = day(), a = int(16, 32) * 30; shut.push(may(0.3) ? { day: d, ...(may(0.5) ? { to: plus(d, int(1, 5)) } : {}) } : may(0.7) ? { day: d, from: a, till: a + int(1, 8) * 30, ...(may(0.2) ? { to: plus(d, int(1, 3)) } : {}) } : { day: d, min: int(1, 10) * 30 }); }
    hands.push({ id: 'h' + i, min: int(1, 16) * 30 + (may(0.1) ? int(1, 29) : 0), ...(may(0.4) ? { open: [int(16, 22) * 30, int(26, 38) * 30] as [number, number] } : {}), ...(may(0.15) ? { off: [int(1, 5)] } : {}), ...(shut.length ? { shut } : {}), ...(may(0.2) ? { share: { [pick(deals)]: int(1, 8) * 30 } } : {}), ...(hands[0]?.id === 'T' && may(0.6) ? { in: 'T' } : {}) });
  }
  const jobs: Job[] = [], ids = hands.map((h) => h.id);
  for (let i = 0; i < int(1, 9); i++) {
    const two = ids.length > 1 && may(0.12), wait = !two && may(0.1), a = pick(ids), b = pick(ids.filter((x) => x !== a)), after = jobs.filter(() => may(0.3)).map((j) => j.id);
    jobs.push({ id: pick(['a', 'm', 'z']) + i, deal: pick(deals), hands: wait ? [] : two ? [a, b] : [a], min: wait ? 0 : may(0.05) ? 0 : two ? int(1, 4) * 30 : int(1, 40) * 30 + (may(0.1) ? int(1, 29) : 0), ...(wait ? { wait: int(1, 4) } : {}), ...(after.length ? { after } : {}), ...(!two && !wait && may(0.15) ? { whole: true } : {}), ...(may(0.2) ? { rank: int(1, 6) } : {}), ...(may(0.5) ? { due: day() } : {}), ...(may(0.5) ? { at: int(0, 5) } : {}), ...(may(0.2) ? { from: day() } : {}), ...(may(0.06) ? { off: true } : {}) });
  }
  const p: Plan = { start, hands, jobs, ...(may(0.3) ? { holidays: [day(), day()] } : {}) }, got = run(p); plans.push(p);
  said.push({ deals: Object.fromEntries(deals.map((d) => [d, end(p, got, d).n ?? null])), jobs: Object.fromEntries(Object.entries(got.jobs).map(([id, j]) => [id, j.to ?? null])), used: Object.fromEntries(ids.map((h) => [h, got.used.filter((u) => u.hand === h).map((u) => [u.n, u.job, u.min]).sort((a, b) => (a[0] as number) - (b[0] as number) || ((a[1] as string) < (b[1] as string) ? -1 : 1))])) });
}
writeFileSync(out + '/planlar.json', JSON.stringify(plans)); writeFileSync(out + '/bizim.json', JSON.stringify(said)); console.log(n + ' plans');
