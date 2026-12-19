// Deterministic virtual decision policies, never shown a model prediction.
// No network, data files, personal identifiers or report uploads.
import { answerStudy, startStudy, studyScores } from "../src/lib/first/blindStudy";
import { probes } from "../src/lib/knowable/challenge";
import { inference } from "../src/lib/live/inference";
import { parseReading, average } from "../src/lib/live/protocol";
import { studyReading } from "../src/lib/live/readings";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
export const policies = [
  "always yes",
  "always no",
  "usually yes",
  "usually no",
  "different base rates",
  "shared cost",
  "different cost",
  "opposite cost",
  "mild cost",
  "topic",
  "mixed",
  "warming",
  "fatigue",
  "switch at 12",
  "switch at 18",
  "alternating",
  "sticky",
  "late noise",
  "coin",
  "first button",
  "second button",
  "position bias",
  "stochastic switches",
  "delayed fatigue",
  "topic exception",
  "cost and habit",
  "paired replies",
  "two thirds",
] as const;
type Policy = (typeof policies)[number];
function stream(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function virtual(policy: Policy, seed: number, checkAll = false) {
  const draw = stream(seed),
    order = stream(seed ^ 0x259a075f);
  const agree = draw(),
    flip = draw() < 0.5,
    byCost = [draw(), draw(), draw()],
    domains = new Map<string, number>();
  let previous = draw(),
    s = startStudy(),
    log = 0;
  const sequential: number[] = [];
  let mask = 0;
  let mood = flip;
  const regime = stream(seed ^ 0x5f178d);
  // Simulate the same balanced button mechanism as the app with a replayable order.
  const buttons = new Map<string, 0 | 1>();
  for (let i = 0; i < 24; i++) {
    assert.equal(s.count, i);
    if (checkAll) assert.ok(parseReading(studyReading(s, 2 * i)));
    const f = s.current!.forecast;
    const c = f?.cost ?? probes[i - 18][0];
    const subject = s.current!.topic ?? probes[i - 18]?.[1] ?? "none";
    const key = Math.floor(i / 6) + c;
    const first = buttons.has(key) ? 1 - buttons.get(key)! : Number(order() < 0.5);
    buttons.set(key, first as 0 | 1);
    s.first[i] = first as 0 | 1;
    if (regime() < 0.08) mood = !mood;
    if (!domains.has(subject)) domains.set(subject, draw());
    const domain = domains.get(subject)!;
    const j = c === "quick" ? 0 : c === "delay" ? 1 : 2;
    const probability = {
      "always yes": 1,
      "always no": 0,
      "usually yes": 0.85,
      "usually no": 0.15,
      "different base rates": agree,
      "shared cost": [0.92, 0.2, 0.47][j],
      "different cost": byCost[j],
      "opposite cost": flip !== (c === "quick") ? 0.91 : 0.09,
      "mild cost": 0.25 + 0.5 * byCost[j],
      topic: domain,
      mixed: 0.4 * byCost[j] + 0.35 * domain + 0.25 * agree,
      warming: 0.1 + i * 0.033,
      fatigue: 0.9 - i * 0.033,
      "switch at 12": flip !== i < 12 ? 0.9 : 0.1,
      "switch at 18": flip !== i < 18 ? 0.9 : 0.1,
      alternating: flip !== (i % 2 === 1) ? 1 : 0,
      sticky: 0.1 + 0.8 * previous,
      "late noise": i >= 18 ? 0.5 : agree,
      coin: 0.5,
      "first button": 1 - first,
      "second button": first,
      "position bias": first ? 0.25 : 0.75,
      "stochastic switches": mood ? 0.8 : 0.2,
      "delayed fatigue": i < 15 ? 0.85 : 0.35,
      "topic exception": subject === "animals" ? 0.97 : agree,
      "cost and habit": 0.25 * previous + 0.55 * byCost[j] + 0.2 * agree,
      "paired replies": i % 2 ? 0.8 * previous + 0.1 : agree,
      "two thirds": 2 / 3,
    }[policy];
    const choice = draw() < probability ? 0 : 1;
    mask |= choice << i;
    previous = 1 - choice;
    if (f) {
      const p = f.trial!.p[choice];
      assert.ok(p > 0 && p < 1);
      sequential.push((1 - p) ** 2);
      log -= Math.log(p);
    }
    s = answerStudy(s, i, choice);
  }
  const row = studyReading(s, 48, { entry: "before", match: true });
  assert.ok(parseReading(row));
  const { losses, gains } = studyScores(s)!;
  assert.ok(Math.abs(average(row.probe!.echo!) - losses.echo) < 1e-6);
  return {
    row,
    mask,
    result: {
      ...losses,
      first6: average(sequential.slice(0, 6)),
      first12: average(sequential.slice(0, 12)),
      delta: gains.early,
      beat: gains.frequency,
      prequential: log / 18,
    },
  };
}
export function simulate(n: number, seed: number, directory?: string) {
  const inputs: { policy: string; echo: number[] }[] = [];
  const groups = [];
  const started = performance.now();
  for (const [index, policy] of policies.entries()) {
    const rows = Array.from({ length: n }, (_, i) =>
      virtual(policy, (seed + Math.imul(index + 1, 0x3a8f11) + i) >>> 0, i === 0),
    );
    if (directory) inputs.push({ policy, echo: rows.map((r) => r.mask) });
    const values = rows.map((x) => x.result);
    const cols = Object.keys(values[0]) as (keyof (typeof values)[number])[];
    const avg = Object.fromEntries(cols.map((k) => [k, average(values.map((x) => x[k]))]));
    const sd = Math.sqrt(values.reduce((m, x) => m + (x.delta - avg.delta) ** 2, 0) / (n - 1));
    const sdBase = Math.sqrt(values.reduce((m, x) => m + (x.beat - avg.beat) ** 2, 0) / (n - 1));
    const evidence = inference(
      rows.map((r, i) => ({
        data: r.row,
        firstCount: 0,
        id: String(i),
        v: 24,
        start: "2026-01-01",
        updated: "2026-01-01",
      })),
    );
    assert.equal(evidence.finished, n);
    assert.equal(evidence.matchingCount, n);
    assert.ok(Math.abs(evidence.effects.learning.gain! - avg.delta) < 0.000002);
    groups.push({ policy, n, ...avg, sd, sdBase, evidence });
  }
  if (directory) {
    // Optional synthetic training export. One bit per semantic decision.
    const schedule = [];
    let session = startStudy();
    for (let i = 0; i < 18; i++) {
      schedule.push({ cost: session.current!.forecast!.cost, topic: session.current!.topic });
      session = answerStudy(session, i, 0);
    }
    for (const [cost, topic] of probes) schedule.push({ cost, topic });
    writeFileSync(join(directory, "schedule.json"), JSON.stringify(schedule));
    writeFileSync(join(directory, "scripted.json"), JSON.stringify(inputs));
  }
  return { synthetic: true, n, seed, groups, seconds: (performance.now() - started) / 1000 };
}
if (process.argv[1]?.endsWith("virtualPlayers.mts")) {
  const n = Number(process.argv[2] ?? 256),
    seed = Number(process.argv[3] ?? 390171);
  assert.ok(Number.isSafeInteger(n) && n >= 2 && Number.isSafeInteger(seed));
  console.log(
    JSON.stringify(simulate(n, seed, process.argv[4] === "--export" ? process.argv[5] : undefined)),
  );
}
