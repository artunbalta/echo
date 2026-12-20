/**
 * The sense layer (C117, `game/world/senseLayer.ts`): ten ticks a second, stillness too, and nothing behind a no.
 *
 * The layer here is the real one, read through the real `Senser` and packed into real bytes; only the world round it
 * is made of a few fakes: a body that goes where it is told, one villager, one person in a room, a fern in the
 * prompt. What is held is what the owner asked to be able to check: that a minute of standing is six hundred ticks,
 * that without a yes there is not one, that a no leaves nothing, that a steady walk reads as a steady walk whatever
 * the frames do, and that somebody in a room is a distance and an angle.
 *
 * Run:  node --import tsx --test apps/web/tests/sense.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";

import { HEAD, O, PACKED, SIZE, SOURCE, T, TICK, actNo, kindNo, unpack, verbIndex } from "@echo/brain";

import { createDoings } from "../src/lib/brain/doings";
import { Sense, senseLayer, type SenseEvent, type SenseLayer, type SenseSession } from "../src/game/world/senseLayer";
import { playerLayer } from "../src/game/world/playerLayer";
import { parcelLayers } from "../src/game/world/parcelWorld";
import type { MeasureChain } from "../src/game/world/measure";
import type { LayerContext } from "../src/game/world/PlanetWorld";

const TILE = 1.6;

/** A yes that can be taken back, and tells whoever listens. */
function chainOf(first: "unset" | "accepted" | "declined") {
  let state = first;
  const told = new Set<() => void>();
  return {
    armed: () => state === "accepted",
    consent: () => state,
    subscribe: (fn: () => void) => (told.add(fn), () => void told.delete(fn)),
    say(next: typeof first, aloud = true) {
      state = next;
      if (aloud) for (const fn of told) fn();
    },
  };
}

/** Somewhere to put the ticks: what the worker would have got. */
function sinkOf() {
  const ticks: Float32Array[] = [];
  const events: SenseEvent[] = [];
  const sessions: SenseSession[] = [];
  let forgot = 0;
  let rested = 0;
  let view = new DataView(new ArrayBuffer(PACKED));
  let lent = 0;
  const said: string[] = [];
  return {
    said: (c: string) => void said.push(c),
    heard: said,
    closed: false,
    ticks,
    events,
    sessions,
    get forgot() {
      return forgot;
    },
    get rested() {
      return rested;
    },
    get lent() {
      return lent;
    },
    open: (s: SenseSession) => void sessions.push(s),
    room: () => (lent++, (view = new DataView(new ArrayBuffer(PACKED)))),
    tick: () => {
      const r = new Float32Array(TICK);
      unpack(view, 0, r);
      ticks.push(r);
    },
    event: (e: SenseEvent) => void events.push(e),
    rest: () => void rested++,
    forget: () => {
      forgot++;
      ticks.length = events.length = sessions.length = 0;
    },
  };
}

/** A body on open ground beside a villager, and whoever else a test puts there. */
async function world(first: "unset" | "accepted" | "declined" = "accepted", reads?: () => boolean) {
  const clock = { now: 1000 };
  const chain = chainOf(first);
  const sink = sinkOf();
  const doings = createDoings(() => clock.now);
  const sense = new Sense({ chain, sink, doings, reads, now: () => clock.now });
  const leave = sense.attend();
  // tiles, x east, y south
  const body = { x: 10, y: 20, vx: 0, vy: 0, heading: 0, state: "idle", jumpT: -1, facing: "down" };
  const view = { heading: 0, pitch: 0.3, boomM: 4 };
  const asked = { dx: 0, dy: 0, run: false, jump: false, activity: null };
  let sitting = false;
  let driven = false;
  const people = [{ id: "v1", x: 10 * TILE + 5, y: -20 * TILE + 2, heading: Math.PI, speed: 0 }];
  const others: { id: string; x: number; y: number }[] = [];
  const layers: Record<string, unknown> = {
    player: {
      name: "player", mover: () => body, view: () => view, asked: () => asked, sitting: () => sitting, driven: () => driven, aboard: () => false, holding: () => false,
      actSeconds: () => null, deckAt: () => -Infinity,
    },
    villagers: { name: "villagers", each: (f: (...a: unknown[]) => void) => people.forEach((p) => f(p.id, p.x, p.y, p.heading, p.speed)), watchers: () => people.length },
    others: { name: "others", each: (f: (...a: unknown[]) => void) => others.forEach((p) => f(p.id, p.x, p.y)) },
    scatter: { name: "scatter", blockedTile: () => false, placement: () => ({ placed: [{ classId: "fern", x: 10 * TILE + 1, y: -20 * TILE }, { classId: "conifer", x: 10 * TILE, y: -20 * TILE + 12 }] }) },
    interact: { name: "interact", marks: () => new Map() },
    sky: { name: "sky", timeOfDay: () => 0.5 },
    weather: { name: "weather", weather: () => ({ kind: "rain" }) },
  };
  const ctx = {
    region: { cell: "84dcee5ffffffff", bound: { contains: () => true }, village: null },
    frame: { tileM: TILE, heightAtTile: (_x: number, y: number) => (y * TILE > 60 ? -1 : 2), walkableTile: (_x: number, y: number) => y * TILE <= 60 },
    layer: (name: string) => layers[name],
  } as unknown as LayerContext;
  const layer: SenseLayer = senseLayer({ sense, clock: { seconds: () => 0 } as never });
  await layer.build(ctx, new AbortController().signal);
  /** Draw frames of so many milliseconds for so long, the body going at its own speed meanwhile. */
  const play = (ms: number, frameMs: number | (() => number) = 1000 / 60, each?: () => void) => {
    const until = clock.now + ms;
    while (clock.now < until - 1e-6) {
      const dt = Math.min(until - clock.now, typeof frameMs === "number" ? frameMs : frameMs());
      clock.now += dt;
      body.x += (body.vx * dt) / 1000;
      body.y += (body.vy * dt) / 1000;
      each?.();
      layer.beforeRender(ctx);
    }
  };
  return { clock, chain, sink, doings, sense, leave, body, view, asked, people, others, layer, ctx, play, sit: (on: boolean) => (sitting = on), drive: (on: boolean) => (driven = on) };
}

const things = (r: Float32Array) => Array.from({ length: r[T.n]! }, (_, i) => r.slice(HEAD + i * SIZE, HEAD + (i + 1) * SIZE));
const of = (r: Float32Array, kind: string) => things(r).find((t) => t[O.kind] === kindNo(kind));

test("while a page lies over the world they read, and standing there is not taken for how they play", async () => {
  let open = false;
  const w = await world("accepted", () => open);
  w.play(3000);
  open = true;
  w.play(20_000);
  const from = w.sink.ticks.findIndex((r) => r[T.source] === SOURCE.away);
  assert.ok(Math.abs(w.sink.ticks.length - 230) <= 1, "every tick is written all the same");
  assert.ok(from >= 29 && from <= 31 && w.sink.ticks.slice(from).every((r) => r[T.source] === SOURCE.away), `away from tick ${from}`);
  // they walk on with it open: that is play; and so is standing once it is closed
  w.asked.dy = 1;
  w.play(2000);
  assert.ok(w.sink.ticks.slice(-18).every((r) => r[T.source] === SOURCE.person));
  w.asked.dy = 0;
  open = false;
  w.play(2000);
  assert.ok(w.sink.ticks.slice(-18).every((r) => r[T.source] === SOURCE.person));
  // and an echo that plays is an echo, whatever is open
  open = true;
  w.drive(true);
  w.play(1000);
  assert.ok(w.sink.ticks.slice(-8).every((r) => r[T.source] === SOURCE.echo));
});

test("in other hands a body has not stood for as long as its person stood there", async () => {
  const w = await world();
  w.play(40_000);
  assert.ok(w.sink.ticks.at(-1)![T.stillS]! > 39);
  w.drive(true);
  w.sense.handed("echo");
  w.play(1000);
  assert.ok(w.sink.ticks.at(-1)![T.stillS]! < 1.2 && w.sink.ticks.at(-1)![T.idleS]! < 1.2);
  assert.equal(w.sink.events.at(-1)!.what, "echo");
});

test("a minute of standing still is six hundred ticks, whatever the frames do", async () => {
  for (const frame of [1000 / 60, 1000 / 144, 1000 / 24, 1000 / 7, () => 4 + ((Math.random() * 40) | 0)]) {
    const w = await world();
    w.play(60_000, frame);
    assert.ok(Math.abs(w.sink.ticks.length - 600) <= 1, `${w.sink.ticks.length} ticks`);
    const last = w.sink.ticks.at(-1)!;
    assert.ok(last[T.stillS]! > 59, "a minute of standing was not a minute of standing");
    for (let i = 1; i < w.sink.ticks.length; i++) assert.ok(Math.abs(w.sink.ticks[i]![T.t]! - w.sink.ticks[i - 1]![T.t]! - 0.1) < 1e-3, "two ticks are not a tenth of a second apart");
  }
});

test("without a yes there is no tick, not even one that is thrown away; and a no forgets at once", async () => {
  for (const before of ["unset", "declined"] as const) {
    const w = await world(before);
    w.doings.offer({ ref: "fern@17.0,-32.0", kind: "fern", x: 17, y: -32, sizeM: 0.4 }, [{ id: "touch" }]);
    w.doings.begun({ ref: "fern@17.0,-32.0", kind: "fern" }, { id: "touch", holdS: 1 }, false);
    w.play(5000);
    assert.equal(w.sink.lent, 0, "a tick was made and not sent: the owner's rule is that it is not made");
    assert.equal(w.sense.ticks, 0);
    assert.equal(w.doings.happened.length, 0, "what was done was noted behind a no");
    assert.equal(w.sink.sessions.length, 0);
    // someone who has said no, here or on another page, has nothing kept on this device either
    assert.equal(w.sink.forgot, before === "declined" ? 1 : 0);
  }
  const w = await world("unset");
  w.play(2000);
  w.chain.say("accepted");
  w.play(3000);
  assert.ok(Math.abs(w.sink.ticks.length - 30) <= 1, "a yes starts the ticks, and none from before it");
  assert.equal(w.sink.sessions.length, 1);
  assert.equal(w.sink.forgot, 0);
  // the no is heard there and then, with no frame drawn
  w.chain.say("declined");
  assert.equal(w.sink.forgot, 1);
  assert.equal(w.sense.session, null);
  assert.ok(w.sense.row.every((v) => v === 0), "the last tick was still there");
  w.play(2000);
  assert.equal(w.sink.ticks.length, 0);
  // and by a frame alone, should the chain not say so
  w.chain.say("accepted");
  w.play(1000);
  w.chain.say("declined", false);
  w.play(100);
  assert.equal(w.sink.forgot, 2);
  assert.equal(w.sink.ticks.length, 0);
});

test("a steady walk reads as a steady walk: the body is read at the tick and not at the frame", async () => {
  const w = await world();
  w.body.vx = 1.65 / TILE;
  w.body.state = "walk";
  // a screen that stutters: frames of 9 to 43 ms
  let seed = 7;
  w.play(6000, () => 9 + ((seed = (seed * 48271) % 2147483647) % 35));
  const steps = w.sink.ticks.slice(3).map((r) => r[T.stepF]!);
  for (const s of steps) assert.ok(Math.abs(s - 0.165) < 0.004, `a step of ${s.toFixed(3)} m in a walk of 0.165`);
  assert.ok(Math.abs(w.sink.ticks.at(-1)![T.speed]! - 1.65) < 0.01);
});

test("a slow frame makes up the ticks it missed, up to a second; longer than that is a gap", async () => {
  const w = await world();
  w.play(1000);
  const before = w.sink.ticks.length;
  w.play(800, 800);
  assert.equal(w.sink.ticks.length - before, 8);
  const more = w.sink.ticks.length;
  w.play(5000, 5000);
  assert.equal(w.sink.ticks.length - more, 1, "five seconds nobody saw were filled with made-up ticks");
  const [a, b] = w.sink.ticks.slice(-2);
  assert.ok(b![T.t]! - a![T.t]! > 4.9, "the gap does not show in the times");
  w.play(1000);
  assert.ok(w.sink.ticks.length - more >= 10);
});

test("north is turned to south once, and what is ahead on the right is on the right", async () => {
  const w = await world();
  // facing east in the village's frame; the villager is 5 m east and 2 m north: ahead, to the left
  w.play(300);
  let r = w.sink.ticks.at(-1)!;
  const v = of(r, "villager")!;
  assert.ok(Math.abs(v[O.distM]! - Math.hypot(5, 2)) < 0.02);
  assert.ok(Math.abs(v[O.bearing]! - Math.atan2(-2, 5)) < 0.01, "a villager on the left was put on the right");
  // it looks west, at the body: facing it
  assert.ok(v[O.faces]! > 0.9, "someone who looks at the body was said to look away");
  // the water is south of everybody, 60 m from the middle: 28 m away, on the right of someone facing east
  w.play(4000);
  r = w.sink.ticks.at(-1)!;
  assert.ok(Math.abs(r[T.waterM]! - 28) < 3, `water at ${r[T.waterM]} m`);
  const water = of(r, "water")!;
  assert.ok(Math.abs(water[O.bearing]! - Math.PI / 2) < 0.3);
  assert.equal(r[T.weather], 2);
  assert.equal(r[T.edgeM], 999);
});

test("an act is on offer in the prompt and nowhere else, and is told when it begins and when it ends", async () => {
  const w = await world();
  const fern = { ref: "fern@17.0,-32.0", kind: "fern", x: 17, y: -32, sizeM: 0.4 };
  w.play(500);
  assert.equal(of(w.sink.ticks.at(-1)!, "fern")![O.verbs], 0);
  w.doings.offer(fern, [{ id: "touch" }, { id: "examine" }]);
  w.doings.offerTalk({ id: "v1" });
  w.play(300);
  let r = w.sink.ticks.at(-1)!;
  const kind = kindNo("fern");
  assert.equal(of(r, "fern")![O.verbs], (1 << verbIndex(kind, "touch")) | (1 << verbIndex(kind, "examine")));
  assert.equal(of(r, "conifer")![O.verbs], 0, "something out of reach was said to be within it");
  assert.equal(of(r, "villager")![O.verbs], 1 << verbIndex(kindNo("villager"), "talk"), "T stands in the prompt, so talking is on offer");
  w.clock.now += 37;
  w.doings.offer(null, []);
  w.doings.begun(fern, { id: "touch", holdS: 1 }, false);
  w.play(100);
  r = w.sink.ticks.at(-1)!;
  const begun = w.sink.ticks.find((t) => t[T.begunVerb]! > 0)!;
  assert.equal(begun[T.begunVerb], verbIndex(kind, "touch") + 1);
  assert.equal(begun[T.begunKind], kind);
  assert.equal(begun[T.begunSlot], of(r, "fern")![O.slot]);
  assert.equal(r[T.act], actNo(kind, verbIndex(kind, "touch")));
  w.doings.ended(false);
  w.play(200);
  assert.equal(w.sink.ticks.at(-1)![T.act], 0);
  assert.equal(w.sink.ticks.filter((t) => t[T.begunVerb]! > 0).length, 1, "one act was told twice");
  const told = w.sink.events.filter((e) => e.what === "begun" || e.what === "left");
  assert.deepEqual(told.map((e) => e.what), ["begun", "left"]);
  assert.equal(told[0]!.slot, begun[T.begunSlot], "the event and the tick mean two things");
  assert.ok(w.sink.events.every((e) => !JSON.stringify(e).includes("fern@") && !JSON.stringify(e).includes("v1")), "a name was written into the record");
});

test("a talk: opened, a line waited on, answered after so many seconds, ended by one of them", async () => {
  const w = await world();
  w.play(500);
  w.doings.talkOpened({ id: "v1" });
  w.play(200);
  assert.equal(w.sink.ticks.at(-1)![T.talking], 1);
  assert.equal(w.sink.ticks.at(-1)![T.awaited], 0);
  w.doings.waiting("hello");
  w.play(2500);
  assert.equal(w.sink.ticks.at(-1)![T.awaited], 1);
  // the first key; the next line comes within the same tenth of a second and is another wait
  w.doings.answering();
  w.doings.waiting("turn 2");
  w.play(100);
  assert.equal(w.sink.ticks.at(-1)![T.awaited], 0, "two waits ran into one");
  w.play(300);
  assert.equal(w.sink.ticks.at(-1)![T.awaited], 1);
  const answer = w.sink.events.find((e) => e.what === "answer")!;
  assert.ok(Math.abs(answer.n - 2.5) < 0.02, `answered after ${answer.n} s`);
  w.doings.talkClosed(true);
  w.play(100);
  assert.equal(w.sink.ticks.at(-1)![T.ended], 1);
  assert.equal(w.sink.ticks.at(-1)![T.talking], 0);
  w.doings.talkOpened({ id: "v1" });
  w.doings.talkClosed(false);
  w.play(100);
  assert.equal(w.sink.ticks.at(-1)![T.ended], 2);
});

test("somebody in a room is a distance and an angle, and nothing else", async () => {
  const w = await world();
  w.others.push({ id: "a-real-name", x: 10 * TILE + 3, y: -20 * TILE });
  w.play(1000);
  const r = w.sink.ticks.at(-1)!;
  const p = of(r, "person")!;
  assert.ok(Math.abs(p[O.distM]! - 3) < 0.02 && Math.abs(p[O.bearing]!) < 0.01);
  assert.equal(p[O.faces], 0);
  assert.equal(p[O.speed], 0);
  assert.equal(p[O.verbs], 0);
});

test("someone who is passed without a word is told as that, with how near it was", async () => {
  const w = await world();
  w.people[0]!.y = -20 * TILE + 1;
  w.body.vx = 1.6 / TILE;
  w.body.state = "walk";
  w.play(8000);
  const passed = w.sink.events.filter((e) => e.what === "passed");
  assert.equal(passed.length, 1);
  assert.ok(Math.abs(passed[0]!.n - 1) < 0.1, `passed at ${passed[0]!.n} m`);
  // and not when they spoke
  const s = await world();
  s.people[0]!.y = -20 * TILE + 1;
  s.body.vx = 1.6 / TILE;
  s.play(3000);
  s.doings.talkOpened({ id: "v1" });
  s.play(500);
  s.doings.talkClosed(true);
  s.play(5000);
  assert.equal(s.sink.events.filter((e) => e.what === "passed").length, 0);
});

test("ninety seconds without a hand on anything is nobody there; a held key is somebody", async () => {
  const w = await world();
  w.play(89_000, 1000 / 20);
  assert.equal(w.sink.ticks.at(-1)![T.source], SOURCE.person);
  w.play(4000);
  assert.equal(w.sink.ticks.at(-1)![T.source], SOURCE.away);
  w.asked.dx = 1;
  w.play(200);
  assert.equal(w.sink.ticks.at(-1)![T.source], SOURCE.person);
  w.play(120_000, 1000 / 20);
  assert.equal(w.sink.ticks.at(-1)![T.source], SOURCE.person, "a key held for two minutes was called nobody");
});

test("while their echo has the body its ticks say so, and go on at ten a second", async () => {
  const w = await world();
  w.play(1000);
  w.drive(true);
  w.play(2000);
  w.drive(false);
  w.play(1000);
  const by = w.sink.ticks.map((r) => r[T.source]!);
  assert.ok(Math.abs(by.length - 40) <= 1);
  assert.equal(by.filter((s) => s === SOURCE.echo).length, 20);
  assert.deepEqual([by[0], by.at(-1)], [SOURCE.person, SOURCE.person]);
  // an echo that plays for longer than anybody has touched anything is still the echo
  w.drive(true);
  w.play(95_000, 1000 / 20);
  assert.equal(w.sink.ticks.at(-1)![T.source], SOURCE.echo);
});

test("sitting down and getting up are told", async () => {
  const w = await world();
  w.play(300);
  w.sit(true);
  w.play(1000);
  assert.equal(w.sink.ticks.at(-1)![T.seated], 1);
  w.sit(false);
  w.play(100);
  assert.deepEqual(w.sink.events.map((e) => e.what).filter((x) => x === "sat" || x === "rose"), ["sat", "rose"]);
});

test("a raft crossing is one walk: the next parcel's metres go on from this one's", async () => {
  const w = await world();
  w.body.vx = 1.65 / TILE;
  w.play(1000);
  const novelty = w.sink.ticks.at(-1)![T.novelty]!;
  // the same body in the next world, which calls the place something else
  const next = senseLayer({ sense: w.sense, clock: { seconds: () => 0 } as never });
  await next.build(w.ctx, new AbortController().signal);
  w.layer.dispose!();
  w.body.x = -300;
  w.body.y = 900;
  for (let i = 0; i < 12; i++) {
    w.clock.now += 1000 / 60;
    w.body.x += w.body.vx / 60;
    next.beforeRender(w.ctx);
  }
  const r = w.sink.ticks.slice(-2);
  assert.ok(r.every((t) => Math.abs(t[T.stepF]!) < 0.4), "the crossing was read as a leap");
  assert.ok(r.at(-1)![T.novelty]! <= novelty + 1e-6, "ground stood on a moment ago was called new");
  assert.equal(w.sink.sessions.length, 1, "a crossing began another session");
});

test("the page's list has the sense last, and only where a page hands one in", () => {
  const chain = { armed: () => false, consent: () => "unset", subscribe: () => () => {}, feedPosition: () => {} } as unknown as MeasureChain;
  const sense = new Sense({ chain, sink: sinkOf(), doings: createDoings() });
  const names = parcelLayers({ chain, sense }).map((l) => l.name);
  assert.equal(names.at(-1), "sense");
  assert.equal(parcelLayers({ chain, sense, slice: {} }).map((l) => l.name).at(-1), "sense", "the demo's slice moves the body after the sense has read it");
  assert.ok(!parcelLayers({ chain }).some((l) => l.name === "sense"));
});

test("what the sense reads of the player is there before its first frame", () => {
  const p = playerLayer();
  assert.deepEqual(p.asked(), { dx: 0, dy: 0, run: false, jump: false, activity: null });
  assert.equal(p.sitting(), false);
  assert.ok(Number.isFinite(p.view().heading));
});
