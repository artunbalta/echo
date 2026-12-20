/**
 * What is kept of the play on this device, and how it goes (C117, sections 5.5 and 14 of the owner's instruction).
 *
 * ONLY HERE. The ticks are where a body was, what it looked at and how long it stood, ten times a second, and that
 * is as good as a fingerprint. So they are in this browser's own store and in no request: nothing in this file or
 * beside it knows how to send one.
 *
 * FOUR THINGS, one store each:
 *   ticks      a minute to an entry, 600 ticks of 400 bytes; the last twenty hours, the newest kept
 *   events     what happened in that minute with its exact time: an act begun, an answer, somebody passed
 *   sessions   when somebody played and where, so that a gap is a gap
 *   kept       the point, and how well it has guessed: what learning goes on from after a reload; and, when there has been a
 *              new shared network, which of the two this device uses (across.ts); and, with a yes of its own, how
 *              they write, as eight sums (C129)
 *
 * A PAGE THAT DIES LOSES TWENTY SECONDS. The minute being played is written again every twenty seconds as it grows,
 * with the point in the same transaction: both, or neither.
 *
 * ERASING is `eraseBrain`, which only `lib/knowable/erase.ts` and a no call (C95): whoever has the record open on
 * this page is told first, so that nothing is written back; then the entries go; then the store itself. Another tab
 * that has it open hears of it from the browser (`versionchange`), lets go and learns nothing more either.
 *
 * WITHOUT THE BROWSER'S STORE (a private window, a full disk) everything works and nothing is kept: `openStore` is
 * null, the point lives as long as the page, and whoever asks is told so.
 */
import type { PenSums } from "@echo/shared";

import type { SenseEvent, SenseSession } from "../../game/world/senseLayer";
import { WRITING_KEY } from "./writing";

/** The two names under which anything of this is on the device: the record, and that they asked it to stop learning. */
export const BRAIN_DB = "echo.brain";
export const PAUSED_KEY = "echo.brain.paused";
/** Twenty hours. */
export const RING_MINUTES = 20 * 60;
const TICKS = "ticks";
const EVENTS = "events";
const SESSIONS = "sessions";
const KEPT = "kept";
const POINT = "point";
const NETWORKS = "networks";
const PEN = "pen";
const ALL = [TICKS, EVENTS, SESSIONS, KEPT];

export interface KeptMinute {
  session: number;
  minute: number;
  /** Ticks in it, and the ticks, packed one after another. */
  n: number;
  data: ArrayBuffer;
}
export interface KeptEvents {
  session: number;
  minute: number;
  list: SenseEvent[];
}
export interface KeptSession extends SenseSession {
  ticks: number;
  /** When it was last written to. */
  until: number;
  /** The shared network it was learned through. */
  net: string;
}
export interface KeptPoint {
  at: number;
  net: string;
  ticks: number;
  data: ArrayBuffer;
}
/** Which of two shared networks this device goes on with, and what that rests on (across.ts). */
export interface Networks {
  /** When it was asked. */
  at: number;
  from: string;
  to: string;
  /** The new one is in use here. If not, it is not asked about again. */
  taken: boolean;
  /** Bits of surprise at the visit both were asked about, all of it: under the one there was, and under the new one. */
  bits: [number, number];
  /** Changes in that visit. */
  changes: number;
}
export interface Writing {
  session: KeptSession;
  minutes: KeptMinute[];
  events: KeptEvents[];
  point?: KeptPoint;
  /** How they write, when there is another line of it. */
  pen?: PenSums;
}

export interface Store {
  point(): Promise<KeptPoint | null>;
  /** All of it, or none; and what is older than the ring goes. */
  keep(w: Writing): Promise<void>;
  /** There is no room on the device: the oldest tenth goes. */
  thin(): Promise<void>;
  sessions(): Promise<KeptSession[]>;
  /** A session's minutes, the oldest first. */
  minutes(session: number): Promise<KeptMinute[]>;
  events(session: number): Promise<KeptEvents[]>;
  /** The newest minutes there are, the oldest of them first. */
  newest(most: number): Promise<KeptMinute[]>;
  /** Which minutes there are, the oldest first, and one of them. */
  keys(): Promise<[session: number, minute: number][]>;
  minute(session: number, minute: number): Promise<KeptMinute | null>;
  networks(): Promise<Networks | null>;
  decided(n: Networks): Promise<void>;
  pen(): Promise<PenSums | null>;
  /** They take back the yes to how they write: the sums go, and every line of it out of what happened. */
  unwrite(): Promise<void>;
  count(): Promise<{ ticks: number; events: number; sessions: number; point: number }>;
  clear(): Promise<void>;
  close(): void;
}

const asked = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const through = (t: IDBTransaction): Promise<void> =>
  new Promise((ok, no) => {
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => no(t.error ?? new Error("not written"));
  });

/** A browser that does not answer at all (another tab that will not let go, a fault some have had) keeps nothing either: milliseconds. */
const OPENS_MS = 5000;

/** Open the record, or null where this browser keeps nothing. `gone` is called when it is erased from elsewhere. */
export async function openStore(gone?: () => void): Promise<Store | null> {
  let db: IDBDatabase;
  try {
    const open = indexedDB.open(BRAIN_DB, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore(TICKS, { keyPath: ["session", "minute"] });
      open.result.createObjectStore(EVENTS, { keyPath: ["session", "minute"] });
      open.result.createObjectStore(SESSIONS, { keyPath: "id" });
      open.result.createObjectStore(KEPT);
    };
    let late: ReturnType<typeof setTimeout> | undefined;
    const answer = await Promise.race([asked(open), new Promise<null>((none) => (late = setTimeout(none, OPENS_MS, null)))]);
    clearTimeout(late);
    if (!answer) {
      open.onsuccess = () => open.result.close();
      return null;
    }
    db = answer;
  } catch {
    return null;
  }
  db.onversionchange = () => {
    db.close();
    gone?.();
  };
  const read = <T>(name: string, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => asked(f(db.transaction(name).objectStore(name)));
  const of = (session: number) => IDBKeyRange.bound([session, 0], [session, Infinity]);

  /** Let the oldest go until `most` minutes are left, and whatever belonged to them. */
  const trim = (t: IDBTransaction, most: (n: number) => number) => {
    const ticks = t.objectStore(TICKS);
    const count = ticks.count();
    count.onsuccess = () => {
      let over = count.result - most(count.result);
      if (over <= 0) return;
      const cursor = ticks.openKeyCursor();
      cursor.onsuccess = () => {
        const at = cursor.result;
        if (!at) return;
        if (over-- > 0) {
          ticks.delete(at.primaryKey);
          at.continue();
          return;
        }
        // the first that stays: what happened before it, and the sessions that ended before it, go too
        const first = at.primaryKey as [number, number];
        t.objectStore(EVENTS).delete(IDBKeyRange.upperBound(first, true));
        t.objectStore(SESSIONS).delete(IDBKeyRange.upperBound(first[0], true));
      };
    };
  };

  return {
    point: () => read<KeptPoint | undefined>(KEPT, (s) => s.get(POINT)).then((p) => p ?? null),
    async keep({ session, minutes, events, point, pen }) {
      const t = db.transaction(ALL, "readwrite", { durability: "relaxed" });
      const done = through(t);
      for (const m of minutes) t.objectStore(TICKS).put(m);
      for (const e of events) t.objectStore(EVENTS).put(e);
      t.objectStore(SESSIONS).put(session);
      if (point) t.objectStore(KEPT).put(point, POINT);
      if (pen) t.objectStore(KEPT).put(pen, PEN);
      trim(t, () => RING_MINUTES);
      await done;
    },
    async thin() {
      const t = db.transaction(ALL, "readwrite");
      const done = through(t);
      trim(t, (n) => Math.floor(n * 0.9));
      await done;
    },
    sessions: () => read<KeptSession[]>(SESSIONS, (s) => s.getAll()),
    minutes: (session) => read<KeptMinute[]>(TICKS, (s) => s.getAll(of(session))),
    events: (session) => read<KeptEvents[]>(EVENTS, (s) => s.getAll(of(session))),
    async newest(most) {
      const keys = await read<IDBValidKey[]>(TICKS, (s) => s.getAllKeys());
      const from = keys.at(-most) ?? keys[0];
      return from === undefined ? [] : read<KeptMinute[]>(TICKS, (s) => s.getAll(IDBKeyRange.lowerBound(from)));
    },
    keys: () => read<IDBValidKey[]>(TICKS, (s) => s.getAllKeys()) as Promise<[number, number][]>,
    minute: (session, minute) => read<KeptMinute | undefined>(TICKS, (s) => s.get([session, minute])).then((m) => m ?? null),
    networks: () => read<Networks | undefined>(KEPT, (s) => s.get(NETWORKS)).then((n) => n ?? null),
    async decided(n) {
      const t = db.transaction(KEPT, "readwrite"), done = through(t);
      t.objectStore(KEPT).put(n, NETWORKS);
      await done;
    },
    pen: () => read<PenSums | undefined>(KEPT, (s) => s.get(PEN)).then((p) => p ?? null),
    async unwrite() {
      const t = db.transaction([KEPT, EVENTS], "readwrite"), done = through(t), cursor = t.objectStore(EVENTS).openCursor();
      t.objectStore(KEPT).delete(PEN);
      cursor.onsuccess = () => {
        const at = cursor.result;
        if (!at) return;
        const e = at.value as KeptEvents, list = e.list.filter((x) => x.what !== "wrote");
        if (list.length < e.list.length) at.update({ ...e, list });
        at.continue();
      };
      await done;
    },
    async count() {
      const [ticks, events, sessions, point] = await Promise.all(ALL.map((name) => read<number>(name, (s) => s.count())));
      return { ticks: ticks!, events: events!, sessions: sessions!, point: point! };
    },
    async clear() {
      const t = db.transaction(ALL, "readwrite");
      const done = through(t);
      for (const name of ALL) t.objectStore(name).clear();
      await done;
    },
    close: () => db.close(),
  };
}

// ── erasing ──────────────────────────────────────────────────────────────────────────────

const holders = new Set<() => Promise<void>>();
/** Whoever holds the record on this page and could write it back. It is asked to let go before anything is erased. */
export function holdsBrain(letGo: () => Promise<void>): () => void {
  holders.add(letGo);
  return () => void holders.delete(letGo);
}

/** How long a tab that does not answer may delay the store's own removal: its entries are gone already. */
const BLOCKED_MS = 2000;

let going: Promise<void> | null = null;
/** An erasure that has not finished: what is opened before it has would be erased with the rest. */
export const brainGoing = (): Promise<void> | null => going;

/** Everything learned and recorded here, gone. Nothing of it was ever anywhere else. Asked twice at once, it is done once. */
export function eraseBrain(): Promise<void> {
  return (going ??= erase().finally(() => {
    going = null;
  }));
}

async function erase(): Promise<void> {
  await Promise.all([...holders].map((letGo) => letGo().catch(() => undefined)));
  try {
    localStorage.removeItem(PAUSED_KEY);
    localStorage.removeItem(WRITING_KEY);
  } catch {
    // no browser storage, so nothing in it
  }
  try {
    if (typeof indexedDB === "undefined") return;
    const store = await openStore();
    await store?.clear();
    store?.close();
  } catch {
    // It could not be opened: what can still be done is to remove it whole.
  }
  try {
    await new Promise<void>((done) => {
      const r = indexedDB.deleteDatabase(BRAIN_DB);
      r.onsuccess = r.onerror = () => done();
      setTimeout(done, BLOCKED_MS);
    });
  } catch {
    // A browser that keeps nothing has nothing to remove.
  }
}
