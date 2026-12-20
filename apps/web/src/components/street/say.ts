/** What the page and the worker of the little village tell each other. */
import type { LiveReport, Weights } from '@echo/brain';
import type { Chart } from './chart';

/** Whose hand the body is in: somebody invented, whoever is looking at the page, or that person's echo. */
export type Who = 'other' | 'you' | 'echo';

export type ToStreet =
  | { kind: 'open'; weights: Weights | null; url: string; skill: string | null; head: number }
  /** The way they ask to go, in the ground's frame; nothing held is 0, 0. */
  | { kind: 'want'; x: number; y: number; run: boolean }
  | { kind: 'look'; heading: number }
  | { kind: 'who'; who: Who }
  /** Nobody can see it: it stands still. */
  | { kind: 'rest'; on: boolean }
  /** Somebody can see the network itself, so its picture is wanted. */
  | { kind: 'picture'; on: boolean };

/** One tick, or the last of several run at once. */
export interface Frame {
  who: Who;
  /** Seconds of this somebody it has learned from. */
  seconds: number;
  x: number;
  y: number;
  heading: number;
  gaze: number;
  seated: boolean;
  /** x, y since the last frame. */
  trail: Float32Array;
  /** x, y, heading of everybody out of doors; and of the animals. */
  people: Float32Array;
  beasts: Float32Array;
  /** Still catching up with the walker's first minutes, faster than time. */
  fast: boolean;
}
/** The point's shadow: two of its directions, and where invented people lie along them. */
export interface Shade {
  at: [number, number];
  others: Float32Array | null;
}
/** The shared network: which one, what it was taught by, and how many numbers it is. */
export interface Net {
  version: string;
  from: string;
  size: number;
}
export type FromStreet =
  | { kind: 'chart'; chart: Chart; net: Net }
  | { kind: 'frame'; frame: Frame }
  | { kind: 'guess'; x: number; y: number; heading: number; p: Float32Array; to: [number, number] }
  | { kind: 'report'; report: LiveReport; shade: Shade | null }
  | { kind: 'failed'; why: string };
