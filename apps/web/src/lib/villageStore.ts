import { packNote,unpackNote,type Topic } from "./villagerRecall";
/**
 * Where a village's changes and its villagers' memories are kept (DECISIONS C44, migration 0019).
 *
 * TWO BACKENDS, ONE SHAPE. Supabase, through the service role, wherever it is configured; and an
 * in-process store when `VILLAGE_STORE=memory`, for the tests and for a machine whose database is
 * behind — it forgets everything on restart and says so in the log. Neither is chosen silently: with
 * no Supabase and no flag there is no store, and the world is the seed's.
 *
 * FAILURE IS NAMED, NOT SWALLOWED. Every read answers `null` when the store could not be asked (a
 * missing table, a timeout), which callers keep apart from "asked, and there is nothing": a route
 * that cannot read a village's changes must not WRITE one, because it would be deciding against a
 * world it did not see.
 */
import "server-only";

import { WRONGS, type Deed, type Home, type Landing, type LifeChange, type Look, type Pack, type Staging, type WorldEffect } from "@echo/planet";
import { worldKey, worldOf, type AwayEntry, type Recap } from "@echo/shared";

import { sealed } from "@/lib/sealed";
import { adminClient } from "@/lib/supabaseAdmin";
import type { DemoVisit, EchoInvite, EchoMeeting, EchoPair, Outing } from "@/lib/echoTypes";
import type { Bar, CellTraces, ModerationEntry, Report, Traces } from "@/lib/moderationTypes";
import type { PilotMoment, PilotPerson, PilotRating } from "@/lib/pilot";
import { STUDY, circleTablesOn, type PilotCircle } from "@/lib/pilotCircles";

export interface VillagerMemory {
  topics?: Topic[];
  /** Version of the private record as read from persistent storage. */
  updatedAt?: string;
  /** In the villager's words. */
  note: string;
  /** Conversations begun, this one included once it has begun. */
  meetings: number;
  firstDay: number;
  lastDay: number;
}

/**
 * One settled call, as it is kept for an echo that stands in for its person (C103): the moment, the call
 * sealed before it and how sure, and what the person did. Nothing else of the envelope is kept.
 */
export interface KeptLook {
  /** The envelope's hash in the browser's chain (`seal.ts`). */
  seal: string;
  cell: string;
  kind: string;
  arm: string | null;
  call: string;
  p: number;
  did: string;
  sealedAt: string;
}

/** What an echo did while it kept its person's body in a room (C105), as the room reported it. */
export interface AwayRecord {
  cell: string;
  room: string;
  /** ms */
  since: number;
  until: number;
  log: AwayEntry[];
  /** The short story of it, where the echo played (C119). Its moments are sealed, and the key is their browser's: they cannot be read here. */
  recap?: Recap;
}
/** The one column a record's lines are kept in: the log alone, as before C119, or the log and the recap together. */
export const awayColumn = (r: AwayRecord): unknown => (r.recap ? { log: r.log, recap: r.recap } : r.log);
export const awayLines = (v: unknown): Pick<AwayRecord, "log" | "recap"> => (Array.isArray(v) ? { log: v as AwayEntry[] } : (v as Pick<AwayRecord, "log" | "recap">));

/** "That was not me" (C105): one moment the echo met, and the call it made there. */
export interface Veto {
  /** The moment's time as the room logged it, ms. */
  at: number;
  kind: string;
  call: string;
}

/** One line a person typed while they let their words be kept (C108). */
export interface KeptLine {
  /** ISO time it was said. */
  at: string;
  cell: string;
  /** The village room's code, or null for the open world. */
  room: string | null;
  /** To a villager, to someone in a room, or aloud in one. */
  to: "villager" | "person" | "aloud";
  /** What a villager had just said to them; never another person's words. */
  heard: string | null;
  said: string;
}

/** One guess an echo sealed before its person answered a villager, settled (C108). */
export interface TalkLook {
  /** The hash of what was sealed. */
  seal: string;
  cell: string;
  /** What the villager said. */
  heard: string;
  guess: string;
  /** How sure the echo said it was. */
  p: number;
  /** What the person answered. */
  said: string;
  /** Whether a model found the two meant the same and sounded the same. */
  hit: boolean;
  /** The model's few words on why. */
  why: string | null;
  sealedAt: string;
}

export interface VillageStore {
  readonly kind: "supabase" | "memory";
  /** Every change for a cell, in the order made. Null: the store could not be read. */
  changesFor(cell: string): Promise<LifeChange[] | null>;
  /** Record a change. Null: it was not recorded. */
  addChange(cell: string, change: Omit<LifeChange, "id">, subject: string): Promise<LifeChange | null>;
  /** What this villager remembers of this stranger: a memory, nothing (never met), or null (unreadable). */
  memoryOf(subject: string, cell: string, person: string): Promise<VillagerMemory | "none" | null>;
  remember(subject: string, cell: string, person: string, memory: VillagerMemory, expected?:VillagerMemory|"none"): Promise<boolean>;
  forget(subject: string, cell: string, person: string): Promise<boolean>;
  /** Everyone, in every village, this stranger has talked to (C53): newest first, at most `limit`. Null: unreadable. */
  metBy(subject: string, limit: number): Promise<{ cell: string; person: string; meetings: number; lastDay: number }[] | null>;
  /** The marks on a cell that have not healed by `day` (C45). Null: unreadable. */
  effectsFor(cell: string, day: number): Promise<WorldEffect[] | null>;
  addEffect(cell: string, effect: Omit<WorldEffect, "id">, subject: string): Promise<WorldEffect | null>;
  /** One stranger's deeds in one cell (C45). Null: unreadable. */
  deedsFor(subject: string, cell: string): Promise<Deed[] | null>;
  addDeed(subject: string, cell: string, deed: Omit<Deed, "id">): Promise<Deed | null>;
  /** What a stranger carries (C47). Null: unreadable. An empty pack for someone who has never carried anything. */
  packOf(subject: string): Promise<Pack | null>;
  setPack(subject: string, pack: Pack): Promise<boolean>;
  /** Where one stranger has come ashore from the sea in one cell (C57), oldest first. Null: unreadable. */
  landingsIn(subject: string, cell: string): Promise<Landing[] | null>;
  addLanding(subject: string, cell: string, landing: Omit<Landing, "id">): Promise<Landing | null>;
  /** A stranger's own house (C59): theirs, wherever it is; null for none, undefined when unreadable. */
  homeOf(subject: string): Promise<Home | null | undefined>;
  /** The house on a parcel, whoever's it is (a parcel has one owner). Never says whose. */
  homeIn(cell: string): Promise<Home | null | undefined>;
  saveHome(subject: string, home: Home): Promise<boolean>;
  /** A stranger's own look (C59): {} for none yet, null when unreadable. */
  lookOf(subject: string): Promise<Look | null>;
  setLook(subject: string, look: Look): Promise<boolean>;
  /** What the director has set out for a stranger (C63), newest first, the last 50. Null: unreadable. */
  stagingsOf(subject: string): Promise<Staging[] | null>;
  /** Write one, new or answered. */
  saveStaging(s: Staging): Promise<boolean>;
  /** When and where a stranger was last in the world (C64): null for never, undefined when unreadable. */
  seenOf(subject: string): Promise<{ at: string; cell: string } | null | undefined>;
  markSeen(subject: string, cell: string, at: string): Promise<boolean>;
  /** The echo's outings for a stranger (C64), newest first, the last 10. Null: unreadable. */
  outingsOf(subject: string): Promise<Outing[] | null>;
  saveOuting(o: Outing): Promise<boolean>;
  // ── moderation (C67) ──
  /** Who left what in a cell since a world day, by subject (never the changes the moderators made). */
  tracesIn(cell: string, sinceDay: number): Promise<CellTraces[] | null>;
  /** Everything one stranger has left in the shared world. */
  tracesOf(subject: string): Promise<Traces | null>;
  deleteChange(cell: string, id: string): Promise<boolean>;
  /** A mark healed: it lasts until this day, no longer. */
  healMark(cell: string, id: string, day: number): Promise<boolean>;
  /** The villagers forget what this stranger did, everywhere. */
  forgetDeeds(subject: string): Promise<boolean>;
  removeHome(subject: string): Promise<boolean>;
  addReport(r: Omit<Report, "id">): Promise<Report | null>;
  reports(limit: number): Promise<Report[] | null>;
  resolveReport(id: string, by: string, outcome: string, at: string): Promise<boolean>;
  barOf(subject: string): Promise<Bar | null | undefined>;
  bar(b: Bar): Promise<boolean>;
  lift(subject: string): Promise<boolean>;
  logModeration(e: Omit<ModerationEntry, "id">): Promise<boolean>;
  moderationLog(limit: number): Promise<ModerationEntry[] | null>;
  // ── two echoes meeting (C71) ──
  addInvite(i: EchoInvite): Promise<boolean>;
  /** An invite by its code: null for none, undefined when unreadable. */
  inviteOf(code: string): Promise<EchoInvite | null | undefined>;
  dropInvite(code: string): Promise<boolean>;
  /** "exists" when these two are already paired, whichever of them asked. */
  addPair(p: EchoPair): Promise<"added" | "exists" | "failed">;
  pairsOf(subject: string): Promise<EchoPair[] | null>;
  dropPair(id: string): Promise<boolean>;
  /** Write a meeting only if none has its id yet: the first to plan it wins. */
  claimMeeting(m: EchoMeeting): Promise<boolean>;
  /**
   * Take a meeting to fill: `planned` (or `making` begun before `staleBefore`, a fill that died) becomes
   * `making`, for exactly one caller. False when someone else has it, or it is done.
   */
  takeMeeting(id: string, staleBefore: string, at: string): Promise<boolean>;
  saveMeeting(m: EchoMeeting): Promise<boolean>;
  /** A person's meetings, either side, newest first. Null: unreadable. */
  meetingsOf(subject: string, limit: number): Promise<EchoMeeting[] | null>;
  /** One person's answers, and only theirs: their own column, never the other's. */
  answerMeeting(id: string, side: "a" | "b", feedback: Record<string, boolean>): Promise<boolean>;
  /** Told to one person: their own column. */
  readMeeting(id: string, side: "a" | "b", at: string): Promise<boolean>;
  // ── five minutes to you (C72) ──
  /** A visitor's visit: null for none, undefined when unreadable. */
  demoVisitOf(subject: string): Promise<DemoVisit | null | undefined>;
  saveDemoVisit(v: DemoVisit): Promise<boolean>;
  dropDemoVisit(subject: string): Promise<boolean>;
  /** Visits whose voice is past its day and not yet deleted. Null: unreadable. */
  demoVoicesDue(now: string): Promise<DemoVisit[] | null>;
  /** Visits begun before a moment, oldest first, a few at a time. Null: unreadable. */
  demoVisitsBefore(at: string, limit: number): Promise<DemoVisit[] | null>;
  // ── the pilot village (C75) ──
  /** A pilot person: null for none, undefined when unreadable. */
  pilotPersonOf(subject: string): Promise<PilotPerson | null | undefined>;
  /** Write one. False when it was not written, including a nickname someone else in their circle has. */
  savePilotPerson(p: PilotPerson): Promise<boolean>;
  /** Everyone in one circle ("study" for the owner's study, C83), oldest first. Null: unreadable. */
  pilotPeople(circle: string): Promise<PilotPerson[] | null>;
  /** One friend's rating of another in the same circle, written over any earlier one of theirs. */
  savePilotRating(r: PilotRating, circle: string): Promise<boolean>;
  /** Every rating in one circle. Null: unreadable. */
  pilotRatings(circle: string): Promise<PilotRating[] | null>;
  /** A circle (C83) by id, or by the hash of its code: null for none, undefined when unreadable. */
  pilotCircle(by: { id: string } | { codeHash: string }): Promise<PilotCircle | null | undefined>;
  /** Write a new circle. False when not written, including a code hash or id already taken. */
  savePilotCircle(c: PilotCircle): Promise<boolean>;
  /** The owner's groups (C85), oldest first. Null: unreadable. */
  pilotGroups(): Promise<PilotCircle[] | null>;
  /** A person who asked to join a group and was told no (C85): their row, gone. False when not removed. */
  dropPilotPerson(subject: string): Promise<boolean>;
  /**
   * The moments a pilot participant met (C87, migration 0039), each written once by its reference:
   * the analysis's denominator, never the engine's. False when not written (0039 not applied, say).
   */
  savePilotMoments(rows: PilotMoment[]): Promise<boolean>;
  /** One person's moments, in the order they were met. Null: unreadable (0039 not applied, say). */
  pilotMomentsOf(subject: string): Promise<PilotMoment[] | null>;
  /** Whether this person lets their echo keep their body in a village room when they leave it (C103). Null: unreadable. */
  standInOf(subject: string): Promise<boolean | null>;
  /** Yes keeps their settled calls from now on; no deletes the yes and every call kept (0042). */
  setStandIn(subject: string, on: boolean): Promise<boolean>;
  /** Keep settled calls; a seal already kept is not kept again. The seals now kept, or null: nothing was kept. */
  keepLooks(subject: string, rows: readonly KeptLook[]): Promise<string[] | null>;
  /** Every settled call kept for this person, oldest first. Null: unreadable. */
  looksOf(subject: string): Promise<KeptLook[] | null>;
  /** Keep what their echo did while it kept their body (C105); one per keeping. False: not kept. */
  keepAway(subject: string, record: AwayRecord): Promise<boolean>;
  /** The last `limit` keepings, newest first. Null: unreadable. */
  awayOf(subject: string, limit?: number): Promise<AwayRecord[] | null>;
  /** "That was not me" of one moment; once per moment. False: not kept. */
  keepVeto(subject: string, veto: Veto): Promise<boolean>;
  /** Every veto of theirs. Null: unreadable. */
  vetoesOf(subject: string): Promise<Veto[] | null>;
  /** Whether this person lets what they say be kept, for their echo to learn to talk from (C108). Null: unreadable. */
  wordsOf(subject: string): Promise<boolean | null>;
  /** Yes keeps their lines and their echo's guesses from now on; no deletes the yes and all of them (0043). */
  setWords(subject: string, on: boolean): Promise<boolean>;
  /** Keep one line. False: not kept. */
  keepLine(subject: string, line: KeptLine): Promise<boolean>;
  /** Their last `limit` lines, newest first. Null: unreadable. */
  linesOf(subject: string, limit: number): Promise<KeptLine[] | null>;
  /** Keep one settled guess; a seal already kept is not kept again. False: not kept. */
  keepTalkLook(subject: string, look: TalkLook): Promise<boolean>;
  /** Every settled guess of theirs, oldest first. Null: unreadable. */
  talkLooksOf(subject: string): Promise<TalkLook[] | null>;
  /**
   * Everything of one person this store holds, gone (§13): in the in-process store, every map, with the
   * world's history kept and made nameless (C44, C45). Against Supabase it does nothing, because
   * `api/account/delete` deletes and nulls the same rows by REST, table by table, and says which failed.
   */
  forgetSubject(subject: string): Promise<boolean>;
}

/** The subject the moderators write their own changes under: never a stranger's, never undone. */
export const MODERATION_SUBJECT = "moderation";

interface OutingRow {
  id: string;
  subject: string;
  cell: string | null;
  village: string | null;
  away_from: string;
  away_to: string;
  made_at: string;
  read_at: string | null;
  encounters: Outing["encounters"] | null;
  waits: Outing["waits"];
  reason: string | null;
}

const outingFromRow = (r: OutingRow): Outing => ({
  id: r.id,
  subject: r.subject,
  cell: r.cell,
  village: r.village,
  awayFrom: new Date(r.away_from).toISOString(),
  awayTo: new Date(r.away_to).toISOString(),
  madeAt: new Date(r.made_at).toISOString(),
  readAt: r.read_at ? new Date(r.read_at).toISOString() : null,
  encounters: r.encounters ?? [],
  waits: r.waits ?? null,
  reason: r.reason,
});

const STAGING_COLUMNS = "id, subject, cell, situation, x, y, facing, owner, owner_name, info_gain, created_at, resolved, resolved_at";

interface StagingRow {
  id: string;
  subject: string;
  cell: string;
  situation: Staging["situation"];
  x: number;
  y: number;
  facing: number;
  owner: string | null;
  owner_name: string | null;
  info_gain: number | null;
  created_at: string;
  resolved: string | null;
  resolved_at: string | null;
}

const stagingFromRow = (r: StagingRow): Staging => ({
  id: r.id,
  subject: r.subject,
  cell: r.cell,
  situation: r.situation,
  x: r.x,
  y: r.y,
  facing: r.facing,
  owner: r.owner,
  ownerName: r.owner_name,
  infoGain: r.info_gain,
  createdAt: new Date(r.created_at).toISOString(),
  resolved: r.resolved,
  resolvedAt: r.resolved_at ? new Date(r.resolved_at).toISOString() : null,
});

interface HomeRow {
  cell: string;
  x: number;
  y: number;
  facing: number;
  stage: number;
  colours: Home["colours"] | null;
  items: Home["items"] | null;
  made_day: number;
}
const homeFromRow = (r: HomeRow): Home => ({ cell: r.cell, x: r.x, y: r.y, facing: r.facing, stage: r.stage, colours: r.colours ?? {}, items: r.items ?? [], madeDay: r.made_day });
const HOME_COLUMNS = "cell, x, y, facing, stage, colours, items, made_day";

interface LandingRow {
  id: number;
  from_cell: string;
  from_name: string | null;
  side: Landing["side"];
  rings: number;
  day: number;
  hour: number;
  witnesses: string[];
}
const landingFromRow = (r: LandingRow): Landing => ({ id: `l${r.id}`, fromCell: r.from_cell, fromName: r.from_name, side: r.side, rings: r.rings, day: r.day, hour: r.hour, witnesses: r.witnesses ?? [] });

interface EffectRow {
  id: number;
  thing: string;
  kind: WorldEffect["kind"];
  day: number;
  until_day: number;
}
const effectFromRow = (r: EffectRow): WorldEffect => ({ id: `e${r.id}`, thing: r.thing, kind: r.kind, day: r.day, untilDay: r.until_day });

interface DeedRow {
  id: number;
  verb: string;
  kind: string;
  thing: string;
  thing_name: string;
  reading: Deed["reading"];
  weight: Deed["weight"];
  day: number;
  hour: number;
  witnesses: string[];
  owners: string[];
  item?: string | null;
  met?: string[] | null;
  got?: string | null;
}
const deedFromRow = (r: DeedRow): Deed => ({
  id: `d${r.id}`,
  verb: r.verb,
  kind: r.kind,
  thing: r.thing,
  thingName: r.thing_name,
  reading: r.reading,
  weight: r.weight,
  day: r.day,
  hour: r.hour,
  witnesses: r.witnesses ?? [],
  owners: r.owners ?? [],
  ...(r.item ? { item: r.item } : {}),
  ...(r.met && r.met.length > 0 ? { met: r.met } : {}),
  ...(r.got ? { got: r.got } : {}),
});

/** Ids are compared as strings in `byMade`, so they are padded to sort the way they were made. */
const changeId = (n: number | string) => `c${String(n).padStart(12, "0")}`;
const numOf = (id: string) => Number(id.replace(/^[a-z]+/, ""));


interface ChangeRow {
  id: number;
  person: string;
  kind: LifeChange["kind"];
  made_day: number;
  day: number;
  occupation: string | null;
  goal: string | null;
  target: string | null;
  goal_id: string | null;
  to_cell?: string | null;
  from_cell?: string | null;
  spec?: LifeChange["spec"] | null;
  by?: LifeChange["by"] | null;
}

function fromRow(r: ChangeRow): LifeChange {
  return {
    id: changeId(r.id),
    person: r.person,
    kind: r.kind,
    madeDay: r.made_day,
    day: r.day,
    ...(r.occupation ? { occupation: r.occupation as LifeChange["occupation"] } : {}),
    ...(r.goal ? { goal: r.goal as LifeChange["goal"] } : {}),
    ...(r.target ? { target: r.target } : {}),
    ...(r.goal_id ? { goalId: r.goal_id } : {}),
    ...(r.to_cell ? { toCell: r.to_cell } : {}),
    ...(r.from_cell ? { fromCell: r.from_cell } : {}),
    ...(r.spec ? { spec: r.spec } : {}),
    ...(r.by ? { by: r.by } : {}),
  };
}

interface MeetingRow {
  id: string;
  pair: string;
  a: string;
  b: string;
  a_name: string;
  b_name: string;
  status: EchoMeeting["status"];
  away_from: string;
  away_to: string;
  cell: string | null;
  village: string | null;
  day: number | null;
  hour: number | null;
  x: number | null;
  y: number | null;
  topic: string | null;
  lines: EchoMeeting["lines"] | null;
  witnesses: string[] | null;
  made_at: string;
  making_at: string | null;
  read_a: string | null;
  read_b: string | null;
  feedback_a: Record<string, boolean> | null;
  feedback_b: Record<string, boolean> | null;
  reason: string | null;
}
const iso = (t: string | null) => (t ? new Date(t).toISOString() : null);
const meetingFromRow = (r: MeetingRow): EchoMeeting => ({
  id: r.id,
  pair: r.pair,
  a: r.a,
  b: r.b,
  aName: r.a_name,
  bName: r.b_name,
  status: r.status,
  from: new Date(r.away_from).toISOString(),
  to: new Date(r.away_to).toISOString(),
  cell: r.cell,
  village: r.village,
  day: r.day,
  hour: r.hour,
  x: r.x,
  y: r.y,
  topic: r.topic,
  lines: r.lines ?? [],
  witnesses: r.witnesses ?? [],
  madeAt: new Date(r.made_at).toISOString(),
  makingAt: iso(r.making_at),
  readA: iso(r.read_a),
  readB: iso(r.read_b),
  feedbackA: r.feedback_a ?? {},
  feedbackB: r.feedback_b ?? {},
  reason: r.reason,
});
const meetingRow = (m: EchoMeeting): MeetingRow => ({
  id: m.id,
  pair: m.pair,
  a: m.a,
  b: m.b,
  a_name: m.aName,
  b_name: m.bName,
  status: m.status,
  away_from: m.from,
  away_to: m.to,
  cell: m.cell,
  village: m.village,
  day: m.day,
  hour: m.hour,
  x: m.x,
  y: m.y,
  topic: m.topic,
  lines: m.lines,
  witnesses: m.witnesses,
  made_at: m.madeAt,
  making_at: m.makingAt,
  read_a: m.readA,
  read_b: m.readB,
  feedback_a: m.feedbackA,
  feedback_b: m.feedbackB,
  reason: m.reason,
});
const MEETING_COLUMNS = "id, pair, a, b, a_name, b_name, status, away_from, away_to, cell, village, day, hour, x, y, topic, lines, witnesses, made_at, making_at, read_a, read_b, feedback_a, feedback_b, reason";
const pairFromRow = (r: { id: string; a: string; b: string; a_name: string; b_name: string; created_at: string }): EchoPair => ({ id: r.id, a: r.a, b: r.b, aName: r.a_name, bName: r.b_name, createdAt: new Date(r.created_at).toISOString() });
interface DemoRow {
  subject: string;
  host: string;
  name: string;
  started_at: string;
  voice_id: string | null;
  voice_until: string | null;
  voice_deleted_at: string | null;
}
const DEMO_COLUMNS = "subject, host, name, started_at, voice_id, voice_until, voice_deleted_at";
interface PilotRow {
  subject: string;
  /** Only read with circles or groups on (migrations 0037 and 0038). */
  circle?: string;
  research_at?: string | null;
  waiting_since?: string | null;
  nickname: string;
  joined_at: string;
  consent_at: string;
  self_axes: number[];
  stated: PilotPerson["stated"];
  sessions: PilotPerson["sessions"];
  settled: PilotPerson["settled"] | null;
}
const PILOT_COLUMNS = "subject, nickname, joined_at, consent_at, self_axes, stated, sessions, settled";
// With circles and groups off the store reads the tables as they were before 0037, so the study runs either way.
const pilotColumns = () => (circleTablesOn() ? `${PILOT_COLUMNS}, circle, research_at, waiting_since` : PILOT_COLUMNS);
const pilotFromRow = (r: PilotRow): PilotPerson => ({
  subject: r.subject,
  circle: r.circle ?? STUDY,
  nickname: r.nickname,
  joinedAt: new Date(r.joined_at).toISOString(),
  consentAt: new Date(r.consent_at).toISOString(),
  // In the study the one yes is to the research; elsewhere research is a yes of its own.
  researchAt: r.circle && r.circle !== STUDY ? iso(r.research_at ?? null) : new Date(r.consent_at).toISOString(),
  waitingSince: iso(r.waiting_since ?? null),
  self: r.self_axes,
  stated: r.stated,
  sessions: r.sessions ?? [],
  settled: r.settled ?? {},
});
interface CircleRow {
  id: string;
  code_hash: string;
  created_by: string | null;
  created_at: string;
  visits: number;
  research: boolean;
  name: string | null;
  code: string | null;
  owner: boolean;
  approval: boolean;
}
const CIRCLE_COLUMNS = "id, code_hash, created_by, created_at, visits, research, name, code, owner, approval";
const circleFromRow = (r: CircleRow): PilotCircle => ({
  id: r.id,
  codeHash: r.code_hash,
  createdBy: r.created_by,
  createdAt: new Date(r.created_at).toISOString(),
  visits: r.visits === 2 ? 2 : 3,
  research: r.research,
  name: r.name,
  code: r.code,
  owner: r.owner,
  approval: r.approval,
});
const pilotRatingFromRow = (r: { rater: string; ratee: string; know: number; axes: number[] | null; predicted?: PilotRating["predicted"]; created_at: string }): PilotRating => ({
  rater: r.rater,
  ratee: r.ratee,
  know: r.know as PilotRating["know"],
  axes: r.axes,
  predicted: r.predicted ?? null,
  at: new Date(r.created_at).toISOString(),
});
const demoFromRow = (r: DemoRow): DemoVisit => ({ subject: r.subject, host: r.host, name: r.name, startedAt: new Date(r.started_at).toISOString(), voiceId: r.voice_id, voiceUntil: iso(r.voice_until), voiceDeletedAt: iso(r.voice_deleted_at) });

function supabaseStore(): VillageStore | null {
  const admin = adminClient();
  if (!admin) return null;
  const warn = (what: string, message: string) => console.warn(`[village-store] ${what} failed: ${message}`);
  return {
    kind: "supabase",
    async changesFor(cell) {
      const { data, error } = await admin
        .from("village_changes")
        .select("id, person, kind, made_day, day, occupation, goal, target, goal_id, to_cell, from_cell, spec, by")
        .eq("cell", cell)
        .order("id", { ascending: true })
        .limit(5000);
      if (error) return warn("changesFor", error.message), null;
      return (data as ChangeRow[]).map(fromRow);
    },
    async addChange(cell, c, subject) {
      const { data, error } = await admin
        .from("village_changes")
        .insert({
          cell,
          person: c.person,
          kind: c.kind,
          made_day: c.madeDay,
          day: c.day,
          occupation: c.occupation ?? null,
          goal: c.goal ?? null,
          target: c.target ?? null,
          goal_id: c.goalId ?? null,
          to_cell: c.toCell ?? null,
          from_cell: c.fromCell ?? null,
          spec: c.spec ?? null,
          ...(c.by ? { by: c.by } : {}),
          subject,
        })
        .select("id, person, kind, made_day, day, occupation, goal, target, goal_id, to_cell, from_cell, spec, by")
        .single();
      if (error) return warn("addChange", error.message), null;
      return fromRow(data as ChangeRow);
    },
    async memoryOf(subject, cell, person) {
      const { data, error } = await admin
        .from("villager_memories")
        .select("note, meetings, first_day, last_day, updated_at")
        .eq("subject", subject)
        .eq("cell", cell)
        .eq("person", person)
        .maybeSingle();
      if (error) return warn("memoryOf", error.message), null;
      if (!data) return "none";
      return { ...unpackNote(data.note), updatedAt:data.updated_at, meetings: data.meetings, firstDay: data.first_day, lastDay: data.last_day };
    },
    async remember(subject, cell, person, m, expected) {
      // Only compare a revision, never put the private note in the URL.
      if (expected && expected !== "none" && !expected.updatedAt) return false;
      const previous = expected && expected !== "none" ? Date.parse(expected.updatedAt!) : 0;
      const row = {
        subject, cell, person, note: packNote(m), meetings: m.meetings, first_day: m.firstDay,
        last_day: m.lastDay, updated_at: new Date(Math.max(Date.now(), previous + 1)).toISOString(),
      };
      const table = admin.from("villager_memories");
      const query = expected === "none" ? table.insert(row)
        : expected ? table.update(row).eq("subject", subject).eq("cell", cell).eq("person", person)
          .eq("meetings", expected.meetings).eq("updated_at", expected.updatedAt!)
        : table.upsert(row, { onConflict: "subject,cell,person" });
      const { data, error } = await query.select("meetings");
      if (error) {
        if (error.code !== "23505") warn("remember", error.code);
        return false;
      }
      return data?.length === 1;
    },
    async forget(subject, cell, person) {
      const { error } = await admin.from("villager_memories").delete().eq("subject", subject).eq("cell", cell).eq("person", person);
      if (error) return warn("forget", error.message), false;
      return true;
    },
    async metBy(subject, limit) {
      const { data, error } = await admin
        .from("villager_memories")
        .select("cell, person, meetings, last_day")
        .eq("subject", subject)
        .order("updated_at", { ascending: false })
        .limit(limit);
      if (error) return warn("metBy", error.message), null;
      return (data as { cell: string; person: string; meetings: number; last_day: number }[]).map((r) => ({ cell: r.cell, person: r.person, meetings: r.meetings, lastDay: r.last_day }));
    },
    async effectsFor(cell, day) {
      const { data, error } = await admin
        .from("world_effects")
        .select("id, thing, kind, day, until_day")
        .eq("cell", cell)
        .gt("until_day", day)
        .order("id", { ascending: true })
        .limit(5000);
      if (error) return warn("effectsFor", error.message), null;
      return (data as EffectRow[]).map(effectFromRow);
    },
    async addEffect(cell, e, subject) {
      const { data, error } = await admin
        .from("world_effects")
        .insert({ cell, thing: e.thing, kind: e.kind, day: e.day, until_day: e.untilDay, subject })
        .select("id, thing, kind, day, until_day")
        .single();
      if (error) return warn("addEffect", error.message), null;
      return effectFromRow(data as EffectRow);
    },
    async deedsFor(subject, cell) {
      const { data, error } = await admin
        .from("village_deeds")
        .select("id, verb, kind, thing, thing_name, reading, weight, day, hour, witnesses, owners, item, met, got")
        .eq("subject", subject)
        .eq("cell", cell)
        .order("id", { ascending: true })
        .limit(2000);
      if (error) return warn("deedsFor", error.message), null;
      return (data as DeedRow[]).map(deedFromRow);
    },
    async addDeed(subject, cell, d) {
      const { data, error } = await admin
        .from("village_deeds")
        .insert({
          subject,
          cell,
          verb: d.verb,
          kind: d.kind,
          thing: d.thing,
          thing_name: d.thingName,
          reading: d.reading,
          weight: d.weight,
          day: d.day,
          hour: d.hour,
          witnesses: d.witnesses,
          owners: d.owners,
          item: d.item ?? null,
          met: d.met && d.met.length > 0 ? d.met : null,
          got: d.got ?? null,
        })
        .select("id, verb, kind, thing, thing_name, reading, weight, day, hour, witnesses, owners, item, met, got")
        .single();
      if (error) return warn("addDeed", error.message), null;
      return deedFromRow(data as DeedRow);
    },
    async packOf(subject) {
      const { data, error } = await admin.from("player_items").select("pack").eq("subject", subject).maybeSingle();
      if (error) return warn("packOf", error.message), null;
      return (data?.pack as Pack | undefined) ?? {};
    },
    async landingsIn(subject, cell) {
      const { data, error } = await admin
        .from("player_landings")
        .select("id, from_cell, from_name, side, rings, day, hour, witnesses")
        .eq("subject", subject)
        .eq("cell", cell)
        .order("id", { ascending: true })
        .limit(200);
      if (error) return warn("landingsIn", error.message), null;
      return (data as LandingRow[]).map(landingFromRow);
    },
    async homeOf(subject) {
      const { data, error } = await admin.from("player_homes").select(HOME_COLUMNS).eq("subject", subject).maybeSingle();
      if (error) return warn("homeOf", error.message), undefined;
      return data ? homeFromRow(data as HomeRow) : null;
    },
    async homeIn(cell) {
      const { data, error } = await admin.from("player_homes").select(HOME_COLUMNS).eq("cell", cell).limit(1).maybeSingle();
      if (error) return warn("homeIn", error.message), undefined;
      return data ? homeFromRow(data as HomeRow) : null;
    },
    async saveHome(subject, h) {
      const { error } = await admin
        .from("player_homes")
        .upsert({ subject, cell: h.cell, x: h.x, y: h.y, facing: h.facing, stage: h.stage, colours: h.colours, items: h.items, made_day: h.madeDay, updated_at: new Date().toISOString() }, { onConflict: "subject" });
      if (error) return warn("saveHome", error.message), false;
      return true;
    },
    async lookOf(subject) {
      const { data, error } = await admin.from("player_looks").select("look").eq("subject", subject).maybeSingle();
      if (error) return warn("lookOf", error.message), null;
      return (data?.look as Look | undefined) ?? {};
    },
    async setLook(subject, look) {
      const { error } = await admin.from("player_looks").upsert({ subject, look, updated_at: new Date().toISOString() }, { onConflict: "subject" });
      if (error) return warn("setLook", error.message), false;
      return true;
    },
    async seenOf(subject) {
      const { data, error } = await admin.from("player_presence").select("last_seen_at, last_cell").eq("subject", subject).maybeSingle();
      if (error) return warn("seenOf", error.message), undefined;
      return data ? { at: new Date(data.last_seen_at as string).toISOString(), cell: data.last_cell as string } : null;
    },
    async markSeen(subject, cell, at) {
      const { error } = await admin.from("player_presence").upsert({ subject, last_cell: cell, last_seen_at: at }, { onConflict: "subject" });
      if (error) return warn("markSeen", error.message), false;
      return true;
    },
    async outingsOf(subject) {
      const { data, error } = await admin.from("echo_outings").select("id, subject, cell, village, away_from, away_to, made_at, read_at, encounters, waits, reason").eq("subject", subject).order("made_at", { ascending: false }).limit(10);
      if (error) return warn("outingsOf", error.message), null;
      return (data as OutingRow[]).map(outingFromRow);
    },
    async saveOuting(o) {
      const { error } = await admin.from("echo_outings").upsert(
        { id: o.id, subject: o.subject, cell: o.cell, village: o.village, away_from: o.awayFrom, away_to: o.awayTo, made_at: o.madeAt, read_at: o.readAt, encounters: o.encounters, waits: o.waits, reason: o.reason },
        { onConflict: "id" },
      );
      if (error) return warn("saveOuting", error.message), false;
      return true;
    },
    async tracesIn(cell, sinceDay) {
      const [ch, ef, de] = await Promise.all([
        admin.from("village_changes").select("id, person, kind, made_day, day, occupation, goal, target, goal_id, to_cell, from_cell, spec, by, subject").eq("cell", cell).gte("made_day", sinceDay).not("subject", "is", null).neq("subject", MODERATION_SUBJECT).limit(2000),
        admin.from("world_effects").select("id, thing, kind, day, until_day, subject").eq("cell", cell).gte("day", sinceDay).not("subject", "is", null).limit(2000),
        admin.from("village_deeds").select("subject, reading").eq("cell", cell).gte("day", sinceDay).limit(5000),
      ]);
      if (ch.error || ef.error || de.error) return warn("tracesIn", (ch.error ?? ef.error ?? de.error)!.message), null;
      const by = new Map<string, CellTraces>();
      const of = (subject: string) => by.get(subject) ?? (by.set(subject, { subject, changes: [], marks: [], deeds: 0, wrongs: 0 }), by.get(subject)!);
      for (const r of ch.data as (ChangeRow & { subject: string })[]) of(r.subject).changes.push(fromRow(r));
      for (const r of ef.data as (EffectRow & { subject: string })[]) of(r.subject).marks.push(effectFromRow(r));
      for (const r of de.data as { subject: string; reading: Deed["reading"] }[]) {
        const t = of(r.subject);
        t.deeds++;
        if (WRONGS.has(r.reading)) t.wrongs++;
      }
      return [...by.values()];
    },
    async tracesOf(subject) {
      const [ch, ef, de, home] = await Promise.all([
        admin.from("village_changes").select("id, person, kind, made_day, day, occupation, goal, target, goal_id, to_cell, from_cell, spec, by, cell").eq("subject", subject).order("id", { ascending: true }).limit(5000),
        admin.from("world_effects").select("id, thing, kind, day, until_day, cell").eq("subject", subject).limit(5000),
        admin.from("village_deeds").select("cell, reading").eq("subject", subject).limit(10000),
        admin.from("player_homes").select("cell").eq("subject", subject).maybeSingle(),
      ]);
      if (ch.error || ef.error || de.error || home.error) return warn("tracesOf", (ch.error ?? ef.error ?? de.error ?? home.error)!.message), null;
      const deeds = new Map<string, { cell: string; count: number; wrongs: number }>();
      for (const r of de.data as { cell: string; reading: Deed["reading"] }[]) {
        const d = deeds.get(r.cell) ?? { cell: r.cell, count: 0, wrongs: 0 };
        d.count++;
        if (WRONGS.has(r.reading)) d.wrongs++;
        deeds.set(r.cell, d);
      }
      return {
        changes: (ch.data as (ChangeRow & { cell: string })[]).map((r) => ({ cell: r.cell, change: fromRow(r) })),
        marks: (ef.data as (EffectRow & { cell: string })[]).map((r) => ({ cell: r.cell, mark: effectFromRow(r) })),
        deeds: [...deeds.values()],
        home: home.data ? { cell: (home.data as { cell: string }).cell } : null,
      };
    },
    async deleteChange(cell, id) {
      const { error } = await admin.from("village_changes").delete().eq("cell", cell).eq("id", numOf(id));
      if (error) return warn("deleteChange", error.message), false;
      return true;
    },
    async healMark(cell, id, day) {
      const { error } = await admin.from("world_effects").update({ until_day: day }).eq("cell", cell).eq("id", numOf(id));
      if (error) return warn("healMark", error.message), false;
      return true;
    },
    async forgetDeeds(subject) {
      const { error } = await admin.from("village_deeds").delete().eq("subject", subject);
      if (error) return warn("forgetDeeds", error.message), false;
      return true;
    },
    async removeHome(subject) {
      const { error } = await admin.from("player_homes").delete().eq("subject", subject);
      if (error) return warn("removeHome", error.message), false;
      return true;
    },
    async addReport(r) {
      const { data, error } = await admin
        .from("moderation_reports")
        .insert({ reporter: r.reporter, cell: r.cell, reason: r.reason, note: r.note, day: r.day, made_at: r.madeAt, snapshot: r.snapshot })
        .select("id")
        .single();
      if (error) return warn("addReport", error.message), null;
      return { ...r, id: `r${(data as { id: number }).id}` };
    },
    async reports(limit) {
      const { data, error } = await admin.from("moderation_reports").select("id, reporter, cell, reason, note, day, made_at, snapshot, resolved_at, resolved_by, outcome").order("id", { ascending: false }).limit(limit);
      if (error) return warn("reports", error.message), null;
      return (data as { id: number; reporter: string | null; cell: string; reason: Report["reason"]; note: string | null; day: number; made_at: string; snapshot: CellTraces[]; resolved_at: string | null; resolved_by: string | null; outcome: string | null }[]).map((r) => ({
        id: `r${r.id}`,
        reporter: r.reporter,
        cell: r.cell,
        reason: r.reason,
        note: r.note,
        day: r.day,
        madeAt: new Date(r.made_at).toISOString(),
        snapshot: r.snapshot ?? [],
        resolvedAt: r.resolved_at ? new Date(r.resolved_at).toISOString() : null,
        resolvedBy: r.resolved_by,
        outcome: r.outcome,
      }));
    },
    async resolveReport(id, by, outcome, at) {
      const { error } = await admin.from("moderation_reports").update({ resolved_at: at, resolved_by: by, outcome }).eq("id", numOf(id));
      if (error) return warn("resolveReport", error.message), false;
      return true;
    },
    async barOf(subject) {
      const { data, error } = await admin.from("barred_subjects").select("subject, until, reason, by_moderator, at").eq("subject", subject).maybeSingle();
      if (error) return warn("barOf", error.message), undefined;
      if (!data) return null;
      const b = data as { subject: string; until: string; reason: string; by_moderator: string; at: string };
      return { subject: b.subject, until: new Date(b.until).toISOString(), reason: b.reason, by: b.by_moderator, at: new Date(b.at).toISOString() };
    },
    async bar(b) {
      const { error } = await admin.from("barred_subjects").upsert({ subject: b.subject, until: b.until, reason: b.reason, by_moderator: b.by, at: b.at }, { onConflict: "subject" });
      if (error) return warn("bar", error.message), false;
      return true;
    },
    async lift(subject) {
      const { error } = await admin.from("barred_subjects").delete().eq("subject", subject);
      if (error) return warn("lift", error.message), false;
      return true;
    },
    async logModeration(e) {
      const { error } = await admin.from("moderation_actions").insert({ moderator: e.moderator, subject: e.subject, action: e.action, report: e.report, detail: e.detail, at: e.at });
      if (error) return warn("logModeration", error.message), false;
      return true;
    },
    async moderationLog(limit) {
      const { data, error } = await admin.from("moderation_actions").select("id, moderator, subject, action, report, detail, at").order("id", { ascending: false }).limit(limit);
      if (error) return warn("moderationLog", error.message), null;
      return (data as (Omit<ModerationEntry, "id"> & { id: number })[]).map((r) => ({ ...r, id: `m${r.id}`, at: new Date(r.at).toISOString() }));
    },
    async stagingsOf(subject) {
      const { data, error } = await admin.from("player_stagings").select(STAGING_COLUMNS).eq("subject", subject).order("created_at", { ascending: false }).limit(50);
      if (error) return warn("stagingsOf", error.message), null;
      return (data as StagingRow[]).map(stagingFromRow);
    },
    async saveStaging(st) {
      const { error } = await admin.from("player_stagings").upsert(
        {
          id: st.id,
          subject: st.subject,
          cell: st.cell,
          situation: st.situation,
          x: st.x,
          y: st.y,
          facing: st.facing,
          owner: st.owner,
          owner_name: st.ownerName,
          info_gain: st.infoGain,
          created_at: st.createdAt,
          resolved: st.resolved,
          resolved_at: st.resolvedAt,
        },
        { onConflict: "id" },
      );
      if (error) return warn("saveStaging", error.message), false;
      return true;
    },
    async addInvite(i) {
      const { error } = await admin.from("echo_invites").insert({ code: i.code, subject: i.subject, name: i.name, created_at: i.createdAt, expires_at: i.expiresAt });
      if (error) return warn("addInvite", error.message), false;
      return true;
    },
    async inviteOf(code) {
      const { data, error } = await admin.from("echo_invites").select("code, subject, name, created_at, expires_at").eq("code", code).maybeSingle();
      if (error) return warn("inviteOf", error.message), undefined;
      if (!data) return null;
      const r = data as { code: string; subject: string; name: string; created_at: string; expires_at: string };
      return { code: r.code, subject: r.subject, name: r.name, createdAt: new Date(r.created_at).toISOString(), expiresAt: new Date(r.expires_at).toISOString() };
    },
    async dropInvite(code) {
      const { error } = await admin.from("echo_invites").delete().eq("code", code);
      if (error) return warn("dropInvite", error.message), false;
      return true;
    },
    async addPair(p) {
      const { error } = await admin.from("echo_pairs").insert({ id: p.id, a: p.a, b: p.b, a_name: p.aName, b_name: p.bName, created_at: p.createdAt });
      if (error) return error.code === "23505" ? "exists" : (warn("addPair", error.message), "failed");
      return "added";
    },
    async pairsOf(subject) {
      const { data, error } = await admin.from("echo_pairs").select("id, a, b, a_name, b_name, created_at").or(`a.eq."${subject}",b.eq."${subject}"`).order("created_at", { ascending: true }).limit(50);
      if (error) return warn("pairsOf", error.message), null;
      return (data as Parameters<typeof pairFromRow>[0][]).map(pairFromRow);
    },
    async dropPair(id) {
      const { error } = await admin.from("echo_pairs").delete().eq("id", id);
      if (error) return warn("dropPair", error.message), false;
      return true;
    },
    async claimMeeting(m) {
      const { data, error } = await admin.from("echo_meetings").upsert(meetingRow(m), { onConflict: "id", ignoreDuplicates: true }).select("id");
      if (error) return warn("claimMeeting", error.message), false;
      return (data ?? []).length === 1;
    },
    async takeMeeting(id, staleBefore, at) {
      const { data, error } = await admin
        .from("echo_meetings")
        .update({ status: "making", making_at: at })
        .eq("id", id)
        .or(`status.eq.planned,and(status.eq.making,making_at.lt."${staleBefore}")`)
        .select("id");
      if (error) return warn("takeMeeting", error.message), false;
      return (data ?? []).length === 1;
    },
    async saveMeeting(m) {
      const { error } = await admin.from("echo_meetings").upsert(meetingRow(m), { onConflict: "id" });
      if (error) return warn("saveMeeting", error.message), false;
      return true;
    },
    async answerMeeting(id, side, feedback) {
      const { error } = await admin.from("echo_meetings").update(side === "a" ? { feedback_a: feedback } : { feedback_b: feedback }).eq("id", id);
      if (error) return warn("answerMeeting", error.message), false;
      return true;
    },
    async readMeeting(id, side, at) {
      const { error } = await admin.from("echo_meetings").update(side === "a" ? { read_a: at } : { read_b: at }).eq("id", id);
      if (error) return warn("readMeeting", error.message), false;
      return true;
    },
    async demoVisitOf(subject) {
      const { data, error } = await admin.from("demo_visits").select(DEMO_COLUMNS).eq("subject", subject).maybeSingle();
      if (error) return warn("demoVisitOf", error.message), undefined;
      return data ? demoFromRow(data as DemoRow) : null;
    },
    async saveDemoVisit(v) {
      const { error } = await admin.from("demo_visits").upsert(
        { subject: v.subject, host: v.host, name: v.name, started_at: v.startedAt, voice_id: v.voiceId, voice_until: v.voiceUntil, voice_deleted_at: v.voiceDeletedAt },
        { onConflict: "subject" },
      );
      if (error) return warn("saveDemoVisit", error.message), false;
      return true;
    },
    async dropDemoVisit(subject) {
      const { error } = await admin.from("demo_visits").delete().eq("subject", subject);
      if (error) return warn("dropDemoVisit", error.message), false;
      return true;
    },
    async pilotPersonOf(subject) {
      const { data, error } = await admin.from("pilot_people").select(pilotColumns()).eq("subject", subject).maybeSingle();
      if (error) return warn("pilotPersonOf", error.message), undefined;
      return data ? pilotFromRow(data as unknown as PilotRow) : null;
    },
    async savePilotPerson(p) {
      const row = { subject: p.subject, nickname: p.nickname, joined_at: p.joinedAt, consent_at: p.consentAt, self_axes: p.self, stated: p.stated, sessions: p.sessions, settled: p.settled };
      if (!circleTablesOn() && (p.circle !== STUDY || p.waitingSince)) return false;
      const values = (circleTablesOn() ? { ...row, circle: p.circle, research_at: p.researchAt, waiting_since: p.waitingSince } : row) as typeof row;
      const { error } = await admin.from("pilot_people").upsert(values, { onConflict: "subject" });
      if (error) return warn("savePilotPerson", error.message), false;
      return true;
    },
    async pilotPeople(circle) {
      if (!circleTablesOn() && circle !== STUDY) return [];
      let q = admin.from("pilot_people").select(pilotColumns());
      if (circleTablesOn()) q = q.eq("circle", circle);
      const { data, error } = await q.order("joined_at", { ascending: true }).limit(500);
      if (error) return warn("pilotPeople", error.message), null;
      return (data as unknown as PilotRow[]).map(pilotFromRow);
    },
    async savePilotRating(r, circle) {
      const row = { rater: r.rater, ratee: r.ratee, know: r.know, axes: r.axes, predicted: r.predicted, created_at: r.at };
      if (!circleTablesOn() && circle !== STUDY) return false;
      const values = (circleTablesOn() ? { ...row, circle } : row) as typeof row;
      const { error } = await admin.from("pilot_ratings").upsert(values, { onConflict: "rater,ratee" });
      if (error) return warn("savePilotRating", error.message), false;
      return true;
    },
    async pilotRatings(circle) {
      if (!circleTablesOn() && circle !== STUDY) return [];
      let q = admin.from("pilot_ratings").select("rater, ratee, know, axes, predicted, created_at");
      if (circleTablesOn()) q = q.eq("circle", circle);
      const { data, error } = await q.limit(5000);
      if (error) return warn("pilotRatings", error.message), null;
      return (data as Parameters<typeof pilotRatingFromRow>[0][]).map(pilotRatingFromRow);
    },
    async pilotCircle(by) {
      if (!circleTablesOn()) return null;
      const q = admin.from("pilot_circles").select(CIRCLE_COLUMNS);
      const { data, error } = await ("id" in by ? q.eq("id", by.id) : q.eq("code_hash", by.codeHash)).maybeSingle();
      if (error) return warn("pilotCircle", error.message), undefined;
      return data ? circleFromRow(data as CircleRow) : null;
    },
    async savePilotCircle(c) {
      if (!circleTablesOn()) return false;
      const { error } = await admin.from("pilot_circles").insert({
        id: c.id,
        code_hash: c.codeHash,
        created_by: c.createdBy,
        created_at: c.createdAt,
        visits: c.visits,
        research: c.research,
        name: c.name,
        code: c.code,
        owner: c.owner,
        approval: c.approval,
      });
      if (error) return warn("savePilotCircle", error.message), false;
      return true;
    },
    async pilotGroups() {
      if (!circleTablesOn()) return [];
      const { data, error } = await admin.from("pilot_circles").select(CIRCLE_COLUMNS).eq("owner", true).order("created_at", { ascending: true }).limit(200);
      if (error) return warn("pilotGroups", error.message), null;
      return (data as CircleRow[]).map(circleFromRow);
    },
    async dropPilotPerson(subject) {
      if (!circleTablesOn()) return false;
      // Only someone still waiting: a person who has played is never dropped this way.
      const { error } = await admin.from("pilot_people").delete().eq("subject", subject).not("waiting_since", "is", null);
      if (error) return warn("dropPilotPerson", error.message), false;
      return true;
    },
    async savePilotMoments(rows) {
      if (!rows.length) return true;
      const values = rows.map((m) => ({
        subject: m.subject,
        ref: m.ref,
        circle: m.circle,
        visit: m.visit,
        kind: m.kind,
        lane: m.lane,
        arm: m.arm,
        arm_raw: m.armRaw,
        seen_at: m.seenAt,
        ended_at: m.endedAt,
        seen_s: m.seenS,
        nearest_m: m.nearestM,
        outcome: m.outcome,
      }));
      const { error } = await admin.from("pilot_moments").upsert(values, { onConflict: "subject,ref" });
      if (error) return warn("savePilotMoments", error.message), false;
      return true;
    },
    async pilotMomentsOf(subject) {
      const { data, error } = await admin
        .from("pilot_moments")
        .select("subject, ref, circle, visit, kind, lane, arm, arm_raw, seen_at, ended_at, seen_s, nearest_m, outcome")
        .eq("subject", subject)
        .order("seen_at", { ascending: true })
        .limit(5000);
      if (error) return warn("pilotMomentsOf", error.message), null;
      return (data as { subject: string; ref: string; circle: string | null; visit: number; kind: string; lane: PilotMoment["lane"]; arm: string | null; arm_raw: PilotMoment["armRaw"]; seen_at: string; ended_at: string; seen_s: number; nearest_m: number | null; outcome: string }[]).map((r) => ({
        subject: r.subject,
        ref: r.ref,
        circle: r.circle,
        visit: r.visit,
        kind: r.kind,
        lane: r.lane,
        arm: r.arm,
        armRaw: r.arm_raw,
        seenAt: r.seen_at,
        endedAt: r.ended_at,
        seenS: Number(r.seen_s),
        nearestM: r.nearest_m === null ? null : Number(r.nearest_m),
        outcome: r.outcome,
      }));
    },
    async standInOf(subject) {
      const { data, error } = await admin.from("echo_stand_in").select("subject").eq("subject", subject).maybeSingle();
      if (error) return warn("standInOf", error.message), null;
      return data !== null;
    },
    async setStandIn(subject, on) {
      if (on) {
        const { error } = await admin.from("echo_stand_in").upsert({ subject }, { onConflict: "subject", ignoreDuplicates: true });
        if (error) return warn("setStandIn", error.message), false;
        return true;
      }
      // No: the record goes first, so a failure leaves the yes standing and visible rather than a record nobody owns up to.
      for (const table of ["echo_vetoes", "echo_away", "echo_looks"]) {
        const gone = await admin.from(table).delete().eq("subject", subject);
        if (gone.error) return warn(`setStandIn (${table})`, gone.error.message), false;
      }
      const yes = await admin.from("echo_stand_in").delete().eq("subject", subject);
      if (yes.error) return warn("setStandIn", yes.error.message), false;
      return true;
    },
    async keepLooks(subject, rows) {
      if (rows.length === 0) return [];
      const { error } = await admin.from("echo_looks").upsert(
        rows.map((r) => ({ subject, seal: r.seal, cell: r.cell, kind: r.kind, arm: r.arm, call: r.call, p: r.p, did: r.did, sealed_at: r.sealedAt })),
        { onConflict: "subject,seal", ignoreDuplicates: true },
      );
      if (error) return warn("keepLooks", error.message), null;
      return rows.map((r) => r.seal);
    },
    async keepAway(subject, r) {
      const { error } = await admin.from("echo_away").upsert(
        { subject, cell: r.cell, room: r.room, since: new Date(r.since).toISOString(), until: new Date(r.until).toISOString(), log: awayColumn(r) },
        { onConflict: "subject,since", ignoreDuplicates: true },
      );
      if (error) return warn("keepAway", error.message), false;
      return true;
    },
    async awayOf(subject, limit = 5) {
      const { data, error } = await admin.from("echo_away").select("cell, room, since, until, log").eq("subject", subject).order("since", { ascending: false }).limit(limit);
      if (error) return warn("awayOf", error.message), null;
      return (data as { cell: string; room: string; since: string; until: string; log: unknown }[]).map((r) => ({ cell: r.cell, room: r.room, since: Date.parse(r.since), until: Date.parse(r.until), ...awayLines(r.log) }));
    },
    async keepVeto(subject, v) {
      const { error } = await admin.from("echo_vetoes").upsert({ subject, at: v.at, kind: v.kind, call: v.call }, { onConflict: "subject,at,kind", ignoreDuplicates: true });
      if (error) return warn("keepVeto", error.message), false;
      return true;
    },
    async vetoesOf(subject) {
      const { data, error } = await admin.from("echo_vetoes").select("at, kind, call").eq("subject", subject).limit(5000);
      if (error) return warn("vetoesOf", error.message), null;
      return (data as { at: number | string; kind: string; call: string }[]).map((r) => ({ at: Number(r.at), kind: r.kind, call: r.call }));
    },
    async wordsOf(subject) {
      const { data, error } = await admin.from("echo_words").select("subject").eq("subject", subject).maybeSingle();
      if (error) return warn("wordsOf", error.message), null;
      return data !== null;
    },
    async setWords(subject, on) {
      if (on) {
        const { error } = await admin.from("echo_words").upsert({ subject }, { onConflict: "subject", ignoreDuplicates: true });
        if (error) return warn("setWords", error.message), false;
        return true;
      }
      // No: what was kept goes first, so a failure leaves the yes standing and visible.
      for (const table of ["echo_talk_looks", "echo_lines"]) {
        const gone = await admin.from(table).delete().eq("subject", subject);
        if (gone.error) return warn(`setWords (${table})`, gone.error.message), false;
      }
      const yes = await admin.from("echo_words").delete().eq("subject", subject);
      if (yes.error) return warn("setWords", yes.error.message), false;
      return true;
    },
    async keepLine(subject, l) {
      const { error } = await admin.from("echo_lines").insert({ subject, at: l.at, cell: l.cell, room: l.room, to_kind: l.to, heard: l.heard, said: l.said });
      if (error) return warn("keepLine", error.message), false;
      return true;
    },
    async linesOf(subject, limit) {
      const { data, error } = await admin.from("echo_lines").select("at, cell, room, to_kind, heard, said").eq("subject", subject).order("at", { ascending: false }).limit(limit);
      if (error) return warn("linesOf", error.message), null;
      return (data as { at: string; cell: string; room: string | null; to_kind: KeptLine["to"]; heard: string | null; said: string }[]).map((r) => ({
        at: r.at,
        cell: r.cell,
        room: r.room,
        to: r.to_kind,
        heard: r.heard,
        said: r.said,
      }));
    },
    async keepTalkLook(subject, t) {
      const { error } = await admin.from("echo_talk_looks").upsert(
        { subject, seal: t.seal, cell: t.cell, heard: t.heard, guess: t.guess, p: t.p, said: t.said, hit: t.hit, why: t.why, sealed_at: t.sealedAt },
        { onConflict: "subject,seal", ignoreDuplicates: true },
      );
      if (error) return warn("keepTalkLook", error.message), false;
      return true;
    },
    async talkLooksOf(subject) {
      const { data, error } = await admin
        .from("echo_talk_looks")
        .select("seal, cell, heard, guess, p, said, hit, why, sealed_at")
        .eq("subject", subject)
        .order("sealed_at", { ascending: true })
        .limit(5000);
      if (error) return warn("talkLooksOf", error.message), null;
      return (data as { seal: string; cell: string; heard: string; guess: string; p: number; said: string; hit: boolean; why: string | null; sealed_at: string }[]).map((r) => ({
        seal: r.seal,
        cell: r.cell,
        heard: r.heard,
        guess: r.guess,
        p: r.p,
        said: r.said,
        hit: r.hit,
        why: r.why,
        sealedAt: r.sealed_at,
      }));
    },
    async looksOf(subject) {
      const { data, error } = await admin
        .from("echo_looks")
        .select("seal, cell, kind, arm, call, p, did, sealed_at")
        .eq("subject", subject)
        .order("sealed_at", { ascending: true })
        .limit(5000);
      if (error) return warn("looksOf", error.message), null;
      return (data as { seal: string; cell: string; kind: string; arm: string | null; call: string; p: number; did: string; sealed_at: string }[]).map((r) => ({
        seal: r.seal,
        cell: r.cell,
        kind: r.kind,
        arm: r.arm,
        call: r.call,
        p: r.p,
        did: r.did,
        sealedAt: r.sealed_at,
      }));
    },
    async forgetSubject() {
      return true;
    },
    async demoVisitsBefore(at, limit) {
      const { data, error } = await admin.from("demo_visits").select(DEMO_COLUMNS).lt("started_at", at).order("started_at", { ascending: true }).limit(limit);
      if (error) return warn("demoVisitsBefore", error.message), null;
      return (data as DemoRow[]).map(demoFromRow);
    },
    async demoVoicesDue(now) {
      const { data, error } = await admin.from("demo_visits").select(DEMO_COLUMNS).not("voice_id", "is", null).is("voice_deleted_at", null).lte("voice_until", now).limit(50);
      if (error) return warn("demoVoicesDue", error.message), null;
      return (data as DemoRow[]).map(demoFromRow);
    },
    async meetingsOf(subject, limit) {
      const { data, error } = await admin.from("echo_meetings").select(MEETING_COLUMNS).or(`a.eq."${subject}",b.eq."${subject}"`).order("made_at", { ascending: false }).limit(limit);
      if (error) return warn("meetingsOf", error.message), null;
      return (data as MeetingRow[]).map(meetingFromRow);
    },
    async addLanding(subject, cell, l) {
      const { data, error } = await admin
        .from("player_landings")
        .insert({ subject, cell, from_cell: l.fromCell, from_name: l.fromName, side: l.side, rings: l.rings, day: l.day, hour: l.hour, witnesses: l.witnesses })
        .select("id, from_cell, from_name, side, rings, day, hour, witnesses")
        .single();
      if (error) return warn("addLanding", error.message), null;
      return landingFromRow(data as LandingRow);
    },
    async setPack(subject, pack) {
      const { error } = await admin.from("player_items").upsert({ subject, pack, updated_at: new Date().toISOString() }, { onConflict: "subject" });
      if (error) return warn("setPack", error.message), false;
      return true;
    },
  };
}

/**
 * The in-process store. On `globalThis`, not module-level: Next compiles each route on its own in
 * development, so a module-level map would be one store per route — the talk route would record a
 * change the changes route had never heard of. It lives as long as the server process and no longer.
 */
interface MemoryState {
  changes: Map<string, LifeChange[]>;
  memories: Map<string, VillagerMemory>;
  effects?: Map<string, WorldEffect[]>;
  deeds?: Map<string, Deed[]>;
  packs?: Map<string, Pack>;
  landings?: Map<string, Landing[]>;
  homes?: Map<string, Home>;
  looks?: Map<string, Look>;
  stagings?: Map<string, Staging[]>;
  presence?: Map<string, { at: string; cell: string }>;
  outings?: Map<string, Outing[]>;
  /** Who made each change and mark, by id (C67): the table keeps it in a column. */
  whose?: Map<string, { subject: string; made: number }>;
  reports?: Report[];
  bars?: Map<string, Bar>;
  log?: ModerationEntry[];
  invites?: Map<string, EchoInvite>;
  pairs?: Map<string, EchoPair>;
  meetings?: Map<string, EchoMeeting>;
  demos?: Map<string, DemoVisit>;
  pilot?: Map<string, PilotPerson>;
  /** By `${rater}|${ratee}`, with the circle the rating was made in. */
  pilotRatings?: Map<string, PilotRating & { circle: string }>;
  pilotMoments?: Map<string, PilotMoment>;
  circles?: Map<string, PilotCircle>;
  /** C103: who lets their echo stand in, and the settled calls kept for them. */
  standIns?: Set<string>;
  keptLooks?: Map<string, KeptLook[]>;
  /** C105: what their echo did while it kept their body, and their vetoes. */
  aways?: Map<string, AwayRecord[]>;
  vetoes?: Map<string, Veto[]>;
  /** C108: who lets their words be kept, their lines, and their echo's settled guesses. */
  words?: Set<string>;
  lines?: Map<string, KeptLine[]>;
  talkLooks?: Map<string, TalkLook[]>;
  next: number;
}
const shared = globalThis as typeof globalThis & { __echoVillageStore?: MemoryState };
const memory: MemoryState = (shared.__echoVillageStore ??= { changes: new Map(), memories: new Map(), next: 1 });

function memoryStore(): VillageStore {
  const key = (subject: string, cell: string, person: string) => `${subject}|${cell}|${person}`;
  return {
    kind: "memory",
    async changesFor(cell) {
      return [...(memory.changes.get(cell) ?? [])];
    },
    async addChange(cell, c, subject) {
      const change: LifeChange = { ...c, id: changeId(memory.next++) };
      memory.changes.set(cell, [...(memory.changes.get(cell) ?? []), change]);
      (memory.whose ??= new Map()).set(change.id, { subject, made: c.madeDay });
      return change;
    },
    async memoryOf(subject, cell, person) {
      return memory.memories.get(key(subject, cell, person)) ?? "none";
    },
    async remember(subject, cell, person, m, expected) {
      const prev = memory.memories.get(key(subject, cell, person));
      if (expected === "none" ? !!prev : expected && prev !== expected) return false;
      memory.memories.set(key(subject, cell, person), { ...m, ...unpackNote(packNote(m)) });
      return true;
    },
    async forget(subject, cell, person) {
      memory.memories.delete(key(subject, cell, person));
      return true;
    },
    async metBy(subject, limit) {
      const out: { cell: string; person: string; meetings: number; lastDay: number }[] = [];
      for (const [k, m] of memory.memories) {
        const [sub, cell, person] = k.split("|");
        if (sub === subject) out.push({ cell, person, meetings: m.meetings, lastDay: m.lastDay });
      }
      return out.sort((a, b) => b.lastDay - a.lastDay).slice(0, limit);
    },
    async effectsFor(cell, day) {
      return (memory.effects?.get(cell) ?? []).filter((e) => e.untilDay > day);
    },
    async addEffect(cell, e, subject) {
      const effect: WorldEffect = { ...e, id: `e${memory.next++}` };
      (memory.whose ??= new Map()).set(effect.id, { subject, made: e.day });
      memory.effects ??= new Map();
      memory.effects.set(cell, [...(memory.effects.get(cell) ?? []), effect]);
      return effect;
    },
    async deedsFor(subject, cell) {
      return [...(memory.deeds?.get(`${subject}|${cell}`) ?? [])];
    },
    async addDeed(subject, cell, d) {
      const deed: Deed = { ...d, id: `d${memory.next++}` };
      memory.deeds ??= new Map();
      memory.deeds.set(`${subject}|${cell}`, [...(memory.deeds.get(`${subject}|${cell}`) ?? []), deed]);
      return deed;
    },
    async packOf(subject) {
      return { ...(memory.packs?.get(subject) ?? {}) };
    },
    async setPack(subject, pack) {
      memory.packs ??= new Map();
      memory.packs.set(subject, { ...pack });
      return true;
    },
    async landingsIn(subject, cell) {
      return [...(memory.landings?.get(`${subject}|${cell}`) ?? [])];
    },
    async homeOf(subject) {
      const h = memory.homes?.get(subject);
      return h ? structuredClone(h) : null;
    },
    async homeIn(cell) {
      for (const h of memory.homes?.values() ?? []) if (h.cell === cell) return structuredClone(h);
      return null;
    },
    async saveHome(subject, h) {
      memory.homes ??= new Map();
      memory.homes.set(subject, structuredClone(h));
      return true;
    },
    async seenOf(subject) {
      const p = memory.presence?.get(subject);
      return p ? { ...p } : null;
    },
    async markSeen(subject, cell, at) {
      memory.presence ??= new Map();
      memory.presence.set(subject, { at, cell });
      return true;
    },
    async outingsOf(subject) {
      return (memory.outings?.get(subject) ?? []).map((x) => structuredClone(x)).sort((a, b) => b.madeAt.localeCompare(a.madeAt)).slice(0, 10);
    },
    async saveOuting(o) {
      memory.outings ??= new Map();
      const list = (memory.outings.get(o.subject) ?? []).filter((x) => x.id !== o.id);
      memory.outings.set(o.subject, [...list, structuredClone(o)]);
      return true;
    },
    async tracesIn(cell, sinceDay) {
      const by = new Map<string, CellTraces>();
      const of = (subject: string) => by.get(subject) ?? (by.set(subject, { subject, changes: [], marks: [], deeds: 0, wrongs: 0 }), by.get(subject)!);
      for (const c of memory.changes.get(cell) ?? []) {
        const w = memory.whose?.get(c.id);
        if (w && w.subject !== MODERATION_SUBJECT && c.madeDay >= sinceDay) of(w.subject).changes.push({ ...c });
      }
      for (const e of memory.effects?.get(cell) ?? []) {
        const w = memory.whose?.get(e.id);
        if (w && e.day >= sinceDay) of(w.subject).marks.push({ ...e });
      }
      for (const [k, list] of memory.deeds ?? new Map<string, Deed[]>()) {
        const [subject, at] = k.split("|");
        if (at !== cell) continue;
        for (const d of list) {
          if (d.day < sinceDay) continue;
          const t = of(subject!);
          t.deeds++;
          if (WRONGS.has(d.reading)) t.wrongs++;
        }
      }
      return [...by.values()];
    },
    async tracesOf(subject) {
      const changes: Traces["changes"] = [];
      for (const [cell, list] of memory.changes) for (const c of list) if (memory.whose?.get(c.id)?.subject === subject) changes.push({ cell, change: { ...c } });
      const marks: Traces["marks"] = [];
      for (const [cell, list] of memory.effects ?? new Map<string, WorldEffect[]>()) for (const e of list) if (memory.whose?.get(e.id)?.subject === subject) marks.push({ cell, mark: { ...e } });
      const deeds: Traces["deeds"] = [];
      for (const [k, list] of memory.deeds ?? new Map<string, Deed[]>()) {
        const [who, cell] = k.split("|");
        if (who === subject && list.length) deeds.push({ cell: cell!, count: list.length, wrongs: list.filter((d) => WRONGS.has(d.reading)).length });
      }
      const h = memory.homes?.get(subject);
      return { changes, marks, deeds, home: h ? { cell: h.cell } : null };
    },
    async deleteChange(cell, id) {
      memory.changes.set(cell, (memory.changes.get(cell) ?? []).filter((c) => c.id !== id));
      return true;
    },
    async healMark(cell, id, day) {
      memory.effects?.set(cell, (memory.effects.get(cell) ?? []).map((e) => (e.id === id ? { ...e, untilDay: day } : e)));
      return true;
    },
    async forgetDeeds(subject) {
      for (const k of [...(memory.deeds?.keys() ?? [])]) if (k.startsWith(`${subject}|`)) memory.deeds!.delete(k);
      return true;
    },
    async removeHome(subject) {
      memory.homes?.delete(subject);
      return true;
    },
    async addReport(r) {
      const report = { ...r, id: `r${memory.next++}` };
      (memory.reports ??= []).push(structuredClone(report));
      return report;
    },
    async reports(limit) {
      return [...(memory.reports ?? [])].reverse().slice(0, limit).map((r) => structuredClone(r));
    },
    async resolveReport(id, by, outcome, at) {
      memory.reports = (memory.reports ?? []).map((r) => (r.id === id ? { ...r, resolvedAt: at, resolvedBy: by, outcome } : r));
      return true;
    },
    async barOf(subject) {
      const b = memory.bars?.get(subject);
      return b ? { ...b } : null;
    },
    async bar(b) {
      (memory.bars ??= new Map()).set(b.subject, { ...b });
      return true;
    },
    async lift(subject) {
      memory.bars?.delete(subject);
      return true;
    },
    async logModeration(e) {
      (memory.log ??= []).push({ ...e, id: `m${memory.next++}` });
      return true;
    },
    async moderationLog(limit) {
      return [...(memory.log ?? [])].reverse().slice(0, limit).map((e) => structuredClone(e));
    },
    async stagingsOf(subject) {
      return (memory.stagings?.get(subject) ?? []).map((x) => structuredClone(x)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
    },
    async saveStaging(st) {
      memory.stagings ??= new Map();
      const list = (memory.stagings.get(st.subject) ?? []).filter((x) => x.id !== st.id);
      memory.stagings.set(st.subject, [...list, structuredClone(st)]);
      return true;
    },
    async lookOf(subject) {
      return { ...(memory.looks?.get(subject) ?? {}) };
    },
    async setLook(subject, look) {
      memory.looks ??= new Map();
      memory.looks.set(subject, { ...look });
      return true;
    },
    async addInvite(i) {
      (memory.invites ??= new Map()).set(i.code, { ...i });
      return true;
    },
    async inviteOf(code) {
      const i = memory.invites?.get(code);
      return i ? { ...i } : null;
    },
    async dropInvite(code) {
      memory.invites?.delete(code);
      return true;
    },
    async addPair(p) {
      memory.pairs ??= new Map();
      for (const q of memory.pairs.values()) if ((q.a === p.a && q.b === p.b) || (q.a === p.b && q.b === p.a)) return "exists";
      memory.pairs.set(p.id, { ...p });
      return "added";
    },
    async pairsOf(subject) {
      return [...(memory.pairs?.values() ?? [])].filter((p) => p.a === subject || p.b === subject).map((p) => ({ ...p }));
    },
    async dropPair(id) {
      memory.pairs?.delete(id);
      return true;
    },
    async claimMeeting(m) {
      memory.meetings ??= new Map();
      if (memory.meetings.has(m.id)) return false;
      memory.meetings.set(m.id, structuredClone(m));
      return true;
    },
    async takeMeeting(id, staleBefore, at) {
      const m = memory.meetings?.get(id);
      if (!m) return false;
      const stale = m.status === "making" && m.makingAt !== null && m.makingAt < staleBefore;
      if (m.status !== "planned" && !stale) return false;
      memory.meetings!.set(id, { ...m, status: "making", makingAt: at });
      return true;
    },
    async saveMeeting(m) {
      (memory.meetings ??= new Map()).set(m.id, structuredClone(m));
      return true;
    },
    async answerMeeting(id, side, feedback) {
      const m = memory.meetings?.get(id);
      if (!m) return false;
      memory.meetings!.set(id, side === "a" ? { ...m, feedbackA: { ...feedback } } : { ...m, feedbackB: { ...feedback } });
      return true;
    },
    async readMeeting(id, side, at) {
      const m = memory.meetings?.get(id);
      if (!m) return false;
      memory.meetings!.set(id, side === "a" ? { ...m, readA: at } : { ...m, readB: at });
      return true;
    },
    async demoVisitOf(subject) {
      const v = memory.demos?.get(subject);
      return v ? { ...v } : null;
    },
    async saveDemoVisit(v) {
      (memory.demos ??= new Map()).set(v.subject, { ...v });
      return true;
    },
    async dropDemoVisit(subject) {
      memory.demos?.delete(subject);
      return true;
    },
    async pilotPersonOf(subject) {
      const p = memory.pilot?.get(subject);
      return p ? structuredClone(p) : null;
    },
    async savePilotPerson(p) {
      // The table's unique index on (circle, lower(nickname)), as the in-process store keeps it.
      for (const q of memory.pilot?.values() ?? []) if (q.subject !== p.subject && q.circle === p.circle && q.nickname.toLowerCase() === p.nickname.toLowerCase()) return false;
      (memory.pilot ??= new Map()).set(p.subject, structuredClone(p));
      return true;
    },
    async pilotPeople(circle) {
      return [...(memory.pilot?.values() ?? [])]
        .filter((p) => p.circle === circle)
        .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
        .map((p) => structuredClone(p));
    },
    async savePilotRating(r, circle) {
      (memory.pilotRatings ??= new Map()).set(`${r.rater}|${r.ratee}`, { ...structuredClone(r), circle });
      return true;
    },
    async pilotRatings(circle) {
      return [...(memory.pilotRatings?.values() ?? [])].filter((r) => r.circle === circle).map(({ circle: _, ...r }) => structuredClone(r));
    },
    async pilotCircle(by) {
      const c = "id" in by ? memory.circles?.get(by.id) : [...(memory.circles?.values() ?? [])].find((x) => x.codeHash === by.codeHash);
      return c ? { ...c } : null;
    },
    async savePilotCircle(c) {
      for (const x of memory.circles?.values() ?? []) if (x.id === c.id || x.codeHash === c.codeHash) return false;
      (memory.circles ??= new Map()).set(c.id, { ...c });
      return true;
    },
    async pilotGroups() {
      return [...(memory.circles?.values() ?? [])].filter((c) => c.owner).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((c) => ({ ...c }));
    },
    async dropPilotPerson(subject) {
      const p = memory.pilot?.get(subject);
      if (p?.waitingSince) memory.pilot!.delete(subject);
      return true;
    },
    async savePilotMoments(rows) {
      for (const m of rows) (memory.pilotMoments ??= new Map()).set(`${m.subject}|${m.ref}`, structuredClone(m));
      return true;
    },
    async pilotMomentsOf(subject) {
      return [...(memory.pilotMoments?.values() ?? [])].filter((m) => m.subject === subject).sort((a, b) => a.seenAt.localeCompare(b.seenAt)).map((m) => structuredClone(m));
    },
    async standInOf(subject) {
      return memory.standIns?.has(subject) ?? false;
    },
    async setStandIn(subject, on) {
      memory.standIns ??= new Set();
      if (on) memory.standIns.add(subject);
      else {
        memory.standIns.delete(subject);
        memory.keptLooks?.delete(subject);
        memory.aways?.delete(subject);
        memory.vetoes?.delete(subject);
      }
      return true;
    },
    async keepLooks(subject, rows) {
      memory.keptLooks ??= new Map();
      const had = memory.keptLooks.get(subject) ?? [];
      const seen = new Set(had.map((r) => r.seal));
      const fresh = rows.filter((r) => !seen.has(r.seal)).map((r) => ({ ...r }));
      memory.keptLooks.set(subject, [...had, ...fresh].sort((a, b) => a.sealedAt.localeCompare(b.sealedAt)));
      return rows.map((r) => r.seal);
    },
    async looksOf(subject) {
      return (memory.keptLooks?.get(subject) ?? []).map((r) => ({ ...r }));
    },
    async keepAway(subject, r) {
      memory.aways ??= new Map();
      const had = memory.aways.get(subject) ?? [];
      if (!had.some((x) => x.since === r.since)) memory.aways.set(subject, [...had, structuredClone(r)]);
      return true;
    },
    async awayOf(subject, limit = 5) {
      return [...(memory.aways?.get(subject) ?? [])].sort((a, b) => b.since - a.since).slice(0, limit).map((r) => structuredClone(r));
    },
    async keepVeto(subject, v) {
      memory.vetoes ??= new Map();
      const had = memory.vetoes.get(subject) ?? [];
      if (!had.some((x) => x.at === v.at && x.kind === v.kind)) memory.vetoes.set(subject, [...had, { ...v }]);
      return true;
    },
    async vetoesOf(subject) {
      return (memory.vetoes?.get(subject) ?? []).map((v) => ({ ...v }));
    },
    async wordsOf(subject) {
      return memory.words?.has(subject) ?? false;
    },
    async setWords(subject, on) {
      memory.words ??= new Set();
      if (on) memory.words.add(subject);
      else {
        memory.words.delete(subject);
        memory.lines?.delete(subject);
        memory.talkLooks?.delete(subject);
      }
      return true;
    },
    async keepLine(subject, l) {
      memory.lines ??= new Map();
      const had = memory.lines.get(subject) ?? [];
      // Stable: two lines of one instant stay in the order they were said.
      memory.lines.set(subject, [...had, { ...l }].sort((a, b) => a.at.localeCompare(b.at)));
      return true;
    },
    async linesOf(subject, limit) {
      return [...(memory.lines?.get(subject) ?? [])].reverse().slice(0, limit).map((l) => ({ ...l }));
    },
    async keepTalkLook(subject, t) {
      memory.talkLooks ??= new Map();
      const had = memory.talkLooks.get(subject) ?? [];
      if (!had.some((x) => x.seal === t.seal)) memory.talkLooks.set(subject, [...had, { ...t }].sort((a, b) => a.sealedAt.localeCompare(b.sealedAt)));
      return true;
    },
    async talkLooksOf(subject) {
      return (memory.talkLooks?.get(subject) ?? []).map((t) => ({ ...t }));
    },
    async forgetSubject(subject) {
      const mine = (k: string) => k.startsWith(`${subject}|`);
      // C103, C105: their echo's yes, the record it stood in from, what it did, and their vetoes.
      memory.standIns?.delete(subject);
      memory.keptLooks?.delete(subject);
      memory.aways?.delete(subject);
      memory.vetoes?.delete(subject);
      // C108: their yes to keeping their words, the words, and their echo's guesses.
      memory.words?.delete(subject);
      memory.lines?.delete(subject);
      memory.talkLooks?.delete(subject);
      for (const k of [...memory.memories.keys()]) if (mine(k)) memory.memories.delete(k);
      for (const map of [memory.deeds, memory.landings] as (Map<string, unknown> | undefined)[]) for (const k of [...(map?.keys() ?? [])]) if (mine(k)) map!.delete(k);
      for (const map of [memory.packs, memory.homes, memory.looks, memory.presence, memory.bars, memory.demos, memory.pilot] as (Map<string, unknown> | undefined)[]) map?.delete(subject);
      // C75: what they said of their friends, and what their friends said of them.
      for (const [k, r] of [...(memory.pilotRatings ?? new Map<string, PilotRating & { circle: string }>())]) if (r.rater === subject || r.ratee === subject) memory.pilotRatings!.delete(k);
      // C87: every moment they met.
      for (const k of [...(memory.pilotMoments?.keys() ?? [])]) if (mine(k)) memory.pilotMoments!.delete(k);
      // C83: a circle they started stays for its friends, no longer theirs.
      for (const c of memory.circles?.values() ?? []) if (c.createdBy === subject) c.createdBy = null;
      memory.stagings?.delete(subject);
      memory.outings?.delete(subject);
      for (const [code, i] of [...(memory.invites ?? new Map<string, EchoInvite>())]) if (i.subject === subject) memory.invites!.delete(code);
      for (const [id, p] of [...(memory.pairs ?? new Map<string, EchoPair>())]) if (p.a === subject || p.b === subject) memory.pairs!.delete(id);
      for (const [id, m] of [...(memory.meetings ?? new Map<string, EchoMeeting>())]) if (m.a === subject || m.b === subject) memory.meetings!.delete(id);
      memory.reports = (memory.reports ?? []).filter((r) => r.reporter !== subject);
      // The world's history stays, nameless: who made a change or a mark is forgotten (C44, C45).
      for (const [id, w] of [...(memory.whose ?? new Map())]) if (w.subject === subject) memory.whose!.delete(id);
      return true;
    },
    async demoVisitsBefore(at, limit) {
      return [...(memory.demos?.values() ?? [])]
        .filter((v) => v.startedAt < at)
        .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
        .slice(0, limit)
        .map((v) => ({ ...v }));
    },
    async demoVoicesDue(now) {
      return [...(memory.demos?.values() ?? [])].filter((v) => v.voiceId !== null && v.voiceDeletedAt === null && v.voiceUntil !== null && v.voiceUntil <= now).map((v) => ({ ...v }));
    },
    async meetingsOf(subject, limit) {
      return [...(memory.meetings?.values() ?? [])]
        .filter((m) => m.a === subject || m.b === subject)
        .sort((x, y) => y.madeAt.localeCompare(x.madeAt))
        .slice(0, limit)
        .map((m) => structuredClone(m));
    },
    async addLanding(subject, cell, l) {
      const landing: Landing = { ...l, id: `l${memory.next++}` };
      memory.landings ??= new Map();
      memory.landings.set(`${subject}|${cell}`, [...(memory.landings.get(`${subject}|${cell}`) ?? []), landing]);
      return landing;
    },
  };
}

let announced = false;

/**
 * The store as one world sees it (DECISIONS C102): the open world everyone walks, or a village room's copy.
 *
 * A copy keeps its own memory. Everything a village writes about a place (what conversations changed,
 * what villagers remember of a stranger, the marks acts left, the deeds they know, who landed on its shore)
 * is filed under the world's key (`worldKey`): the cell for the open world, `cell~CODE` for a copy. The
 * routes never build that key themselves; they ask for the store of their room and go on naming cells,
 * and the store files under the right world. So a route written before rooms existed answers for the open
 * world unchanged, and the same route asked with a room answers for that copy and nothing else.
 *
 * WHAT IS NOT A WORLD'S: a stranger's pack, look, house and everything else filed by subject alone. A
 * person carries those from copy to copy, as they carry their own body.
 *
 * The open world's one difference from the raw store: who a stranger has talked to (`metBy`) leaves out
 * the copies, so an echo going out, or a villager asking after someone met elsewhere, never reaches into
 * a room. A copy sees only its own, by cell.
 */
function scoped(raw: VillageStore, room: string | null): VillageStore {
  if (room === null) {
    return {
      ...raw,
      async metBy(subject, limit) {
        const rows = await raw.metBy(subject, limit + 40);
        return rows ? rows.filter((r) => worldOf(r.cell).room === null).slice(0, limit) : null;
      },
    };
  }
  const k = (cell: string) => worldKey(cell, room);
  return {
    ...raw,
    changesFor: (cell) => raw.changesFor(k(cell)),
    addChange: (cell, change, subject) => raw.addChange(k(cell), change, subject),
    memoryOf: (subject, cell, person) => raw.memoryOf(subject, k(cell), person),
    remember: (subject, cell, person, memory, expected) => raw.remember(subject, k(cell), person, memory, expected),
    forget: (subject, cell, person) => raw.forget(subject, k(cell), person),
    async metBy(subject, limit) {
      const rows = await raw.metBy(subject, limit * 4 + 40);
      if (!rows) return null;
      return rows.flatMap((r) => {
        const w = worldOf(r.cell);
        return w.room === room ? [{ ...r, cell: w.cell }] : [];
      }).slice(0, limit);
    },
    effectsFor: (cell, day) => raw.effectsFor(k(cell), day),
    addEffect: (cell, effect, subject) => raw.addEffect(k(cell), effect, subject),
    healMark: (cell, id, day) => raw.healMark(k(cell), id, day),
    deedsFor: (subject, cell) => raw.deedsFor(subject, k(cell)),
    addDeed: (subject, cell, deed) => raw.addDeed(subject, k(cell), deed),
    landingsIn: (subject, cell) => raw.landingsIn(subject, k(cell)),
    addLanding: (subject, cell, landing) => raw.addLanding(subject, k(cell), landing),
    tracesIn: (cell, sinceDay) => raw.tracesIn(k(cell), sinceDay),
    deleteChange: (cell, id) => raw.deleteChange(k(cell), id),
  };
}

/**
 * The store for this process as `room` sees it (null, the default: the open world), or null when there is
 * no store to use.
 */
export function villageStore(room: string | null = null): VillageStore | null {
  // at the table it is the seed's village, the same for whoever sits there
  if (sealed()) return null;
  let raw: VillageStore | null;
  if (process.env.VILLAGE_STORE === "memory") {
    if (!announced) {
      announced = true;
      console.warn("[village-store] VILLAGE_STORE=memory: changes and memories live in this process and are lost on restart");
    }
    raw = memoryStore();
  } else raw = supabaseStore();
  return raw ? scoped(raw, room) : null;
}

/** For tests: empty the in-process store. */
export function resetMemoryStore(): void {
  memory.changes.clear();
  memory.memories.clear();
  memory.effects?.clear();
  memory.deeds?.clear();
  memory.packs?.clear();
  memory.landings?.clear();
  memory.homes?.clear();
  memory.stagings?.clear();
  memory.presence?.clear();
  memory.outings?.clear();
  memory.whose?.clear();
  memory.reports = [];
  memory.bars?.clear();
  memory.log = [];
  memory.looks?.clear();
  memory.invites?.clear();
  memory.pairs?.clear();
  memory.meetings?.clear();
  memory.standIns?.clear();
  memory.keptLooks?.clear();
  memory.aways?.clear();
  memory.vetoes?.clear();
  memory.words?.clear();
  memory.lines?.clear();
  memory.talkLooks?.clear();
  memory.demos?.clear();
  memory.pilot?.clear();
  memory.pilotRatings?.clear();
  memory.pilotMoments?.clear();
  memory.circles?.clear();
  memory.next = 1;
}
