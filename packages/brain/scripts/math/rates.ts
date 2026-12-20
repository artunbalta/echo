/**
 * How fast the half without an end may go (docs/MATH.md, 14). Beside the learned ways it is a small thing: people lie
 * `free` apart in it, a leaning, and one step of Bayes' rule for somebody of whom nothing is known yet is tau times that,
 * tau being how much of a look a tick is. That is what the network has. Here slower and faster ones live through the same
 * two days.
 *
 *   node --import tsx scripts/math/rates.ts --records <folder> --weights <file> [--people 12] [--skip 12] [--sets 4] [--times 1]
 *
 * `--times` makes how far people are taken to lie apart along the learned ways (S, and E) smaller by a factor.
 */
import type { Hyper } from "../../src/index";
import { PEOPLE, W, arg, both, keep, lines, netWith, share, twoDays, type TwoDays } from "./common";
import { narrowed } from "./narrow";

/** Every rate so many times what the network has; and what they were before there were learned ways, when this half had to do everything. */
const times = (by: number): Partial<Hyper> => ({ slow: W.hyper.slow * by, fast: W.hyper.fast * by, every: W.hyper.every * by });
const TRIES: Record<string, Partial<Hyper>> = {
  "as the network has them": {},
  "a fifth": times(0.2),
  "five times": times(5),
  "as they were before 20 December 2026": { slow: 0.05, fast: 0.01, every: 0.002, act: 0.5, goal: 0.1, people: 1 },
};
const only = Number(arg("sets", "4")), by = Number(arg("times", "1"));
const names = Object.keys(TRIES).slice(0, only);
const found = await share<{ seed: number; name: string }, TwoDays>(import.meta.url, () => names.flatMap((name) => PEOPLE.map((seed) => ({ seed, name }))), ({ seed, name }) => {
  const { still, on } = twoDays(seed, { weights: narrowed(netWith(TRIES[name]), by) });
  return { still, on };
});
const of = (i: number) => found.slice(i * PEOPLE.length, (i + 1) * PEOPLE.length);
names.forEach((name, i) => console.log(name + lines(of(i))));
keep("rates", names.map((name, i) => ({ name, hyper: TRIES[name], ...both(of(i)) })));
