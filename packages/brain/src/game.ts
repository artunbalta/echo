/**
 * A game's question as one of the village's moments (C134).
 *
 * The small games beside the village ask, in another shape, what some of its moments ask: the fisher's safe catch or
 * long bet, the seed eaten now or planted, the hungry stranger, the boats that all point one way. A choice in a game is
 * taught as an act begun at that moment, so it moves the point where the village would and nowhere else: no new kind,
 * no new verb, nothing the shared network has not been shown.
 *
 * THE MOMENT is somebody standing still an arm's length from the one thing, turned to it and looking at it, with the
 * acts the game offers open on it and no others. It goes through `pack` like every tick and is written as `momentText`,
 * so the worker reads a game's moment the way it reads an echo's (copy.ts), and the record can hold it.
 *
 * Nothing in it says which game, who, or when, beyond the hour of the day a tick has anyway.
 */
import { History, newEnc } from "./encode.js";
import type { Dream, Guess } from "./guess.js";
import { ACT_PSI, PSI, actNo, kindNo, verbIndex } from "./kinds.js";
import { momentText } from "./moment.js";
import type { Sight } from "./net.js";
import { AT, OUT } from "./point.js";
import { HEAD, O, PACKED, SOURCE, T, newTick, pack, unpack } from "./tick.js";

export interface GameMoment {
  /** `momentText`: what the worker is sent. */
  text: string;
  /** The act each of the offered verbs is (`actNo`), in the order they were given; 0 for a verb the kind does not have. */
  acts: number[];
}

/** Metres to the thing, and how long it has been seen and looked at: somebody who came to it and stopped. */
const NEAR_M = 1.5;
const SEEN_S = 4;
const LOOKED_S = 3;

/**
 * The moment of `kind` with `verbs` on offer. `hour` is the hour of the day, as the village's ticks carry it.
 * Throws on a kind the planet does not have, so a game cannot ask about a moment that does not exist.
 */
export function gameMoment(kind: string, verbs: readonly string[], hour = 12): GameMoment {
  const k = kindNo(kind);
  if (!k) throw new Error(`no such kind: ${kind}`);
  let bits = 0;
  const acts = verbs.map((v) => {
    const i = verbIndex(k, v);
    if (i < 0) throw new Error(`${kind} has no verb ${v}`);
    bits |= 1 << i;
    return actNo(k, i);
  });
  const r = newTick(), a = (hour / 24) * 2 * Math.PI;
  r[T.t] = 4;
  r[T.state] = 0;
  r[T.stillS] = SEEN_S;
  r[T.idleS] = 1;
  r[T.pitch] = 0.3;
  r[T.zoom] = 6;
  r[T.hourSin] = Math.sin(a);
  r[T.hourCos] = Math.cos(a);
  r[T.novelty] = 0.3;
  r[T.edgeM] = 40;
  r[T.waterM] = 40;
  for (let i = 0; i < 8; i++) r[T.free + i] = 10;
  r[T.source] = SOURCE.person;
  r[T.n] = 1;
  r[T.look] = 1;
  r[HEAD + O.kind] = k;
  r[HEAD + O.distM] = NEAR_M;
  r[HEAD + O.faces] = 1;
  r[HEAD + O.seenS] = SEEN_S;
  r[HEAD + O.lookedS] = LOOKED_S;
  r[HEAD + O.verbs] = bits;
  r[HEAD + O.slot] = 1;
  // as every tick is: what the network is shown is what was kept
  const d = new DataView(new ArrayBuffer(PACKED));
  pack(r, d);
  unpack(d, 0, r);
  const h = new History(), e = newEnc();
  h.push(r);
  h.encode(r, e);
  return { text: momentText(e, r), acts };
}

/**
 * The chance of each answer to a game's question, from how fast each act on offer would begin (`Live.weigh`). A game
 * asks which, at a moment it chose, and not when: where every answer is an act, the chances are their shares. Where
 * doing nothing is an answer too, `within` is how long there is to begin something, seconds: nothing comes first, with
 * e^(-within·total), and then each act with what is left, by its share. The same chances are sealed and taught.
 */
export function chances(rate: ArrayLike<number>, total: number, within = 0, out: number[] = []): number[] {
  const stay = within > 0 ? Math.exp(-within * total) : 0, n = rate.length;
  out.length = 0;
  if (within > 0) out.push(stay);
  for (let k = 0; k < n; k++) out.push(total > 0 ? ((1 - stay) * rate[k]) / total : within > 0 ? 0 : 1 / n);
  return out;
}

/**
 * What a game's answer teaches, as `teachAct` is for a tick: the surprise along the acts' leanings, under the chances
 * above. Where every answer is an act, only which one is taught and how fast anything begins is left as it was (the game
 * chose when). `y` is 0 for nothing, else the pair + 1. `dream`: every answer taught the same way, each by the root of its
 * chance, so that their squares add up to how curved the loss is here (`answersOf`, for how sure a place is).
 */
export function teachChoice(g: Guess, s: Sight, y: number, within: number, out: Float32Array, dream?: Dream): void {
  const n = s.pairs, total = g.total, stay = within > 0 ? Math.exp(-within * total) : 0;
  // d log(1 - stay) / d log rate_k, over rate_k; its limit where nothing at all is likely to begin
  const begun = within > 0 ? (1 - stay > 1e-9 ? (within * stay) / (1 - stay) : 1 / Math.max(total, 1e-12)) : 0;
  const put = (to: Float32Array, o: number, y: number, f: number): void => {
    to.fill(0, o + AT.rate, o + AT.place);
    for (let k = 0; k < n; k++) {
      const r = g.rate[k], v = f * (y ? (k === y - 1 ? 1 : 0) - r / total + begun * r : -within * r);
      to[o + AT.rate] += v;
      for (let j = 0, q = (s.pairAct[k] - 1) * PSI; j < PSI; j++) to[o + AT.act + j] += v * ACT_PSI[q + j];
    }
  };
  put(out, 0, y, 1);
  if (!dream) return;
  let rows = 0;
  for (let a = within > 0 ? 0 : 1; a <= n; a++) {
    const p = a ? ((1 - stay) * g.rate[a - 1]) / total : stay, f = Math.sqrt(p);
    if (!(f >= 3e-3)) continue;
    put(dream.room, rows++ * OUT, a, f);
  }
  dream.out = dream.room.subarray(0, rows * OUT);
}
