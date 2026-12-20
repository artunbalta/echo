// Turns the YAML scenes into one typed module the server can import. Run by `npm run scenes`.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { paramOf } from '../packages/model/src/traits.ts';
const here = dirname(fileURLToPath(import.meta.url));
/** Straight quotes are easier to type; the page gets proper ones. */
const quotes = (v) =>
  typeof v === 'string'
    ? v.replace(/(?<=[\p{L}\d])'|'(?=\d\ds)/gu, '’')
    : Array.isArray(v)
      ? v.map(quotes)
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, quotes(x)]))
        : v;
const order = (f) => Number(/^p(\d+)/.exec(f)?.[1] ?? 99);
/** `stranger share rest-`: half a step along each, and the other way for a minus. */
const reasons = parse(readFileSync(join(here, 'reasons.yaml'), 'utf8'));
const held = (id, o) => {
  const said = reasons[id]?.[o];
  if (!said) throw new Error(`${id} ${o}: nothing in scenes/reasons.yaml speaks for it`);
  const all = said.split(/\s+/).map((w) => (w.endsWith('-') ? [w.slice(0, -1), -0.5] : [w, 0.5]));
  return {
    reasons: Object.fromEntries(all.filter(([w]) => !paramOf.has(w))),
    evidence: Object.fromEntries(all.filter(([w]) => paramOf.has(w)).map(([w, v]) => [paramOf.get(w), v])),
  };
};
const twists = parse(readFileSync(join(here, 'twists.yaml'), 'utf8'));
const turns = (id) => {
  const list = twists.of[id]?.split(/\s+/);
  const odd = list?.find((x) => !twists.says[x]);
  if (odd) throw new Error(`${id}: no such twist as ${odd}`);
  return list && { twists: list };
};
const all = readdirSync(here)
  .filter((f) => f.endsWith('.yaml') && f !== 'reasons.yaml' && f !== 'twists.yaml')
  .sort((a, b) => order(a) - order(b) || a.localeCompare(b))
  .flatMap((f) => {
    const y = parse(readFileSync(join(here, f), 'utf8'));
    return y.scenes.map((s) => ({
      family: y.family,
      parameter: y.parameter,
      ...(y.deck && { deck: y.deck }),
      ...quotes(s),
      ...turns(s.id),
      options: quotes(s.options).map((o) => {
        const h = held(s.id, o.id);
        return { ...o, evidence: { ...h.evidence, ...o.evidence }, reasons: h.reasons };
      }),
    }));
  });
const left = [...Object.keys(reasons), ...Object.keys(twists.of)].filter(
  (id) => !all.some((s) => s.id === id),
);
if (left.length) throw new Error(`said about scenes that are not there: ${left.join(', ')}`);
writeFileSync(
  join(here, '../packages/game/src/scenes.gen.ts'),
  `// Made by scenes/build.mjs from scenes/*.yaml. Do not edit by hand.\nimport type { Scene, Twist } from './types.ts';\nexport const SCENES: Scene[] = ${JSON.stringify(all)};\nexport const TWISTS: Record<string, Twist> = ${JSON.stringify(quotes(twists.says))};\n`,
);
console.log(`${all.length} scenes in ${new Set(all.map((s) => s.family)).size} families`);
