import {needAddress,needAgain,needWords} from "../../lib/residentLanguage";
import { lifeLineTR, tradeWord } from "../../lib/residentLanguage";
/**
 * The villagers layer (DECISIONS C41): the people of the anchor cell's village going about their day
 * — out of their doors before sunrise, to the boats and the fields and the workbench, onto the green
 * in the evening, home after dark — and the boats going out and coming back.
 *
 * NOTHING HERE DECIDES ANYTHING. Where a person is at an hour is `whereabouts` (@echo/planet), a
 * closed form of the settlement, the plan, the world day and the hour; this layer only asks it, sixty
 * times a second, and draws the answer. So everyone standing in the village sees the same baker at the
 * same well (C27), and no server moved her there.
 *
 * THE HOUR IS THE SKY'S, the day is the clock's. The sky is the one authority on what hour it is —
 * frozen for a screenshot, the villagers must freeze with it, which is the lesson the windows taught
 * — and the world day only changes which plan is in force.
 *
 * HOW THEY GO ABOUT IT (C121). Where a page is given their lives (`options.lives`), somebody near enough to be seen
 * moving walks their plan the way they would: their own pace and side of the lane, a pause to look at something, room
 * for whoever comes. That too is a function of the world, the person and the hour, worked out off this thread, the same
 * on every page and never more than 4 m or 20 s off the plan (`@echo/sim/villagers`). It is put in the place of
 * `whereabouts`' answer before anything else here happens, so all this layer does about the stranger (stopping,
 * turning, stepping round, waving) comes on top of it as it always did. Nobody's life has arrived, or the page has
 * none: the plan, as before. NOT IN A ROOM: there the room server has the last word on who is where, and it does not
 * know of this yet, so in a room everybody walks their plan.
 *
 * THE NAMEPLATE. Walk up to someone and their name, age, trade and one line of the life they have
 * lived (`life.ts`) appear over them. Identity is gated by distance, as the design always had it: a
 * stranger across the green is a figure, and only close enough to speak is a name.
 *
 * WHAT THEY WOULD ASK (C50). Someone with a need this week (`needsOn`) says it, once, when the
 * stranger comes within {@link ASK_M} of them — a child after a shell, a man short of wood for his
 * boat — in a bubble over them, as a person would; and says thank you the same way when it is met.
 * Nothing else marks them out: no icon, no list (Design Law 1).
 */

import * as THREE from "three";
import { REST_S, lineAt, timed, turnToward, type TimedLine } from "./exchange";
import {
  BENCH,
  alongBench,
  benchAt,
  benchPlace,
  benchSeat,
  ageYears,
  boatAt,
  conversation,
  weatherAt,
  dayPlans,
  comingOn,
  isAiling,
  gatheringsOn,
  doorOf,
  homeState,
  lives,
  needsOn,
  residentsOn,
  roomHeading,
  watchOn,
  WORLD_DAY_S,
  roomToLocal,
  occupationOn,
  timeOfDay,
  visitorName,
  whereabouts,
  worldDayIndex,
  SCHEDULE,
  type BoatDay,
  type Coming,
  type DayPlan,
  type Gathering,
  type Deed,
  type LifeEvent,
  type Mooring,
  type Need,
  type Plot,
  type Room,
  type Person,
  type SettledParcel,
  type WorldClock,
} from "@echo/planet";

import { earshotOf } from "@/lib/soundscape";
import { worldRoom } from "@/lib/villageRoom";
import type { LivesAt, VillageLives } from "@/lib/villagers/lives";
import { CLEAR_M, RoundYou } from "@echo/sim/roundYou";
import { BODY_M as ROOM_BODY_M, spaceFor } from "./personalSpace";
import { newStance, type Stance } from "@echo/sim/stance";

import { HOLD, carriedThings, type Carried } from "./carried";
import { Crowd, TASK_OF_TRADE, hashUnit, lookFor, type Look, type Task } from "./crowd";
import { dressVillage, type Dress } from "./dress";
import { workThings, type WorkThings } from "./workThings";
import type { InteractLayer } from "./interactLayer";
import type { LayerContext, WorldFrame, WorldLayer } from "./PlanetWorld";
import type { SkyLayer } from "./skyLayer";
import { BOAT_PAINT, boatForm } from "./villageGeometry";

/** The player's walking speed, metres per second: the gait's `speed = 1`. */
export const PLAYER_WALK_MPS = 1.65;
/** Close enough to speak: the nameplate shows inside this many metres. */
export const SPEAKING_M = 7;
/** A villager's half-width, for the player's gate. */
const BODY_M = 0.3;
/**
 * Someone on a bench and a stranger STANDING on top of them (a body cannot walk that near: the gate
 * is 0.35 + BODY_M, so this is someone come to their seat while the stranger stood on it): nearer than
 * the first, they move along the plank until they are the second away, which is outside the gate.
 */
const SEAT_INSIDE_M = 0.6;
const SEAT_CLEAR_M = 0.7;
/** Within this many metres, someone with a need asks the stranger for it (C50), once. */
const ASK_M = 5;
/** How long a villager's own line to the stranger stays over them, seconds. */
const SAY_S = 7;
/**
 * Asking the stranger for something (C132): first they call out, for this long, then they ask. Once the
 * stranger has gone further off than this and come back, at least this long after, they ask how it went.
 */
const ADDRESS_S = 1.6;
const AWAY_M = 12;
const AGAIN_S = 30;
/** Lanterns drawn at once after dark (C84), and the warm light's strength, candela. */
const LANTERNS = 32;
const LAMP_CD = 5;
/** How near the stranger someone at work is given what they work at and with, metres (C98). */
const WORK_SEEN_M = 70;

/** A lantern's glow (C84): a bright core and a soft halo, computed once, pixel by pixel (no canvas, so it builds anywhere). */
function lanternGlow(): THREE.Texture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const r = Math.hypot(i + 0.5 - size / 2, j + 0.5 - size / 2) / (size / 2);
      // A core that is nearly white, falling to warm orange and to nothing at the edge.
      const core = Math.max(0, 1 - r / 0.14);
      const halo = Math.max(0, 1 - r) ** 2.2;
      const k = (j * size + i) * 4;
      data[k] = 255;
      data[k + 1] = Math.round(165 + 80 * core + 10 * halo);
      data[k + 2] = Math.round(70 + 160 * core);
      data[k + 3] = Math.round(255 * Math.min(1, 0.85 * core + 0.75 * halo));
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.colorSpace = THREE.SRGBColorSpace;
  // A data texture samples nearest by default, which shows its pixels on a glow drawn large.
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** The person close enough to speak to, as the talk panel needs them. */
export interface NearVillager {
  id: string;
  name: string;
  occupation: string;
  age: number;
  distanceM: number;
  /**
   * Someone who came into a village room (C107), told as a villager is so that one panel talks to both:
   * their room handle is `id`. Read only to know where a line goes; nothing shown ever depends on it.
   */
  room?: true;
}

export interface VillagersLayer extends WorldLayer {
  /** How many people the last frame drew. For tests and the frame budget. */
  drawn(): number;
  /** The plans in force, for tests. */
  plans(): readonly DayPlan[];
  /** Where people were drawn sitting out of doors last frame, local metres: a seat with someone on it is taken. */
  seated(): { x: number; y: number }[];
  /** The benches one of the village's own has a seat on today: theirs, whether or not they are on it now. */
  benchesKept(): ReadonlySet<number>;
  /** Whoever is within speaking distance of the player, nearest first; the held one while talking. */
  nearest(): NearVillager | null;
  /** Metres from the player to a villager drawn last frame, or null if they are not out. */
  distanceTo(id: string): number | null;
  /**
   * Who someone who came into a village room is here (C107), from their look's seed: a name in this
   * village's own tongue and a visitor's line, a guest of one of its people today, as anyone visiting from
   * another village is. The same on every page that draws them. Null before the village is built.
   */
  visitor(seed: string): { name: string; line: string } | null;
  /** The stranger's own deeds here (C49): what the villagers may be saying about them, once word has spread. */
  setDeeds(deeds: readonly Deed[]): void;
  /** What each villager would ask for this week (C50), as this page has the village: for tests and the HUD. */
  needs(): ReadonlyMap<string, Need>;
  /** Today's burials, weddings and callers (C52), as the schedule has them. */
  gatherings(): readonly Gathering[];
  /** The village's news today: what it knows is coming (C52). */
  coming(): readonly Coming[];
  /** One villager says something to the stranger, in a bubble over them, for `seconds` (C50: thanks). */
  say(id: string, text: string, seconds?: number): void;
  /**
   * The stranger is inside a house (C54), or null: its people who are at home are drawn in it —
   * asleep in their beds, at the table, or, when the door has been forced, up against the back wall.
   */
  setIndoors(info: { plot: Plot; room: Room; floor: number; forced: boolean } | null): void;
  /**
   * Someone who asked the stranger in (C54): while the stranger is in their house, they are in it too,
   * at the table. Presentation only, as `hold` is — their day, as everyone else sees it, is unchanged.
   */
  host(id: string | null, plot: number | null): void;
  /**
   * What can be heard of the village near a point (C56): people out of doors weighted by nearness,
   * pairs talking (the bubbles shown), and who is at work at what trade — the tool is theirs.
   */
  earshot(x: number, y: number, r: number): { people: number; talking: number; working: { id: string; occupation: string; activity: string; x: number; y: number }[] };
  /** Where someone was drawn out of doors last frame (C55: a dog keeps to its person as drawn), or null. */
  whereIs(id: string): { x: number; y: number; heading: number; visible: boolean; boat: number | null } | null;
  /**
   * Everyone drawn awake last frame, one after another: what the sense reads ten times a second (C117), so it
   * hands over numbers and makes nothing. Planet-local metres, headings as theirs (anticlockwise from east).
   */
  each(visit: (id: string, x: number, y: number, heading: number, speedMps: number) => void): void;
  /**
   * The same people as the eye sees them (C132): where each body was drawn last frame, which keeps a little room from
   * everybody else's. Planet-local metres. `each` says where they are; this is only where they are drawn.
   */
  eachDrawn(visit: (id: string, x: number, y: number, activity: string) => void): void;
  /**
   * A household's boat is out with the stranger (C45): its mooring is drawn empty, in this view only,
   * until `lend(null)`. The schedule — the family's fisher rowing out at dawn — is untouched.
   */
  lend(household: number | null): void;
  /**
   * Would a body of `radiusM` at this TILE position stand inside a villager (C46)? The player's gate:
   * nobody walks through a person. Read off where everyone was drawn last frame.
   */
  blockedTile(x: number, y: number, radiusM: number): boolean;
  /** Villagers drawn out of doors last frame within `r` metres of a point: who could see an act (C45). */
  watchers(x: number, y: number, r: number): number;
  /** The player's position last frame, planet-local metres: what `begin` is told (C44). */
  playerPosition(): { x: number; y: number } | null;
  /** The same village with new changes (C44): new people, new days, the same houses. */
  apply(village: SettledParcel): void;
  /**
   * Stop one villager where they stand, facing the player, for as long as a conversation lasts; null
   * lets them go, and they walk back into their day over a couple of seconds rather than jumping to
   * it. PRESENTATION ONLY, and only for this viewer: the schedule — what everyone else sees — is
   * unchanged, which is why this can exist without a server (C27, L2).
   */
  indicate?(id:string,point:{x:number;y:number}):void;
  replyFor?(id:string,duration:number,delay?:number):void;
  portrait(): {x:number;y:number;z:number}|null;
  hold(id: string | null): void;
  /** A villager is being talked to (`hold`): their plate stays. */
  holding(): boolean;
}

interface PlayerLike {
  deckAt?(x:number,y:number):number;
  position(): { x: number; y: number };
  seat?(): unknown;
}

/** The nameplate over whoever is nearest (C42). One plate, whoever it is over: someone who came into a village room wears it too (C107). */
export const PLATE_CSS =
  "position:absolute;left:0;top:0;pointer-events:none;z-index:15;display:none;transform:translate(-50%,-100%);" +
  "width:max-content;max-width:min(260px,86vw);padding:6px 10px;background:rgba(0,0,0,.87);color:#fff;" +
  "font:12px/1.35 Helvetica,Arial,sans-serif;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.35)";

/** A line said, in a bubble over whoever said it (C49): a villager's, and a line said in a village room (C101). */
export const BUBBLE_CSS =
  "position:absolute;left:0;top:0;pointer-events:none;z-index:14;display:none;transform:translate(-50%,-100%);" +
  "width:max-content;max-width:min(220px,86vw);padding:4px 9px;background:rgba(255,255,255,.96);color:#000;" +
  "font:11px/1.3 Helvetica,Arial,sans-serif;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.25)";

/** Write a plate: the name, "age · trade", and the line of a life under them. With no line (C140), the first two and nothing to press. */
export function fillPlate(el: HTMLElement, name: string, sub: string, line: string | null): void {
  el.innerHTML = "";
  const title = document.createElement("div");
  title.style.cssText = "font-weight:600;font-size:13px";
  title.textContent = name;
  const under = document.createElement("div");
  under.style.cssText = "opacity:.75";
  under.textContent = sub;
  if (line === null) return el.append(title, under);
  const story = document.createElement("div");
  story.style.cssText = "margin-top:3px;color:#eee";
  story.textContent = line;
  const speak=document.createElement("button");
  speak.type="button";
  speak.style.cssText="pointer-events:auto;cursor:pointer;display:block;margin:5px auto 0;padding:5px 13px;background:white;color:black;font:500 13px Helvetica,Arial,sans-serif";
  speak.textContent=document.documentElement?.lang==="tr"?"Sohbet et":"Start a conversation";
  speak.onclick=()=>window.dispatchEvent(new CustomEvent("echo:talk"));
  el.append(title, under, story,speak);
}

/** What a visitor's plate says (C53): here for the day, and whose guest. */
export const visitorLine = (host: string): string => `Here for the day from another village, visiting ${host}.`;
export const visitorLineTR = (host: string | null): string => `${host ?? "Bir yakını"} için bugün ziyarete geldi.`;

/** The one other layer whose plate this one gives way to (C107): the people who came into a village room. */
interface PlateRival {
  /** Metres to the nearest of them within speaking distance last frame, or null. */
  nearestM(): number | null;
  /** One of them is being talked to: their plate stays. */
  holding(): boolean;
  /** In a night (C131), one of them within speaking distance comes before any villager. */
  prefers?(): boolean;
}

/** One line of a life, for the nameplate: the most telling thing that has happened to them. */
export function lifeLine(events: readonly LifeEvent[], day: number, names: Map<string, string>): string {
  const years = (d: number) => Math.floor((day - d) / 365);
  const ago = (d: number) => {
    const y = years(d);
    return y <= 0 ? "this year" : y === 1 ? "a year ago" : `${y} years ago`;
  };
  /** "for 15 years", never "since 15 years ago", which is what the first nameplate said. */
  const lasting = (d: number) => {
    const y = years(d);
    return y <= 0 ? "this past year" : y === 1 ? "for a year" : `for ${y} years`;
  };
  const who = (e: LifeEvent) => names.get(e.with[0] ?? "") ?? "someone";
  const last = (kind: LifeEvent["kind"]) => [...events].reverse().find((e) => e.kind === kind && e.day <= day);
  // Between villages (C53), the most telling thing about anyone while it is recent.
  const home = last("came-home");
  if (home && day - home.day < 5 * 365) return `Went away, and came home ${ago(home.day)}.`;
  const came = last("arrived");
  if (came && came.detail?.startsWith("visit:") && came.day === day) return "Here for the day from another village, visiting.";
  if (came && came.detail?.startsWith("from:") && day - came.day < 10 * 365) return `Came here from another village ${ago(came.day)}.`;
  const widowed = last("widowed");
  if (widowed) return `Widowed ${ago(widowed.day)}; ${who(widowed)} lies in the graveyard.`;
  const lost = last("child-died");
  if (lost && day - lost.day < 25 * 365) return `Lost a child, ${who(lost)}, ${ago(lost.day)}.`;
  const married = last("married");
  const taught = last("taught");
  if (taught) return `Taught ${who(taught)} the trade${married ? `; married to ${who(married)}` : ""}.`;
  if (married) return `Married to ${who(married)} ${lasting(married.day)}.`;
  const arrived = last("arrived");
  if (arrived && arrived.detail === "married-in") return `Came here from elsewhere ${ago(arrived.day)}.`;
  const learned = last("learned-trade");
  if (learned && learned.with.length > 0) return `Learned the trade from ${who(learned)}.`;
  const friend = last("befriended");
  if (friend) return `Best friends with ${who(friend)}.`;
  return "Born here, and has never lived anywhere else.";
}

/** Ticks of a world day: what a stretch of somebody's life is counted in. */
const DAY_TICKS = WORLD_DAY_S * 10;
/** Frames between two looks whether this page is in a room now. The first is the first frame there is: the village is built by then. */
const AWAKE = 45;

/** `plain` (C140): their plates say no more than anybody's, and they say nothing aloud. */
export function villagersLayer(options: { clock: WorldClock; lives?: (at: LivesAt) => VillageLives | null; plain?: boolean }): VillagersLayer {
  let village: SettledParcel | null = null;
  let frame: WorldFrame | null = null;
  let crowd: Crowd | null = null;
  let boatMesh: THREE.InstancedMesh | null = null;
  let boatMaterial: THREE.Material | null = null;
  let people = new Map<string, Person>();
  let names = new Map<string, string>();
  let life = new Map<string, LifeEvent[]>();
  /** What everyone wears (C132), worked out once per village for the whole family tree. */
  let dresses: Map<string, Dress> | null = null;
  const dressOf = (p: Person, day: number) =>
    (dresses ??= dressVillage(
      village!.settlement.people,
      (q) => ageYears(q as Person, day),
      (q) => occupationOn(q as Person, day),
      (q) => (q as Person).birthDay <= day && (q as Person).deathDay > day,
    )).get(p.id);
  const looks = new Map<string, Look>();
  /** What each person is working at when they are at work (C98): their trade's own task. */
  const tasks = new Map<string, Task | undefined>();
  let state: { day: number; plans: DayPlan[]; boats: (BoatDay | null)[]; moorings: Mooring[] } = { day: -1, plans: [], boats: [], moorings: [] };
  let label: HTMLDivElement | null = null;
  let labelled: { id: string; x: number; y: number; z: number } | null = null;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const head = new THREE.Vector3();
  const tint = new THREE.Color();
  let drawn = 0;
  /** Where each visible villager stood last frame, local metres. Reused; the hook may not allocate per person. */
  const lastAt = new Map<string, { x: number; y: number; activity: string; sx: number; sy: number; sz: number; heading?: number; speed?: number }>();
  /** Whoever `each` is showing them to, and the one function that shows them: no closure is made for it. */
  let visitor: ((id: string, x: number, y: number, heading: number, speedMps: number) => void) | null = null;
  const show = (at: { x: number; y: number; activity: string; heading?: number; speed?: number }, id: string) => {
    if (at.activity !== "sleep") visitor!(id, at.x, at.y, at.heading ?? NaN, at.speed ?? 0);
  };
  /** What two villagers standing together say (C49): three bubbles at most, near the stranger. */
  let deeds: Deed[] = [];
  const bubbles: { el: HTMLDivElement; at: THREE.Vector3 | null; key: string }[] = [];
  let chatterClock = 0;
  /** Needs this week (C50), recomputed when the day, the changes or the marks change. */
  let needs: ReadonlyMap<string, Need> = new Map();
  let needsKey = "";
  /** Needs already said aloud to this stranger on this page: a person asks once, not every time you pass. */
  const asked = new Set<string>();
  /** A villager's own line to the stranger, held over them for a few seconds. */
  let spoken: { id: string; text: string; until: number } | null = null;
  /** What they say next, once they have called out (C132). */
  let nextSay: { id: string; text: string; at: number } | null = null;
  /** Who asked the stranger for what and when, by need, whether the stranger has been away since, and whether they have asked how it went. */
  const askedAt = new Map<string, { id: string; at: number; away: boolean; again: boolean }>();
  let near: NearVillager | null = null;
  let replyStart = 0, replyUntil = 0;
  let pointing: { heading:number; start:number } | null = null;
  let held: { id: string; x: number; y: number; activity: string; heading: number } | null = null;
  /** Who is on which bench at this moment (people also sit on their step and the grass, C141), and every bench somebody uses today. */
  const benchOf = new Map<string, number>();
  const kept = new Set<number>();
  let indoors: { plot: Plot; room: Room; floor: number; forced: boolean } | null = null;
  let hosting: { id: string; plot: number } | null = null;
  /** Who sleeps in the house the stranger is in, today. */
  let indoorsOf: { key: string; ids: string[] } = { key: "", ids: [] };
  // Pause only the person in conversation. After saying goodbye, let
  // their feet follow the planned path at up to 1.18x until back on time.
  // Interpolating straight to the live clock used to cut through buildings.
  const round = new RoundYou();
  const delays = new Map<string, number>();
  let previousHour = -1;
  /** The player's last position (local metres) and the sky's last hour, for the calls between frames. */
  const playerAt = { x: Infinity, y: Infinity };
  const drawnAt = { x: 0, y: 0 };
  // Presentation only (C84), for this viewer: who waved at the stranger and when, who is near them
  // now, who is saying a line (their hands move with it) and who is standing with someone (the talk
  // goes back and forth there; nobody alone talks to the air).
  const waved = new Map<string, number>();
  const nearMe = new Set<string>();
  let speaking = new Set<string>();
  let company = new Set<string>();
  const speakingNext = new Set<string>();
  const companyNext = new Set<string>();
  /**
   * The exchanges going on near the stranger (C132), by pair: each line, whose it is and when it is said,
   * from when this stranger began to hear it. A pair who part ends theirs.
   */
  const talks = new Map<string, { lines: TimedLine[]; end: number }>();
  /** What this stranger has already heard a pair open with, today: nobody opens with it again. */
  const heard = new Set<string>();
  let heardDay = -1;
  /** Whom each of a talking pair faces, and the way a body has been turned to them, eased. */
  let facing = new Map<string, string>();
  const facingNext = new Map<string, string>();
  const turned = new Map<string, number>();
  /**
   * Lanterns after dark (C84): the night watch carries one on the round, anyone walking in the dark
   * carries one, and whoever sits out late has theirs on the ground beside them. A glow each, and one
   * warm light, always in the scene so that turning it up never recompiles a material, on whichever
   * is nearest the stranger.
   */
  let glow: THREE.Points | null = null;
  let glowAt: Float32Array | null = null;
  let lamp: THREE.PointLight | null = null;
  let watch = new Set<string>();
  const lanternAt = new THREE.Vector3();
  /** What people at work are working at (C98), and the hands of whoever was drawn last. */
  let work: WorkThings | null = null;
  /** The bucket, the basket and the wood they carry on their way (C141). */
  let loads: Carried | null = null;
  const gripM = new THREE.Matrix4();
  const palmR = new THREE.Vector3();
  const palmL = new THREE.Vector3();
  /** Where each person was last seen at each of their jobs: the things of it are left standing there. */
  const workAt = new Map<string, { task: Task; x: number; y: number; z: number; yaw: number; scale: number; lx: number; ly: number; seen: number }>();
  let lastHour = 0.5;
  let lent: number | null = null;
  const zero = new THREE.Vector3(0, 0, 0);

  /** How they go about their day, off this thread (C121): undefined while nobody has asked for it, null where it cannot be had. */
  let living: VillageLives | null | undefined;
  let frames = 0;
  const asPlanned = newStance();
  const planAt = (id: string, tick: number) => {
    const d = state.plans.find((x) => x.person === id);
    if (!d) return null;
    const w = whereabouts(d, tick / DAY_TICKS, state.boats, state.moorings);
    return { x: w.x, y: -w.y };
  };

  /** Where a bubble sits over someone: a hand above their head, a child's lower than a man's. */
  const overHead = (id: string) => (1.95 * (looks.get(id)?.scale ?? 1) + 0.45) * ((frame?.tileM ?? 1.6) / 1.6);

  const refresh = (day: number) => {
    const v = village!;
    const next = dayPlans(v.settlement, v.plan, day, v.changes);
    state = { day, ...next };
    watch = new Set([...watchOn(v.settlement, v.plan, day), ...watchOn(v.settlement, v.plan, day - 1)]);
    benchOf.clear();
    kept.clear();
    // A new day: what was put out by a door for a job of yesterday's has been taken in.
    workAt.clear();
    for (const d of next.plans) {
      for (const s of d.stays) {
        const i = s.activity === "sit" ? benchAt(v.plan, s.at) : -1;
        if (i >= 0) kept.add(i);
      }
    }
    for (const d of next.plans) {
      if (!looks.has(d.person)) {
        const p = people.get(d.person)!;
        looks.set(d.person, lookFor(p.id, occupationOn(p, day), ageYears(p, day), p.sex, dressOf(p, day)));
      }
      const who = people.get(d.person);
      if (who) tasks.set(d.person, TASK_OF_TRADE[occupationOn(who, day)]);
    }
  };
  const adopt = (v: SettledParcel) => {
    village = v;
    const s = v.settlement;
    people = new Map(s.people.map((p) => [p.id, p]));
    names = new Map(s.people.map((p) => [p.id, p.given]));
    dresses = null;
    life = lives(s);
  };

  return {
    name: "villagers",

    async build(ctx: LayerContext, signal: AbortSignal) {
      village = ctx.region.village ?? null;
      if (!village || signal.aborted) return;
      frame = ctx.frame;
      adopt(village);

      const day = worldDayIndex(options.clock, Date.now());
      refresh(day);
      crowd = new Crowd(state.plans.length + 12, ctx.frame.tileM, ctx.layer?.<import("./playerLayer").PlayerLayer>("player")?.people?.());
      ctx.scene.add(crowd.group);

      boatMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      boatMesh = new THREE.InstancedMesh(boatForm(), boatMaterial, Math.max(1, state.moorings.length + 4));
      boatMesh.name = "villagers:boats";
      boatMesh.castShadow = true;
      boatMesh.receiveShadow = true;
      boatMesh.frustumCulled = false;
      boatMesh.count = state.moorings.length;
      state.moorings.forEach((mo, i) => boatMesh!.setColorAt(i, tint.set(BOAT_PAINT[mo.household % BOAT_PAINT.length]).lerp(new THREE.Color(0xffffff), .38)));
      if (boatMesh.instanceColor) boatMesh.instanceColor.needsUpdate = true;
      ctx.scene.add(boatMesh);

      glowAt = new Float32Array(LANTERNS * 3);
      const glowGeometry = new THREE.BufferGeometry();
      glowGeometry.setAttribute("position", new THREE.BufferAttribute(glowAt, 3).setUsage(THREE.DynamicDrawUsage));
      glowGeometry.setDrawRange(0, 0);
      glow = new THREE.Points(
        glowGeometry,
        new THREE.PointsMaterial({ map: lanternGlow(), color: 0xffc27a, size: 0.95 * ctx.frame.tileM / 1.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      work = workThings(ctx.scene);
      loads = carriedThings(ctx.scene);
      glow.name = "villagers:lanterns";
      glow.frustumCulled = false;
      ctx.scene.add(glow);
      lamp = new THREE.PointLight(0xffb066, 0, 9, 2);
      lamp.name = "villagers:lamp";
      ctx.scene.add(lamp);

      const host = ctx.renderer.domElement.parentElement;
      if (host) {
        label = document.createElement("div");
        label.dataset.villagerLabel = "";
        label.style.cssText = PLATE_CSS;
        host.appendChild(label);
        for (let k = 0; k < 3; k++) {
          const el = document.createElement("div");
          el.dataset.villagerChatter = "";
          el.style.cssText = BUBBLE_CSS;
          host.appendChild(el);
          bubbles.push({ el, at: null, key: "" });
        }
      }
    },

    update(_dt, ctx) {
      if (!crowd || !village || !frame || !boatMesh) return;
      const sky = ctx.layer<SkyLayer>("sky");
      const hour = sky ? sky.timeOfDay() : timeOfDay(options.clock, Date.now());
      const day = worldDayIndex(options.clock, Date.now());
      if (day !== state.day) { delays.clear(); refresh(day); living?.people(village, day); }
      if (options.lives && frames++ % AWAKE === 0 && living !== null) {
        // in a room the room has the last word on where everybody is (see the header); one is gone into and left
        // without the page being opened again
        const { seed, radiusKm, calibration, region } = ctx, here = region.k === 1 && !worldRoom(region.cell);
        if (here && !living) {
          living = options.lives({ seed, radiusKm, calibration, cell: region.cell, plan: planAt });
          living?.people(village, day);
        } else if (!here && living) living = void living.close();
      }
      living?.frame(_dt);
      const advance = previousHour < 0 ? 0 : Math.max(0, hour - previousHour);
      previousHour = hour;
      const seconds = performance.now() / 1000;

      // The boats first: the fishers in them stand on their decks.
      state.moorings.forEach((mo, i) => {
        const b = boatAt(state.boats[i] ?? null, mo, hour);
        const [tx, ty] = frame!.fromLocalM(b.x, b.y);
        const h = mo.ashore ? Math.max(0, frame!.heightAtTile(tx, ty)) + 0.05 : 0.08 + Math.sin(seconds * 1.3 + i) * 0.03;
        q.setFromAxisAngle(up, b.heading);
        m.compose(pos.set(tx * frame!.tileM, h, ty * frame!.tileM), q, mo.household === lent ? zero : one);
        boatMesh!.setMatrixAt(i, m);
      });
      boatMesh.instanceMatrix.needsUpdate = true;

      // Who is nearest the player, for the nameplate.
      const player = ctx.layer<WorldLayer & PlayerLike>("player");
      const me = player?.position();
      const [mx, my] = me ? frame.toLocalM(me.x, me.y) : [Infinity, Infinity];
      playerAt.x = mx;
      playerAt.y = my;
      lastHour = hour;
      // Room around every body (C132): the stranger's, for whoever is drawn near them.
      const space = spaceFor(frame);
      if (Number.isFinite(mx)) space.stranger(mx, my, seconds);
      let nearest: { id: string; d: number; x: number; y: number; z: number } | null = null;

      crowd.begin();
      work?.begin();
      loads?.begin();
      const dark = sky ? sky.state().sun.y < 0.05 : hour > 0.78 || hour < 0.22;
      const late = hour > SCHEDULE.gatherEnd || hour < SCHEDULE.wake;
      let lanterns = 0;
      let lampD = Infinity;
      const putLantern = (x: number, y: number, z: number) => {
        if (!glowAt || lanterns >= LANTERNS) return;
        glowAt[lanterns * 3] = x;
        glowAt[lanterns * 3 + 1] = y;
        glowAt[lanterns * 3 + 2] = z;
        lanterns++;
        const [lx, ly] = frame!.toLocalM(x / frame!.tileM, z / frame!.tileM);
        const dl = Math.hypot(lx - mx, ly - my);
        if (lamp && dl < lampD && dl < 18) {
          lampD = dl;
          lamp.position.set(x, y + 0.15, z);
        }
      };
      const hostIn = hosting && indoors && indoors.plot.index === hosting.plot ? hosting.id : null;
      for (const d of state.plans) {
        // The one who asked the stranger in is inside with them (C54), not where their day has them.
        if (d.person === hostIn) continue;
        let delay = delays.get(d.person) ?? 0;
        if (held?.id === d.person) delay = Math.min(hour, delay + advance);
        else if (delay) delay = Math.max(0,delay - advance * .18);
        if (delay) delays.set(d.person, delay);
        else if (delays.size) delays.delete(d.person);
        const w = whereabouts(d, hour - delay, state.boats, state.moorings);
        let own: Stance | null = null;
        if (living && w.visible && w.boat === null && held?.id !== d.person) {
          asPlanned.x = w.x;
          asPlanned.y = -w.y;
          asPlanned.heading = -w.heading;
          asPlanned.mps = w.activity === "walk" || w.activity === "play" ? w.speed * SCHEDULE.walkMps : 0;
          asPlanned.doing = w.activity;
          own = living.pose(d.person, (hour - delay) * DAY_TICKS, asPlanned, Math.hypot(w.x - mx, w.y - my));
        }
        if (own) {
          w.x = own.x;
          w.y = -own.y;
          w.heading = -own.heading;
          w.activity = own.doing;
          w.speed = own.mps / SCHEDULE.walkMps;
        }
        if (delay && w.activity === "walk") w.speed *= 1.18;
        if (held && held.id === d.person) {
          // Talking: where they stood when it began, turned to the player, sitting if they sat.
          w.x = held.x;
          w.y = held.y;
          w.visible = true;
          // Someone sitting stays the way their seat faces, and turns their head (`lookYaw`, below).
          w.heading = held.activity === "sit" ? held.heading : Math.atan2(my - held.y, mx - held.x);
          if (pointing && held.activity !== "sit") {
            const age = seconds-pointing.start;
            const weight = THREE.MathUtils.smoothstep(age,0,.65)*(1-THREE.MathUtils.smoothstep(age,2.15,2.98));
            const angle = pointing.heading-w.heading;
            w.heading += weight * .87 * Math.atan2(Math.sin(angle),Math.cos(angle));
            if (age >= 3) pointing = null;
          }
          w.activity = held.activity === "sit" ? "sit" : "stand";
          w.speed = 0;
        }
        if (!w.visible) {
          lastAt.delete(d.person);
          round.forget(d.person);
          space.forget(d.person);
          turned.delete(d.person);
          continue;
        }
        // Nobody walks through the stranger (C46): a villager whose way crosses where you stand goes
        // round you (roundYou.ts). Presentation only, and only here; the schedule everyone else sees is untouched.
        // Someone ON A BENCH is not stepped aside off it (they were: sat in the air behind the plank). They
        // keep their seat unless the stranger is sat down beside them nearer than two bodies sit, or is stood
        // where they sit; then they move ALONG the plank to the nearest room, and only with none left get up.
        const seat = w.activity === "sit" ? benchAt(village.plan, w) : -1;
        const bench = seat >= 0 ? seat : undefined;
        if (bench === undefined) benchOf.delete(d.person);
        else benchOf.set(d.person, bench);
        if (!(held && held.id === d.person) && w.boat === null) {
          const gap = Math.hypot(w.x - mx, w.y - my);
          const beside = !!player?.seat?.();
          const clear = bench === undefined ? CLEAR_M : beside ? BENCH.apartM : SEAT_CLEAR_M;
          const b = bench === undefined ? null : village.plan.benches[bench];
          let moved = false;
          if (b && gap < (beside ? BENCH.apartM : SEAT_INSIDE_M)) {
            const others: number[] = [alongBench(b, { x: mx, y: my }).along];
            for (const [id, at] of lastAt) if (id !== d.person && at.activity === "sit" && benchOf.get(id) === bench) others.push(alongBench(b, at).along);
            const to = benchPlace(others, alongBench(b, w).along, clear);
            if (to !== null) {
              const s = benchSeat(village.plan, b, to);
              w.x = s.x;
              w.y = s.y;
              moved = true;
            } else w.activity = "stand";
          }
          if (!moved && (!b || w.activity === "stand")) round.give(d.person, w, w.activity === "walk" || w.activity === "play" ? SCHEDULE.walkMps * w.speed : 0, mx, my, _dt);
          else round.forget(d.person);
        } else round.forget(d.person);
        const look = looks.get(d.person)!;
        // Where the body is drawn, and the way it is turned (vx, vy, vh): the two mendings of C132 below are for the
        // eye only. Where somebody is and the way they face (w), which the nameplate, who could see, the record an
        // echo learns from and the village without a screen go by, stay as their day and roundYou have them.
        let vx = w.x, vy = w.y, vh = w.heading;
        // Nobody walks through anybody else (C132): walkers keep to one side of whoever is in their way, two the
        // day puts on one spot each give way. Whoever sits, works or is talking to the stranger stays put.
        if (w.boat === null) {
          const moving = w.activity === "walk" || w.activity === "play";
          const fixed = w.activity === "sit" || w.activity === "work" || w.activity === "stoop" || w.activity === "fish" || w.activity === "row" || held?.id === d.person;
          space.keep(d.person, w.x, w.y, ROOM_BODY_M * look.scale, w.heading, moving, fixed, _dt, seconds, drawnAt);
          vx = drawnAt.x;
          vy = drawnAt.y;
          space.put(d.person, vx, vy, ROOM_BODY_M * look.scale, w.heading, moving, fixed, seconds);
        } else space.forget(d.person);
        // Two talking face each other (C132): whoever stands turns to the other, unhurried, and back to their
        // own way after; whoever sits keeps their seat and turns their head (below).
        const partner = held?.id === d.person || w.boat !== null ? undefined : lastAt.get(facing.get(d.person) ?? "");
        const goal = partner && w.activity === "stand" ? Math.atan2(partner.y - vy, partner.x - vx) : null;
        const was = turned.get(d.person);
        if (held?.id === d.person || w.boat !== null) turned.delete(d.person);
        else if (goal !== null || was !== undefined) {
          const now = turnToward(was ?? w.heading, goal ?? w.heading, _dt);
          if (goal === null && Math.abs(Math.atan2(Math.sin(w.heading - now), Math.cos(w.heading - now))) < 0.02) turned.delete(d.person);
          else turned.set(d.person, now);
          vh = now;
        }
        const [tx, ty] = frame.fromLocalM(vx, vy);
        const y = w.boat !== null ? 0.22 + Math.sin(seconds * 1.3 + w.boat) * 0.03 : Math.max(0, frame.heightAtTile(tx, ty), player?.deckAt?.(tx,ty) ?? -Infinity);
        const seen = lastAt.get(d.person);
        if (seen) {
          seen.x = w.x;
          seen.y = w.y;
          seen.heading = w.heading;
          seen.speed = w.activity === "walk" || w.activity === "play" ? SCHEDULE.walkMps * w.speed : 0;
          seen.activity = w.activity;
          seen.sx = tx * frame.tileM;
          seen.sy = y;
          seen.sz = ty * frame.tileM;
        } else lastAt.set(d.person, { x: w.x, y: w.y, activity: w.activity, sx: tx * frame.tileM, sy: y, sz: ty * frame.tileM, heading: w.heading, speed: 0 });
        const gait = w.activity === "walk" || w.activity === "play" ? (SCHEDULE.walkMps * w.speed) / PLAYER_WALK_MPS : 0;
        // Alive to the stranger and to each other (C84). Anyone standing, sitting or at work within a few
        // metres turns their head to the stranger; someone standing or sitting waves the first time
        // the stranger comes close (and not again for a minute); and in a circle on the green the
        // talk goes round, so the hands move with it even where no line is shown.
        const still = w.activity === "stand" || w.activity === "sit" || w.activity === "work";
        const dxp = mx - vx;
        const dyp = my - vy;
        const dp = Math.hypot(dxp, dyp);
        let lookYaw: number | undefined;
        if (still && dp < 6) {
          const rel = Math.atan2(dyp, dxp) - vh;
          lookYaw = Math.atan2(Math.sin(rel), Math.cos(rel));
          if (held?.id === d.person && pointing) {
            const age = seconds - pointing.start;
            const weight = THREE.MathUtils.smoothstep(age,0,.4)*(1-THREE.MathUtils.smoothstep(age,2.1,2.7));
            const to = pointing.heading-vh;
            lookYaw += weight * (Math.atan2(Math.sin(to),Math.cos(to))-lookYaw);
          }
        }
        // Where they would be looking if nobody were there; the stranger takes over as they come near.
        if (own) lookYaw = lookYaw === undefined ? -own.look : lookYaw + THREE.MathUtils.smoothstep(dp, 4, 6) * (-own.look - lookYaw);
        // In a conversation they look at each other; only a stranger right beside them draws the eye (C132).
        if (partner && dp >= 3) {
          const rel = Math.atan2(partner.y - vy, partner.x - vx) - vh;
          lookYaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(rel), Math.cos(rel)), -1.2, 1.2);
        }
        if (still && w.activity !== "work" && dp < 4.5 && !nearMe.has(d.person)) {
          nearMe.add(d.person);
          const last = waved.get(d.person);
          if (last === undefined || seconds - last > 60) waved.set(d.person, seconds);
        } else if (dp > 7) nearMe.delete(d.person);
        // People notice the arrival at different times. Only someone facing
        // the visitor will wave, and not everybody in a group greets at once.
        const greeting = hashUnit(d.person + "/hello");
        const since = seconds - (waved.get(d.person) ?? -Infinity) - 0.24 - greeting * 1.6;
        const wave = held?.id !== d.person && greeting < 0.48 && still && w.activity !== "work"
          && Math.abs(lookYaw ?? Math.PI) < 1.32 && since >= 0 && since < 1.56
          ? Math.sin(Math.PI * since / 1.56) ** 2 : own ? own.hail : 0;
        let talk = speaking.has(d.person) ? 1 : 0;
        const phrase = held?.id === d.person && replyStart > 0 ? seconds - replyStart : undefined;
        if (held?.id === d.person) {
          talk = phrase === undefined ? 0 : THREE.MathUtils.smoothstep(phrase, 0, .16) *
            (1 - THREE.MathUtils.smoothstep(seconds, replyUntil - .32, replyUntil));
        }
        // Whoever is listening in an exchange keeps still while the other speaks.
        if (!talk && held?.id !== d.person && w.activity === "stand" && company.has(d.person) && !facing.has(d.person)) {
          const slot = (seconds + hashUnit(`${d.person}/talk`) * 7) / 3.4;
          const k = Math.floor(slot);
          if (hashUnit(`${d.person}/${k}`) < 0.3) talk = Math.sin(Math.PI * (slot - k));
        }
        // After dark the watch on its round and anyone walking carry a lantern; whoever sits out late
        // has it on the ground beside them. Not the children, and not at sea.
        const grown = look.scale > 0.86;
        // What their day has in their hands (C141), on the way and while they stand with it.
        const carry = w.boat === null && dp < WORK_SEEN_M && (w.activity === "walk" || w.activity === "stand") ? w.carry : undefined;
        const lantern = dark && grown && w.boat === null && carry !== "basket" && (w.activity === "walk" || (late && watch.has(d.person) && w.activity === "stand"));
        const trade = w.task ?? tasks.get(d.person);
        const task = trade && work?.available(trade) && w.boat === null && (w.activity === "work" || w.activity === "stoop") &&
          dp < WORK_SEEN_M && held?.id !== d.person ? trade : undefined;
        crowd.pose(
          {
            x: tx * frame.tileM,
            y,
            z: ty * frame.tileM,
            // The rig faces +z; a local heading h points along (cos h, -sin h) in three's x-z.
            yaw: vh + Math.PI / 2,
            activity: w.activity,
            speed: gait,
            time: seconds,
            phase0: hashUnit(d.person) * Math.PI * 2,
            talk,
            phrase,
            portrait:held?.id===d.person,
            lookYaw,
            wave,
            lantern,
            task,
            load: carry && HOLD[carry],
            // On a bench, the hips are on the plank whatever the body's size.
            seatM: bench !== undefined && w.activity === "sit" ? BENCH.seatTopM : undefined,
          },
          look,
        );
        // At work, the thing worked on and the tool (C98), for whoever is near enough to be seen at it.
        if (task && work) {
          crowd.hands(gripM, palmR, palmL);
          const at = { task, x: tx * frame.tileM, y, z: ty * frame.tileM, yaw: vh + Math.PI / 2, scale: (look.scale * frame.tileM) / 1.6, lx: w.x, ly: w.y, seen: seconds };
          work.put(task, at, at.yaw, at.scale, seconds + hashUnit(d.person) * Math.PI * 2, gripM, palmR, palmL);
          workAt.set(`${d.person}/${task}`, at);
        }
        if (carry && loads) {
          crowd.hands(gripM, palmR, palmL);
          loads.put(d.person, carry, palmR, palmL, vh + Math.PI / 2, (look.scale * frame.tileM) / 1.6, seconds);
        }
        if (lantern && crowd.lanternAt(lanternAt)) putLantern(lanternAt.x, lanternAt.y, lanternAt.z);
        else if (dark && late && grown && w.activity === "sit" && w.boat === null) {
          const side = vh + Math.PI / 2;
          const [gx, gy] = frame.fromLocalM(vx + Math.cos(side) * 0.45 + Math.cos(vh) * 0.2, vy + Math.sin(side) * 0.45 + Math.sin(vh) * 0.2);
          putLantern(gx * frame.tileM, Math.max(0, frame.heightAtTile(gx, gy)) + 0.14, gy * frame.tileM);
        }
        const dist = Math.hypot(w.x - mx, w.y - my);
        // While talking, the plate stays on the one being talked to, whoever wanders nearer.
        const eligible = held ? held.id === d.person : dist < SPEAKING_M;
        if (eligible && (!nearest || dist < nearest.d)) {
          nearest = { id: d.person, d: dist, x: tx * frame.tileM, y: y + 1.95 * look.scale * (frame.tileM / 1.6), z: ty * frame.tileM };
        }
      }
      // Inside a house (C54): its people who are home, where the room puts them.
      if (indoors) {
        const key = `${indoors.plot.index}|${day}|${village.changes.length}`;
        if (indoorsOf.key !== key) {
          indoorsOf = { key, ids: residentsOn(village.settlement, village.plan, day).filter((r) => r.plot.index === indoors!.plot.index).map((r) => r.person.id) };
        }
        const door = doorOf(indoors.plot);
        for (const id of indoorsOf.ids) {
          const p = people.get(id);
          if (!p || p.deathDay <= day || p.birthDay > day) continue;
          const d = state.plans.find((x) => x.person === id);
          // The ill lie in bed all day (C66).
          const home = id === hostIn ? "awake" : homeState(d, hour - (delays.get(id) ?? 0), door, isAiling(p, day));
          if (home === "out" || home === "away") continue;
          const spot = indoors.forced ? indoors.room.wall.get(id) : home === "asleep" ? indoors.room.beds.get(id) : indoors.room.seats.get(id);
          if (!spot) continue;
          const at = roomToLocal(indoors.plot, spot.u, spot.v);
          const [tx, ty] = frame.fromLocalM(at.x, at.y);
          const activity = indoors.forced ? "stand" : home === "asleep" ? "sleep" : "sit";
          const lift = activity === "sleep" ? 0.47 : 0;
          const heading = roomHeading(indoors.plot, spot.heading);
          const look = looks.get(id) ?? lookFor(p.id, occupationOn(p, day), ageYears(p, day), p.sex, dressOf(p, day));
          looks.set(id, look);
          crowd.pose(
            { x: tx * frame.tileM, y: indoors.floor + lift, z: ty * frame.tileM, yaw: heading + Math.PI / 2, activity, speed: 0, time: seconds, phase0: hashUnit(id) * Math.PI * 2 },
            look,
          );
          if (activity !== "sleep") {
            // Awake at home: someone the stranger can speak to, in the room with them.
            lastAt.set(id, { x: at.x, y: at.y, activity, sx: tx * frame.tileM, sy: indoors.floor, sz: ty * frame.tileM });
            const dist = Math.hypot(at.x - mx, at.y - my);
            const eligible = held ? held.id === id : dist < SPEAKING_M;
            if (eligible && (!nearest || dist < nearest.d)) nearest = { id, d: dist, x: tx * frame.tileM, y: indoors.floor + 1.95 * look.scale * (frame.tileM / 1.6), z: ty * frame.tileM };
          }
        }
      }
      // What someone works at stays where they left it, for as long as this page has seen them at it:
      // a weed basket goes with the weeder, a loom does not go to dinner with its weaver.
      living?.ask();
      if (work) for (const at of workAt.values()) if (at.seen !== seconds && at.task !== "weed" && Math.hypot(at.lx - mx, at.ly - my) < WORK_SEEN_M) work.rest(at.task, at, at.yaw, at.scale);
      crowd.end();
      work?.end();
      loads?.end();
      drawn = crowd.placed();
      if (glow) {
        glow.geometry.setDrawRange(0, lanterns);
        (glow.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      }
      // Flickering a little, as a flame does.
      if (lamp) lamp.intensity = lampD < 18 ? LAMP_CD * (0.92 + 0.08 * Math.sin(seconds * 11.3) * Math.sin(seconds * 4.1)) : 0;
      if (nearest) {
        const p = people.get(nearest.id)!;
        near = { id: p.id, name: `${p.given} ${p.family}`, occupation: occupationOn(p, day), age: Math.floor(ageYears(p, day)), distanceM: nearest.d };
      } else near = null;

      if (label) {
        // Someone who came into a village room stands nearer, or is being talked to (C107): the plate is
        // theirs, drawn by their layer, and this one stands down. Never while a villager is held.
        const rival = held ? null : ctx.layer<WorldLayer & PlateRival>("others");
        const plated = held ? null : rival && (rival.holding() || rival.prefers?.() || (rival.nearestM() ?? Infinity) < (nearest?.d ?? Infinity)) ? null : nearest;
        if (plated && plated.id !== labelled?.id) {
          const p = people.get(plated.id)!;
          const age = Math.floor(ageYears(p, day));
          // A child has a trade drawn for later, not one they work at: the panel says "a child", and so does this.
          // A decision to go is the most telling thing about anyone, and everyone can see it (C44).
          // A visitor's leaving is going home after the day (C53), not leaving for good.
          const tr = document.documentElement?.lang === "tr";
          const job = age >= 13 ? occupationOn(p, day) : "a child";
          const events = life.get(p.id) ?? [];
          const visiting = names.get(p.visiting ?? "");
          const leaves = p.leftDay !== Infinity && p.leftDay > day;
          fillPlate(
            label,
            `${p.given} ${p.family}`,
            `${age} · ${tr ? tradeWord(job) : job}`,
            options.plain ? null : p.visiting
              ? tr ? visitorLineTR(visiting ?? null) : visitorLine(visiting ?? "someone")
              : leaves
                ? tr ? `${p.leftDay - day} gün sonra köyden ayrılacak.` : `Leaving ${village!.settlement.name} in ${p.leftDay - day} day${p.leftDay - day === 1 ? "" : "s"}.`
                : tr ? lifeLineTR(events, day, names) : lifeLine(events, day, names),
          );
        }
        labelled = plated ? { id: plated.id, x: plated.x, y: plated.y, z: plated.z } : null;
        if (!labelled) label.style.display = "none";
      }

      // A villager's own line to the stranger follows them as they walk (C50).
      if (spoken && bubbles[0]?.key === `say:${spoken.id}:${spoken.text}`) {
        const at = lastAt.get(spoken.id);
        if (at && bubbles[0].at) bubbles[0].at.set(at.sx, at.sy + overHead(spoken.id), at.sz);
      }

      // Two people standing together talk (C49). Every so often: the pairs near the stranger, what one
      // says to the other this half-hour (the same for every passer-by), three bubbles at most.
      chatterClock += _dt;
      if (chatterClock > 0.8 && bubbles.length > 0 && !options.plain) {
        chatterClock = 0;
        const s = village.settlement;
        // What everyone would ask for this week (C50): again only when the day, the changes or the marks move.
        const marks = ctx.layer<InteractLayer>("interact")?.marks();
        const key = `${day}|${village.changes.length}|${village.changes.at(-1)?.id ?? ""}|${marks ? [...marks.values()].map((e) => e.id).join(",") : ""}`;
        if (key !== needsKey) {
          needsKey = key;
          needs = needsOn(s, village.plan, day, village.changes, marks ? [...marks.values()] : []);
        }
        // Someone near the stranger with a need says it, once (C50). Not while a conversation holds anyone,
        // and not from inside a burial, a wedding or a new child's callers (C52): nobody asks a stranger
        // for berries at a graveside.
        // They call out first, as who they are, then ask; and whoever asked asks how it went when the stranger
        // comes by again before it is done (C132).
        const turkish = typeof document !== "undefined" && document.documentElement?.lang === "tr";
        for (const a of askedAt.values()) {
          const at = lastAt.get(a.id);
          if (!a.away && (!at || Math.hypot(at.x - mx, at.y - my) > AWAY_M)) a.away = true;
        }
        if (!held && (!spoken || spoken.until < seconds)) {
          const busy = new Set<string>();
          for (const g of gatheringsOn(s, village.plan, day)) if (hour >= g.t0 - 0.02 && hour <= g.t1 + 0.02) for (const id of g.places.keys()) busy.add(id);
          // Nobody breaks off talking with a neighbour to ask the stranger for something.
          for (const t of talks.values()) if (seconds <= t.end) for (const l of t.lines) busy.add(l.id);
          if (nextSay && seconds >= nextSay.at) {
            if (lastAt.has(nextSay.id)) spoken = { id: nextSay.id, text: nextSay.text, until: seconds + SAY_S };
            nextSay = null;
          } else if (!nextSay) {
            let asker: { id: string; d: number } | null = null;
            for (const [id, at] of lastAt) {
              const n = needs.get(id);
              if (!n || asked.has(n.id) || at.activity === "row" || busy.has(id)) continue;
              const d = Math.hypot(at.x - mx, at.y - my);
              if (d < ASK_M && (!asker || d < asker.d)) asker = { id, d };
            }
            const who = asker ? people.get(asker.id) : undefined;
            if (asker && who) {
              const n = needs.get(asker.id)!;
              asked.add(n.id);
              askedAt.set(n.id, { id: asker.id, at: seconds, away: false, again: false });
              spoken = { id: asker.id, text: needAddress(ageYears(who, day), turkish), until: seconds + ADDRESS_S };
              nextSay = { id: asker.id, text: needWords(n, turkish), at: seconds + ADDRESS_S };
            } else {
              for (const [nid, a] of askedAt) {
                const n = needs.get(a.id);
                const at = lastAt.get(a.id);
                const p = people.get(a.id);
                // Met, or a new week: nothing to ask after.
                if (a.again || !a.away || seconds - a.at < AGAIN_S || !n || n.id !== nid || !at || !p || busy.has(a.id)) continue;
                if (Math.hypot(at.x - mx, at.y - my) >= ASK_M) continue;
                a.again = true;
                spoken = { id: a.id, text: needAgain(n, ageYears(p, day), turkish), until: seconds + SAY_S };
                break;
              }
            }
          }
        }
        if (spoken && (spoken.until < seconds || !lastAt.has(spoken.id))) spoken = null;
        const weather = ctx.region.geography ? weatherAt(ctx.seed, ctx.region.cell, ctx.region.geography, day, hour, s) : null;
        const idle = [...lastAt].filter(([id, at]) => (at.activity === "stand" || at.activity === "sit" || at.activity === "work") && id !== held?.id && Math.hypot(at.x - mx, at.y - my) < 28);
        const lang = typeof document !== "undefined" && document.documentElement?.lang === "tr" ? "tr" : "en";
        const said: { key: string; at: THREE.Vector3; text: string; d: number }[] = [];
        if (day !== heardDay) {
          heard.clear();
          heardDay = day;
        }
        // Two people standing together talk to each other (C132): one opens, the other answers, a line at a
        // time over whoever says it, and they face each other while it lasts. Nobody is in two at once.
        const inTalk = new Set<string>();
        for (const [k, t] of talks) {
          if (seconds > t.end + REST_S) talks.delete(k);
          else if (seconds <= t.end) for (const l of t.lines) inTalk.add(l.id);
        }
        const together = new Set<string>();
        // Whoever has asked the stranger for something does not ask a neighbour for it again in the stranger's hearing.
        const minds = asked.size ? new Map([...needs].filter(([, n]) => !asked.has(n.id))) : needs;
        for (let i = 0; i < idle.length; i++) {
          for (let j = i + 1; j < idle.length; j++) {
            const [ia, a] = idle[i];
            const [ib, b] = idle[j];
            if (Math.hypot(a.x - b.x, a.y - b.y) > 2.6) continue;
            companyNext.add(ia).add(ib);
            const pa = people.get(ia);
            const pb = people.get(ib);
            if (!pa || !pb || ageYears(pa, day) < 6 || ageYears(pb, day) < 6) continue;
            const pair = ia < ib ? `${ia}+${ib}` : `${ib}+${ia}`;
            together.add(pair);
            let t = talks.get(pair);
            if (!t) {
              if (inTalk.has(ia) || inTalk.has(ib)) continue;
              const first = hashUnit(`${ia}+${ib}/${day}/${Math.floor(hour * 48)}`) < 0.5;
              const [speaker, listener] = first ? [pa, pb] : [pb, pa];
              if (spoken && (speaker.id === spoken.id || listener.id === spoken.id)) continue;
              if (nextSay && (speaker.id === nextSay.id || listener.id === nextSay.id)) continue;
              const turns = conversation(s, speaker, listener, day, hour, { lang, weather, deeds, changes: village.changes, plan: village.plan, needs: minds, heard });
              if (!turns) continue;
              heard.add(turns[0].text);
              t = timed(turns, seconds);
              talks.set(pair, t);
              for (const l of t.lines) inTalk.add(l.id);
            }
            if (seconds > t.end) continue; // said; quiet a while
            facingNext.set(ia, ib).set(ib, ia);
            const now = lineAt(t.lines, seconds);
            if (!now) continue;
            const by = now.id === ia ? a : b;
            said.push({ key: `${now.id}:${now.text}`, at: new THREE.Vector3(by.sx, by.sy + overHead(now.id), by.sz), text: `${now.given}: ${now.text}`, d: Math.hypot(by.x - mx, by.y - my) });
            speakingNext.add(now.id);
          }
        }
        // A pair who have parted, or gone out of hearing, have ended what they were saying.
        for (const k of talks.keys()) if (!together.has(k)) talks.delete(k);
        if (spoken) speakingNext.add(spoken.id);
        speaking = new Set(speakingNext);
        company = new Set(companyNext);
        facing = new Map(facingNext);
        speakingNext.clear();
        companyNext.clear();
        facingNext.clear();
        said.sort((p, q) => p.d - q.d);
        // The same sentence twice on one screen reads as a machine; keep the nearer of the two.
        const shown = new Set<string>();
        const unique = said.filter((x) => {
          const t = x.text.slice(x.text.indexOf(":") + 1);
          if (shown.has(t)) return false;
          shown.add(t);
          return true;
        });
        said.length = 0;
        // A line said to the stranger comes before anything said between neighbours.
        if (spoken) {
          const at = lastAt.get(spoken.id)!;
          const who = people.get(spoken.id);
          said.push({ key: `say:${spoken.id}:${spoken.text}`, at: new THREE.Vector3(at.sx, at.sy + overHead(spoken.id), at.sz), text: `${who?.given ?? ""}: ${spoken.text}`, d: 0 });
        }
        said.push(...unique);
        bubbles.forEach((b, k) => {
          const next = said[k];
          if (!next) {
            b.at = null;
            b.el.style.display = "none";
            return;
          }
          if (b.key !== next.key) b.el.textContent = next.text;
          b.key = next.key;
          b.at = next.at;
        });
      }
    },

    beforeRender(ctx) {
      const canvas = ctx.renderer.domElement;
      // Project and measure the actual wrapped text. A long family name or
      // a second line on touch screens can be taller than a whole speech bubble.
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const placed: { x: number; half: number; top: number; bottom: number }[] = [];
      function place(el: HTMLDivElement, plate: boolean) {
        const x = (1 + head.x) * 0.5 * width;
        let y = (1 - head.y) * 0.5 * height;
        if (head.z > 1 || head.z < -1 || x < 0 || x > width || y < 0 || y > height || (!plate && held)) {
          el.style.display = "none";
          return;
        }
        el.style.display = "block";
        const half = el.offsetWidth * 0.5, h = el.offsetHeight;
        const cx = THREE.MathUtils.clamp(x, half + 6, width - half - 6);
        // Each bump moves strictly upwards. The oldest bubble stays closest to the speaker.
        for (;;) {
          const other = placed.find((p) =>
            Math.abs(cx - p.x) < half + p.half + 6 && y > p.top - 7 && y - h < p.bottom + 7);
          if (!other) break;
          y = other.top - 7;
        }
        if (!plate && y - h < (width < 600 ? 144 : 60)) {
          el.style.display = "none";
          return;
        }
        placed.push({ x: cx, half, top: y - h, bottom: y });
        el.style.left = `${cx}px`;
        el.style.top = `${y}px`;
      }
      if (labelled && label) {
        head.set(labelled.x, labelled.y, labelled.z).project(ctx.camera);
        place(label, true);
      }
      for (const b of bubbles) {
        if (!b.at) continue;
        head.copy(b.at).project(ctx.camera);
        place(b.el, false);
      }
    },

    drawn: () => drawn,
    plans: () => state.plans,
    seated: () => [...lastAt.values()].filter((at) => at.activity === "sit").map((at) => ({ x: at.x, y: at.y })),
    benchesKept: () => kept,
    nearest: () => near,
    playerPosition: () => (Number.isFinite(playerAt.x) ? { x: playerAt.x, y: playerAt.y } : null),
    lend(household) {
      lent = household;
    },
    setDeeds(list) {
      deeds = [...list];
    },
    needs: () => needs,
    setIndoors(info) {
      indoors = info;
    },
    earshot(x, y, r) {
      const day = worldDayIndex(options.clock, Date.now());
      const drawn = [...lastAt].map(([id, at]) => ({ id, x: at.x, y: at.y, activity: at.activity }));
      // A bubble sits in the scene (x east, z south), over the pair talking under it.
      const talks = bubbles.filter((b) => b.at !== null && b.el.style.display !== "none").map((b) => ({ x: b.at!.x, y: -b.at!.z }));
      const heard = earshotOf(drawn, talks, x, y, r);
      const working = heard.working.flatMap((w) => {
        const p = people.get(w.id);
        return p ? [{ ...w, occupation: occupationOn(p, day) }] : [];
      });
      return { people: heard.people, talking: heard.talking, working };
    },
    whereIs(id) {
      const at = lastAt.get(id);
      if (!at || at.activity === "sleep" || at.activity === "row" || at.activity === "fish") return null;
      return { x: at.x, y: at.y, heading: at.heading ?? 0, visible: true, boat: null };
    },
    each(visit) {
      visitor = visit;
      lastAt.forEach(show);
      visitor = null;
    },
    eachDrawn(visit) {
      // scene x is local x, scene z is local y turned south (`frame.fromLocalM`)
      lastAt.forEach((at, id) => void (at.activity !== "sleep" && visit(id, at.sx, -at.sz, at.activity)));
    },
    host(id, plot) {
      hosting = id !== null && plot !== null ? { id, plot } : null;
    },
    gatherings: () => (village ? gatheringsOn(village.settlement, village.plan, state.day) : []),
    coming: () => (village ? comingOn(village.settlement, village.plan, state.day, village.changes) : []),
    say(id, text, seconds = SAY_S) {
      spoken = { id, text, until: performance.now() / 1000 + seconds };
      chatterClock = 1; // shown at the next frame, not the next tick
    },
    blockedTile(x, y, radiusM) {
      if (!frame) return false;
      const [lx, ly] = frame.toLocalM(x, y);
      for (const at of lastAt.values()) if (Math.hypot(at.x - lx, at.y - ly) < radiusM + BODY_M) return true;
      return false;
    },
    watchers(x, y, r) {
      // Children under eight see, and nobody asks them: the same rule the act route's witnesses keep.
      const day = worldDayIndex(options.clock, Date.now());
      let n = 0;
      for (const [id, at] of lastAt) {
        const p = people.get(id);
        if (p && Math.hypot(at.x - x, at.y - y) <= r && (day - p.birthDay) / 365 >= 8) n++;
      }
      return n;
    },

    apply(v) {
      if (!village) return;
      adopt(v);
      labelled = null; // the plate is rebuilt for whoever is nearest, from the new life
      refresh(worldDayIndex(options.clock, Date.now()));
      living?.people(v, state.day);
    },

    distanceTo(id) {
      const at = lastAt.get(id);
      return at ? Math.hypot(at.x - playerAt.x, at.y - playerAt.y) : null;
    },

    visitor(seed) {
      if (!village) return null;
      const n = visitorName(village.settlement.culture, seed);
      const day = worldDayIndex(options.clock, Date.now());
      // A guest of one of the village's grown people who live here and are here today, the same one all day.
      const hosts = [...people.values()].filter((p) => !p.visiting && p.birthDay <= day && p.deathDay > day && p.arrivedDay <= day && (p.leftDay > day || p.backDay <= day) && ageYears(p, day) >= 20);
      const host = hosts.length ? hosts[Math.floor(hashUnit(`${seed}/host/${day}`) * hosts.length) % hosts.length]! : null;
      const of = host ? `${host.given} ${host.family}` : null;
      // in the villagers' own words, in either language: a line of another kind would say who came in (C107)
      const line = typeof document !== "undefined" && document.documentElement?.lang === "tr" ? visitorLineTR(of) : visitorLine(of ?? "someone");
      return { name: `${n.given} ${n.family}`, line };
    },

    holding: () => held !== null,
    indicate(id, point) {
      if (!held || held.id !== id) return;
      pointing = { heading: Math.atan2(point.y-held.y,point.x-held.x), start: performance.now()/1000 + .68 };
    },
    replyFor(id, duration, delay = 0) {
      if (held?.id !== id) return;
      replyStart = performance.now() / 1000 + delay;
      replyUntil = replyStart + duration;
    },
    portrait(){
      if(!held)return null;
      const at=lastAt.get(held.id),look=looks.get(held.id);
      if(!at||!look)return null;
      return {x:at.sx,y:at.sy+1.59*look.scale-(at.activity==="sit"?.44:0),z:at.sz};
    },

    hold(id) {
      if (id === (held?.id ?? null)) return;
      replyStart = replyUntil = 0;
      pointing = null;
      held = null;
      if (id) {
        const at = lastAt.get(id);
        const d = state.plans.find((x) => x.person === id);
        if (!at || !d) return;
        // The sky's hour, as everywhere in this layer: never the clock's (see the header).
        const w = whereabouts(d, lastHour - (delays.get(id) ?? 0), state.boats, state.moorings);
        // as they were drawn, where they live by more than the plan: it may have them sitting before they have come to the bench
        held = { id, x: at.x, y: at.y, activity: living?.version && at.activity !== "sleep" ? at.activity : w.activity, heading: at.heading ?? w.heading };
      }
    },

    dispose() {
      living?.close();
      living = null;
      for (const b of bubbles) b.el.remove();
      bubbles.length = 0;
      crowd?.dispose();
      work?.dispose();
      work = null;
      loads?.dispose();
      loads = null;
      workAt.clear();
      boatMesh?.geometry.dispose();
      boatMaterial?.dispose();
      if (glow) {
        const material = glow.material as THREE.PointsMaterial;
        material.map?.dispose();
        material.dispose();
        glow.geometry.dispose();
        glow.removeFromParent();
      }
      lamp?.removeFromParent();
      glow = null;
      lamp = null;
      label?.remove();
      crowd = null;
      boatMesh = null;
      label = null;
      village = null;
    },
  };
}
