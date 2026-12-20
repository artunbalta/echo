/**
 * Fills the blanks of the paper from what was measured, and from nothing else.
 *
 *   node docs/paper/fill.mjs                 writes PAPER.md, or refuses and says which numbers are missing
 *   node docs/paper/fill.mjs --with-gaps     writes it with the missing ones still in [[brackets]], and says so on top
 *   node docs/paper/fill.mjs --check         writes nothing: only says what is missing or was typed by hand
 *
 * A blank is [[where.the.number.is]] in numbers.json, with how to write it after a colon: [[sim.t3.ofTen:.1]] one digit
 * after the point, :+.3 with its sign, :% and :%.1 as a share of a hundred, :, with commas in the thousands, :p as a
 * small chance.
 *
 * NO NUMBER BY HAND. Between <!-- measured --> and <!-- /measured --> every digit must come out of a blank; the names of
 * tests, tables, figures and sections may have theirs. One typed there is refused, like one that is missing.
 *
 * PEOPLE ARE NOT INVENTED PEOPLE. What belongs to real people is under `human`, and comes only from human.json: what the
 * table at /ten saved, or `friends.ts --who people --out docs/paper/human.json` wrote, with the days not handed round and
 * enough people.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const read = (f) => JSON.parse(readFileSync(join(HERE, f), 'utf8'));

/** A number as the paper writes it, or why it cannot. */
export function write(value, how = '') {
  if (typeof value === 'string' && !how) return value;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('not a number');
  const m = /^(\+?)(%?)(,?)(?:\.(\d))?$/.exec(how);
  if (how === 'p') return value < 0.0001 ? 'less than 0.0001' : String(Number(value.toPrecision(2)));
  if (!m) throw new Error(`no such way to write a number: ${how}`);
  const [, plus, share, commas, digits] = m;
  const v = share ? 100 * value : value;
  const d = digits != null ? Number(digits) : share ? 0 : null;
  let s = d == null ? String(Math.abs(v)) : Math.abs(v).toFixed(d);
  if (commas) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const zero = Number(s.replace(/,/g, '')) === 0;
  return `${v < 0 && !zero ? '−' : plus && !zero ? '+' : ''}${s}${share ? ' %' : ''}`;
}

const at = (all, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), all);
const NAMES = /\b(?:T(?:10|[1-9])|S[01]|H[1-9])\b|\b(?:Table|Figure|Section|section|Equation) \d+(?:\.\d+)*/g;

/** The text with its blanks filled; what is missing; what was typed by hand where only measured numbers may stand. */
export function fill(text, numbers) {
  const missing = new Set(), typed = [];
  for (const [, part] of text.matchAll(/<!-- measured -->([\s\S]*?)<!-- \/measured -->/g))
    for (const line of part.split('\n')) if (/\d/.test(line.replace(/\[\[[^\]]*\]\]/g, '').replace(/^#+ [\d.]+ /, '').replace(/\]\(figures\/\d\.png\)/g, '').replace(NAMES, ''))) typed.push(line.trim().slice(0, 140));
  const out = text.replace(/\[\[([^\]:]+)(?::([^\]]*))?\]\]/g, (blank, path, how) => {
    const v = at(numbers, path.trim());
    if (v == null) return missing.add(path.trim()), blank;
    try {
      return write(v, how?.trim());
    } catch (e) {
      return missing.add(`${path.trim()} (${e.message})`), blank;
    }
  });
  return { out, missing: [...missing], typed };
}

/**
 * Whether a file may speak for people, as the plan has it (ANALYSIS-PLAN.md, 2, 5 and 6): why not, or what has to be told
 * beside its numbers. A test that still names three of ten when nobody has their own day has no result.
 */
export function ofPeople(h) {
  const why =
    h.who !== 'people' ? 'does not say that people played (the box on the table, or friends.ts --who people)'
    : h.shuffled ? 'is the control, with the days handed round'
    : !h.enough ? 'is of too few people or minutes'
    : h.control?.filter((v) => v >= 3).length >= 2 ? `leaks: with the days handed round it was right ${h.control.join(', ')} times`
    : '';
  return { why, tell: why ? [] : [...(h.control ? [] : ['the control has not been run']), ...(h.looked > 1 ? [`counted ${h.looked} times`] : []), ...(h.builds > 1 ? [`played in ${h.builds} builds of the village`] : []), ...(h.hands?.mouse && h.hands?.pad ? [`${h.hands.mouse} with a mouse and ${h.hands.pad} with a touchpad`] : [])] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const numbers = read('numbers.json');
  delete numbers.human;
  if (existsSync(join(HERE, 'human.json'))) {
    const h = read('human.json'), { why, tell } = ofPeople(h);
    if (why) console.error(`human.json ${why}: left out`);
    else numbers.human = h;
    for (const t of tell) console.error(`human.json: ${t}. The plan wants that told beside the numbers.`);
  }
  const { out, missing, typed } = fill(readFileSync(join(HERE, 'DRAFT.md'), 'utf8'), numbers);
  if (typed.length) console.error(`Typed by hand among the measured ones:\n  ${typed.join('\n  ')}`);
  if (missing.length) console.error(`No number for ${missing.length} blanks:\n  ${missing.join('\n  ')}`);
  const gaps = process.argv.includes('--with-gaps');
  if (process.argv.includes('--check')) process.exit(missing.length || typed.length ? 1 : 0);
  if (typed.length || (missing.length && !gaps)) {
    console.error('Nothing was written.');
    process.exit(1);
  }
  const note = missing.length ? `> ${missing.length} numbers are not measured yet. Where one belongs, its name stands in double brackets.\n\n` : '';
  writeFileSync(join(HERE, 'PAPER.md'), `<!-- made by docs/paper/fill.mjs from DRAFT.md and numbers.json; change those -->\n\n${note}${out}`);
  console.log(`docs/paper/PAPER.md written${missing.length ? `, ${missing.length} gaps` : ''}`);
}
