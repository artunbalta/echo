/**
 * The table where ten friends sit down (C127): its rules, without a browser. What is counted is tested where it is counted
 * (packages/brain/tests/friends.test.ts).
 *
 * Run, in apps/web:  node --import tsx --test tests/ten.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { PACKED, pack, saveWalk, somebody } from "@echo/brain";

const kept = new Map<string, string>();
Object.assign(globalThis, {
  window: globalThis,
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) },
});
/** As much of the browser's own store as the table uses: two drawers, and a disk that can be full. */
const drawers: Record<string, Map<string, unknown>> = { friends: new Map(), walks: new Map() };
let full = false;
const transaction = (_: unknown, mode: string) => {
  const writes: (() => void)[] = [], t: Record<string, unknown> = {
    objectStore: (name: string) => ({
      get: (k: string) => ({ result: drawers[name]!.get(k) }),
      getAll: () => ({ result: [...drawers[name]!.values()] }),
      put: (v: { id: string }, k?: string) => void writes.push(() => drawers[name]!.set(k ?? v.id, v)),
    }),
  };
  const tell = (what: string) => (t[what] as (() => void) | undefined)?.();
  setImmediate(() => (mode === "readwrite" && full ? tell("onabort") : (writes.forEach((w) => w()), tell("oncomplete"))));
  return t;
};
Object.assign(globalThis, {
  indexedDB: {
    open: () => {
      const r: { result?: unknown; onsuccess?: () => void } = {};
      setImmediate(() => ((r.result = { transaction, close() {} }), r.onsuccess?.()));
      return r;
    },
  },
});
// whoever sits there is read once, when the village opens: so it is there before anything is loaded
kept.set("forenod.ten.seat", JSON.stringify({ who: "a1", name: "Ada", day: 2 }));

const { minutesNow, seat } = await import("../src/lib/ten/seat");
const { Brain } = await import("../src/lib/brain/client");
const { canPlay } = await import("../src/components/world/LetItPlay");
const { VILLAGES, atTheTable, bringIn, buildsOf, handsOf, complete, friends, longEnough, secondFrom, sittingsOf } = await import("../src/lib/ten/table");
type Friend = import("../src/lib/ten/table").Friend;

const HOUR = 3600_000;
const friend = (name: string, one?: number, two?: number, build = "a"): Friend => ({
  id: name,
  name,
  added: 0,
  days: {
    ...(one === undefined ? {} : { 1: { began: 0, ended: HOUR, minutes: one, mark: `${name}1`, build } }),
    ...(two === undefined ? {} : { 2: { began: 20 * HOUR, ended: 21 * HOUR, minutes: two, mark: `${name}2`, build } }),
  },
});

test("the table stands at the other name of this computer, and nowhere else", () => {
  assert.equal(atTheTable("127.0.0.1"), "here");
  assert.equal(atTheTable("localhost"), "next");
  assert.equal(atTheTable("[::1]"), "next");
  for (const host of ["forenod.com", "echovirtualworld.com", "127.0.0.1.example.com", "localhost.example.com", ""]) assert.equal(atTheTable(host), "nowhere", host);
});

test("everybody plays in the same two villages, and the second day is at least twelve hours after the first ended", () => {
  assert.deepEqual(VILLAGES, { 1: "84dcee5ffffffff", 2: "843f6a1ffffffff" });
  assert.equal(secondFrom(friend("Ada", 20)), 13 * HOUR);
  assert.equal(secondFrom(friend("Ada")), null);
  assert.equal(secondFrom(friend("Ada", 9.9)), null, "a first day that does not count makes the second twenty minutes for nothing");
});

test("what they played in another village than the day's is not part of the day", () => {
  const at = (cell: string, at: number, ticks = 600) => ({ id: at, at, cell, ticks, until: at + ticks * 100, net: "v1" });
  const all = [at(VILLAGES[2], 3), at(VILLAGES[1], 2), at(VILLAGES[2], 1), at(VILLAGES[2], 4, 0)];
  assert.deepEqual(sittingsOf(all, 2).map((s) => s.at), [1, 3]);
  assert.deepEqual(sittingsOf(all, 1).map((s) => s.at), [2]);
});

test("minutes that will not count are told while they are played", () => {
  const now = { state: "learning", keeps: true, ticks: 600, path: `/parcel/${VILLAGES[2]}` };
  assert.equal(minutesNow(2, now), "playing");
  assert.equal(minutesNow(2, { ...now, ticks: 12_000 }), "over");
  assert.equal(minutesNow(2, { ...now, state: "asking", ticks: 0 }), "asked");
  assert.equal(minutesNow(2, { ...now, keeps: false }), "unkept", "a full disk");
  for (const state of ["off", "cannot"]) assert.equal(minutesNow(2, { ...now, state }), "unkept", state);
  assert.equal(minutesNow(2, { ...now, path: `/parcel/${VILLAGES[1]}` }), "elsewhere", "the start page leads to the first day's village");
});

test("a day that comes in is another day, nobody's twice, and is not let go of before it is written down", async () => {
  /** A minute of somebody's, as the village writes it down. */
  const walk = (seed: number, began: string) => {
    const ticks = new Uint8Array(600 * PACKED);
    let i = 0;
    for (const row of somebody(seed, 600)) pack(row, new DataView(ticks.buffer, i++ * PACKED, PACKED));
    return saveWalk("2026-12-21", [{ began, ticks }]) as Uint8Array<ArrayBuffer>;
  };
  const ada = friend("Ada"), bora = friend("Bora"), one = walk(1, "2026-12-20T10:00:00Z"), two = walk(2, "2026-12-20T22:01:00Z");
  full = true;
  assert.equal(await bringIn([ada, bora], "Ada", 1, one), "no room");
  assert.deepEqual(await friends(), []);
  full = false;
  assert.equal(typeof (await bringIn([ada, bora], "Ada", 1, one, { hand: "pad" })), "object");
  const all = [...(await friends()), bora];
  assert.deepEqual([all[0]!.days[1]!.minutes, all[0]!.days[1]!.hand, all[0]!.days[1]!.ended], [1, "pad", Date.parse("2026-12-20T10:01:00Z")]);
  assert.equal(await bringIn(all, "Bora", 1, one), "twice");
  assert.equal(await bringIn(all, "Ada", 2, walk(2, "2026-12-20T22:00:00Z")), "too soon");
  assert.equal(await bringIn(all, "Ada", 2, walk(2, "2026-12-19T10:00:00Z")), "before");
  assert.equal(await bringIn(all, "Ada", 2, new Uint8Array(40)), "not a walk");
  assert.equal(typeof (await bringIn(all, "Ada", 2, two)), "object", "twelve hours to the second");
});

test("the ten are counted by the network the plan froze, whatever the village runs by then", async () => {
  const { NETWORK } = await import("../src/lib/ten/say");
  const here = (path: string) => readFileSync(new URL(path, import.meta.url));
  const plan = here("../../../docs/paper/ANALYSIS-PLAN.md").toString(), frozen = /weights\/(v\d+\.json)` \(SHA-256 `([0-9a-f]{64})`/.exec(plan)!;
  assert.equal(NETWORK, `/brain/${frozen[1]}`);
  assert.equal(createHash("sha256").update(here(`../public${NETWORK}`)).digest("hex"), frozen[2], "the file the table reads is not the one in the plan");
  const worker = here("../src/components/ten/worker.ts").toString();
  assert.ok(worker.includes("(NETWORK") && !worker.includes("loadWeights"), "the table counts with whatever the village runs");
});

test("only whoever has ten minutes of their own on both days is counted", () => {
  const all = [friend("Ada", 20, 20), friend("Bora", 20, 9.9), friend("Cem", 20), friend("Defne"), friend("Ege", 10, 10)];
  assert.deepEqual(complete(all).map((f) => f.name), ["Ada", "Ege"]);
  assert.ok(!longEnough(undefined));
});

test("days played in two builds of the village are told", () => {
  assert.deepEqual(buildsOf([friend("Ada", 20, 20), friend("Bora", 20, 20)]), ["a"]);
  assert.equal(buildsOf([friend("Ada", 20, 20), friend("Bora", 20, 20, "b")]).length, 2);
});

test("how many of them had a mouse and how many a touchpad is counted, once a person, and who did not say is not guessed", () => {
  const with_ = (name: string, h?: "mouse" | "pad", on: 1 | 2 = 1) => {
    const f = friend(name, 20, 20);
    if (h) f.days[on]!.hand = h;
    return f;
  };
  assert.deepEqual(handsOf([with_("Ada", "mouse"), with_("Bora", "mouse", 2), with_("Cem", "pad"), with_("Defne")]), { mouse: 2, pad: 1 });
  assert.deepEqual(handsOf([]), { mouse: 0, pad: 0 });
});

test("while one of the ten plays, their echo cannot have the body: a point asked about its own walking would know itself again", () => {
  assert.deepEqual(seat(), { who: "a1", name: "Ada", day: 2 });
  assert.equal(canPlay("learning"), false);
  const b = new Brain(() => ({ postMessage() {}, onmessage: null, onerror: null, terminate() {} }));
  let asked = 0;
  b.hands = { begin: () => (asked++, null), end() {}, command() {} };
  b.said("accepted");
  b.open({ id: 1, at: Date.now() } as never);
  assert.equal(b.state, "learning");
  assert.equal(b.handOver(), false);
  assert.equal(asked, 0, "the body was not even asked for");
  b.forget().catch(() => {});
});

test("how one of the ten moves is written down here, and nothing of it is sent", async () => {
  // they were told that nobody else sees it, and that all of it can be erased at the table: what had been sent could not be
  Object.assign(globalThis, { location: { search: "" } });
  const { createMeasureChain } = await import("../src/game/world/measure");
  const sent: string[] = [], chain = createMeasureChain({ flushMs: 5, fetchImpl: (async (to: string) => (sent.push(String(to)), new Response("{}"))) as typeof fetch });
  try {
    chain.accept();
    assert.equal(chain.consent(), "accepted");
    assert.equal(chain.armed(), true, "the senses hang on this: without it their twenty minutes are not written down at all");
    for (let i = 0; i <= 80; i++) chain.feedPosition(i * 0.25, 0, 10_000 + i * 50);
    const act = await chain.emitAction("enter_cave", { raw: { risk01: 0.75 } });
    chain.flush();
    await new Promise((ok) => setTimeout(ok, 30));
    assert.deepEqual(sent, []);
    assert.equal(act.ok, false);
    assert.equal(kept.get("echo.userId"), undefined, "nor is anybody given a number for it");
  } finally {
    chain.dispose();
  }
});
