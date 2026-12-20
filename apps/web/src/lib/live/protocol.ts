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
export const pairIssues = [
  "Guessing",
  "Passing the phone",
  "Playing",
  "Comparing",
  "None",
  "Skipped",
] as const;
export const terms = ["echo", "base", "neural", "without", "early", "context"] as const;
export const modernTerms = [...terms, "middle", "tail", "noNetworks"] as const;
export type Series = Partial<Record<(typeof modernTerms)[number], number[]>>;
export const studyVersion = "letters-7" as const;
export const studyConsent = "letters-7-research" as const;
export type Fit = { forecast: number[]; rate: number[] };
export type Entry = {
  version: typeof studyVersion | "letters-2" | "letters-3" | "letters-4" | "letters-5" | "letters-6";
  entry: "before" | "end";
  match: boolean;
  batch?: string;
  fit?: Fit;
};
export type WindowPlan = {
  id: string;
  opens: number;
  closes: number;
  version: typeof studyVersion;
};
export const batchPattern = /^[a-f0-9]{16}$/;
export function validEntry(x: unknown, n: number) {
  if (
    !object(x) ||
    !only(x, ["version", "entry", "match", "batch", "fit"]) ||
    (x.version !== studyVersion &&
      x.version !== "letters-2" &&
      x.version !== "letters-3" &&
      x.version !== "letters-4" &&
      x.version !== "letters-5" &&
      x.version !== "letters-6") ||
    !["before", "end"].includes(String(x.entry)) ||
    typeof x.entry !== "string" ||
    typeof x.match !== "boolean"
  )
    return false;
  if (x.batch !== undefined && (typeof x.batch !== "string" || !batchPattern.test(x.batch))) return false;
  if (x.entry === "end" && (n !== 24 || x.match)) return false;
  if (!x.match || n !== 24) return x.fit === undefined;
  if (!validSeries(x.fit, ["forecast", "rate"], 3, 1)) return false;
  return (x.fit as Fit).rate.every((v) => v === 0 || v === 0.5 || v === 1);
}
export type Reading = {
  kind: Kind;
  phase: (typeof phases)[number];
  count: number;
  seconds: number;
  log: Series;
  probe?: Series;
  study?: Entry;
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
export type RecordRow = {
  firstCount?: number;
  id: string;
  start: string;
  updated: string;
  v: number;
  data: Reading;
};
export const retention = 30 * 86400000;
export const consentVersion = "live-1";
// Existing sessions keep their original consent and stay in the archive.
export const consentFor = (r: Reading) =>
  r.study?.version === "letters-2"
    ? "letters-2-research"
    : r.study?.version === "letters-3"
      ? "letters-3-research"
      : r.study?.version === "letters-4"
        ? "letters-4-research"
        : r.study?.version === "letters-5"
          ? "letters-5-research"
          : r.study?.version === "letters-6"
            ? "letters-6-research"
            : r.study
              ? studyConsent
              : consentVersion;
export const blank = (kind: Kind): Reading => ({
  kind,
  count: 0,
  seconds: 0,
  log: {},
  phase: "playing",
});
export const average = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const round = (x: number) => Number(x.toFixed(6));
const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const object = (o: unknown): o is Record<string, unknown> =>
  !!o && typeof o === "object" && !Array.isArray(o);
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
  study: ["probe", "study"],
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
  if (
    !validSeries(r.log, n ? (neural ? ["echo", "base", "neural", "without"] : ["echo", "base"]) : [], n, 32)
  )
    return null;
  if (
    r.study !== undefined &&
    (!study || !validEntry(r.study, r.count) || (r.count === 24 && r.phase !== "finished"))
  )
    return null;
  if (
    study && r.count > 18
      ? !validSeries(r.probe, r.study ? [...modernTerms] : [...terms], r.count - 18, 1)
      : r.probe !== undefined
  )
    return null;
  if (r.study && r.probe) {
    // Both frozen controls have known support. Reject impossible scores
    // and inconsistent group summaries without saving any reply labels.
    const context = [0.4, 0.45, 0.65, 0.65, 0.4, 0.45];
    const base = r.probe.base!,
      loss = r.probe.echo!;
    const first = Math.sqrt(base[0]);
    if (
      !base.every((x, i) => {
        const rate = Math.sqrt(x),
          p = context[i],
          fixed = r.probe!.context![i];
        return (
          Math.min(Math.abs(rate - first), Math.abs(rate + first - 1)) < 0.00001 &&
          Math.abs(rate * 20 - Math.round(rate * 20)) < 0.00001 &&
          rate >= 0.04999 &&
          rate <= 0.95001 &&
          (fixed === round(p * p) || fixed === round((1 - p) ** 2))
        );
      })
    )
      return null;
    if (r.study.fit) {
      const { forecast, rate } = r.study.fit;
      // Jensen's inequality bounds the squared error of a group mean.
      if (
        [
          [2, 3],
          [0, 4],
          [1, 5],
        ].some(([i, j], k) => (forecast[k] - rate[k]) ** 2 > (loss[i] + loss[j]) / 2 + 0.000002)
      )
        return null;
    }
  }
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

// Consent and already observed scores cannot be revised mid-study.
export function validAdvance(a: Reading, b: Reading) {
  if (a.kind !== b.kind) return false;
  if (a.kind !== "study") return true;
  const x = a.study,
    y = b.study;
  if (x?.version !== y?.version || x?.entry !== y?.entry || x?.match !== y?.match || x?.batch !== y?.batch)
    return false;
  if (a.phase !== "playing" && (b.count !== a.count || a.phase !== b.phase)) return false;
  const prefix = (old: Series | undefined, next: Series | undefined) =>
    modernTerms.every((k) => old?.[k]?.every((v, i) => v === next?.[k]?.[i]) ?? true);
  return (
    prefix(a.log, b.log) &&
    prefix(a.probe, b.probe) &&
    (!x?.fit || (["forecast", "rate"] as const).every((k) => x.fit![k].every((v, i) => v === y?.fit?.[k][i])))
  );
}
