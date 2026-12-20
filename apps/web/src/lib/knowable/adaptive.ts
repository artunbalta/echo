import type { MomentKind } from "@echo/planet";
import { actsOf, callFor, familyOf, known, outcomesOf, type CrowdOf, type Call } from "./calls";

// The order is part of the local cache format. These are forecasts, never
// responses. They are made before the player can act and scored only on
// settlement. Older books without forecasts still supply observations.
type Distribution = Record<string, number>;
export type Forecasts = [Distribution, Distribution, Distribution, Distribution, Distribution?];
export interface Evidence {
  // Fixed before the encounter. The baseline sees the same situation and village prior,
  // but never this visitor's earlier choices.
  pressure: boolean;
  matched: number;
  personal: Distribution;
  baseline: Distribution;
}
type Past = {
  kind: MomentKind;
  arm: string | null;
  did: string | null;
  forecasts?: Forecasts;
  evidence?: Evidence;
  ignored?: boolean;
};

function weights(rows: readonly Past[], kind: MomentKind) {
  // Forget old model performance gradually. Scores from a different type of
  // situation are weaker evidence than a repeat of the same situation.
  const scores = [0, 0, 0, 0, 0];
  const family = familyOf(kind);
  for (const row of rows) {
    if (
      row.did === null ||
      !Array.isArray(row.forecasts) ||
      ![4, 5].includes(row.forecasts.length) ||
      !known(row.kind)
    )
      continue;
    const relevance = row.kind === kind ? 1 : family && familyOf(row.kind) === family ? 0.42 : 0.14;
    const p = row.forecasts.map((d) => d?.[row.did!]);
    if (!p.every((n) => n != null && Number.isFinite(n) && n >= 0 && n <= 1)) continue;
    // Compare on pairs. A legacy row has no deadline-aware forecast, so its
    // contribution to that expert is neutral relative to the unpersonalised one.
    for (let i = 0; i < 5; i++)
      scores[i] = scores[i] * 0.96 + relevance * Math.log(Math.max(0.002, p[i] ?? p[1]!) / Math.max(0.002, p[1]!));
  }
  // Temper evidence from correlated encounters, keep all five models in play.
  const best = Math.max(...scores);
  const w = scores.map((n, i) => [0.32, 0.22, 0.15, 0.16, 0.15][i] * Math.exp((n - best) * 0.65));
  const total = w.reduce((a, b) => a + b, 0);
  return w.map((n) => (0.94 * n) / total + 0.06 / w.length);
}

/** Selectively borrow evidence from a player's repeated decisions. One
 * ambiguous refusal should not make the next unrelated choice a certainty. */
export function predict(
  rows: readonly Past[],
  kind: MomentKind,
  arm: string | null,
  crowdOf: CrowdOf,
  pressure = false,
): { call: Call; forecasts: Forecasts; evidence: Evidence } {
  const settled = rows.filter(
    (row) => !row.ignored && row.did !== null && known(row.kind) && outcomesOf(row.kind).includes(row.did),
  );
  const history = settled.map((row) => ({ kind: row.kind, outcome: row.did! }));
  const global = callFor(history, kind, crowdOf);
  const prior = callFor([], kind, crowdOf);
  const recent = callFor(history.slice(-8), kind, crowdOf);
  const outcomes = outcomesOf(kind);
  const local: Distribution = {};
  // A regularised categorical model for this exact variant. A changed
  // audience, for example, can change what one does at the same event.
  const same = settled.filter((row) => row.kind === kind && row.arm === arm);
  for (const o of outcomes) local[o] = 0.9 * prior.dist[o] + 0.6 * global.dist[o];
  let mass = 1.5;
  for (let i = 0; i < same.length; i++) {
    const strength = Math.pow(0.84, same.length - 1 - i);
    local[same[i].did!] += strength;
    mass += strength;
  }
  for (const o of outcomes) local[o] /= mass;
  // Match the situation at onset, never the time spent or the outcome.
  // A hurried delivery can change a decision in an otherwise identical
  // encounter. Legacy records with unknown pressure stay in the general model.
  const peers = settled.filter((row) => row.evidence?.pressure === pressure);
  const matched = peers.filter((row) => row.kind === kind && row.arm === arm);
  const conditional = callFor(
    peers.filter((row) => row.kind !== kind).map((row) => ({ kind: row.kind, outcome: row.did! })),
    kind,
    crowdOf,
  );
  const contextual: Distribution = {};
  for (const o of outcomes) contextual[o] = conditional.dist[o] * 2;
  let total = 2;
  for (let i = 0; i < matched.length; i++) {
    const weight = 0.91 ** (matched.length - 1 - i);
    contextual[matched[i].did!] += weight;
    total += weight;
  }
  for (const o of outcomes) contextual[o] /= total;
  const forecasts: Forecasts = [global.dist, prior.dist, recent.dist, local, contextual];
  const evidence = { pressure, matched: matched.length, baseline: prior.dist, personal: global.dist };
  if (!history.length) return { call: global, forecasts, evidence };
  const w = weights(settled, kind);
  const dist: Distribution = {};
  let outcome = outcomes[0];
  for (const o of outcomes) {
    dist[o] = forecasts.reduce((sum, d, i) => sum + w[i] * d![o], 0);
    if (dist[o] > dist[outcome] + 1e-12) outcome = o;
  }
  const act = global.family ? actsOf(kind).reduce((sum, o) => sum + (dist[o] ?? 0), 0) > 0.5 : null;
  return {
    call: { ...global, outcome, p: dist[outcome], dist, act },
    forecasts,
    evidence: { ...evidence, personal: dist },
  };
}

/** How often the sealed favourite actually happened, on *opened* choices.
 * Binary Brier here concerns the favourite being right. The comparison with
 * the village uses only pairs where both had a forecast before the decision. */
export function calibration(
  rows: readonly { p: number; call: string; did: string | null; crowd?: string | null; open: boolean }[],
) {
  let hits = 0,
    expected = 0,
    brier = 0,
    n = 0,
    pairs = 0,
    crowdHits = 0,
    pairedHits = 0;
  for (const row of rows) {
    if (!row.open || row.did === null || !Number.isFinite(row.p) || row.p < 0 || row.p > 1) continue;
    const hit = Number(row.call === row.did);
    hits += hit;
    expected += row.p;
    brier += (hit - row.p) ** 2;
    n++;
    if (row.crowd != null) {
      pairs++;
      crowdHits += Number(row.crowd === row.did);
      pairedHits += hit;
    }
  }
  return n ? { hits, n, expected: expected / n, brier: brier / n, pairs, crowdHits, pairedHits } : null;
}

/** Prequential evaluation. Both distributions must have existed before
 * the same event. Score all alternatives, with no re-fitting, skipping
 * unseen outcomes and keeping later training exclusions in the audit. */
export function personalisation(rows: readonly (Past & { open: boolean; looks: Call["looks"] })[]) {
  const groups = { repeat: { n: 0, own: 0, base: 0 }, transfer: { n: 0, own: 0, base: 0 } };
  let paired = 0,
    own = 0,
    base = 0,
    first = 0;
  for (const row of rows) {
    if (!row.open || row.did === null || !row.evidence || !known(row.kind)) continue;
    const choices = outcomesOf(row.kind);
    if (!choices.includes(row.did)) continue;
    const { personal, baseline } = row.evidence;
    const valid = (d: Distribution) =>
      d &&
      choices.every((o) => Number.isFinite(d[o]) && d[o] >= 0 && d[o] <= 1) &&
      Math.abs(choices.reduce((s, o) => s + d[o], 0) - 1) < 0.00001;
    if (!valid(personal) || !valid(baseline)) continue;
    if (!row.looks.anywhere) {
      first++;
      continue;
    }
    const loss = (d: Distribution) => choices.reduce((s, o) => s + (d[o] - Number(o === row.did)) ** 2, 0);
    const group = row.looks.same > 0 ? groups.repeat : groups.transfer;
    const a = loss(personal),
      b = loss(baseline);
    group.n++;
    group.own += a;
    group.base += b;
    paired++;
    own += a;
    base += b;
  }
  const comparison = (a: number, b: number, n: number) => (n && b > 1e-9 ? 1 - a / b : null);
  return {
    paired,
    first,
    skill: comparison(own, base, paired),
    repeat: { n: groups.repeat.n, skill: comparison(groups.repeat.own, groups.repeat.base, groups.repeat.n) },
    transfer: {
      n: groups.transfer.n,
      skill: comparison(groups.transfer.own, groups.transfer.base, groups.transfer.n),
    },
  };
}
