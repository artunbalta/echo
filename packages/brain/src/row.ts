/**
 * One row of leanings for all questions. At a moment the point answers with OUT numbers: a leaning for every class of
 * the body and of the eye, and, for questions whose answers are things or acts (which are never the same twice), a
 * leaning along each number a thing or an act is described by.
 */
import { A, B, CHI, E, SECTORS } from "./heads.js";
import { PSI } from "./kinds.js";

/** Where each question's leanings begin in the row. */
export const AT = {
  a: 0,
  jump: A,
  b: A + 1,
  lookNone: A + 1 + B,
  look: A + 2 + B,
  rate: A + 2 + B + CHI,
  act: A + 3 + B + CHI,
  place: A + 3 + B + CHI + PSI,
  goal: A + 3 + B + CHI + PSI + SECTORS,
  e: A + 3 + B + 2 * CHI + PSI + SECTORS,
} as const;
export const OUT = AT.e + E;
/** The parts of the row one answer teaches, and which count of visits it goes by. Together they are the whole row, in order. */
export const PART = {
  body: { from: AT.a, to: AT.rate, count: 0 },
  act: { from: AT.rate, to: AT.place, count: 1 },
  goal: { from: AT.place, to: AT.e, count: 2 },
  people: { from: AT.e, to: OUT, count: 3 },
} as const;
export type Part = keyof typeof PART;
export const PARTS = Object.keys(PART) as Part[];
