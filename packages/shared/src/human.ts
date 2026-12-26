/**
 * Who's human? (DECISIONS C140): a game for people who know each other, in one copy of the village. Everybody looks
 * like a villager. Some of the bodies are friends; the rest are moved by the computer as a person moves one. Find your
 * friends, and do not be found.
 *
 * A GAME is three rounds of four minutes, each a new morning with a new body for everyone, and after each the table:
 * who was who, who found whom, who was walked past.
 *
 * WHAT IS TRUE OF EVERY PLAYER, and said at the door: some of the bodies are moved by the computer. Nothing anybody does
 * here is learned from, no echo stands in, and what is known of a player is the name they typed, for as long as the
 * room lasts.
 *
 * WHO PAYS. A game for up to four is free. A pass (`HumanPass`) opens larger ones: an evening, or a team's month.
 * Whoever opens the game has the pass; nobody they invite pays, signs up or installs anything.
 *
 * Pure. The room (apps/realtime) and the pages (apps/web) read these, so a number is one number.
 */

/** The Colyseus room name. */
export const HUMAN_ROOM = "human";

export const HUMAN = {
  rounds: 3,
  /** A round, the breath before it and the table after it, seconds. */
  roundS: 240,
  readyS: 5,
  tableS: 25,
  /** Every round begins at this hour of the village's day; four minutes later it is eight hours on. */
  hour: 9,
  /** In the lobby the day begins again once it is this late: nobody waits for their friends in the dark. */
  lobbyTill: 17,
  /** Somebody can be pointed at from this near, metres, and the room allows this much more for the way there. */
  pointM: 4,
  slackM: 2.5,
  /** After a wrong one, this long before the next, seconds. */
  waitS: 6,
  /** Points: a friend found; somebody who was not; being found; an errand run; at the well when the bell stops. */
  found: 3,
  wrong: -1,
  caught: -1,
  errand: 1,
  bell: 2,
  /** An errand is done by standing this near, metres, for this long, seconds; the next comes this long after. */
  errandM: 3,
  errandS: 2,
  errandEveryS: 35,
  /** The bell rings for the last of a round, seconds, and counts whoever is this near the well as it stops, metres. */
  bellS: 45,
  bellM: 9,
  /** Bodies the computer moves: never fewer, never more (`crowdFor`). */
  crowdLeast: 16,
  crowdMost: 54,
  /** How many may play: without a pass, with an evening's, and in one village at all. */
  free: 4,
  evening: 12,
  most: 16,
  /** Games a pass may have open at one time. */
  eveningRooms: 1,
  teamRooms: 3,
  /** How long an evening lasts, hours. */
  eveningH: 24,
  nameMax: 20,
} as const;

/**
 * How many bodies the computer moves for `players` people: enough that pointing at anybody at all loses. Somebody who
 * points without looking finds a friend `(players - 1) / (players - 1 + crowd)` of the time, and what that is worth is
 * below nothing for any number of players (tests/human.test.ts).
 */
export const crowdFor = (players: number): number => Math.max(HUMAN.crowdLeast, Math.min(HUMAN.crowdMost, 3 * players + 6));

/** What pointing at anybody at all is worth, points a time. Below nothing, or looking would not be the game. */
export const blindPoint = (players: number, crowd = crowdFor(players)): number => {
  const p = Math.max(0, players - 1) / (Math.max(0, players - 1) + crowd);
  return p * HUMAN.found + (1 - p) * HUMAN.wrong;
};

/** What a page sends: who it points at (a body, or `villager` for one of the village's own), and, from the host, begin. */
export const HUMAN_C2S = { POINT: "humanPoint", START: "humanStart" } as const;
/**
 * What the room sends: how the game stands (`GAME`, on coming in and whenever it changes), how this player stands
 * (`MINE`), what came of pointing (`POINTED`), that they were found (`CAUGHT`), and that this connection is over (`OVER`).
 */
export const HUMAN_S2C = { GAME: "humanGame", MINE: "humanMine", POINTED: "humanPointed", CAUGHT: "humanCaught", OVER: "humanOver" } as const;

export type HumanPhase = "lobby" | "ready" | "round" | "table" | "over";

export interface HumanMate {
  n: number;
  name: string;
  /** In the room now. */
  here: boolean;
}

/** One player on the table after a round. */
export interface HumanRow {
  n: number;
  name: string;
  /** In all, and in this round. */
  points: number;
  round: number;
  found: number;
  wrong: number;
  caught: number;
  /** How many times a friend stood close to them and went by without a word. */
  passed: number;
  /** The looks they wore in this round, first to last: the page names them as it named them on their plates. */
  looks: { seed: string; age: number; trade: string }[];
}

export interface HumanGameMsg {
  /** The server's clock when sent, ms. */
  now: number;
  phase: HumanPhase;
  /** 1 to `HUMAN.rounds`; 0 in the lobby. */
  round: number;
  /** When this phase ends, ms; 0 when it waits for the host. */
  until: number;
  /** The epoch the village's clock runs from, so that it is the same hour on every page and in the room. */
  epochMs: number;
  /** You, and whoever may begin. */
  you: number;
  host: number;
  /** How many may play here. */
  seats: number;
  /** Bodies the computer moves now. */
  crowd: number;
  mates: HumanMate[];
  /** After a round and at the end. */
  table?: HumanRow[];
}

export type ErrandKind = "well" | "bench" | "ruin" | "house" | "dock" | "field" | "boat";
export interface HumanMineMsg {
  points: number;
  /** Until when pointing waits, ms by the server's clock. */
  waitUntil: number;
  /** Where to go now, planet-local metres; null between two. */
  errand: { kind: ErrandKind; x: number; y: number } | null;
}
export interface HumanPointedMsg {
  hit: boolean;
  /** Who it was, when it was a friend. */
  name?: string;
}
export interface HumanCaughtMsg {
  by: string;
}
export interface HumanOverMsg {
  /** Another page has this player now. */
  reason: "replaced";
}

/** The two lines the end is remembered by, or null where nobody earned it. */
export function humanHonours(rows: readonly HumanRow[]): { hidden: HumanRow | null; eye: HumanRow | null } {
  const hidden = [...rows].filter((r) => r.passed > 0).sort((a, b) => a.caught - b.caught || b.passed - a.passed || b.points - a.points)[0] ?? null;
  const sure = (r: HumanRow) => (r.found + 1) / (r.found + r.wrong + 2);
  const eye = [...rows].filter((r) => r.found > 0).sort((a, b) => sure(b) * b.found - sure(a) * a.found || b.points - a.points)[0] ?? null;
  return { hidden, eye };
}

/** A name as somebody typed it: one line, no longer than `HUMAN.nameMax`, or null for none. */
export function readHumanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = [...raw.normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, HUMAN.nameMax).join("").trim();
  return name || null;
}

/** The epoch from which it is `hour` in the village at `now`, no more than half a village day from `epochMs`: the same people, on that day or the one beside it. */
export function epochFor(epochMs: number, dayMs: number, now: number, hour: number): number {
  const days = (now - epochMs) / dayMs, is = days - Math.floor(days);
  let by = hour / 24 - is;
  if (by > 0.5) by -= 1;
  if (by < -0.5) by += 1;
  return Math.round(epochMs - by * dayMs);
}

/**
 * The ticket into a game (`signHuman`): which game, which player, and for whoever opens it how many may play. Handed by
 * the POST behind "Open a game" or "Come in". Only a host's ticket makes a room; everybody else's comes into one.
 */
export interface HumanTicket {
  code: string;
  cell: string;
  /** The player: drawn when they came to the door, and theirs until the game is gone. Not who they are anywhere else. */
  sub: string;
  name: string;
  host: boolean;
  /** With a host's: how many may play, whose pass it is, and how many games that pass may have open. */
  seats: number;
  pass: string | null;
  rooms: number;
  /** ms */
  exp: number;
}

export type HumanPassKind = "evening" | "team";
/** What was bought (or given): kept by whoever has the pass, signed (`signHumanPass`), and written down nowhere else. */
export interface HumanPass {
  id: string;
  kind: HumanPassKind;
  /** ms */
  from: number;
  exp: number;
  /** Stripe's own name for the subscription behind a team's: asked again when the pass runs out. */
  sub?: string;
  /** Paid for, given, or a practice till on somebody's own computer. */
  by: "paid" | "given" | "practice";
}
export const seatsOf = (p: HumanPass | null): number => (!p ? HUMAN.free : p.kind === "team" ? HUMAN.most : HUMAN.evening);
export const roomsOf = (p: HumanPass | null): number => (p?.kind === "team" ? HUMAN.teamRooms : HUMAN.eveningRooms);

/** What a pass costs, in cents. */
export const HUMAN_PRICE: Record<HumanPassKind, number> = { evening: 1200, team: 14900 };
