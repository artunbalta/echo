import { verbOf, type ThingKind } from "@echo/planet";
import { assessRecord, type Standing, type Stakes, type TalkCall } from "./standing";
import { validKinds } from "./words";
import type { Visit, Cost } from "./visit";
import type { Trial } from "./learning";

// Group by the options offered, not the option the player picked. In
// particular, deciding against picking something up is also a gathering test.
export const scopes = {
  gather: ["Gathering", "Toplama", "low"],
  inspect: ["Exploring", "Keşif", "low"],
  pace: ["Pace", "Tempo", "low"],
  animal: ["Animal care", "Hayvan bakımı", "medium"],
  work: ["Village work", "Köy işleri", "medium"],
  valuable: ["Valuables", "Değerli eşyalar", "high"],
  greeting: ["Approaching people", "Birine yaklaşma", "medium"],
  conversation: ["Conversation", "Sohbet", "high"],
  quick: ["Small favours", "Küçük yardımlar", "medium"],
  delay: ["Giving time", "Zaman ayırma", "medium"],
  comfort: ["Sharing supplies", "Paylaşım", "high"],
} as const;
export type Scope = keyof typeof scopes;
export const noteScope = (cost: Cost): Scope => cost;
const gather = new Set(["pick-up", "harvest", "take-one", "keep", "fish", "dig", "catch", "draw"]);
const trade = new Set([
  "lend",
  "give",
  "give-one",
  "give-two",
  "trade",
  "give-all",
  "take-all",
  "bet-long",
  "discard",
]);
const animal = new Set(["stroke", "scratch", "feed", "shoo", "chase"]);
export function menuScope(kind: string, choices: readonly string[]): Scope {
  if (kind === "conversation") return "conversation";
  if (kind === "path") return "pace";
  const defs = validKinds.has(kind) ? choices.map((v) => verbOf(kind as ThingKind, v)) : [];
  if (choices.some((k) => trade.has(k)) || defs.some((v) => v?.stakes === "high" || v?.spends || v?.takes))
    return "valuable";
  if (choices.includes("talk")) return "greeting";
  if (choices.some((k) => animal.has(k))) return "animal";
  if (defs.some((v) => v?.stakes === "medium" || v?.deed)) return "work";
  return choices.some((k) => gather.has(k)) ? "gather" : "inspect";
}

type RecordOfPlay = {
  last?: Scope;
  observations: number;
  rows: Map<Scope, TalkCall[]>;
  seen: Map<Scope, number>;
};
const history = new WeakMap<Visit, RecordOfPlay>();
function collect(s: Visit) {
  const cached = history.get(s);
  if (cached) return cached;
  const rows = new Map<Scope, TalkCall[]>(),
    seen = new Map<Scope, number>();
  let last: Scope | undefined,
    seq = -1,
    observations = 0;
  function add(scope: Scope, t: Trial, pick: number, id: number) {
    if (pick < 0 || t.choices.length < 2) return;
    if (id > seq) {
      last = scope;
      seq = id;
    }
    observations++;
    seen.set(scope, (seen.get(scope) ?? 0) + 1);
    const p = Math.max(...t.p);
    if (t.p.filter((x) => p - x < 1e-9).length !== 1) return;
    if (!rows.has(scope)) rows.set(scope, []);
    rows.get(scope)!.push({ hit: t.p[pick] === p, p });
  }
  for (const a of s.actions ?? []) {
    if (!a.ignored && a.trial && a.seq)
      add(menuScope(a.kind, a.trial.choices), a.trial, a.trial.choices.indexOf(a.verb), a.seq);
  }
  for (const d of s.log) {
    if (!d.ignored && !d.delegated && d.forecast.trial && d.seq)
      add(noteScope(d.cost), d.forecast.trial, d.choice, d.seq);
  }
  const result = { rows, last, seen, observations };
  history.set(s, result);
  return result;
}
export type Evidence = Omit<Standing, "bucket">;
export function progress(r: Evidence) {
  // A score on the same scale as the risk line. A bar can cross the line
  // exactly when the full decision passes, including recency and calibration.
  const required = Math.round(r.needs.sure * 100);
  const support = Math.min(
    r.sure,
    r.looks >= r.needs.looks ? 1 : (r.needs.sure * r.looks) / r.needs.looks,
    r.recent + 0.1,
    r.overconfident ? Math.max(0, r.needs.sure - (r.gap - 0.15)) : 1,
  );
  const points = Math.floor(100 * support + 1e-10);
  const ready = r.level === "act";
  return {
    required,
    ready,
    score: ready ? Math.max(required, points) : Math.min(required - 1, Math.max(0, points)),
  };
}
export function readiness(s: Visit, focus?: Scope) {
  const { rows, last, seen, observations } = collect(s);
  const scope = focus ?? last ?? "inspect";
  const stakes: Stakes = scopes[scope][2];
  const stats = assessRecord(stakes, rows.get(scope) ?? []);
  return { ...stats, ...progress(stats), scope, seen: seen.get(scope) ?? 0, observations };
}
export function canChoose(s: Visit, kind: string, t?: Trial) {
  if (!t || t.p.filter((p) => Math.max(...t.p) - p < 1e-9).length !== 1) return false;
  const scope = menuScope(kind, t.choices);
  const r = readiness(s, scope);
  // This only grants a one-off local choice, never authority over other
  // people, inventory transfers, player speech or the signed room brief.
  return r.ready && scope !== "valuable" && Math.max(...t.p) >= r.needs.sure;
}
