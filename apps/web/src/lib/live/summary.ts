import { average, modernTerms, type RecordRow, type Series } from "./protocol";

export const metricNames = {
  echo: "Echo",
  base: "Baseline",
  neural: "Network",
  without: "No trace",
  early: "Echo at 6",
  context: "Cost rule",
  middle: "Echo at 12",
  tail: "Last 6 only",
  noNetworks: "Without networks",
};
export const signed = (n: number) => (Number.isFinite(n) ? (n > 0 ? "+" : "") + n.toFixed(4) : "—");
export const number = (n: number) => (Number.isFinite(n) ? n.toFixed(4) : "—");
// Each curve point compares the same observed runs. In cumulative mode
// require k observations, average each person's first k, then average people.
export function curve(rows: RecordRow[], probe: boolean, cumulative: boolean) {
  const sequences = rows
    .map((r) => (probe ? r.data.probe : r.data.log))
    .filter((s): s is Series => !!s?.echo?.length);
  const length = sequences.reduce((n, s) => Math.max(n, s.echo!.length), 0);
  const keys = modernTerms.filter((t) => sequences.length && sequences.every((s) => s[t]));
  const points = Array.from({ length }, (_, i) => {
    const set = sequences.filter((s) => s.echo!.length > i);
    const vals = keys.map((k) =>
      average(set.map((s) => (cumulative ? average(s[k]!.slice(0, i + 1)) : s[k]![i]))),
    );
    return { n: set.length, vals };
  });
  return { keys, points };
}
// Paired means only. One person receives one vote, even when the
// number of recorded village actions differs.
export function score(rows: RecordRow[], probe: boolean) {
  const samples = rows
    .map((x) => (probe ? x.data.probe : x.data.log))
    .filter((x): x is Series => !!x?.echo?.length && (!probe || x.echo.length === 6));
  const mean = (k: keyof Series) => average(samples.map((x) => average(x[k] ?? [])));
  const pairs = (
    [
      ["base", "echo"],
      ["early", "echo"],
      ["context", "echo"],
      ["without", "neural"],
    ] as const
  ).flatMap(([a, b]) => {
    const d = samples.filter((x) => x[a] && x[b]).map((x) => average(x[a]!) - average(x[b]!));
    if (!d.length) return [];
    const gain = average(d);
    const sd = d.length < 2 ? NaN : Math.sqrt(d.reduce((s, v) => s + (v - gain) ** 2, 0) / (d.length - 1));
    return [{ a, b, gain, n: d.length, sd, positive: d.filter((n) => n > 0).length }];
  });
  return { pairs, n: samples.length, echo: mean("echo"), base: mean("base") };
}
export function median(values: number[]) {
  if (!values.length) return NaN;
  const a = values.slice().sort((a, b) => a - b);
  return (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2;
}
