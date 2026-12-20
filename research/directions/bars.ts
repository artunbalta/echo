// How often does Forenod have something to say when an agent asks, and how often is it right? Nobody real: made-up people play a first
// crossing in the order the game would choose, then meet decisions of the kind agents bring. Their answers come from the same method
// that guesses them, so this is the best it can do, and the second group, half as steady, says what is left when people are less so.
// npx tsx research/directions/bars.ts [seed] [people]          about a minute for 60 people
import {
  REASONS,
  SCENES,
  estimateFor,
  itemFor,
  itemOf,
  nextScene,
  type Choice,
  type Item,
  type Scene,
} from '../../packages/game/src/index.ts';
import { chances, kernel } from '../../packages/game/src/space.ts';
import { AXES, PARAMS, rng } from '../../packages/model/src/index.ts';

const r = rng(Number(process.argv[2] ?? 21));
const PEOPLE = Number(process.argv[3] ?? 60);
const EACH = 36;
/** The words two real agents used for their reasons in the first trials; the other half is drawn from all the words they are shown. */
const USED =
  'speed reach comfort together privacy simple simple no_fuss trust simple free order fair honest their_choice brave new simple quiet comfort usual beauty play warm plain_spoken simple speed warm together share curious brave their_choice promise on_time together comfort keeps_a_way_back safety simple brave play memory simple fair no_fuss together share food careful_with_money treat brave play food their_choice free together order lead on_time team together order plain_spoken simple speed warm joke play'.split(
    ' ',
  );
const KNOWN = [...PARAMS.map((p) => AXES[p].key), ...Object.keys(REASONS)];

const gauss = (): number => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const one = <T>(a: T[]): T => a[Math.floor(r() * a.length)]!;
const soft = (u: number[]): number[] => {
  const m = Math.max(...u),
    e = u.map((x) => Math.exp(x - m)),
    t = e.reduce((a, b) => a + b);
  return e.map((x) => x / t);
};
const drawn = (p: number[]): number => {
  let x = r();
  for (let i = 0; i < p.length; i++) if ((x -= p[i]!) <= 0) return i;
  return p.length - 1;
};

const forks: Item[] = [];
for (const n of [2, 3, 4])
  for (let i = 0; i < EACH; i++) {
    const words = new Set<string>();
    while (words.size < n * 4) words.add(r() < 0.5 ? one(USED) : one(KNOWN));
    const pool = [...words];
    const own = Array.from({ length: n }, (_, j) => pool.slice(j * 4, j * 4 + 2 + Math.floor(r() * 3)));
    const options = own.map((f, j) => ({
      label: `way ${n}.${i}.${j}`,
      for: f,
      against: own
        .filter((_, k) => k !== j)
        .flat()
        .sort(() => r() - 0.5)
        .slice(0, 1 + Math.floor(r() * 2)),
    }));
    forks.push(
      itemOf(`f${n}.${i}`, {
        title: `fork ${n}.${i}`,
        text: 'a draft',
        options,
        situation: {
          reversibility: 'easy',
          stakes: one(['low', 'medium']),
          cost_bearer: one(['self', 'both']),
          observed: r() < 0.5,
        },
      }),
    );
  }

// a person is one draw from everything the method thinks possible, over all scenes and all forks at once
const scenes = SCENES.filter((s) => !s.deck);
const items = [...scenes.map((s) => itemFor(s)), ...forks];
const at = new Map(items.map((x, i) => [x.id, i]));
const off: number[] = [];
let N = 0;
for (const i of items) {
  off.push(N);
  N += i.options.length;
}
const L = new Float64Array(N * N);
for (let i = 0; i < items.length; i++)
  for (let j = 0; j <= i; j++)
    kernel(items[i]!, items[j]!).forEach((row, x) =>
      row.forEach((v, y) => (L[(off[i]! + x) * N + off[j]! + y] = v)),
    );
for (let i = 0; i < N; i++)
  for (let j = 0; j <= i; j++) {
    let s = L[i * N + j]! + (i === j ? 1e-6 : 0);
    for (let k = 0; k < j; k++) s -= L[i * N + k]! * L[j * N + k]!;
    L[i * N + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * N + j]!;
  }
const person = (): number[] => {
  const z = Array.from({ length: N }, gauss);
  return z.map((_, i) => {
    let s = 0;
    for (let j = 0; j <= i; j++) s += L[i * N + j]! * z[j]!;
    return s;
  });
};

const BARS: Record<string, (p: number[]) => boolean> = {
  'leaning (58, 55, 54%)': (p) => p[0]! >= 0.5 + 0.16 / p.length,
  'sure (68, 62, 59%)': (p) => p[0]! >= 0.5 + 0.36 / p.length,
  'best 58:42 ahead of the next': (p) => p[0]! / (p[0]! + p[1]!) >= 0.58,
  'always the best guess': () => true,
};
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}%` : '–').padStart(4);
for (const [who, size] of [
  ['as steady as the method supposes', 1],
  ['half as steady', 0.6],
] as const) {
  const out: Record<string, { all: number; said: number; right: number }> = {};
  for (let h = 0; h < PEOPLE; h++) {
    const f = person().map((x) => x * size);
    const pick = items.map((it, i) => {
      const split = it.calibration?.split ?? it.expected;
      return drawn(soft(it.options.map((o, j) => Math.log(split[o.id]!) + f[off[i]! + j]!)));
    });
    const cs: Choice[] = [];
    const look = (): void => {
      const e = estimateFor(cs);
      for (const it of forks) {
        const c = chances(e.point, it);
        const best = c.map((_, j) => j).sort((a, b) => c[b]! - c[a]!);
        for (const [bar, ok] of Object.entries(BARS)) {
          const o = (out[`${cs.length}|${bar}|${c.length}`] ??= { all: 0, said: 0, right: 0 });
          o.all++;
          if (!ok(best.map((j) => c[j]!))) continue;
          o.said++;
          o.right += +(best[0] === pick[at.get(it.id)!]);
        }
      }
    };
    while (cs.length < 42) {
      const est = estimateFor(cs);
      const s: Scene | null =
        cs.length < 12
          ? nextScene({ kind: 'onboarding', est, session: cs, past: [], now: 1e12, pick: r })
          : nextScene({
              kind: 'more',
              est,
              session: cs.slice(12),
              past: cs.slice(0, 12),
              now: 1e12,
              pick: r,
            });
      const i = s ? at.get(s.id) : undefined;
      const x = i === undefined ? one(scenes.filter((y) => !cs.some((c) => c.scene === y.id))) : s!;
      const option = x.options[pick[at.get(x.id)!]!]!.id;
      cs.push({ scene: x.id, option, ts: 1e12 + cs.length * 2e4, rt_ms: 6000 });
      if (cs.length === 12) look();
    }
    look();
  }
  console.log(`\n${PEOPLE} made-up people, ${who}: how often it speaks, and how often that is right`);
  for (const n of [12, 42])
    for (const bar of Object.keys(BARS))
      console.log(
        `after ${n} choices  ${bar.padEnd(30)}`,
        [2, 3, 4]
          .map((w) => {
            const o = out[`${n}|${bar}|${w}`]!;
            return `${w} ways ${pct(o.said, o.all)} right ${pct(o.right, o.said)}`;
          })
          .join('   '),
      );
}
