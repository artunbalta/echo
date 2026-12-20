/**
 * How far the learned ways may be believed (docs/MATH.md, 14): the same network with S, how far people are taken to lie
 * apart, made smaller by a factor. Each question has a place of its own, so one run tries a factor for all of them at
 * once, and each is read by itself.
 *
 *   node --import tsx scripts/math/wide.ts --records <folder> --weights <file> [--people 12] [--times 1,0.5,0.25]
 */
import { PARTS } from "../../src/index";
import { PEOPLE, arg, both, keep, lines, mean, netWith, round, share, twoDays, type TwoDays } from "./common";
import { narrowed } from "./narrow";

const TIMES = arg("times", "1,0.5,0.25,0.1,0.000001").split(",").map(Number);
const found = await share<{ seed: number; times: number }, TwoDays & { known: number[] }>(import.meta.url, () => TIMES.flatMap((times) => PEOPLE.map((seed) => ({ seed, times }))), ({ seed, times }) => {
  let known: number[] = [];
  const { still, on, live } = twoDays(seed, { weights: narrowed(netWith(), times) });
  const s = live.point.place!.save();
  known = [...s.subarray(s.length - PARTS.length)].map((v) => v * live.point.place!.ways.k);
  return { still, on, known };
});
const n = PEOPLE.length, of = (i: number) => found.slice(i * n, (i + 1) * n), known = (i: number) => PARTS.map((_, q) => round(mean(of(i).map((x) => x.known[q])), 1));
TIMES.forEach((times, i) => console.log(`S times ${times}, after both days known in ${known(i).join(" ")} ways` + lines(of(i))));
keep("wide", TIMES.map((times, i) => ({ times, known: known(i), ...both(of(i)) })));
