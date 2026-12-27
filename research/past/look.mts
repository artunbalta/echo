/** One telling of the long exam, with what the reader wrote line by line: `npx tsx research/past/look.mts <long-practice> <id> <port>`. Never used on the held half. */
import { gist } from '../../apps/web/src/app/(village)/dashboard/gist.ts';
import { among } from '../../apps/web/src/app/(village)/dashboard/journal.ts';
import { apart, pairs } from '../../apps/web/src/app/(village)/dashboard/past.ts';
import { readThings, readTies } from '../../apps/web/src/app/api/dashboard/mind.ts';
import { long, mark, over, spent } from './messy.mts';
const [, , half, id, at = '3398'] = process.argv; if (/held/.test(half)) throw Error('the held half is only counted');
const s = long(half).find((x) => x.id === id)!, base = over(at), t0 = Date.now(), ask = async (a: string, b: string[], n: number) => { const r = await base(a, b, n); console.log('---', b.at(-1)!.split('\n').at(-1)!.slice(0, 700), '\n' + r); return r; };
const two = pairs(s.text).filter((x) => apart(s.text, x)), things = await readThings(s.text, [], pairs(s.text), two, ask), u = { things, ties: await readTies(s.text, things, two, ask) }; u.ties.push(...among(u, gist(s.text, 2026)).filter((t) => !u.ties.some((x) => (x.a === t.a && x.b === t.b) || (x.a === t.b && x.b === t.a))));
const m = mark(s, u); console.log(JSON.stringify({ ...m, seconds: Math.round((Date.now() - t0) / 1000), spent }, null, 1));
