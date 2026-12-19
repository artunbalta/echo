import { obstacles, type Obstacle } from "../first/field";
export const kinds = ["ferry", "pair", "study", "ticket", "village"] as const;
export type Kind = (typeof kinds)[number];
export const names: Record<Kind, string> = {
  ferry: "First visit",
  pair: "Friends",
  study: "Village letters",
  ticket: "Return ticket",
  village: "Free play",
};
export const phases = ["playing", "finished", "stopped"] as const;
export const pairIssues = ["Guessing", "Passing the phone", "Playing", "Comparing", "None", "Skipped"] as const;
export const terms = ["echo", "base", "neural", "without", "early", "context"] as const;
export type Series = Partial<Record<(typeof terms)[number], number[]>>;
export type Reading = {
  kind: Kind;
  phase: (typeof phases)[number];
  count: number;
  seconds: number;
  log: Series;
  probe?: Series;
  hits?: number;
  friend?: number;
  self?: number;
  handoff?: number;
  problem?: (typeof pairIssues)[number];
  assisted?: boolean;
  clarity?: number;
  comprehension?: "before" | "after" | "unsure";
  friction?: Obstacle[];
  invited?: boolean;
  reflected?: boolean;
  predictedSelf?: boolean;
  returned?: boolean;
};
export type RecordRow = { id: string; start: string; updated: string; v: number; data: Reading };
export const retention = 30 * 86400000;
export const consentVersion = "live-1";
export const blank = (kind: Kind): Reading => ({ kind, count: 0, seconds: 0, log: {}, phase: "playing" });
export const average = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const round = (x: number) => Number(x.toFixed(6));
const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (o: unknown): o is Record<string, unknown> => !!o && typeof o === "object" && !Array.isArray(o);
const only = (o: Record<string, unknown>, a: string[]) => Object.keys(o).every((k) => a.includes(k));
const stages: Record<Kind, string[]> = {
  ferry: [
    "invited",
    "reflected",
    "predictedSelf",
    "assisted",
    "clarity",
    "comprehension",
    "friction",
    "hits",
    "self",
  ],
  pair: ["handoff", "hits", "friend", "problem", "self"],
  ticket: ["hits", "returned", "self"],
  village: [],
  study: ["probe"],
};
function validSeries(series: unknown, keys: string[], n: number, max: number) {
  return (
    object(series) &&
    only(series, keys) &&
    Object.keys(series).length === keys.length &&
    Object.values(series).every(
      (row) =>
        Array.isArray(row) &&
        row.length === n &&
        row.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= max && round(x) === x),
    )
  );
}
// Strict allowlist. A report cannot carry free text, a player ID, dialogue or item labels.
export function parseReading(o: unknown): Reading | null {
  if (!object(o) || !kinds.includes(o.kind as Kind)) return null;
  const r = o as unknown as Reading;
  if (
    !only(o, ["kind", "count", "seconds", "phase", "log", ...stages[r.kind]]) ||
    !phases.includes(r.phase) ||
    !int(r.seconds, 0, 604800)
  )
    return null;
  const max = { ferry: 4, pair: 4, study: 24, ticket: 5, village: 120 }[r.kind];
  if (
    !int(r.count, 0, max) ||
    (r.phase === "finished" && r.kind !== "village" && r.count < (r.kind === "ticket" ? 4 : max))
  )
    return null;
  const study = r.kind === "study",
    neural = study || r.kind === "village";
  const n = study ? Math.min(18, r.count) : neural ? r.count : Math.max(0, r.count - 1);
  if (!validSeries(r.log, n ? (neural ? ["echo", "base", "neural", "without"] : ["echo", "base"]) : [], n, 32))
    return null;
  if (study && r.count > 18 ? !validSeries(r.probe, [...terms], r.count - 18, 1) : r.probe !== undefined)
    return null;
  for (const v of [r.hits, r.friend, r.self]) if (v !== undefined && !int(v, 0, n)) return null;
  if (r.handoff !== undefined && !int(r.handoff, 0, r.seconds)) return null;
  if (r.problem !== undefined && !pairIssues.includes(r.problem)) return null;
  if (r.returned !== undefined && r.returned !== (r.count === 5)) return null;
  for (const v of [r.assisted, r.invited, r.reflected, r.predictedSelf])
    if (v !== undefined && typeof v !== "boolean") return null;
  if (r.clarity !== undefined && !int(r.clarity, 1, 5)) return null;
  if (r.comprehension !== undefined && !["before", "after", "unsure"].includes(r.comprehension)) return null;
  if (
    r.friction !== undefined &&
    (!Array.isArray(r.friction) ||
      new Set(r.friction).size !== r.friction.length ||
      !r.friction.every((x) => typeof x === "string" && Object.hasOwn(obstacles, x)))
  )
    return null;
  return r;
}
