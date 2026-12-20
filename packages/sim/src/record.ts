/**
 * A day of an invented person, written down tick by tick as a page would keep it (stage S0, 9.1).
 *
 * NOBODY REAL IS IN IT. One person is one seed; a day of theirs has a village, an hour, a sky, a place to start from and a
 * stream of chance of its own, all from the seed and the day's number, so the same two numbers are the same bytes. Half
 * the days are lived alone among the villagers, the other half with one to three more invented people in the same village:
 * they are seen (`person`), met and talked with, and never written down.
 */
import { PACKED, fnv, newTick, pack, rng } from "@echo/brain";
import { CELLS } from "./cells.js";
import { openVillage, type Village } from "./village.js";
import { invent } from "./walker.js";

/** The days of the world's calendar records are taken from: one year of it, from the one that is now. */
export const YEAR = { from: 12480, days: 365 };

export interface DayOf {
  seed: number;
  day: number;
  cell: string;
  worldDay: number;
  /** The hour it begins at. A day of the world is twelve minutes, so a record passes through all of them. */
  hour: number;
  weather: string;
  minutes: number;
  ticks: number;
  /** How many other invented people were about. */
  others: number;
  /** What was in their hands: keys and a mouse, or a thumb. */
  hand: "keys" | "thumb";
}

/** With `cell`, the day is in that village and not in the next of their own: for asking how much of a day is the place. */
export function recordDay(seed: number, day: number, minutes: number, cell?: string): { of: DayOf; bytes: Uint8Array } {
  const r = rng(fnv(`world/${seed}/${day}`)), order = CELLS.slice(), s = rng(fnv(`villages/${seed}`));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(s() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const worldDay = YEAR.from + Math.floor(r() * YEAR.days), hour = r() * 24;
  let v: Village | null = null;
  // no two days in the same village; and one nobody lives in on that day is passed over
  for (let k = day; !v && k < day + order.length; k++) {
    try {
      v = openVillage({ cell: cell ?? order[k % order.length], day: worldDay, hour, seed: fnv(`village/${seed}/${day}`) });
    } catch (e) {
      if (cell || !String(e).includes("no village")) throw e;
    }
  }
  if (!v) throw new Error("no village anywhere");
  const weather = v.weather, at = r() < 0.35 ? {} : { ...v.somewhere(`start/${seed}/${day}`), heading: r() * 2 * Math.PI };
  const b = v.body({ ref: "body:me", seed: `${seed}/${day}`, ...at }), who = invent(seed).in(b, day);
  const others = r() < 0.5 ? 0 : 1 + Math.floor(r() * 3), rest = [];
  for (let k = 0; k < others; k++) {
    const o = v.body({ ref: `body:${k + 1}`, seed: `${seed}/${day}/${k}`, ...v.somewhere(`start/${seed}/${day}/${k}`), heading: r() * 2 * Math.PI });
    rest.push({ o, w: invent(fnv(`other/${seed}/${day}/${k}`)).in(o, day), row: newTick() });
  }
  const ticks = Math.round(minutes * 600), bytes = new Uint8Array(ticks * PACKED), d = new DataView(bytes.buffer), row = newTick();
  for (let n = 0; n < ticks; n++) {
    v.tick();
    b.sense(row);
    pack(row, d, n * PACKED);
    for (const x of rest) x.o.sense(x.row);
    who.tick(row);
    for (const x of rest) x.w.tick(x.row);
  }
  return { of: { seed, day, cell: v.cell, worldDay, hour, weather, minutes, ticks, others, hand: who.thumb ? "thumb" : "keys" }, bytes };
}
