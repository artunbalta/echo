/**
 * The games beside the village (C134), from the worker's side: a game's question weighed, and the answer learned.
 *
 * A game sends the moment it asks about as `momentText` (`@echo/brain` game.ts), and what was chosen there. Both are
 * read the way "that is not me" is read (copy.ts): what the network is shown, and nothing else. No tick is made, so
 * the record of a game is the events of a session under its own cell, and nothing that counts visits counts it.
 */
import { CHI, THINGS, actNo, describe, newSight, readMoment, type Enc, type Live, type Sight } from "@echo/brain";

/** The cell a game's session is kept under. No village has it: a table, a replay or a study that counts visits leaves it out. */
export const GAMES = "games";

/** How fast each act on offer would begin there, by the point (`Live.weigh`). */
export interface Weighed {
  acts: number[];
  rate: number[];
  total: number;
}

const seen = (live: Live, moment: string): { enc: Enc; sight: Sight; chi: Float32Array } | null => {
  const m = readMoment(String(moment));
  if (!m) return null;
  const sight = newSight(), chi = new Float32Array(THINGS * CHI);
  live.net.see(m.enc, m.row, sight);
  describe(m.enc, chi);
  return { enc: m.enc, sight, chi };
};

/** A game's question: null where it is no moment. Teaches nothing. */
export function weighGame(live: Live, moment: string): Weighed | null {
  const m = seen(live, moment);
  return m ? live.weigh(m.sight, m.chi) : null;
}

/** What was chosen at a game's question: `act` 0 for nothing begun within `within` seconds. Whether it was learned. */
export function choseGame(live: Live, moment: string, act: number, within: number): boolean {
  const m = seen(live, moment);
  return !!m && live.chose(m.enc, m.sight, m.chi, act, within);
}

/** The act a kept answer names: a kind and one of its verbs, or none (`verb` -1). */
export const actOf = (e: { kind: number; verb: number }): number => (e.verb >= 0 ? actNo(e.kind, e.verb) : 0);
