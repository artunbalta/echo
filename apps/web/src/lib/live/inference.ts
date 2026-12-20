import { average, studyVersion, type Fit, type Series, type RecordRow, type WindowPlan } from "./protocol";
import { cutoff, planSize } from "./critical";
export const family = ["learning", "frequency", "matching", "pattern"] as const;
export type Interval = {
  n: number;
  gain: number | null;
  se: number | null;
  lo: number | null;
  hi: number | null;
};
function estimate(n: number, gain: number, se: number): Interval {
  const valid = n >= 2 && Number.isFinite(gain) && Number.isFinite(se) && se > 1e-12;
  const width = valid ? cutoff(n) * se : 0;
  return {
    n,
    gain: Number.isFinite(gain) ? gain : null,
    se: valid ? se : null,
    lo: valid ? gain - width : null,
    hi: valid ? gain + width : null,
  };
}
export function paired(d: number[]) {
  const n = d.length,
    mu = average(d);
  const sd = n < 2 ? NaN : Math.sqrt(d.reduce((a, x) => a + (x - mu) ** 2, 0) / (n - 1));
  return {
    ...estimate(n, mu, sd / Math.sqrt(n)),
    sd: n >= 2 ? sd : null,
    positive: d.filter((v) => v > 1e-6).length,
    negative: d.filter((v) => v < -1e-6).length,
    planned: planSize(sd),
  };
}
function centred(values: number[]) {
  const m = average(values);
  return values.map((x) => x - m);
}
// Average over all distinct player swaps, with each player counted once
// for uncertainty. At each cost, swap MSE minus own MSE equals twice
// sample covariance. Removing each player in turn takes O(n) in total.
export function matching(rows: Fit[], pattern = false) {
  const n = rows.length;
  if (n < 2) return estimate(n, NaN, NaN);
  const data = rows.map((r) => (pattern ? { forecast: centred(r.forecast), rate: centred(r.rate) } : r));
  const f = [0, 1, 2].map((k) => average(data.map((r) => r.forecast[k])));
  const y = [0, 1, 2].map((k) => average(data.map((r) => r.rate[k])));
  const terms = data.map((r) => average(f.map((v, j) => (r.forecast[j] - v) * (r.rate[j] - y[j]))));
  const sum = terms.reduce((a, b) => a + b, 0);
  const gain = (2 * sum) / (n - 1);
  const omit = n > 2 ? terms.map((x) => (2 * (sum - (x * n) / (n - 1))) / (n - 2)) : [];
  const se = n < 3 ? NaN : Math.sqrt(((n - 1) / n) * omit.reduce((s, v) => s + (v - gain) ** 2, 0));
  return estimate(n, gain, se);
}
export function reference(rows: Fit[]) {
  const n = rows.length;
  if (n < 2) return null;
  const total = [0, 1, 2].map((k) => rows.reduce((s, x) => s + x.rate[k], 0));
  const own = rows.map((r) => average(r.rate.map((y, k) => (r.forecast[k] - y) ** 2)));
  // Independent of the current player's answers. All other players' rates
  // enter a smoothed leave-one-out population forecast for the same cost.
  const pooled = rows.map((r) =>
    average(r.rate.map((y, k) => ((1 + 2 * (total[k] - y)) / (2 * n) - y) ** 2)),
  );
  return { pooled: average(pooled), own: average(own), gain: average(pooled) - average(own) };
}
export type Segment =
  | "open"
  | "late"
  | "archive"
  | "archive2"
  | "archive3"
  | "archive4"
  | "archive5"
  | "archive6"
  | "window"
  | "other";
export function segment(r: RecordRow, plan?: WindowPlan | null): Segment {
  const study = r.data.study;
  if (study?.version === "letters-6") return "archive6";
  if (study?.version === "letters-5") return "archive5";
  if (study?.version === "letters-4") return "archive4";
  if (study?.version === "letters-3") return "archive3";
  if (study?.version === "letters-2") return "archive2";
  if (!study || study.version !== studyVersion) return "archive";
  if (study.entry === "end" || r.firstCount === undefined || r.firstCount > 0) return "late";
  if (!study.batch) return "open";
  if (
    !plan ||
    study.batch !== plan.id ||
    Date.parse(r.start) < plan.opens ||
    Date.parse(r.start) >= plan.closes
  )
    return "other";
  return "window";
}
export function inference(rows: RecordRow[], close = Infinity) {
  const group = rows.filter(
    (r) => r.data.study?.version === studyVersion && r.data.study.entry === "before" && r.firstCount === 0,
  );
  const complete = group.filter(
    (r) =>
      r.data.phase === "finished" &&
      r.data.count === 24 &&
      r.data.probe?.echo?.length === 6 &&
      Date.parse(r.updated) < close,
  );
  const by = (key: keyof Series) => complete.map((r) => average(r.data.probe![key]!));
  const last = by("echo");
  const contrast = (key: keyof Series) => by(key).map((v, i) => v - last[i]);
  const fits = complete.flatMap((r) => (r.data.study?.fit ? [r.data.study.fit] : []));
  const diffs = contrast("early"),
    n = complete.length,
    N = group.length;
  const diff = diffs.reduce((a, b) => a + b, 0);
  const checkpoints = (["early", "middle", "echo"] as const).map((k) => (n ? average(by(k)) : null));
  const diagnostics = (["tail", "noNetworks", "context", "middle"] as const).map((key) => ({
    key,
    gain: n ? average(contrast(key)) : null,
  }));
  const lossByItem = Array.from({ length: 6 }, (_, j) =>
    average(complete.map((r) => r.data.probe!.early![j] - r.data.probe!.echo![j])),
  );
  const omit = lossByItem.map((_, j) => average(lossByItem.filter((_, k) => j !== k)));
  const total = complete.flatMap((r) => r.data.probe!.echo!);
  return {
    starts: N,
    finished: n,
    matchingCount: fits.length,
    bounds: N ? [(diff - (N - n)) / N, (diff + N - n) / N] : null,
    checkpoints,
    effects: {
      learning: paired(diffs),
      frequency: paired(contrast("base")),
      matching: matching(fits),
      pattern: matching(fits, true),
    },
    reference: reference(fits),
    leaveOneLetterOut: n ? [Math.min(...omit), Math.max(...omit)] : null,
    diagnostics,
    // For binary labels sqrt(Brier) = probability assigned to the wrong reply.
    // Rounded errors may reach one. Report this diagnostic at a fixed floor.
    logLoss: n ? average(total.map((x) => -Math.log(Math.max(0.000001, 1 - Math.sqrt(x))))) : null,
  };
}
export function interpretation(x: Interval) {
  if (x.n < 30 || x.lo === null || x.hi === null) return "Insufficient precision";
  return x.lo > 0 ? "Lower error" : x.hi < 0 ? "Higher error" : "Uncertain";
}
