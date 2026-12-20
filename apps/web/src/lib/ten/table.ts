/**
 * The table ten friends sit down at (C127): two days of each, kept in this browser and nowhere else. What is asked of them and what
 * counts was written down before anybody played (docs/paper/ANALYSIS-PLAN.md); here it is held to.
 *
 * NOBODY'S OWN PLAY IS TOUCHED. Everybody who sits down begins as nobody: what the village keeps of a visitor in this browser is
 * erased first. So the table stands at http://127.0.0.1 and the owner plays at http://localhost. To a browser those are two
 * places, though both are this computer: what is erased at one is not the other's (`atTheTable`).
 *
 * NOTHING IS SENT. The walks are read by workers in this page. Whoever wants a copy saves the files, as from `/walk`.
 */
import { HOURS_APART, LEAST_MINUTES, LEAST_PEOPLE, beganAt, endedAt, hoursApart, minutesOf, openWalk, type Walk } from "@echo/brain";

import { dayFile } from "../brain/save";
import { BRAIN_DB, eraseBrain, openStore, type KeptSession } from "../brain/store";
import { SEAT_KEY, VILLAGES, type Seat } from "./seat";

export { VILLAGES };

export type Hand = "mouse" | "pad";
export interface KeptDay {
  /** When the first sitting of it began and the last one ended, ms. */
  began: number;
  ended: number;
  /** Their own minutes, as the count counts them. */
  minutes: number;
  /** What tells one walk from another. */
  mark: string;
  hand?: Hand;
  /** Which build of the village it was, where that is known: if it changes between the first and the last, people could be told apart by that. */
  build?: string;
}
export interface Friend {
  id: string;
  name: string;
  added: number;
  days: { 1?: KeptDay; 2?: KeptDay };
}

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** Whether this page stands where the table stands: yes, at the other name of this computer (go there), or not on it at all. */
export function atTheTable(host: string): "here" | "next" | "nowhere" {
  return host === "127.0.0.1" ? "here" : LOCAL.has(host) ? "next" : "nowhere";
}

// ── what is kept ─────────────────────────────────────────────────────────────────────────

const DB = "forenod.ten";
const FRIENDS = "friends";
const WALKS = "walks";
const asked = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => no(r.error))));

async function open(): Promise<IDBDatabase> {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore(FRIENDS, { keyPath: "id" });
    r.result.createObjectStore(WALKS);
  };
  return asked(r);
}
async function within<T>(mode: IDBTransactionMode, f: (friends: IDBObjectStore, walks: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try {
    const t = db.transaction([FRIENDS, WALKS], mode), done = new Promise<void>((ok, no) => ((t.oncomplete = () => ok()), (t.onerror = t.onabort = () => no(t.error))));
    const r = f(t.objectStore(FRIENDS), t.objectStore(WALKS));
    await done;
    return r ? r.result : undefined;
  } finally {
    db.close();
  }
}
const key = (id: string, day: 1 | 2) => `${id}/${day}`;

export const friends = async (): Promise<Friend[]> => ((await within<Friend[]>("readonly", (f) => f.getAll() as IDBRequest<Friend[]>)) ?? []).sort((a, b) => a.added - b.added);
export const keepFriend = (one: Friend): Promise<unknown> => within("readwrite", (f) => void f.put(one));
export const walkOf = async (id: string, day: 1 | 2): Promise<ArrayBuffer | null> => (await within<ArrayBuffer>("readonly", (_, w) => w.get(key(id, day)) as IDBRequest<ArrayBuffer>)) ?? null;
/** Somebody asked to be erased: both days, and their place. */
export const dropFriend = (id: string): Promise<unknown> => within("readwrite", (f, w) => (f.delete(id), w.delete(key(id, 1)), void w.delete(key(id, 2))));

// ── a day comes in ───────────────────────────────────────────────────────────────────────

export type Refused = "not a walk" | "nothing in it" | "too soon" | "before" | "twice" | "no room";

const markOf = async (b: Uint8Array<ArrayBuffer>): Promise<string> => {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", b.slice(b.indexOf(10) + 1)));
  return Array.from(d, (v) => v.toString(16).padStart(2, "0")).join("");
};

/** A day of somebody's, from the village or from a file. What the plan leaves out is refused here, before anything is read for the count. */
export async function bringIn(all: readonly Friend[], id: string, day: 1 | 2, bytes: Uint8Array<ArrayBuffer>, how: { hand?: Hand; build?: string } = {}): Promise<Friend | Refused> {
  const one = all.find((f) => f.id === id);
  if (!one) return "not a walk";
  let walk: Walk;
  try {
    walk = openWalk(bytes);
  } catch {
    return "not a walk";
  }
  if (!walk.about.sessions.length) return "nothing in it";
  const mark = await markOf(bytes);
  if (all.some((f) => ([1, 2] as const).some((d) => f.days[d]?.mark === mark && !(f.id === id && d === day)))) return "twice";
  const other = await walkOf(id, day === 1 ? 2 : 1);
  if (other) {
    const w = openWalk(new Uint8Array(other)), gap = day === 2 ? hoursApart(w, walk) : hoursApart(walk, w);
    if (gap < 0) return "before";
    if (gap < HOURS_APART) return "too soon";
  }
  const began = beganAt(walk, 0) * 1000, ended = Math.round(endedAt(walk, -1) * 1000), kept: Friend = { ...one, days: { ...one.days, [day]: { began, ended, minutes: minutesOf(walk), mark, ...how } } };
  try {
    await within("readwrite", (f, w) => (f.put(kept), void w.put(bytes.buffer, key(id, day))));
  } catch {
    // a full disk: what they played is still where the village wrote it down
    return "no room";
  }
  return kept;
}

export const longEnough = (d: KeptDay | undefined): boolean => !!d && d.minutes >= LEAST_MINUTES;
/** From when somebody may sit down to their second day, or null while there is no first that counts: it would be twenty minutes for nothing. */
export const secondFrom = (f: Friend): number | null => (longEnough(f.days[1]) ? f.days[1]!.ended + HOURS_APART * 3600_000 : null);
/** Two days of at least ten minutes each: these are counted, and whoever is not among them is replaced (section 6 of the plan). */
export const complete = (all: readonly Friend[]): Friend[] => all.filter((f) => longEnough(f.days[1]) && longEnough(f.days[2]));
export { LEAST_PEOPLE };
/**
 * How many of them used what, as far as it is known. If all ten used the same, it cannot be what tells them apart; if five had a
 * mouse and five a touchpad, a point that knew only that would be right for five or more of them about three times in a hundred.
 */
export function handsOf(all: readonly Friend[]): Record<Hand, number> {
  const n = { mouse: 0, pad: 0 };
  for (const f of all) {
    const hand = f.days[1]?.hand ?? f.days[2]?.hand;
    if (hand) n[hand]++;
  }
  return n;
}
/** The builds of the village the counted days were played in, as far as they are known. */
export const buildsOf = (all: readonly Friend[]): string[] => [...new Set(all.flatMap((f) => [f.days[1]?.build, f.days[2]?.build]).filter((b): b is string => !!b))];

// ── sitting down and getting up ──────────────────────────────────────────────────────────

/** Whatever a visitor leaves in this browser goes, but for what belongs to the table. */
async function asNobody(): Promise<void> {
  await eraseBrain();
  const kept = STAYS.map((k) => [k, localStorage.getItem(k)] as const);
  localStorage.clear();
  sessionStorage.clear();
  for (const [k, v] of kept) if (v !== null) localStorage.setItem(k, v);
  for (const { name } of (await indexedDB.databases?.()) ?? []) if (name && name !== DB) indexedDB.deleteDatabase(name);
}

/** What stays when somebody gets up: the language, and how often the ten have been counted. */
const LOOKED = "forenod.ten.looked";
const STAYS = ["echo.lang", LOOKED];
/** It was counted once more: how often that makes it. Whoever looks often enough sees what they like once, so it is told. */
export function looked(): number {
  const n = 1 + Number(localStorage.getItem(LOOKED) ?? 0);
  localStorage.setItem(LOOKED, String(n));
  return n;
}
const HAND_KEY = "forenod.ten.hand";

/** They said yes: as somebody the village has never met, to the village of that day. */
export async function sitDown(f: Friend, day: 1 | 2, hand: Hand): Promise<string> {
  await navigator.storage?.persist?.().catch(() => false);
  await asNobody();
  localStorage.setItem(SEAT_KEY, JSON.stringify({ who: f.id, name: f.name, day } satisfies Seat));
  localStorage.setItem(HAND_KEY, hand);
  return `/parcel/${VILLAGES[day]}`;
}

/** The sittings of a day, the first of them first: those in its village, and not what they played in another one on the way. */
export const sittingsOf = (all: readonly KeptSession[], day: 1 | 2): KeptSession[] => all.filter((s) => s.ticks > 0 && s.cell === VILLAGES[day]).sort((a, b) => a.at - b.at);

/** What whoever sits there has played so far of this day: their own minutes, or null where nothing was written down. */
export async function soFar(day: 1 | 2): Promise<{ bytes: Uint8Array<ArrayBuffer>; minutes: number } | null> {
  if (indexedDB.databases && !(await indexedDB.databases()).some((d) => d.name === BRAIN_DB)) return null;
  const store = await openStore(), sessions = sittingsOf((await store?.sessions()) ?? [], day);
  try {
    if (!store || !sessions.length) return null;
    const bytes = await dayFile(store, { date: "", sessions, ticks: 0, until: 0 });
    return { bytes, minutes: minutesOf(openWalk(bytes)) };
  } finally {
    store?.close();
  }
}
/** With what they played, and in which build of the village: only the computer it runs on is told that (`/v1/health`). */
export async function howNow(): Promise<{ hand?: Hand; build?: string }> {
  const hand = localStorage.getItem(HAND_KEY) as Hand | null;
  const build = await fetch("/v1/health")
    .then((r) => r.json() as Promise<{ build?: string }>)
    .then((h) => h.build)
    .catch(() => undefined);
  return { ...(hand ? { hand } : {}), ...(build ? { build } : {}) };
}

/** They got up: their day is kept at the table, and the village knows nobody here again. */
export const getUp = asNobody;
