import { forecastVisit, type Visit } from "./visit";
import { predict } from "./adaptive";
import { known, outcomesOf, ON } from "./calls";
import type { Book, Envelope } from "./envelopes";
import { GENESIS, seal } from "./seal";

/** A person can discuss a letter only after choosing to open it. A blind
 * demo held on a host's device must never surface in a later encounter. */
export function memories(book: Book, allowed: boolean) {
  if (!allowed) return [];
  return book.chain.filter(
    (e) =>
      e &&
      e.open &&
      !e.here &&
      e.did !== null &&
      known(e.kind) &&
      Number.isFinite(e.p) &&
      e.p >= 0 &&
      e.p <= 1 &&
      e.looks &&
      outcomesOf(e.kind).includes(e.did) &&
      outcomesOf(e.kind).includes(e.call),
  );
}

/** Direct comparison from the seal. Never reconstruct a past forecast from
 * today's history. No claim to know the motive behind a pass or time-out. */
export function trace(e: Envelope) {
  const prior = e.evidence?.baseline?.[e.call];
  const personal = e.evidence?.personal?.[e.call];
  return {
    match: e.call === e.did,
    passed: e.did === ON,
    prior:
      prior != null &&
      Number.isFinite(prior) &&
      prior >= 0 &&
      prior <= 1 &&
      personal != null &&
      Math.abs(personal - e.p) < 1e-6
        ? prior
        : null,
    previous: e.looks.same ? "same" : e.looks.family ? "family" : e.looks.anywhere ? "other" : "none",
    earlier: e.looks.same || e.looks.family || e.looks.anywhere,
  };
}

/**
 * A different question from the sealed "why". If the same situation arose
 * next, how much would including this memory change my prediction? Use the
 * same neutral prior in both runs and keep every other exclusion. Both
 * estimates are hypothetical and must stay out of the score.
 */
export function tryWithout(book: Book, allowed: boolean, ref: string) {
  const rows = memories(book, allowed);
  const item = rows.find((row) => row.ref === ref);
  if (!item) return null;
  const next = (include: boolean) =>
    predict(
      rows.map((row) => (row.ref === ref ? { ...row, ignored: !include } : row)),
      item.kind,
      item.arm,
      () => null,
      item.evidence?.pressure,
    ).call.dist[item.did!];
  return { using: next(true), skipping: next(false) };
}

export const prompts = [
  {
    kind: "heavy-jugs",
    help: "carry",
    tr: [
      "Kuyudayız. İki testiyle eve dönmeye çalışan biri var. Seni fark etmedi. Ne yaparsın?",
      "Bir testiyi taşırım",
    ],
    en: [
      "A stranger at the well struggles with two full jugs. They haven’t seen you. What do you do?",
      "Carry one jug",
    ],
  },
  {
    kind: "caught-lamb",
    help: "free-lamb",
    tr: ["Bir kuzunun ayağı çite takılmış. Çoban çok uzakta. Ne yaparsın?", "Kuzuyu kurtarırım"],
    en: ["A lamb is tangled in a fence. Its shepherd is a long way off. What do you do?", "Free the lamb"],
  },
  {
    kind: "dark-lantern",
    help: "walk",
    tr: ["Rüzgâr birinin fenerini söndürdü. Evi senin yoluna ters. Ne yaparsın?", "Evine kadar eşlik ederim"],
    en: ["The wind blew out someone’s lantern. Their house is out of your way. What do you do?", "Walk them home"],
  },
  {
    kind: "stuck-cart",
    help: "push",
    tr: ["Arabanın tekeri çamura saplanmış. Sahibi tek başına itiyor. Ne yaparsın?", "Arabayı iterim"],
    en: ["A cart is stuck in the mud. Its owner is pushing alone. What do you do?", "Help push the cart"],
  },
] as const;
export type Prompt = (typeof prompts)[number];

export type Practice = {
  kind: Prompt["kind"];
  did: string;
  arm: null;
};

export function reply(prompt: Prompt, assist: boolean): Practice {
  return { kind: prompt.kind, did: assist ? prompt.help : ON, arm: null };
}

/** Rehearsals never enter the village book, its count or the study. Only
 * deliberate answers from this rehearsal and currently enabled, opened
 * envelopes are used. A first observation in the room always comes before
 * the first guess. No population or LLM request. */
export async function anticipate(
  book: Book,
  allowed: boolean,
  notes: readonly Practice[],
  at: string,
  memory?: Visit,
) {
  if (!notes.length || notes.length >= prompts.length)
    throw new Error("A rehearsal needs a previous choice and a next scene.");
  const history = memories(book, allowed).filter((e) => !e.ignored);
  const prompt = prompts[notes.length]!;
  const { call, evidence } = predict([...history, ...notes], prompt.kind, null, () => null);
  // Only the private two-answer rehearsal can use this profile. Keep
  // the research book and all previously sealed predictions unchanged.
  if (memory) {
    const personal = forecastVisit(
      memory,
      prompt.kind === "dark-lantern" ? "delay" : "quick",
      prompt.kind === "caught-lamb" ? "animals" : "help",
    );
    if (personal.history && outcomesOf(prompt.kind).length === 2) {
      const share = Math.min(0.45, 0.15 + 0.03 * personal.history);
      const p = (1 - share) * call.dist[prompt.help]! + share * personal.p;
      call.outcome = p > 0.5 ? prompt.help : ON;
      call.p = Math.max(p, 1 - p);
      call.act = p > 0.5;
      evidence.personal = { [prompt.help]: p, [ON]: 1 - p };
    }
  }
  return seal(GENESIS, {
    n: 0,
    ref: "private-rehearsal",
    kind: prompt.kind,
    arm: null,
    call: call.outcome,
    p: call.p,
    chance: call.chance,
    act: call.act,
    words: null,
    crowd: null,
    twin: null,
    looks: call.looks,
    at,
    evidence,
  });
}
