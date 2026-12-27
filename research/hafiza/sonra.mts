/**
 * LOOKED AT AFTERWARDS, and so no proof (C162). In the locked run Graphiti was told what each question is about by the rule of words, which hears 55 in a hundred. Here
 * both are told by the same good ear. `sonra.mts <graf.json made from questions that carry that ear's answers> <the ear's answers>`
 */
import { readFileSync } from 'node:fs';
import { asked, recall, rows } from '../../apps/web/src/app/(village)/dashboard/recall.ts';
import { bank, dice, world, type Question } from './dunya.ts';

const [graf, ear] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8'))), b = bank('sakli.json'), worlds = Array.from({ length: 24 }, (_, i) => world('sakli', i, b)), by = new Map<string, { grafKonu: string[] }>(graf.rows.map((r: { id: string }) => [r.id, r]));
type Mark = { first: number; five: number; stale: number | null }; const all = worlds.map((w) => { const r = rows(w.pages), things = [...new Set(w.pages.flatMap((p) => (p.what ? [p.what] : [])))]; const mark = (q: Question, ids: string[]): Mark => ({ first: +q.truth.includes(ids[0]), five: ids.filter((x) => q.truth.includes(x)).length / Math.min(5, q.truth.length), stale: q.conflict ? +q.stale.includes(ids[0]) : null });
  return w.questions.filter((q) => q.kind !== 'yok').map((q) => [mark(q, recall(r, asked(q.text, w.people, things, w.now, { rel: ear[q.id].rel, thought: ear[q.id].thought }), q.text).hits.map((h) => h.of)), mark(q, by.get(q.id)!.grafKonu)]); });
const mean = (l: number[]) => l.reduce((s, x) => s + x, 0) / l.length, d = dice(5);
for (const k of ['first', 'five', 'stale'] as const) { const of = (ws: number[], j: number) => mean(ws.flatMap((i) => all[i].flatMap((m) => (m[j][k] === null ? [] : [m[j][k]!])))), ids = worlds.map((_, i) => i), s = Array.from({ length: 4000 }, () => { const x = ids.map(() => d.of(ids)); return of(x, 1) - of(x, 0); }).sort((a, c) => a - c); console.log(k, 'yerel', (100 * of(ids, 0)).toFixed(1), 'graphiti', (100 * of(ids, 1)).toFixed(1), 'fark', (100 * (of(ids, 1) - of(ids, 0))).toFixed(1), `[${(100 * s[100]).toFixed(1)}, ${(100 * s[3899]).toFixed(1)}]`); }
