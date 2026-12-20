import { readAreas } from "./villageContext";
import { readChallenge } from "./challenge";
import { nextSequence, predictTrial, readTrial, type Trial } from "./learning";
import { storyLength } from "./notes";
import type { Choice, Cost, Visit } from "./visit";

// Keep only actions and broad context. No text, timestamps, path, coordinates, item IDs or resident names.
export const domains = [
  "help",
  "animals",
  "people",
  "study",
  "collect",
  "make",
  "roam",
  "rest",
  "play",
  "trade",
  "pace",
] as const;
export type Domain = (typeof domains)[number];
export type Habit = {
  seq?: number;
  trial?: Trial;
  verb: string;
  resident?: string;
  kind: string;
  domain: Domain;
  predicted?: string;
  cost?: Cost;
  choice?: Choice;
  ignored?: boolean;
};
const words = (ids: string) => new Set(ids.split(" "));
const groups: [Domain, Set<string>][] = [
  ["animals", words("stroke feed scratch shoo chase free-lamb")],
  [
    "help",
    words(
      "help help-up give give-one give-two give-all give-bread lend lend-hand untangle walk help-home fetch-healer leave-herbs carry push haul free bail stop aside leave shut-gate stack tidy shut stand-by",
    ),
  ],
  [
    "people",
    words(
      "talk ask ask-work ask-more ask-need ask-place ask-next greet greet-warm knock wave join attend nod bow thank say-true say-tava sit-tea sit-with sit-close sit-far listen ask-end respect sorry agree differ point scold laugh back",
    ),
  ],
  [
    "study",
    words("search examine read look watch watch-sky peer-in look-up look-in look-out listen-edge touch map"),
  ],
  [
    "collect",
    words(
      "fish eat take take-it take-one take-all take-little pick-up catch drink dig harvest draw one-jar three-jars keep pack hold drop discard",
    ),
  ],
  [
    "make",
    words("make tend work build paint-door paint-walls turn lift plant dress place-square place-loose stake"),
  ],
  ["rest", words("rest lie sit sit-fire wait stay-out")],
  ["play", words("play to-alone to-others bet-even bet-long bet-safe dance")],
  ["trade", words("ask-back trade")],
  ["pace", words("run stroll")],
];
const quick = words(
  "help help-up aside stop shut shut-gate tidy free free-lamb stroke scratch greet greet-warm sorry thank",
);
const long = words(
  "tend work untangle walk fetch-healer help-home lend-hand push haul carry stack bail sit-with wait",
);
const give = words("give give-one give-two give-all give-bread lend leave-herbs feed");
const explicitNo = words("shoo chase first cut");
export function toHabit(verb: string, kind: string, predicted?: string): Habit {
  const domain = groups.find(([, set]) => set.has(verb))?.[0] ?? "roam";
  const h: Habit = { verb, kind, domain, ...(predicted ? { predicted } : {}) };
  if (quick.has(verb) || long.has(verb) || give.has(verb) || explicitNo.has(verb)) {
    h.cost = give.has(verb) ? "comfort" : long.has(verb) || verb === "cut" ? "delay" : "quick";
    h.choice = explicitNo.has(verb) ? 1 : 0;
  }
  return h;
}
export const memoryLimit = 160;
export const replyLimit = 96;
export function remember(s: Visit, h: Habit): Visit {
  const past = s.actions ?? [];
  // Long runs should not expel every encounter from memory.
  const same = past.filter((a) => a.domain === h.domain);
  const drop = same.length >= 32 ? same[0] : past.length >= memoryLimit ? past[0] : undefined;
  return {
    ...s,
    actions: [...(drop ? past.filter((a) => a !== drop) : past), { ...h, seq: nextSequence(s) }],
  };
}
export function historyOf(s: Visit) {
  const actions = (s.actions ?? []).filter((h) => !h.ignored);
  const tally = Object.fromEntries(domains.map((d) => [d, 0])) as Record<Domain, number>;
  let run = 0,
    walk = 0;
  for (const h of actions) {
    tally[h.domain]++;
    if (h.verb === "run") run++;
    if (h.verb === "stroll") walk++;
  }
  const interests = domains.filter((d) => d !== "pace" && tally[d] > 0).sort((a, b) => tally[b] - tally[a]);
  return { actions, tally, run, walk, interests, pace: (run + 1) / (run + walk + 2) };
}

// A habit is evidence for acting in a similar setting. An unrelated choice, or
// the absence of an action, supplies no negative observation. Repetition has a
// diminishing weight. Transfer to a different task is weaker than a direct reply.
export function contextEvidence(s: Visit, cost: Cost, topic?: Domain) {
  let mass = 0,
    support = 0;
  const seen = new Map<string, number>();
  const actions = s.actions ?? [];
  for (let i = actions.length - 1; i >= 0; i--) {
    const a = actions[i]!;
    if (a.ignored) continue;
    const related = a.cost === cost;
    const about = topic === a.domain;
    if (!related && !about) continue;
    // A choice to inspect a plant can support a request to inspect another plant,
    // never a claim about generosity. Movement changes pace only.
    if (!related && (!topic || topic === "help" || topic === "pace")) continue;
    const n = seen.get(a.verb) ?? 0;
    seen.set(a.verb, n + 1);
    const w = ((related ? 0.38 : 0) + (about ? 0.26 : 0)) * Math.pow(0.5, n);
    mass += w;
    support += w * (a.choice === 1 ? 0 : 1);
  }
  return { mass, support };
}
export function actionForecast<T extends { id: string }>(
  s: Visit,
  kind: string,
  available: readonly T[],
  resident?: string,
): { winner?: T; trial?: Trial } {
  if (!available.length) return {};
  const scores = available.map((v) => {
    const group = toHabit(v.id, kind).domain;
    let score = 0;
    let age = 0;
    for (const h of (s.actions ?? []).slice().reverse()) {
      if (h.ignored || h.domain === "pace") continue;
      const exact = h.verb === v.id;
      const known = s.areas && resident && h.resident === resident && kind === "conversation";
      score +=
        (known ? 2 : 1) *
        (exact ? (kind === h.kind ? 6 : 3) : group === h.domain ? 0.65 : 0) *
        Math.pow(0.96, age++);
    }
    for (const entry of s.log.slice(-24)) {
      if (entry.ignored || entry.delegated || !entry.topic || entry.topic !== group) continue;
      score += entry.choice === 0 ? 0.5 : -0.35;
    }
    return Math.max(0, score);
  });
  if (available.length === 1) return scores[0] > 0 ? { winner: available[0] } : {};
  const choices = available.map((v) => v.id);
  if (choices.length > 4 || new Set(choices).size !== choices.length) return {};
  const total = scores.reduce((sum, v) => sum + Math.sqrt(v), choices.length);
  const trial = predictTrial(
    s,
    { kind: "object", key: kind, choices },
    scores.map((v) => (1 + Math.sqrt(v)) / total),
  );
  const best = Math.max(...trial.p);
  const winner =
    trial.p.filter((v) => best - v < 1e-9).length === 1 ? available[trial.p.indexOf(best)] : undefined;
  return { trial, winner };
}
export function selectAction<T extends { id: string }>(s: Visit, kind: string, available: readonly T[]) {
  return actionForecast(s, kind, available).winner;
}
export function keyForMemory(subject: string) {
  return "echo.village.memory.v1." + (subject || "guest");
}
const validCost = (x: unknown) => x === "quick" || x === "delay" || x === "comfort";
const pick = (x: unknown) => x === 0 || x === 1;
const safe = (x: unknown) => typeof x === "string" && x.length <= 160 && /^[\w:./-]+$/.test(x);
export function packMemory(s: Visit) {
  // The ferry is separately opted into for this visit only.
  return JSON.stringify({
    version: 1,
    areas: s.areas,
    challenge: s.challenge,
    offset: s.offset ?? 0,
    log: s.log,
    actions: s.actions ?? [],
  });
}
export function readMemory(raw: string | null): Visit | null {
  if (!raw || raw.length > 360000) return null;
  try {
    const r = JSON.parse(raw);
    if (
      !r ||
      r.version !== 1 ||
      !Array.isArray(r.log) ||
      r.log.length > replyLimit ||
      !Number.isSafeInteger(r.offset) ||
      r.offset < 0 ||
      r.offset % 2 ||
      r.offset > 1e9 ||
      !Array.isArray(r.actions) ||
      r.actions.length > memoryLimit
    )
      return null;
    const areas = r.areas === undefined ? undefined : readAreas(r.areas);
    const seqs = new Set<number>();
    function sequence(id: number | undefined, t?: Trial) {
      if (id === undefined && !t) return;
      if (!id || !Number.isSafeInteger(id) || id < 1 || id > 1e10 || seqs.has(id))
        throw Error("Invalid observation order");
      seqs.add(id);
      return id;
    }
    const log: Visit["log"] = [];
    for (const x of r.log) {
      const f = x.forecast;
      if (
        !safe(x.speaker) ||
        !pick(x.choice) ||
        x.scene !== r.offset + log.length ||
        !validCost(x.cost) ||
        typeof x.delegated !== "boolean" ||
        (x.topic !== undefined && !domains.includes(x.topic)) ||
        !f ||
        x.cost !== f.cost ||
        ![f.p, f.baseline].every((y) => Number.isFinite(y) && y >= 0 && y <= 1) ||
        ![f.history, f.similar].every((y) => Number.isSafeInteger(y) && y >= 0) ||
        !(pick(f.call) || f.call === null)
      )
        return null;
      if (x.band !== undefined && (!areas || x.delegated || ![0, 1, 2].includes(x.band))) return null;
      const trial = readTrial(f.trial, x.choice === 0 ? "accept" : "decline", true);
      if (
        f.slot !== undefined &&
        (!Number.isInteger(f.slot) || f.slot < 0 || f.slot >= storyLength || f.slot % 2 !== x.scene % 2)
      )
        return null;
      if (trial && (x.delegated || f.slot === undefined || trial.p[0] !== f.p)) return null;
      const seq = sequence(x.seq, trial);
      if ((log.at(-1)?.seq ?? 0) >= (seq ?? Infinity) || (log.at(-1)?.seq && !seq)) return null;
      log.push({
        seq,
        scene: x.scene,
        choice: x.choice,
        speaker: x.speaker,
        ...(x.band !== undefined && { band: x.band }),
        topic: x.topic,
        cost: x.cost,
        delegated: x.delegated,
        ignored: typeof x.ignored === "boolean" ? x.ignored : undefined,
        forecast: {
          trial,
          slot: f.slot,
          cost: f.cost,
          p: f.p,
          baseline: f.baseline,
          history: f.history,
          similar: f.similar,
          call: f.call,
        },
      });
    }
    const actions: Habit[] = [];
    for (const h of r.actions) {
      if (!safe(h.verb) || !safe(h.kind)) return null;
      if (
        h.resident !== undefined &&
        (!areas || !safe(h.resident) || !["villager", "conversation"].includes(h.kind))
      )
        return null;
      const trial = readTrial(h.trial, h.verb);
      const seq = sequence(h.seq, trial);
      if ((actions.at(-1)?.seq ?? 0) >= (seq ?? Infinity) || (actions.at(-1)?.seq && !seq)) return null;
      actions.push({
        trial,
        seq,
        ...(h.resident !== undefined && { resident: h.resident }),
        ...toHabit(h.verb, h.kind, safe(h.predicted) ? h.predicted : undefined),
        ignored: typeof h.ignored === "boolean" ? h.ignored : undefined,
      });
    }
    return {
      ...(areas && { areas }),
      log,
      actions,
      challenge: readChallenge(r.challenge),
      offset: r.offset,
      initial: [],
    };
  } catch {
    return null;
  }
}
