// The analysis of the founder's sealed 30 days, written before day 1. What it tests and why is in docs/PREREGISTRATION.md.
//
//   npm run pilot -- freeze                                 the fingerprint to put in the preregistration
//   npm run pilot -- record.jsonl --from 2027-01-07         the analysis, from the file you export at /app/record
//
// Until the last day is over it shows counts and no results, so that nobody looks early by accident.
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { outcomeY, verifyExport, type ChainedEvent, type Report, type SealedPayload } from '@forenod/record';
import {
  K_START,
  bitsLost,
  posterior,
  predict,
  right,
  rng,
  type Person,
  type Posterior,
} from '@forenod/model';
import { estimateFor, type Choice } from '@forenod/game';
import { actionType } from '@forenod/taxonomy';

const DAY = 86_400_000;
const SEED = 20270107;
const DRAWS = 10_000;

/** One question that counts: the guess was sealed by the server before the answer, and the answer was a yes or a no. */
export interface Decision {
  id: string;
  at: number;
  session: string;
  y: 0 | 1;
  type: string;
  types: string[];
  novelty: 'first_in_repo' | 'seen' | 'routine';
  reversibility: 'trivial' | 'easy' | 'hard' | 'irreversible';
  streak: number;
  /** Forenod, the language model that sees only the situation, and the fixed table of rates */
  p: number;
  model: number | null;
  table: number;
}
export interface Interval {
  value: number;
  low: number;
  high: number;
}
export interface Analysis {
  from: number;
  to: number;
  over: boolean;
  check: Report;
  counts: {
    asked: number;
    used: number;
    local: number;
    practice: number;
    paused: number;
    unclear: number;
    open: number;
    unsealed: number;
    auto: number;
    withModel: number;
    modelLate: number;
    sessions: number;
    days: number;
    models: string[];
  };
  h1: null | {
    n: number;
    forenod: number;
    model: number;
    lift: Interval;
    plain: Interval;
    right: { forenod: number; model: number };
    verdict: 'supported' | 'not supported' | 'reversed';
  };
  table: null | {
    n: number;
    forenod: number;
    table: number;
    lift: Interval;
    right: { forenod: number; table: number };
  };
  h2: null | {
    n: number;
    types: number;
    game: number;
    flat: number;
    crowd: number;
    overFlat: Interval;
    overCrowd: Interval;
    verdict: 'supported' | 'not supported' | 'reversed';
  };
  h3: null | { n: number; slope: Interval; bands: { name: string; n: number; no: number }[] };
}

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Questions in one session depend on each other, so whole sessions are drawn, not single questions. */
function interval<T>(
  rows: T[],
  group: (r: T) => string,
  stat: (rows: T[]) => number,
  draws = DRAWS,
): Interval {
  const by = new Map<string, T[]>();
  for (const r of rows) {
    const k = group(r);
    by.set(k, [...(by.get(k) ?? []), r]);
  }
  const groups = [...by.values()];
  const next = rng(SEED);
  const got: number[] = [];
  for (let i = 0; i < draws; i++) {
    const pick: T[] = [];
    for (let j = 0; j < groups.length; j++) pick.push(...groups[Math.floor(next() * groups.length)]!);
    got.push(stat(pick));
  }
  got.sort((a, b) => a - b);
  return {
    value: stat(rows),
    low: got[Math.floor(draws * 0.025)]!,
    high: got[Math.ceil(draws * 0.975) - 1]!,
  };
}
const verdict = (i: Interval): 'supported' | 'not supported' | 'reversed' =>
  i.low > 0 ? 'supported' : i.high < 0 ? 'reversed' : 'not supported';

/** The stretches in which Forenod was paused: from the pause until it was lifted, or until the hour that was set for it. */
function pauses(events: ChainedEvent[]): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  let open: { from: number; until: number } | null = null;
  const close = (at: number) => {
    if (open) out.push({ from: open.from, to: Math.min(at, open.until) });
    open = null;
  };
  for (const e of events)
    if (e.type === 'mode.changed') {
      const at = Date.parse(e.ts);
      const x = e.data as { paused?: boolean; until?: string | null };
      close(at);
      if (x.paused) open = { from: at, until: x.until ? Date.parse(x.until) : Infinity };
    }
  close(Infinity);
  return out;
}
/** Read the exported record into questions, and say why each of the others was left out. */
export function readRecord(
  text: string,
  from: number,
  to: number,
): { used: Decision[]; counts: Analysis['counts']; person: Person | null } {
  const events = text
    .split('\n')
    .filter((l) => l.startsWith('{'))
    .map((l) => JSON.parse(l))
    .filter((o) => o.kind === 'event') as ChainedEvent[];
  const d = (e: ChainedEvent): any => e.data;
  const order = new Map(events.map((e, i) => [e, i]));
  const asked = events.filter(
    (e) => e.type === 'agent.request' && Date.parse(e.ts) >= from && Date.parse(e.ts) < to,
  );
  const seals = new Map<string, ChainedEvent[]>();
  const opened = new Map<string, SealedPayload>();
  const answer = new Map<string, ChainedEvent>();
  const auto = new Set<string>();
  const late = new Set<string>();
  for (const e of events) {
    if (e.type === 'prediction.sealed') seals.set(d(e).request, [...(seals.get(d(e).request) ?? []), e]);
    if (e.type === 'prediction.revealed') opened.set(d(e).seal_id, d(e).payload);
    if (e.type === 'agent.outcome' && !answer.has(d(e).request)) answer.set(d(e).request, e);
    if (e.type === 'auto.allowed') auto.add(d(e).request);
    if (e.type === 'prediction.skipped' && d(e).why === 'too_late') late.add(d(e).request);
  }
  const counts: Analysis['counts'] = {
    asked: asked.length,
    used: 0,
    local: 0,
    practice: 0,
    paused: 0,
    unclear: 0,
    open: 0,
    unsealed: 0,
    auto: 0,
    withModel: 0,
    modelLate: 0,
    sessions: 0,
    days: 0,
    models: [],
  };
  const used: Decision[] = [];
  const models = new Set<string>();
  const off = pauses(events);
  for (const e of asked) {
    const q = d(e);
    const mine = (seals.get(e.id) ?? []).find((s) => s.source.agent !== 'baseline');
    const other = (seals.get(e.id) ?? []).find((s) => s.source.agent === 'baseline');
    const said = answer.get(e.id);
    if (q.rehearsal) {
      counts.practice++;
      continue;
    }
    if (off.some((x) => Date.parse(e.ts) >= x.from && Date.parse(e.ts) < x.to)) {
      counts.paused++;
      continue;
    }
    if (auto.has(e.id)) {
      counts.auto++;
      continue;
    }
    if (!mine) {
      counts.unsealed++;
      continue;
    }
    if (d(mine).sealed_by !== 'server') {
      counts.local++;
      continue;
    }
    if (!said) {
      counts.open++;
      continue;
    }
    const y = outcomeY(d(said).outcome);
    const payload = opened.get(d(mine).seal_id);
    if (y === null || !payload || order.get(said)! < order.get(mine)!) {
      counts.unclear++;
      continue;
    }
    const guess = other && order.get(other)! < order.get(said)! ? opened.get(d(other).seal_id) : undefined;
    if (guess) models.add(guess.model);
    else if (late.has(e.id)) counts.modelLate++;
    const f = q.features ?? {};
    used.push({
      id: e.id,
      at: Date.parse(e.ts),
      session: e.source.session ?? e.ts.slice(0, 10),
      y,
      type: q.action_type,
      types: q.types ?? [q.action_type],
      novelty: f.novelty ?? 'seen',
      reversibility: f.reversibility ?? 'easy',
      streak: f.prompt_streak ?? 0,
      p: payload.p,
      model: guess?.p ?? null,
      table: payload.baseline_rule_p,
    });
  }
  counts.used = used.length;
  counts.withModel = used.filter((x) => x.model !== null).length;
  counts.sessions = new Set(used.map((x) => x.session)).size;
  counts.days = new Set(used.map((x) => new Date(x.at).toDateString())).size;
  counts.models = [...models];
  // what the game had learnt before day 1
  const choices: Choice[] = events
    .filter((e) => e.type === 'game.choice' && !d(e).source && Date.parse(e.ts) < from)
    .map((e) => ({
      scene: d(e).scene,
      option: d(e).choice,
      position: d(e).position >= 0 ? d(e).position : undefined,
      rt_ms: d(e).rt_ms,
      ts: Date.parse(e.ts),
    }));
  const self = events.filter((e) => e.type === 'game.self_report' && Date.parse(e.ts) < from).at(-1);
  const person =
    choices.length >= 6 ? (estimateFor(choices, self ? (self.data as object) : {}).traits as Person) : null;
  return { used, counts, person };
}

export function analyse(
  text: string,
  o: { from: number; days?: number; now?: number; draws?: number; keys?: string[] },
): Analysis {
  const to = o.from + (o.days ?? 30) * DAY;
  const check = verifyExport(text, o.keys);
  const { used, counts, person } = readRecord(text, o.from, to);
  const draws = o.draws ?? DRAWS;
  const over = (o.now ?? Date.now()) >= to;
  const out: Analysis = { from: o.from, to, over, check, counts, h1: null, table: null, h2: null, h3: null };
  if (!over || !used.length) return out;
  const count = (xs: Decision[], p: (x: Decision) => number): number =>
    xs.filter((x) => right(p(x), x.y)).length;
  const loss = (xs: Decision[], p: (x: Decision) => number): number =>
    mean(xs.map((x) => bitsLost(p(x), x.y)));

  // H1: against the language model that sees the situation and not the person, on the questions both had sealed in time
  const both = used.filter((x) => x.model !== null);
  const gain =
    (p: (x: Decision) => number) =>
    (xs: Decision[]): number =>
      mean(xs.map((x) => bitsLost(p(x), x.y) - bitsLost(x.p, x.y)));
  if (both.length) {
    const lift = interval(
      both,
      (x) => x.session,
      gain((x) => x.model!),
      draws,
    );
    out.h1 = {
      n: both.length,
      forenod: loss(both, (x) => x.p),
      model: loss(both, (x) => x.model!),
      lift,
      plain: interval(
        both,
        (x) => x.id,
        gain((x) => x.model!),
        draws,
      ),
      right: { forenod: count(both, (x) => x.p), model: count(both, (x) => x.model!) },
      verdict: verdict(lift),
    };
  }
  out.table = {
    n: used.length,
    forenod: loss(used, (x) => x.p),
    table: loss(used, (x) => x.table),
    lift: interval(
      used,
      (x) => x.session,
      gain((x) => x.table),
      draws,
    ),
    right: { forenod: count(used, (x) => x.p), table: count(used, (x) => x.table) },
  };

  // H2: the first 20 answers of each kind, replayed with three starting points. Everything else in the model stays the same.
  if (person) {
    const rows: { session: string; game: number; flat: number; crowd: number }[] = [];
    const seen = new Map<string, { s: number; n: number }>();
    for (const x of used) {
      const c = seen.get(x.type) ?? { s: 0, n: 0 };
      if (c.n >= 20) continue;
      const with_ = (start: (type: string, s: number, n: number) => Posterior): number => {
        const posts: Record<string, Posterior> = {};
        for (const t of x.types) {
          const k = seen.get(t) ?? { s: 0, n: 0 };
          posts[t] = start(t, k.s, k.n);
        }
        return bitsLost(predict(x.types, x, posts).p, x.y);
      };
      rows.push({
        session: x.session,
        game: with_((t, s, n) => posterior(t, s, n, person, K_START)),
        flat: with_((_, s, n) => [1 + s, 1 + n - s]),
        crowd: with_((t, s, n) => posterior(t, s, n, undefined, K_START)),
      });
      seen.set(x.type, { s: c.s + x.y, n: c.n + 1 });
    }
    const overFlat = interval(
      rows,
      (r) => r.session,
      (xs) => mean(xs.map((r) => r.flat - r.game)),
      draws,
    );
    out.h2 = {
      n: rows.length,
      types: seen.size,
      game: mean(rows.map((r) => r.game)),
      flat: mean(rows.map((r) => r.flat)),
      crowd: mean(rows.map((r) => r.crowd)),
      overFlat,
      overCrowd: interval(
        rows,
        (r) => r.session,
        (xs) => mean(xs.map((r) => r.crowd - r.game)),
        draws,
      ),
      verdict: verdict(overFlat),
    };
  }

  // H3, exploratory: does a no become more likely as the questions of the last ten minutes pile up, beyond what the kind of action explains?
  const bands: [string, (n: number) => boolean][] = [
    ['0 to 1', (n) => n <= 1],
    ['2 to 4', (n) => n >= 2 && n <= 4],
    ['5 or more', (n) => n >= 5],
  ];
  out.h3 = {
    n: used.length,
    slope: interval(used, (x) => x.session, slope, Math.min(draws, 2000)),
    bands: bands.map(([name, is]) => {
      const xs = used.filter((x) => is(x.streak));
      return { name, n: xs.length, no: xs.filter((x) => !x.y).length };
    }),
  };
  return out;
}
/** Logistic regression of a no on log2(1 + questions in the last ten minutes), with the table's rate for the kind of action as an offset. */
function slope(xs: Decision[]): number {
  let a = 0,
    b = 0;
  const rows = xs.map((x) => {
    const r = Math.min(0.98, Math.max(0.02, 1 - actionType(x.type).base));
    return { o: Math.log(r / (1 - r)), s: Math.log2(1 + x.streak), no: 1 - x.y };
  });
  for (let i = 0; i < 25; i++) {
    let ga = -0.01 * a,
      gb = -0.01 * b,
      haa = 0.01,
      hab = 0,
      hbb = 0.01; // a very weak pull to zero, so that a draw without a single no still has an answer
    for (const r of rows) {
      const p = 1 / (1 + Math.exp(-(r.o + a + b * r.s)));
      const w = p * (1 - p);
      ga += r.no - p;
      gb += (r.no - p) * r.s;
      haa += w;
      hab += w * r.s;
      hbb += w * r.s * r.s;
    }
    const det = haa * hbb - hab * hab;
    const da = (hbb * ga - hab * gb) / det,
      db = (haa * gb - hab * ga) / det;
    a += Math.max(-2, Math.min(2, da));
    b += Math.max(-2, Math.min(2, db));
    if (Math.abs(da) + Math.abs(db) < 1e-8) break;
  }
  return b;
}

const ROOT = resolve(import.meta.dirname, '..');
/** Everything that could change a guess or this analysis. If one letter changes, so does the fingerprint. */
export function fingerprint(root = ROOT): { files: { path: string; sha256: string }[]; all: string } {
  const dir = (d: string, ext: string) =>
    readdirSync(join(root, d))
      .filter((f) => f.endsWith(ext))
      .map((f) => `${d}/${f}`);
  const paths = [
    'infra/pilot.ts',
    'apps/api/src/llm.ts',
    'apps/api/src/agent.ts',
    'apps/api/src/person.ts',
    ...dir('packages/model/src', '.ts'),
    ...dir('packages/game/src', '.ts'),
    ...dir('packages/taxonomy/src', '.ts'),
    ...dir('packages/taxonomy/src/shell', '.ts'),
  ].sort();
  const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
  const files = paths.map((path) => ({ path, sha256: sha(readFileSync(join(root, path))) }));
  return { files, all: sha(files.map((f) => `${f.sha256}  ${f.path}\n`).join('')) };
}

const n = (x: number): string => x.toLocaleString('en-GB');
const b = (x: number): string => x.toFixed(3);
const between = (i: Interval): string => `${b(i.value)} (95% interval ${b(i.low)} to ${b(i.high)})`;
const day = (t: number): string =>
  new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const say = {
  supported: 'Supported.',
  'not supported': 'Not supported.',
  reversed: 'The opposite was found.',
};
export function print(a: Analysis): string {
  const c = a.counts;
  const v = a.check;
  const left = [
    [c.local, 'sealed on the computer, not by the server'],
    [c.unclear, 'without a clear yes or no'],
    [c.open, 'not answered yet'],
    [c.unsealed, 'without a guess'],
    [c.auto, 'answered by Forenod itself'],
    [c.practice, 'in the practice folder'],
    [c.paused, 'while Forenod was paused'],
  ].filter(([k]) => k) as [number, string][];
  const L = [
    `The sealed ${Math.round((a.to - a.from) / DAY)} days: ${day(a.from)} to ${day(a.to - 1)}`,
    '',
    v.ok
      ? `The record holds together: ${n(v.events)} events, ${n(v.roots.checked)} daily roots checked.`
      : `THE RECORD DOES NOT HOLD TOGETHER. Nothing below can be trusted. ${[...v.chain.faults.map((f) => `event ${f.index}: ${f.reason}`), ...v.seals.bad.map((s) => `${s}: does not open`), ...v.seals.late.map((s) => `${s}: sealed after the answer`), ...v.roots.bad.map((r) => `root ${r}`)].slice(0, 5).join('; ')}`,
    '',
    `Questions asked    ${n(c.asked)}`,
    `Counted            ${n(c.used)}, in ${n(c.sessions)} sessions on ${n(c.days)} days`,
    ...left.map(([k, why]) => `Left out           ${n(k)} ${why}`),
    `With the model     ${n(c.withModel)} of ${n(c.used)}${c.modelLate ? `; in ${n(c.modelLate)} you answered before it did` : ''}${c.models.length ? ` (${c.models.join(', ')})` : ''}`,
    '',
  ];
  if (!a.over) return [...L, `The last day is ${day(a.to - 1)}. Results are shown after it.`].join('\n');
  if (a.h1)
    L.push(
      'H1  Does knowing the person help?',
      `    Forenod lost ${b(a.h1.forenod)} bits a question, the model that sees only the situation ${b(a.h1.model)}, on ${n(a.h1.n)} questions.`,
      `    Person lift: ${between(a.h1.lift)}. ${say[a.h1.verdict]}`,
      `    Right: ${n(a.h1.right.forenod)} against ${n(a.h1.right.model)}. Drawing single questions in place of sessions: ${between(a.h1.plain)}.`,
      '',
    );
  else L.push('H1  Not tested: no guess of the language model was sealed in time.', '');
  if (a.table)
    L.push(
      '    Against the fixed table of rates',
      `    ${b(a.table.forenod)} against ${b(a.table.table)} bits on ${n(a.table.n)} questions. Lift: ${between(a.table.lift)}. Right: ${n(a.table.right.forenod)} against ${n(a.table.right.table)}.`,
      '',
    );
  if (a.h2)
    L.push(
      'H2  Does the game help at the start?',
      `    First 20 answers of each kind: ${n(a.h2.n)} questions of ${n(a.h2.types)} kinds. With the game ${b(a.h2.game)} bits, from a flat start ${b(a.h2.flat)}.`,
      `    Gain: ${between(a.h2.overFlat)}. ${say[a.h2.verdict]}`,
      `    Against people in general, without the game (${b(a.h2.crowd)} bits): ${between(a.h2.overCrowd)}.`,
      '',
    );
  else L.push('H2  Not tested: the game was not played before day 1.', '');
  if (a.h3)
    L.push(
      'H3  Exploratory: do questions in a row bring more noes?',
      ...a.h3.bands.map(
        (x) =>
          `    ${x.name.padEnd(10)} in the last ten minutes   ${x.n ? `${n(x.no)} of ${n(x.n)} were a no (${Math.round((100 * x.no) / x.n)}%)` : 'never happened'}`,
      ),
      `    Slope: ${between(a.h3.slope)} for each doubling.`,
    );
  return L.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const args = process.argv.slice(2);
  const opt = (k: string): string | undefined => {
    const i = args.indexOf(`--${k}`);
    return i < 0 ? undefined : args[i + 1];
  };
  const file = args.find((x, i) => !x.startsWith('--') && !(i > 0 && args[i - 1]!.startsWith('--')));
  if (file === 'freeze') {
    const f = fingerprint();
    for (const x of f.files) console.log(`${x.sha256}  ${x.path}`);
    console.log(`\nFingerprint: ${f.all}`);
  } else if (!file || !opt('from')) {
    console.log(
      'npm run pilot -- freeze\nnpm run pilot -- <record.jsonl> --from YYYY-MM-DD [--days 30] [--keys <public key,…>]',
    );
    process.exitCode = 1;
  } else {
    const from = new Date(`${opt('from')}T00:00:00`).getTime();
    if (!Number.isFinite(from)) throw new Error('--from is a day, such as 2027-01-07.');
    console.log(
      print(
        analyse(readFileSync(file, 'utf8'), {
          from,
          days: Number(opt('days') ?? 30),
          keys: opt('keys')?.split(','),
        }),
      ),
    );
  }
}
