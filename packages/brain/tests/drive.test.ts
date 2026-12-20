/** From decisions to keys: the driver on a flat field with one wall, and a body that does what it is asked. */
import assert from "node:assert/strict";
import test from "node:test";
import { DT, Driver, HZ, WAYS, kindNo, type Command, type GoalNow, type Hands } from "../src/index";

const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** A wall from (10,-8) to (10,8): the way round it is by one of its ends. */
function field() {
  const b = { x: 0, y: 0, heading: 0, camHeading: 0, wish: { x: 0, y: 0, run: false }, rate: { yaw: 0, pitch: 0 }, begun: [] as [number, number][], well: { x: 20, y: 0, sizeM: 0.8, kind: kindNo("well") } };
  const hands: Hands = {
    get x() { return b.x; }, get y() { return b.y; }, get heading() { return b.heading; }, get camHeading() { return b.camHeading; },
    way: (to) => (b.x < 10 && to.x > 10 ? [{ x: b.x, y: b.y }, { x: 10, y: 9 }, to] : [{ x: b.x, y: b.y }, to]),
    thing: (slot) => (slot === 3 ? b.well : null),
    want: (x, y, run) => void (b.wish = { x, y, run }),
    turn: (yaw, pitch) => void (b.rate = { yaw, pitch }),
    begin: (slot, verb) => (b.begun.push([slot, verb]), slot === 3),
  };
  const step = () => {
    const v = Math.hypot(b.wish.x, b.wish.y);
    b.camHeading = wrap(b.camHeading + b.rate.yaw * DT);
    if (v < 0.1) return;
    b.heading = wrap(b.heading + Math.max(-1.1, Math.min(1.1, wrap(Math.atan2(b.wish.y, b.wish.x) - b.heading))));
    const x = b.x + Math.cos(b.heading) * 1.4 * DT, y = b.y + Math.sin(b.heading) * 1.4 * DT;
    if (Math.abs(x - 10) < 0.2 && Math.abs(y) < 8) return;
    (b.x = x), (b.y = y);
  };
  return { b, hands, step };
}
const still = (): Command => ({ bearing: 0, pace: 0, drew: true, jump: false, yaw: 0, pitch: 0, lookAt: -1, lookSlot: 0, act: null, goal: null, letGo: false, a: 0 });
const slice = (a: number) => (Math.round((a / (2 * Math.PI)) * WAYS) * 2 * Math.PI) / WAYS;

test("headed for the well, it goes round the wall and comes there", () => {
  const { b, hands, step } = field(), d = new Driver(hands), seen: GoalNow[] = [];
  for (let i = 0; i < 60 * HZ && !d.tally.reached; i++) {
    d.tick((g) => {
      seen.push({ ...g });
      const c = still();
      if (!g.has) return { ...c, pace: 1, goal: { thing: 0, slot: 3, bearing: 0, distM: 20 } };
      return { ...c, pace: g.reached ? 0 : 1, bearing: slice(g.bearing), letGo: g.reached };
    });
    step();
  }
  assert.equal(d.tally.reached, 1);
  assert.ok(Math.hypot(b.x - 20, b.y) < 3, `${b.x} ${b.y}`);
  // told to walk towards the corner of the wall, not at the well behind it
  assert.ok(seen[1].bearing > 0.4, `${seen[1].bearing}`);
  assert.ok(seen.every((g, i) => i === 0 || g.distM > 0));
});

test("inside a slice it keeps to its own way: no zigzag between the middles of slices", () => {
  const { b, hands, step } = field(), d = new Driver(hands);
  b.heading = 0.17;
  let first = true;
  for (let i = 0; i < 5 * HZ; i++) {
    d.tick(() => ({ ...still(), pace: 1, bearing: first ? ((first = false), 0) : 0 }));
    step();
  }
  assert.ok(Math.abs(b.heading - 0.17) < 0.02, `${b.heading}`);
});

test("one that goes on goes the way it was going: the same bearing from a body that has turned is not another turn; and a turn of the eye is made once", () => {
  const { b, hands, step } = field(), d = new Driver(hands);
  for (let i = 0; i < 5 * HZ; i++) d.tick(() => ({ ...still(), drew: i === 0, pace: 1, bearing: 1.2, yaw: i ? 0 : 0.8 })), step();
  assert.ok(Math.abs(b.heading - 1.2) < 0.02, `${b.heading}`);
  assert.ok(Math.abs(b.camHeading - 0.8) < 0.02, `${b.camHeading}`);
});

test("standing is standing, an act is asked once, and the eye turns no faster than a hand", () => {
  const { b, hands, step } = field(), d = new Driver(hands);
  d.tick(() => ({ ...still(), act: { thing: 0, verb: 1, kind: kindNo("well"), slot: 3, pair: 0 } }));
  for (let i = 0; i < 4; i++) d.tick(() => assert.fail("asked before half a second was over"));
  step();
  assert.deepEqual(b.begun, [[3, 1]]);
  assert.deepEqual([b.x, b.y, d.tally.began], [0, 0, 1]);
  d.tick(() => ({ ...still(), yaw: 9, pitch: -9 }));
  assert.ok(Math.abs(b.rate.yaw) <= 4 && Math.abs(b.rate.pitch) <= 1.2);
  // to a thing: until it is in the middle
  const e = new Driver(hands);
  b.x = 0; b.y = 0; b.camHeading = -2;
  for (let i = 0; i < 40; i++) e.tick(() => ({ ...still(), lookSlot: 3 })), step();
  assert.ok(Math.abs(b.camHeading) < 0.06, `${b.camHeading}`);
});

test("sent there by its host, it heads there; handed over while it goes, it goes on", () => {
  const { b, hands, step } = field(), d = new Driver(hands);
  d.begin({ x: 0, y: 1, run: false });
  for (let i = 0; i < 10; i++) d.tick(() => null), step();
  assert.ok(b.y > 1 && Math.abs(b.x) < 0.3, `${b.x} ${b.y}`);
  d.head({ thing: -1, slot: 0, bearing: wrap(-b.heading), distM: 5 });
  assert.ok(d.goal && Math.hypot(d.goal.x - b.x - 5, d.goal.y - b.y) < 1e-6);
  const g = d.goalNow();
  assert.ok(g.has && !g.reached && Math.abs(g.distM - 5) < 1e-6);
  d.begin();
  d.tick(() => null);
  assert.deepEqual([b.wish.x, b.wish.y, d.goal], [0, 0, null]);
});
