/** The only data that can leave the blind study. Changes to prompts, checkpoint
 * policy, controls or scoring require a new protocol. Never mix revisions. */
export const protocol = "echo.village.blind.1" as const;
export const comparisons = ["frequency", "early", "context", "neutral", "trace"] as const;
export type Contrast = (typeof comparisons)[number];
export type Gains = Record<Contrast, number>;
export type StudyReport = { schema: typeof protocol; id: string; answered: number; gains?: Gains };

export const labels: Record<Contrast, string> = {
  frequency: "Frequency − Echo 18",
  early: "Echo 6 − Echo 18",
  context: "Cost rule − Echo 18",
  neutral: "Even odds − Echo 18",
  trace: "No trace − Full network",
};

export const completed = 24;
export const quantization = 0.02;
function exact(obj: unknown, keys: readonly string[]): obj is Record<string, unknown> {
  return (
    !!obj &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length &&
    keys.every((k) => Object.hasOwn(obj, k))
  );
}

export function parseStudyReport(o: unknown): StudyReport | null {
  if (!o || typeof o !== "object") return null;
  const scored = Object.hasOwn(o, "gains");
  if (!exact(o, scored ? ["schema", "id", "answered", "gains"] : ["schema", "id", "answered"])) return null;
  const { schema, id, answered, gains } = o;
  if (
    schema !== protocol ||
    typeof id !== "string" ||
    !/^[0-9a-f]{24}$/.test(id) ||
    typeof answered !== "number" ||
    !Number.isInteger(answered) ||
    answered < 0 ||
    answered > completed
  )
    return null;
  if (!scored) return { schema, id, answered };
  if (answered !== completed || !exact(gains, comparisons)) return null;
  const clean = {} as Gains;
  for (const k of comparisons) {
    const v = gains[k];
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      Math.abs(v) > 1 ||
      Math.abs(v / quantization - Math.round(v / quantization)) > 1e-9
    )
      return null;
    clean[k] = Number(v.toFixed(2));
  }
  // For even odds the Brier loss is exactly .25. All other loss differences
  // involving Echo 18 must have a feasible comparator in [0,1] after rounding.
  if (clean.neutral < -0.76 || clean.neutral > 0.26) return null;
  for (const key of ["frequency", "early", "context"] as const) {
    const loss = 0.25 - clean.neutral + clean[key];
    if (loss < -0.020001 || loss > 1.020001) return null;
    if (key === "context" && (loss < 0.11 || loss > 0.41)) return null;
  }
  return { schema, id, answered, gains: clean };
}

export type Batch = {
  byId: Map<string, Gains | "exit" | "unscored" | "conflict">;
  duplicates: number;
  invalid: number;
  exits: Map<string, number>;
};
export function emptyBatch(): Batch {
  return { byId: new Map(), duplicates: 0, invalid: 0, exits: new Map() };
}
export const limit = 2000;
// A single import accepts one record per file. A conflict permanently
// quarantines every copy of that ID until the operator clears the batch.
export function mergeReports(previous: Batch, inputs: unknown[]): Batch {
  const next = { ...previous, byId: new Map(previous.byId), exits: new Map(previous.exits) };
  for (const input of inputs) {
    const report = parseStudyReport(input);
    if (!report) {
      next.invalid++;
      continue;
    }
    const { id, gains, answered } = report;
    const value = gains ?? (answered === completed ? "unscored" : "exit");
    const old = next.byId.get(id);
    if (old === undefined) {
      if (next.byId.size >= limit) {
        next.invalid++;
        continue;
      }
      next.byId.set(id, value);
      if (value === "exit") next.exits.set(id, answered);
    } else if (old === "conflict") continue;
    else if (JSON.stringify(value) === JSON.stringify(old) && (old !== "exit" || next.exits.get(id) === answered))
      next.duplicates++;
    else {
      next.byId.set(id, "conflict");
      next.exits.delete(id);
    }
  }
  return next;
}

function summarizeContrast(rows: Gains[], key: Contrast, attempts: number | null) {
  const n = rows.length;
  if (n < 5) return null;
  const sum = rows.reduce((t, r) => t + r[key], 0),
    mean = sum / n;
  const rounding = quantization / 2;
  const missing = attempts === null ? null : attempts - n;
  // Worst case spans all non-reporting attempts, including withdrawals.
  // Include half a quantization step of error for every retained report.
  const bounds =
    missing !== null && attempts
      ? [
          (Math.max(-n, sum - n * rounding) - missing) / attempts,
          (Math.min(n, sum + n * rounding) + missing) / attempts,
        ]
      : null;
  const sd = Math.sqrt(rows.reduce((t, r) => t + (r[key] - mean) ** 2, 0) / (n - 1));
  return {
    mean,
    sd,
    bounds,
    positive: rows.filter((r) => r[key] > 0).length,
    negative: rows.filter((r) => r[key] < 0).length,
    roundedZero: rows.filter((r) => r[key] === 0).length,
  };
}

export function review(batch: Batch, attempts: number | null) {
  const all = [...batch.byId.values()];
  const rows = all.filter((v): v is Gains => typeof v === "object");
  const conflicts = all.filter((v) => v === "conflict").length;
  const finished = all.filter((v) => v === "unscored").length + rows.length;
  const valid = finished + batch.exits.size;
  const ok =
    attempts !== null && Number.isSafeInteger(attempts) && attempts > 0 && attempts <= limit && attempts >= valid;
  const base = ok && !(batch.invalid || conflicts) ? attempts : null;
  return {
    schema: "echo.village.review.1",
    protocol,
    attempts: base,
    valid,
    finished,
    exits: batch.exits.size,
    scored: rows.length,
    noReport: base === null ? null : base - valid,
    duplicates: batch.duplicates,
    conflicts,
    invalid: batch.invalid,
    roundingPerPlayer: quantization / 2,
    comparisons: Object.fromEntries(comparisons.map((k) => [k, summarizeContrast(rows, k, base)])) as Record<
      Contrast,
      ReturnType<typeof summarizeContrast>
    >,
  };
}
