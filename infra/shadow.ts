// Does how somebody plays in the village say anything about how they decide at work? What the question that is asked in the dark has come to so far
// (docs/MODEL.md, “The question in the dark”). It reads, and changes nothing.
//
//   npm run shadow                  the report: counts, and a gain with the number it is more than nineteen times in twenty
//   npm run shadow -- --invented    the same method on people made of dice, where it is known whether there is anything to find (some minutes)
//
// For the live site, give it the site's own DATABASE_URL and APP_URL.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createCtx, dark, readEnv } from '@forenod/api';
import { PARAMS, rng, shadow } from '@forenod/model';
import { chancesFrom, estimateFor, forecast, type Choice, type Item } from '@forenod/game';
import { keyPair } from '@forenod/record';

const pc = (x: number): string => `${Math.round(100 * x)}%`;
const num = (x: number): string => `${x < 0 ? '-' : '+'}${Math.abs(x).toFixed(3)}`;
const some = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** What the report says, line by line. A number that was not measured is not there. */
export function print(r: dark.Told): string[] {
  const L = [
    'Does how somebody plays say anything about how they decide at work?',
    '',
    `${some(r.yes, 'person', 'people')} said yes to being asked this in the dark. The browsers of ${r.signed} have sent how their echo plays.`,
  ];
  if (r.learnt) {
    const { people, rho, between } = r.learnt;
    L.push(
      `Learnt from ${people} on ${r.learnt.at.slice(0, 10)}. Of what sets people apart at work, play seems to say ${pc(rho)} (between ${pc(between[0])} and ${pc(between[1])}). A rough number, too high while they have answered little.`,
    );
  } else if (r.signed)
    L.push(`Nothing is learnt from fewer than ${shadow.ENOUGH.people} people, so no guess is sealed yet.`);
  L.push(
    `${some(r.sealed, 'guess', 'guesses')} sealed in the dark, ${r.answered} of them answered since.`,
    ...(r.led
      ? [`${r.led} were answered after something had been chosen for them. They are not counted.`]
      : []),
    ...(r.broken
      ? [
          r.broken === 1
            ? '1 does not open with its seal. It is not counted.'
            : `${r.broken} do not open with their seal. They are not counted.`,
        ]
      : []),
  );
  if (r.counted)
    L.push(
      `Of ${r.counted} that count, today's guess had ${r.right.now} right, the same from where all of them start ${r.right.all}, and out of play ${r.right.play}.`,
    );
  const { now, all } = r.over;
  if (now && all)
    L.push(
      `Less surprised by an answer than today's guess, by person: ${num(now.by)} nats, more than ${num(now.low)} nineteen times in twenty.`,
      `Than a guess that knows what all of them share and nothing of play: ${num(all.by)}, more than ${num(all.low)}.`,
      `Out of ${some(now.people, 'person', 'people')} with ${shadow.ENOUGH.each} or more.`,
    );
  L.push('');
  if (r.shown)
    L.push(
      'SHOWN TO HELP. Both numbers are above zero. Whether to use it is a decision for a person to take, once, at the number of people you set out for.',
    );
  else
    L.push(
      'NOT SHOWN TO HELP. Nothing of it is used, and nobody is shown it.',
      r.people < shadow.ENOUGH.people
        ? `It takes ${shadow.ENOUGH.people} people with ${shadow.ENOUGH.each} answers each to say anything, and there ${r.people === 1 ? 'is' : 'are'} ${r.people}.`
        : 'Both numbers have to be above zero for that.',
    );
  return L;
}

/**
 * INVENTED PEOPLE, made of dice: how each of them plays is a handful of numbers, and where they stand at work is drawn so that play says `link` of what
 * sets them apart. The rest of them is drawn from the model itself, one answer after the other, each by the chances the ones before it leave. All lie
 * off people in general by `off`, to the same side, as real ones may. They answer `before` questions, the rest goes the way of every night, and what
 * would have been sealed for the next `after` is held against what they then choose.
 */
export function rehearse(o: {
  people: number;
  link: number;
  seed: number;
  before?: number;
  after?: number;
  off?: number;
}): { rho: number; over: dark.Told['over']; shown: boolean } {
  const { people: n, link, before = 12, after = 8, off = 0.5 } = o;
  const r = rng(o.seed);
  const g = (): number => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const HIDDEN = 12;
  const list = (k: number): number[] => Array.from({ length: k }, g);
  const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((s, x, i) => s + x * b[i]!, 0);
  const seenAs = Array.from({ length: 64 }, () => list(HIDDEN));
  // what the model leaves open about somebody is one, so this much more of them makes `link` of the whole
  const size = Math.sqrt(link / (1 - link));
  const works = PARAMS.map(() => {
    const w = list(HIDDEN);
    const long = Math.sqrt(dot(w, w));
    return w.map((x) => (size * x) / long);
  });
  const question = (id: string): Item => {
    const k = 2 + Math.floor(r() * 2);
    const options = Array.from({ length: k }, (_, i) => ({
      id: 'abc'[i]!,
      evidence: Object.fromEntries(
        Array.from({ length: 2 }, () => [PARAMS[Math.floor(r() * PARAMS.length)]!, r() < 0.5 ? -0.7 : 0.7]),
      ),
    }));
    return {
      id,
      situation: { place: 'work' },
      options,
      expected: Object.fromEntries(options.map((x) => [x.id, 1 / k])),
    };
  };
  const crowd = Array.from({ length: n }, (_, i) => {
    const plays = list(HIDDEN);
    const stands = Object.fromEntries(PARAMS.map((p, k) => [p, off + dot(works[k]!, plays)]));
    const told: Choice[] = [];
    const ask = (id: string): { q: Item; said: string } => {
      const q = question(id);
      const [p] = chancesFrom(estimateFor(told, {}, 'en').point, q, [stands]);
      let u = r();
      const said = q.options.find((_, j) => (u -= p![j]!) <= 0)?.id ?? q.options[0]!.id;
      told.push({ scene: id, option: said, item: q, rt_ms: 4000, ts: told.length * 1000 });
      return { q, said };
    };
    for (let j = 0; j < before; j++) ask(`invented.${i}.${j}`);
    const est = estimateFor(told, {}, 'en');
    const then = Array.from({ length: after }, (_, j) => ask(`invented.${i}.then.${j}`));
    return { sig: seenAs.map((a) => dot(a, plays)), est, then };
  });
  const got = shadow.learn(
    crowd.map((x) => ({ sig: x.sig, work: x.est.traits })),
    PARAMS,
  );
  const now: number[][] = [],
    all: number[][] = [];
  crowd.forEach((x, i) => {
    const a: number[] = [],
      b: number[] = [];
    for (const { q, said } of x.then) {
      const at = q.options.findIndex((y) => y.id === said);
      const [shared, play] = chancesFrom(x.est.point, q, [got.all[i]!, got.play[i]!]);
      a.push(Math.log(play![at]!) - Math.log(forecast(q, x.est).probs[said]!));
      b.push(Math.log(play![at]!) - Math.log(shared![at]!));
    }
    now.push(a);
    all.push(b);
  });
  const over = { now: shadow.gainOf(now), all: shadow.gainOf(all) };
  return { rho: got.rho, over, shown: shadow.shown(over.now, over.all) };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const say = (s = ''): void => console.log(s && `  ${s}`);
  if (process.argv.includes('--invented')) {
    const at = process.argv.indexOf('--after');
    const after = at < 0 ? 8 : Math.max(5, Number(process.argv[at + 1]) || 8);
    const times = 12;
    say(
      'INVENTED PEOPLE. Nobody real is in these numbers: they say whether the method finds what is there, and nothing about play and work.',
    );
    say(`Twelve answers before the night, ${after} after it, ${times} runs of each.`);
    say();
    const row = (...x: string[]): void =>
      say(
        x
          .map((v, i) => v.padEnd([12, 9, 21, 14, 14, 18][i] ?? 0))
          .join('')
          .trimEnd(),
      );
    row(
      'play says',
      'people',
      'share found',
      'over today',
      'over shared',
      'said to help',
      'beat today alone',
    );
    for (const link of [0, 0.5])
      for (const people of [12, 40, 100]) {
        const runs = Array.from({ length: times }, (_, i) =>
          rehearse({ people, link, after, seed: 7000 + 10 * people + i }),
        );
        const mid = (f: (x: (typeof runs)[number]) => number): number =>
          runs.reduce((a, x) => a + f(x), 0) / times;
        const found = runs.map((x) => x.rho).sort((a, b) => a - b);
        row(
          link ? pc(link) : 'nothing',
          String(people),
          `${pc(mid((x) => x.rho))} (${pc(found[0]!)} to ${pc(found.at(-1)!)})`,
          num(mid((x) => x.over.now!.by)),
          num(mid((x) => x.over.all!.by)),
          `${runs.filter((x) => x.shown).length} of ${times}`,
          `${runs.filter((x) => x.over.now!.low > 0).length} of ${times}`,
        );
      }
  } else {
    const root = resolve(import.meta.dirname, '..');
    if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'));
    process.env.FORENOD_DATA = resolve(root, process.env.FORENOD_DATA || '.data');
    const env = readEnv();
    // The folder database belongs to one program at a time.
    if (
      !env.databaseUrl &&
      (await fetch(`http://localhost:${process.env.PORT || 4747}/v1/health`, {
        signal: AbortSignal.timeout(1500),
      }).then(
        (r) => r.ok,
        () => false,
      ))
    ) {
      say('Forenod is running and is using the database. Stop it first.');
      process.exit(1);
    }
    const c = await createCtx({ env, key: keyPair() }); // nothing here is signed, so this key is thrown away
    print(await dark.report(c)).forEach(say);
    await c.idle();
    await c.db.close();
    process.exit(0);
  }
}
