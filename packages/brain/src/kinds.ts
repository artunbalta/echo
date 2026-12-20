/**
 * What a thing is, and what an act is, as numbers (C118).
 *
 * A thing is its kind (a row of KINDS, for ever) and the group the kind belongs to. An act is a point in a
 * small random space made from the words that describe it: its id, the body's gesture, what it leaves behind.
 * Two acts are near when they share words, so what a person does at one thing says something about the next one
 * like it, and nobody had to write down which acts are "kind" or "bold". The random space is only a cheap way
 * to count shared words: <psi(a), psi(b)> is that count, give or take 1/sqrt(PSI).
 */
import { GROUPS, KINDS } from "./kinds.gen.js";

export { GROUPS, KINDS };
export const GROUP_COUNT = GROUPS.length;
/** Length of an act's description. */
export const PSI = 32;
/** Length of the part of a thing's description that tells its kind apart from others of its group. */
export const KIND_HASH = 8;

const index = new Map(KINDS.map((k, i) => [k.kind, i + 1]));
/** A kind's number, from 1; 0 for a kind this version has never heard of (it is then left out, never guessed). */
export const kindNo = (kind: string): number => index.get(kind) ?? 0;
export const kindName = (no: number): string => KINDS[no - 1]?.kind ?? "";
/** A kind's group, or -1 for nothing. */
export const groupOf = (no: number): number => KINDS[no - 1]?.group ?? -1;
export const G = Object.fromEntries(GROUPS.map((g, i) => [g, i])) as Record<(typeof GROUPS)[number], number>;

/** 32-bit FNV-1a: the one hash of this package, for seeds and for the random spaces. */
export function fnv(s: string, h = 0x811c9dc5): number {
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
/** A small seeded generator (mulberry32): uniform in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const gauss = (r: () => number): number => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

const signs = (word: string, n: number): Float32Array => {
  const r = rng(fnv(word));
  return Float32Array.from({ length: n }, () => (r() < 0.5 ? -1 : 1) / Math.sqrt(n));
};
const WEIGHT: Record<string, number> = { id: 1, gesture: 0.7, deed: 0.7, effect: 0.5, kind: 0.5, pose: 0.4, group: 0.4, stakes: 0.3, owner: 0.3 };

/** Every act there is, one row each, in the order of KINDS: an act's number is its row + 1. */
export const ACTS: readonly { kind: number; verb: number; id: string }[] = KINDS.flatMap((k, i) => k.verbs.map((v, j) => ({ kind: i + 1, verb: j, id: v.id })));
const first: number[] = [];
{
  let n = 0;
  for (const k of KINDS) first.push(n), (n += k.verbs.length);
}
/** The number of an act, from 1: the verb-th thing to do at a kind. 0 when there is none. */
export const actNo = (kind: number, verb: number): number => (kind > 0 && verb >= 0 && verb < (KINDS[kind - 1]?.verbs.length ?? 0) ? first[kind - 1] + verb + 1 : 0);
/** Which of a kind's verbs has this id, or -1. */
export const verbIndex = (kind: number, id: string): number => KINDS[kind - 1]?.verbs.findIndex((v) => v.id === id) ?? -1;

/** The descriptions of all acts, one after another: row (actNo - 1) starts at (actNo - 1) * PSI. Each is of length one. */
export const ACT_PSI: Float32Array = (() => {
  const out = new Float32Array(ACTS.length * PSI);
  ACTS.forEach((a, row) => {
    const k = KINDS[a.kind - 1];
    const words = [...k.verbs[a.verb].words.split(" "), "kind:" + k.kind, "group:" + GROUPS[k.group]];
    for (const w of words) {
      const s = signs(w, PSI), q = WEIGHT[w.slice(0, w.indexOf(":"))] ?? 0.3;
      for (let i = 0; i < PSI; i++) out[row * PSI + i] += q * s[i];
    }
    let l = 0;
    for (let i = 0; i < PSI; i++) l += out[row * PSI + i] ** 2;
    l = Math.sqrt(l) || 1;
    for (let i = 0; i < PSI; i++) out[row * PSI + i] /= l;
  });
  return out;
})();
/** The random name of every kind, for the part of a thing's description its group does not say. Row = kind number. */
export const KIND_NAME: Float32Array = (() => {
  const out = new Float32Array((KINDS.length + 1) * KIND_HASH);
  KINDS.forEach((k, i) => out.set(signs("name:" + k.kind, KIND_HASH), (i + 1) * KIND_HASH));
  return out;
})();
