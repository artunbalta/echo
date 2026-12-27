/** Who and what there is in a badly transcribed telling, and what ties them (C147). `npx tsx research/past/messy.mts <practice|held|long-practice|long-held> <socket or port> [-v]` with a llama-server listening there. */
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { gist } from '../../apps/web/src/app/(village)/dashboard/gist.ts';
import { among } from '../../apps/web/src/app/(village)/dashboard/journal.ts';
import { apart, pairs } from '../../apps/web/src/app/(village)/dashboard/past.ts';
import { flat, readThings, readTies, type Understood } from '../../apps/web/src/app/api/dashboard/mind.ts';
type Story = { id: string; text: string; truth: { nodes: Record<string, [string, string]>; ties: [string, string][]; also?: [string, string][]; never: string[]; ignore?: string[] } };
export const messy = JSON.parse(readFileSync(new URL('./messy.json', import.meta.url), 'utf8')) as { practice: Story[]; held: Story[] };
/** Long ones, as somebody really talks (C148): `long-practice` and `long-held`. */
export const long = (half: string) => (JSON.parse(readFileSync(new URL(`./${half}.json`, import.meta.url), 'utf8')) as { stories: Story[] }).stories;
export function mark(s: Story, u: Understood) {
  const T = Object.entries(s.truth.nodes), who = new Map<string, string>(), found = new Map<string, number>(), sorts: string[] = [], extra: string[] = [];
  // The most telling name first, so that "Oğuz Emre" is not taken by "Oğuz".
  for (const t of u.things) { const n = flat(t.name), hit = T.filter(([, [, r]]) => new RegExp('(^| )(' + r + ')').test(n)).sort((a, b) => Number(new RegExp('^(' + b[1][1] + ')').test(n)) - Number(new RegExp('^(' + a[1][1] + ')').test(n)) || b[1][1].length - a[1][1].length)[0] ?? T.find(([, [sort, r]]) => sort === t.sort && r.split('|').some((x) => x.startsWith(n + ' ') && !T.some(([m]) => flat(m) === n)) && t.sort === 'kisi'); if (!hit) { if (!s.truth.ignore?.includes(n)) extra.push(t.name); continue; } who.set(t.name, hit[0]); found.set(hit[0], (found.get(hit[0]) ?? 0) + 1); if (hit[1][0] !== t.sort) sorts.push(t.name + ':' + t.sort); }
  const key = (a: string, b: string) => [a, b].sort().join(' — '), want = new Set(s.truth.ties.map(([a, b]) => key(a, b))), fine = new Set((s.truth.also ?? []).map(([a, b]) => key(a, b))), got = new Map(u.ties.map((t) => [key(t.a === 'ben' ? 'ben' : who.get(t.a) ?? '?' + t.a, t.b === 'ben' ? 'ben' : who.get(t.b) ?? '?' + t.b), t]));
  return { nodes: found.size, allNodes: T.length, twice: [...found].filter(([, n]) => n > 1).map(([n]) => n), missing: T.map(([n]) => n).filter((n) => !found.has(n)), never: u.things.map((t) => flat(t.name)).filter((n) => s.truth.never.includes(n)), extra, sorts, ties: [...want].filter((k) => got.has(k)).length, allTies: want.size, untied: [...want].filter((k) => !got.has(k)), more: [...got].filter(([k]) => !want.has(k) && !fine.has(k)).filter(([k]) => !k.split(' — ').some((n) => n[0] === '?' && s.truth.ignore?.includes(flat(n.slice(1))))).map(([k, t]) => k + ' (' + t.how + ')') };
}
/** What the reading took so far: tokens read afresh, read again from what was kept, and written. */
export const spent = { asks: 0, fresh: 0, kept: 0, wrote: 0 };
export const over = (at: string, extra: object = {}) => (system: string, turns: string[], tokens: number) => new Promise<string>((ok, no) => {
  const body = JSON.stringify({ messages: [{ role: 'system', content: system }, ...turns.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }))], temperature: 0, seed: 7, max_tokens: tokens, chat_template_kwargs: { enable_thinking: false }, ...extra });
  const r = request({ ...(/^\d+$/.test(at) ? { host: '127.0.0.1', port: +at } : { socketPath: at }), path: '/v1/chat/completions', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, (res) => { let s = ''; res.on('data', (d) => (s += d)); res.on('end', () => { try { const j = JSON.parse(s), kept = j.timings?.cache_n ?? j.usage?.prompt_tokens_details?.cached_tokens ?? 0; spent.asks++; spent.kept += kept; spent.fresh += (j.usage?.prompt_tokens ?? 0) - kept; spent.wrote += j.usage?.completion_tokens ?? 0; ok(j.choices[0].message.content); } catch { no(Error(s.slice(0, 400))); } }); }); r.on('error', no); r.end(body);
});
if (process.argv[1]?.endsWith('messy.mts')) {
  const [, , half = 'practice', at = '3399', v] = process.argv, sum = [0, 0, 0, 0, 0, 0];
  for (const s of half.startsWith('long') ? long(half) : messy[half as 'practice' | 'held']) { const t0 = Date.now(), two = pairs(s.text).filter((x) => apart(s.text, x)), things = await readThings(s.text, [], pairs(s.text), two, over(at)), u = { things, ties: await readTies(s.text, things, two, over(at)) }; u.ties.push(...among(u, gist(s.text, 2026)).filter((t) => !u.ties.some((x) => (x.a === t.a && x.b === t.b) || (x.a === t.b && x.b === t.a)))); const m = mark(s, u); sum[0] += m.nodes; sum[1] += m.allNodes; sum[2] += m.ties; sum[3] += m.allTies; sum[4] += m.never.length + m.twice.length; sum[5] += m.more.length; console.log(`${s.id} ${((Date.now() - t0) / 1000).toFixed(0)}s things ${m.nodes}/${m.allNodes} ties ${m.ties}/${m.allTies} | missing ${m.missing} | twice ${m.twice} | wrong ${m.never} | extra ${m.extra} | sort ${m.sorts} | untied ${m.untied.join('; ')} | more ${m.more.join('; ')}`); if (v) console.log(JSON.stringify(u, null, 1)); }
  console.log(`${half}: things ${sum[0]}/${sum[1]}, ties ${sum[2]}/${sum[3]}, wrong or double ${sum[4]}, ties beyond the key ${sum[5]}, ${JSON.stringify(spent)}`);
}
