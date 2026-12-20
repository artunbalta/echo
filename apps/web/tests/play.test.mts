/**
 * "Let it play" (C119): two hands on one body, and the person's is above the echo's.
 *
 * The hands here are the real ones (`lib/brain/play.ts` over `@echo/brain`'s `Driver`), the player layer is the real one
 * with a fake page round it, and the ways are the real ways over made-up walls. Only the network is missing: what it
 * would answer is said by the test, because what is held here is what may be done with the answer.
 *
 * Run:  node --import tsx --test apps/web/tests/play.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";

import { ACTS, G, actNo, groupOf, kindName, kindNo, verbIndex, type Command, type GoalNow } from "@echo/brain";
import { createTangentPatch, createTerrain, verbsOf, type ThingKind } from "@echo/planet";
import type { MoveInput } from "@echo/shared";
import * as THREE from "three";

import type { LayerContext } from "../src/game/world/PlanetWorld";
import { playerLayer, type PlayerLayer } from "../src/game/world/playerLayer";
import type { Sense } from "../src/game/world/senseLayer";
import { actFor } from "../src/lib/actSites";
import { createDoings } from "../src/lib/brain/doings";
import { MAY, Play } from "../src/lib/brain/play";
import { Ways } from "../src/lib/brain/way";

// ── what it may do ──────────────────────────────────────────────────────────────

test("what the echo may begin leaves nothing behind, takes nothing, and is done to nobody", () => {
  assert.ok(MAY.length > 20, `only ${MAY.length} acts`);
  for (const n of MAY) {
    const a = ACTS[n - 1]!, kind = kindName(a.kind)!, v = verbsOf(kind as ThingKind).find((w) => w.id === a.id)!;
    const said = `${a.id} at ${kind}`;
    assert.equal(v.deed, null, `${said} is something the village remembers`);
    assert.ok(!v.effect || v.effect.lastsDays === 0, `${said} leaves a mark`);
    assert.ok(!v.gives && !v.takes && !v.spends && !v.needs, `${said} gives, takes or spends`);
    assert.notEqual(v.owner, "household", `${said} is somebody's`);
    assert.ok(![G.villager, G.person, G.animal, G.moment].includes(groupOf(a.kind) as never), `${said} is done to somebody`);
  }
  const may = (kind: string, verb: string) => MAY.includes(actNo(kindNo(kind), verbIndex(kindNo(kind), verb)));
  for (const [kind, verb] of [["bench", "sit"], ["well", "drink"], ["fern", "examine"], ["fallen-log", "sit"]] as const) assert.ok(may(kind, verb), `it may not ${verb} at a ${kind}`);
  // no talk, with anybody: words have a door of their own (C109)
  for (const a of ACTS) if (a.id === "talk") assert.ok(!may(kindName(a.kind)!, "talk"));
  for (const own of ["land", "home", "furnishing"]) for (const v of verbsOf(own as ThingKind)) assert.ok(!may(own, v.id), `${v.id} at ${own}`);
});

// ── the hands ───────────────────────────────────────────────────────────────────

const ahead = (over: Partial<Command> = {}): Command => ({ bearing: 0, pace: 1, jump: false, yaw: 0, pitch: 0, lookAt: null, lookSlot: 0, act: null, goal: null, letGo: false, ...over }) as Command;

/** A body on open ground that goes where it is told, and whoever has it written down. */
function page(o: { walls?: (x: number, y: number) => boolean } = {}) {
  const doings = createDoings(() => 0);
  const body = { x: 0, y: 0, heading: 0, camHeading: 0 };
  const at = new Map<number, { x: number; y: number; sizeM: number; kind: number }>(), refs = new Map<number, string>();
  const said: string[] = [];
  const sense = {
    session: { id: "s" } as unknown,
    onTick: null as (() => void) | null,
    touched: false,
    senser: { body, at: (slot: number) => at.get(slot) ?? null, ref: (slot: number) => refs.get(slot) ?? null },
    note: (what: string) => void said.push(what),
    handed: (what: string) => void said.push(what),
    open: (x: number, y: number) => !o.walls?.(x, y),
    road: () => [],
  };
  let hand: { move: MoveInput; taken?: () => void } | null = null;
  const eye = { yaw: 0, pitch: 0 };
  const world = { aboard: false, there: true };
  const player = {
    drive: (move: MoveInput | null, taken?: () => void) => void (hand = move ? { move, taken } : null),
    driven: () => hand !== null,
    look: (yaw: number, pitch: number) => void ((eye.yaw = yaw), (eye.pitch = pitch)),
    aboard: () => world.aboard,
  };
  const questions: { tick: number; goal: GoalNow; may: readonly number[] }[] = [];
  let ticks = 0, plays = false, taken = 0;
  let answer: (goal: GoalNow) => Command | null = () => ahead();
  const brain = {
    decide(goal: GoalNow, may: readonly number[]) {
      questions.push({ tick: ticks, goal, may });
      const c = answer(goal);
      if (c) hands.command(c);
    },
    takeBack() {
      taken++;
      hands.end();
    },
  };
  const hands: Play = new Play({ sense: sense as unknown as Sense, doings, brain, player: () => (world.there ? (player as unknown as PlayerLayer) : null), plays: (on) => void (plays = on) });
  return {
    doings, body, at, refs, said, sense, world, player, eye, questions, hands,
    get hand() {
      return hand;
    },
    get plays() {
      return plays;
    },
    get taken() {
      return taken;
    },
    answers: (fn: typeof answer) => void (answer = fn),
    /** The person's own key, as the player layer says it. */
    press: () => {
      const t = hand?.taken;
      hand = null;
      t?.();
    },
    /** So many tenths of a second: the sense's tick first, as the page has it, and then the body goes. */
    run(n: number) {
      for (let i = 0; i < n; i++) {
        ticks++;
        sense.onTick?.();
        const m = hand?.move;
        if (!m) continue;
        const l = Math.hypot(m.dx, m.dy), step = l > 0.1 ? (m.run ? 0.32 : 0.165) / l : 0, x = body.x + m.dx * step, y = body.y + m.dy * step;
        if (o.walls?.(x, y)) continue;
        if (step) body.heading = Math.atan2(m.dy, m.dx);
        (body.x = x), (body.y = y);
      }
    },
  };
}

test("it is asked a tenth of a second ahead, twice a second, and the body goes the way it says", () => {
  const p = page();
  assert.equal(p.hands.begin(), null);
  assert.ok(p.plays && p.player.driven());
  p.answers(() => ahead({ bearing: p.questions.length === 1 ? Math.PI / 2 : 0 }));
  p.run(1);
  assert.deepEqual([p.questions.length, p.body.x, p.body.y], [1, 0, 0], "it moved before it had been told anything");
  p.run(4);
  assert.equal(p.questions.length, 1);
  // to its right: south, where y is down
  assert.ok(Math.abs(p.body.x) < 0.01 && p.body.y > 0.6, `it went to ${p.body.x.toFixed(2)}, ${p.body.y.toFixed(2)}`);
  p.run(21);
  assert.deepEqual(p.questions.map((q) => q.tick), [1, 6, 11, 16, 21, 26]);
  assert.ok(p.questions.every((q) => q.may === MAY), "it was offered an act that is not its to do");
  assert.ok(p.body.y > 3.5, "it did not go on the way it was facing");
  // two questions are two questions: the worker gets a goal of its own each time, not one object that changes under it
  assert.notEqual(p.questions[0]!.goal, p.questions[1]!.goal);
});

test("a worker that is late leaves the body doing what it was doing", () => {
  const p = page();
  p.hands.begin();
  p.run(8);
  p.answers(() => null);
  const x = p.body.x;
  p.run(20);
  assert.ok(p.body.x - x > 2.5, "it stood still for want of an answer");
});

test("what its hand does is a hand's doing: a way, the end of one, a turn of the eye; and standing with the eye at rest is none", () => {
  const p = page(), touched: string[] = [];
  let next = ahead({ pace: 0 });
  p.answers(() => next);
  p.hands.begin();
  // for half a second each: in which tenths of it a hand was on the body
  const half = (c: Command): string => {
    next = c;
    let s = "";
    for (let i = 0; i < 5; i++) {
      p.sense.touched = false;
      p.run(1);
      s += p.sense.touched ? "x" : ".";
    }
    return s;
  };
  half(ahead({ pace: 0 }));
  // what is asked now is done from the next tenth on
  touched.push(half(ahead({ pace: 0 })), half(ahead({ pace: 0, yaw: 0.6 })), half(ahead({ pace: 0 })), half(ahead()), half(ahead({ pace: 0 })), half(ahead({ pace: 0 })));
  assert.equal(touched.join(""), [".....", ".xxxx", "x....", ".x...", ".x...", "....."].join(""));
});

test("their own hand is above it: a key, an act, a talk, a boat, another world", () => {
  const ways: [string, (p: ReturnType<typeof page>) => void][] = [
    ["a key", (p) => p.press()],
    ["an act", (p) => p.doings.begun({ ref: "fern@1,1", kind: "fern" }, { id: "touch", holdS: 1 }, false)],
    ["a talk", (p) => p.doings.talkOpened({ id: "v1" })],
    ["a boat", (p) => void (p.world.aboard = true)],
    ["no world", (p) => void (p.world.there = false)],
  ];
  for (const [what, theirs] of ways) {
    const p = page();
    p.hands.begin();
    p.run(12);
    theirs(p);
    const asked = p.questions.length;
    p.run(1);
    const x = p.body.x;
    p.run(20);
    assert.equal(p.taken, 1, `${what} did not take the body back, or took it twice`);
    assert.ok(!p.player.driven() && !p.plays, `after ${what} the echo still had the body`);
    assert.equal(p.questions.length, asked, `after ${what} it was still asked`);
    assert.equal(p.body.x, x, `after ${what} it still walked`);
    assert.deepEqual(p.said, ["echo", "mine"]);
  }
});

test("what they were in the middle of is the echo's to leave, and what they begin after it is not", () => {
  const p = page();
  p.doings.begun({ ref: "bench:1", kind: "bench" }, { id: "sit", holdS: 0 }, false);
  assert.equal(p.hands.begin(), null);
  p.run(30);
  assert.equal(p.taken, 0, "sitting down before the hand-over took it back");
  p.doings.ended(true);
  p.run(2);
  p.doings.begun({ ref: "bench:1", kind: "bench" }, { id: "sit", holdS: 0 }, false);
  p.run(1);
  assert.equal(p.taken, 1);
});

test("it does not begin in a boat, in a talk, or where nothing is sensed, and says which", () => {
  const p = page();
  p.world.aboard = true;
  assert.equal(p.hands.begin(), "boat");
  p.world.aboard = false;
  p.doings.talkOpened({ id: "v1" });
  assert.equal(p.hands.begin(), "talk");
  p.doings.talkClosed(true);
  p.sense.session = null;
  assert.equal(p.hands.begin(), "asleep");
  assert.ok(!p.player.driven() && !p.plays && p.said.length === 0);
  p.sense.session = {};
  assert.equal(p.hands.begin(), null);
});

test("an act is begun through the prompt, at a thing that is there, and only one it may do", () => {
  const p = page(), bench = kindNo("bench"), villager = kindNo("villager");
  const at = (slot: number, verb: number) => ({ slot, verb }) as Command["act"];
  p.at.set(7, { x: 2, y: 0, sizeM: 1.4, kind: bench }), p.refs.set(7, "bench:1");
  p.at.set(8, { x: 1, y: 1, sizeM: 0.5, kind: villager }), p.refs.set(8, "villager:v1");
  const begun: string[] = [];
  p.doings.beginByEcho = (ref, verb) => {
    begun.push(`${ref} ${verb}`);
    p.doings.begun({ ref, kind: "bench" }, { id: "sit", holdS: 0 }, true);
    return true;
  };
  p.hands.begin();
  // asked at the first tick and the sixth, and obeyed a tick later
  p.run(2);
  p.answers(() => ahead({ pace: 0, act: at(8, verbIndex(villager, "talk")) }));
  p.run(5);
  p.answers(() => ahead({ pace: 0, act: at(9, 0) }));
  p.run(5);
  assert.deepEqual(begun, [], "it spoke to somebody, or acted on what was not there");
  assert.equal(p.hands.driver.tally.refused, 2);
  p.answers(() => ahead({ pace: 0, act: at(7, verbIndex(bench, "sit")) }));
  p.run(5);
  assert.deepEqual(begun, [`bench:1 ${verbIndex(bench, "sit")}`]);
  // its own act does not take the body from it
  p.run(20);
  assert.equal(p.taken, 0);
  assert.equal(p.hands.driver.tally.began, 1);
});

test("wanting to go and getting nowhere for two seconds, it looks at the ground again and chooses anew", () => {
  // a wall across the way that the ways were not told of, as nobody tells them who stands where
  const p = page({ walls: (x) => x > 1 });
  (p.sense as { open: unknown }).open = () => true;
  p.hands.begin();
  p.at.set(3, { x: 30, y: 0, sizeM: 1, kind: kindNo("well") }), p.refs.set(3, "well:1");
  p.answers((g) => ahead({ goal: g.has ? null : ({ slot: 3, bearing: 0, distM: 30 } as Command["goal"]) }));
  p.run(8);
  assert.ok(p.hands.driver.goal, "it set off for nothing");
  let let_go = 0;
  for (let i = 0; i < 60; i++) {
    const had = p.hands.driver.goal;
    p.run(1);
    if (had && !p.hands.driver.goal) let_go++;
  }
  assert.ok(let_go >= 2, `it let go ${let_go} times in six seconds against a wall`);
  assert.equal(p.taken, 0, "being stuck is the echo's to deal with, not theirs");
});

test("a pace of nothing is no key held", () => {
  const p = page();
  p.answers(() => ahead({ pace: 0 }));
  p.hands.begin();
  p.run(20);
  assert.deepEqual([p.body.x, p.body.y], [0, 0]);
});

// ── the body ────────────────────────────────────────────────────────────────────

/** As much of a page as the keys need. */
function stand() {
  const heard = () => {
    const by = new Map<string, Set<(e: unknown) => void>>();
    return {
      addEventListener: (k: string, f: (e: unknown) => void) => void (by.get(k) ?? by.set(k, new Set()).get(k)!).add(f),
      removeEventListener: (k: string, f: (e: unknown) => void) => void by.get(k)?.delete(f),
      fire: (k: string, e: object = {}) => by.get(k)?.forEach((f) => f({ preventDefault() {}, ...e })),
    };
  };
  class El {}
  const window = { ...heard(), location: { search: "" } }, document = { ...heard(), activeElement: null, hidden: false, visibilityState: "visible" };
  const canvas = { ...heard(), style: { setProperty() {} }, tabIndex: 0, focus() {}, setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }), parentElement: null };
  for (const [k, v] of Object.entries({ window, document, HTMLElement: El, HTMLInputElement: El, HTMLTextAreaElement: El, HTMLSelectElement: El })) Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: v });
  return { window, canvas };
}

async function body(solid: (x: number, y: number) => boolean = () => false) {
  const { window, canvas } = stand();
  const tileM = 1.6, patch = createTangentPatch("84dcee5ffffffff", 200);
  const warn = console.warn;
  console.warn = () => {}; // the figure's file is not served here, and it says so
  const frame = {
    patch, tileM, heightAtTile: () => 2, walkableTile: () => true,
    toLocalM: (x: number, y: number) => [x * tileM, -y * tileM], fromLocalM: (x: number, y: number) => [x / tileM, -y / tileM],
    toScene: (x: number, y: number, lift = 0, out = new THREE.Vector3()) => out.set(x * tileM, 2 + lift, y * tileM),
  };
  const ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(50, 1, 0.1, 2000), renderer: { domElement: canvas }, frame,
    field: createTerrain("echo-capacity-1"), calibration: { seaLevel: -0.0061377801938361206, peakElevation: 0.42423146978750087, landFraction: 0.6 },
    region: { cell: "84dcee5ffffffff", spawn: { x: 0, y: 0 }, spawnTile: [0, 0], village: null },
    layer: (name: string) => (name === "settlement" ? { blockedTile: solid } : undefined),
  } as unknown as LayerContext;
  const layer = playerLayer();
  await layer.build(ctx, new AbortController().signal);
  console.warn = warn;
  const frames = (s: number) => {
    for (let t = 0; t < s; t += 1 / 60) layer.update!(1 / 60, ctx);
  };
  const key = (code: string, down: boolean) => window.fire(down ? "keydown" : "keyup", { code, target: null });
  return { layer, frames, key, canvas, window };
}

test("the echo's hand moves the body as keys would, and one key of theirs has it back in that frame", async () => {
  const b = await body();
  let taken = 0;
  const move: MoveInput = { dx: 0, dy: 1, run: false, jump: false, activity: null };
  const from = b.layer.position();
  b.layer.drive(move, () => taken++);
  b.frames(2);
  const to = b.layer.position();
  assert.ok(b.layer.driven() && b.layer.wantsToMove());
  assert.ok(Math.abs(to.x - from.x) < 0.02 && (to.y - from.y) * 1.6 > 2.5, `it went ${((to.y - from.y) * 1.6).toFixed(2)} m`);
  assert.equal(b.layer.asked(), move, "what was asked of the body is what it was driven with");
  // written from then on, and not handed over again at every tick
  move.dy = 0;
  b.frames(0.6);
  const rest = b.layer.position();
  b.frames(0.6);
  assert.ok(Math.hypot(b.layer.position().x - rest.x, b.layer.position().y - rest.y) < 0.02, "let go, it went on");
  move.dy = 1;
  b.key("KeyD", true);
  b.frames(1 / 60);
  assert.ok(!b.layer.driven() && taken === 1, "the frame the key went down in was still the echo's");
  assert.notEqual(b.layer.asked(), move);
  b.key("KeyD", false);
  b.frames(1);
  assert.equal(taken, 1);
  // and what the echo says now is said to nobody
  const there = b.layer.position();
  b.frames(1);
  assert.ok(Math.hypot(b.layer.position().x - there.x, b.layer.position().y - there.y) < 0.02);
});

test("the eye turns as asked while it plays, and a drag of theirs takes the body back", async () => {
  const b = await body();
  const way = () => b.layer.view().heading;
  let taken = 0;
  b.layer.drive({ dx: 0, dy: 0, run: false, jump: false, activity: null }, () => taken++);
  b.frames(0.5);
  const before = way();
  b.layer.look(1, 0);
  b.frames(1);
  const turned = Math.atan2(Math.sin(way() - before), Math.cos(way() - before));
  assert.ok(turned > 0.75 && turned < 1.05, `a radian a second to the right for a second turned it ${turned.toFixed(2)}`);
  b.layer.look(0, 0);
  b.frames(1);
  const still = way();
  b.frames(1);
  assert.ok(Math.abs(way() - still) < 0.01, "asked to rest, it went on turning");
  // a click is not a drag
  b.canvas.fire("pointerdown", { pointerId: 1, pointerType: "mouse", button: 0, clientX: 100, clientY: 100 });
  b.canvas.fire("pointermove", { pointerId: 1, pointerType: "mouse", buttons: 1, clientX: 101, clientY: 101 });
  b.frames(0.1);
  assert.ok(b.layer.driven(), "the hand shook, and it was read as taking over");
  for (let i = 1; i < 12; i++) b.canvas.fire("pointermove", { pointerId: 1, pointerType: "mouse", buttons: 1, clientX: 101 + i * 6, clientY: 101 });
  b.frames(0.1);
  assert.ok(!b.layer.driven() && taken === 1, "a drag did not take it back");
});

test("up from a seat is onto ground one can walk away from, whatever has been put there since", async () => {
  // a stall stands where the feet would go
  const b = await body((x, y) => Math.hypot(x - 2, y) < 0.7);
  const sit = verbsOf("bench").find((v) => v.id === "sit")!;
  b.layer.perform(sit.pose, { x: 1, y: 0 }, { ...actFor(sit, { ref: "bench:0", kind: "bench", sizeM: 1.4 } as never, null), seat: { x: 1, y: 0, heading: 0, upM: 0.45, up: { x: 2, y: 0 } } } as never);
  b.frames(3);
  b.layer.release();
  const at = b.layer.position();
  assert.ok(Math.hypot(at.x - 2, at.y) >= 0.7, `it stood up inside the stall, at ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`);
  const d = Math.hypot(at.x - 2, at.y);
  b.layer.drive({ dx: (at.x - 2) / d, dy: at.y / d, run: false, jump: false, activity: null });
  b.frames(1);
  assert.ok(Math.hypot(b.layer.position().x - at.x, b.layer.position().y - at.y) > 0.5, "it could not walk away");
});

// ── the ways ────────────────────────────────────────────────────────────────────

const none = () => [];
const length = (a: { x: number; y: number }, w: readonly { x: number; y: number }[]) => w.reduce((s, p, i) => s + Math.hypot(p.x - (w[i - 1] ?? a).x, p.y - (w[i - 1] ?? a).y), 0);
const free = (open: (x: number, y: number) => boolean, a: { x: number; y: number }, w: readonly { x: number; y: number }[]) => {
  let p = a;
  for (const q of w) {
    const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 0.1);
    for (let i = 1; i < n; i++) if (!open(p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n)) return false;
    p = q;
  }
  return true;
};

test("a way is straight where it can be, and round what stands in it where it cannot", () => {
  const a = { x: 0, y: 0 }, b = { x: 10, y: 0 };
  assert.deepEqual(new Ways({ open: () => true, road: none }).way(a, b), [b]);
  // a wall six metres to either side, thicker than a square
  const open = (x: number, y: number, r = 0.35) => !(x > 4.4 - r && x < 5.6 + r && Math.abs(y) < 6 + r);
  const w = new Ways({ open, road: none }).way(a, b);
  assert.ok(w.length >= 2 && w.at(-1)!.x === 10 && w.at(-1)!.y === 0);
  assert.ok(free((x, y) => open(x, y, 0.2), a, w), "the way goes through the wall");
  assert.ok(length(a, w) < 18.5, `${length(a, w).toFixed(1)} m for a way of about 16.6`);
});

test("the village's own road is taken where it is clear, and not where a tree has been put on it", () => {
  const a = { x: 0, y: 0 }, b = { x: 20, y: 0 }, road = () => [{ x: 4, y: 8 }, { x: 16, y: 8 }];
  const house = (x: number, y: number, r = 0.35) => x > 5 - r && x < 15 + r && Math.abs(y) < 6 + r;
  assert.deepEqual(new Ways({ open: (x, y, r) => !house(x, y, r), road }).way(a, b), [...road(), b]);
  const tree = (x: number, y: number, r = 0.35) => Math.hypot(x - 10, y - 8) < 1 + r;
  const w = new Ways({ open: (x, y, r) => !house(x, y, r) && !tree(x, y, r), road }).way(a, b);
  assert.ok(w.length > 1 && free((x, y) => !house(x, y, 0) && !tree(x, y, 0), a, w), "it walked into the tree");
});

test("what cannot be stood on is reached beside it; what cannot be reached is not set out for", () => {
  const a = { x: 0, y: 0 };
  const well = (x: number, y: number, r = 0.35) => Math.hypot(x - 12, y) >= 0.9 + r;
  const to = new Ways({ open: well, road: none }).way(a, { x: 12, y: 0 }).at(-1)!;
  const off = Math.hypot(to.x - 12, to.y);
  assert.ok(off >= 1.25 && off < 2.5, `it stopped ${off.toFixed(2)} m from the well`);
  assert.ok(to.x < 12, "it walked round to the far side");
  const ring = (x: number, y: number) => Math.abs(Math.hypot(x - 40, y) - 10) > 1;
  const t0 = performance.now();
  assert.deepEqual(new Ways({ open: ring, road: none }).way(a, { x: 40, y: 0 }), []);
  assert.ok(performance.now() - t0 < 400, "it looked for a way that is not there for longer than a person would notice");
});

test("what was seen of the ground is remembered until it may have changed", () => {
  let door = false, looked = 0;
  const open = (x: number, y: number) => (looked++, !(x > 4 && x < 6 && (Math.abs(y) > 0.9 || !door)));
  const ways = new Ways({ open: (x, y) => open(x, y) || Math.abs(y) > 20, road: none });
  const a = { x: 0, y: 0 }, b = { x: 10, y: 0 };
  ways.way(a, b);
  const once = looked;
  ways.way(a, b);
  assert.equal(looked, once, "the same ground was looked at twice");
  door = true;
  assert.notDeepEqual(ways.way(a, b), [b]);
  ways.forget();
  assert.deepEqual(ways.way(a, b), [b], "the open door was not seen");
});
