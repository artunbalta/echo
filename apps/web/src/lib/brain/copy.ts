/**
 * The copy of the point that may leave this device (C119; section 14 of the owner's instruction), and "that is not me"
 * said of what an echo did somewhere else. Both are the worker's: a copy takes a fifth to half of a second to make, and the
 * page has none to spare.
 *
 * WHAT IT IS. The same leaning written another way (`compile`): no moment anybody had is in it, and it is as much theirs
 * as the point is. It is made on being asked and not kept here; who asks, and with whose permission, is `lib/lend.ts`.
 *
 * HOW THEY WRITE goes with it, six numbers, where they said yes to that being learned (C129): for how long their echo takes over
 * an answer.
 *
 * WHAT IT IS TRIED ON. A copy is cut as short as it can be and still answer as the point does, so it matters which moments
 * it is asked about: this person's last five minutes, one every two and a half seconds, and, on a page that has only just
 * opened, moments the point remembers.
 */
import type { Pen } from "@echo/shared";
import { compile, momentText, newSight, readMoment, describe, CHI, THINGS, type Live, type Probe } from "@echo/brain";

/** A copy as it is handed on: its text, the network it is for, and how much had been learned when it was made. */
export interface Made {
  net: string;
  text: string;
  ticks: number;
}
/** What an echo did at a moment, in the network's own numbers (`Live.notMe`). */
export interface Did {
  a?: number;
  act?: number;
  goal?: number;
}

/** Ticks between two moments kept, and how many of them. */
const EVERY = 25;
const MOST = 128;
/** With fewer than this from this page, some that the point remembers are tried as well. */
const ENOUGH = 48;

export class Lately {
  private kept: Probe[] = [];
  private n = 0;
  /** After a tick. */
  saw(live: Live): void {
    if (this.n++ % EVERY) return;
    const { sight, chi } = live.now;
    this.kept.push({ sight: structuredClone(sight), chi: chi.slice() });
    if (this.kept.length > MOST) this.kept.shift();
  }
  /** The copy, or null: nothing has been learned, or it could not be made, which is no reason to stop learning. */
  make(live: Live, pen: Pen | null = null): Made | null {
    const { kept } = this, { point, net } = live;
    if (!point.n) return null;
    try {
      const probes = kept.length < ENOUGH ? [...kept, ...live.held(ENOUGH - kept.length)] : kept;
      return { net: net.version, text: JSON.stringify({ ...compile(point, net, probes), ...(pen ? { pen: pen.map((v) => Math.round(v * 1e4) / 1e4) } : {}) }), ticks: point.seen };
    } catch {
      return null;
    }
  }
}

/** "That is not me", of what an echo did at a moment written down where it did it (`momentText`): whether there was a moment to say it of. */
export function awayFrom(live: Live, moment: string, did: Did): boolean {
  const m = readMoment(String(moment));
  if (!m) return false;
  const sight = newSight(), chi = new Float32Array(THINGS * CHI);
  live.net.see(m.enc, m.row, sight);
  describe(m.enc, chi);
  live.notMe(sight, chi, did);
  return true;
}
