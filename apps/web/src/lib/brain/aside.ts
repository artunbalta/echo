/**
 * The head of the figure beside them (C119, section 10.2), in the worker: its own last seconds and its own dice, under
 * the same network, and leaning the way their point leans now.
 *
 * ASKED, NEVER TAUGHT. What the figure sees is looked at and let go. The point is put a question, which changes nothing
 * of it, and nobody is scored; so what the figure does beside somebody is never mistaken for that somebody.
 *
 * NEAR THEM: where it heads is drawn among what lies within `NEAR_M` of where the person it walks beside is about to be.
 * That is all that is said here about being beside somebody. Everything else is the guess about what this person would
 * do, as anywhere.
 */
import { HEAD, History, O, Player, SECTORS, SIZE, TICK, THINGS, CHI, describe, fnv, newEnc, newSight, placeOf, rng, unpack, type Command, type GoalNow, type Net, type Skill } from "@echo/brain";

/** It heads for nothing further than this from its person, metres, and is brought back when it is further itself. */
export const NEAR_M = 8;

/** What the figure is to decide, twice a second. */
export interface Question {
  goal: GoalNow;
  /** The acts it may begin, as numbers (`actNo`). */
  may: readonly number[];
  /** Where its person is about to be, from its own heading. */
  you: { bearing: number; distM: number };
}

export class Aside {
  private row = new Float32Array(TICK);
  private hist = new History();
  private enc = newEnc();
  private sight = newSight();
  private chi = new Float32Array(THINGS * CHI);
  private player: Player;

  /** `pace`: how it goes already when this begins, 0 standing. */
  constructor(private net: Net, skill: Skill | null, pace = 0, rand: () => number = rng(fnv(`beside/${Date.now()}`))) {
    this.player = new Player(net, rand, skill);
    this.player.begin(pace);
  }

  /** A tenth of a second of it; and the half second to come, when that is asked. */
  tick(d: DataView, q: Question | null, lean: (zn: Float32Array) => Float32Array | null): Command | null {
    const { row, hist, enc, sight, chi } = this;
    unpack(d, 0, row);
    hist.push(row);
    if (!q) return null;
    hist.encode(row, enc);
    this.net.see(enc, row, sight);
    describe(enc, chi);
    const { you, may } = q, near = (bearing: number, distM: number) => you.distM ** 2 + distM ** 2 - 2 * you.distM * distM * Math.cos(bearing - you.bearing) <= NEAR_M ** 2;
    return this.player.decide(row, sight, chi, lean(sight.zn), q.goal, (pair) => may.includes(sight.pairAct[pair]!), (n) => {
      if (n < SECTORS) {
        const p = placeOf(n);
        return near(p.bearing, p.distM);
      }
      const o = HEAD + (n - SECTORS) * SIZE;
      return near(row[o + O.bearing]!, row[o + O.distM]!);
    });
  }
}
