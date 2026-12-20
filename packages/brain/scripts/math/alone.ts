/**
 * How fast each of the two plain parts should go when it is all there is: the half without a last dimension, and the one
 * leaning that is the same at every moment. To say what they are worth beside the learned ways (scripts/study.ts), each has
 * to be at its own best, and not at the rate that suits it as a helper.
 *
 *   node --import tsx scripts/math/alone.ts --records <folder> --weights <file> [--people 12]
 */
import { Net, type Hyper } from "../../src/index";
import { PEOPLE, W, both, keep, lines, share, twoDays, type TwoDays } from "./common";
import { bare } from "./narrow";

const BEFORE: Partial<Hyper> = { slow: 0.05, fast: 0.01, every: 0.002, act: 0.5, goal: 0.1, people: 1 };
const times = (by: number): Partial<Hyper> => ({ ...BEFORE, slow: 0.05 * by, fast: 0.01 * by, every: 0.002 * by });
const TRIES: Record<string, Partial<Hyper>> = {
  "the half without an end, as it was when it was alone": BEFORE,
  "a third of that": times(0.3),
  "a tenth of that": times(0.1),
  "the same everywhere, .01": { ...BEFORE, slow: 0, fast: 0, every: 0.01 },
  "the same everywhere, .003": { ...BEFORE, slow: 0, fast: 0, every: 0.003 },
  "the same everywhere, .001": { ...BEFORE, slow: 0, fast: 0, every: 0.001 },
};
const names = Object.keys(TRIES);
const found = await share<{ seed: number; name: string }, TwoDays>(import.meta.url, () => names.flatMap((name) => PEOPLE.map((seed) => ({ seed, name }))), ({ seed, name }) => {
  const { still, on } = twoDays(seed, { weights: new Net({ ...bare(W), hyper: { ...W.hyper, ...TRIES[name] } }) });
  return { still, on };
});
const of = (i: number) => found.slice(i * PEOPLE.length, (i + 1) * PEOPLE.length);
names.forEach((name, i) => console.log(name + lines(of(i))));
keep("alone", names.map((name, i) => ({ name, hyper: TRIES[name], ...both(of(i)) })));
