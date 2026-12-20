/** What the table and its workers tell each other (`worker.ts`, `count.ts`), and which network counts. */
import type { SecondDay } from "@echo/brain";

/**
 * The one the plan froze before anybody played (docs/paper/ANALYSIS-PLAN.md, section 3), whatever the village runs by then
 * (`lib/brain/weights.ts`): the next one may have learned from the ten, and would know them without any first day.
 */
export const NETWORK = "/brain/v1.json";

export type ToCounter =
  /** Somebody's first day: the point it leaves. */
  | { kind: "first"; i: number; one: ArrayBuffer }
  /** Somebody's second day, under everybody's point. */
  | { kind: "second"; i: number; one: ArrayBuffer; two: ArrayBuffer; points: ArrayBuffer[] };
export type FromCounter =
  | { kind: "first"; i: number; point: ArrayBuffer; net: string }
  | { kind: "second"; i: number; day: SecondDay; net: string }
  | { kind: "failed"; why: string };
