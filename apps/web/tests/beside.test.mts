/**
 * The figure beside them (C119, section 10.2): a second body, played by the person's point and held to their side.
 *
 * The village here is the one without a screen (`@echo/sim`), an invented person walks in it as they do in the records,
 * the network is the one the page loads and the figure is the page's own (`beside.ts`, `aside.ts`). What is held is what
 * would be seen at once: that it is beside them, whoever they are; in no wall and in nobody; heading only for what is
 * near them and doing only what an echo may. That it teaches nobody is in `brain.test.mts`, through the worker.
 *
 * Run:  node --import tsx --test apps/web/tests/beside.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { HEAD, Live, O, PACKED, SIZE, SOURCE, T, actNo, fnv, kindNo, newTick, pack, rng, verbIndex, type Command, type Weights } from "@echo/brain";
import { route, verbsOf } from "@echo/planet";
import { SEE, flip, invent, openVillage, wideM, type Body, type Village } from "@echo/sim";

import type { Ground } from "../src/game/world/senseLayer";
import { Aside, NEAR_M, type Question } from "../src/lib/brain/aside";
import { Beside, type Sits, type You } from "../src/lib/brain/beside";
import { MAY } from "../src/lib/brain/play";

const CELL = "84dcee5ffffffff";
const TILE_M = 1.6;
const network = JSON.parse(readFileSync(new URL("../public/brain/v1.json", import.meta.url), "utf8")) as Weights;
const VILLAGER = kindNo("villager"), HOUSE = kindNo("house"), SMALL = [kindNo("hen"), kindNo("bird")];

/** What the page's sense answers about the ground, answered by the village without a screen. */
function groundOf(v: Village): Ground {
  const g = v.ground, sea = { x: 0, y: 0 };
  return {
    cell: v.cell,
    read() {},
    about() {},
    air(to) {
      const b = to.senser.body;
      (b.hour = v.hour), (b.weather = v.weatherNo), (b.watchers = v.watchers(b.x, b.y));
      (to.waterM = g.waterM(b.x, b.y, sea)), (to.waterX = sea.x), (to.waterY = sea.y), (to.edgeM = 999);
    },
    things(to) {
      const { x, y } = to.senser.body, near = (p: { x: number; y: number }) => Math.abs(p.x - x) < SEE.farM && Math.abs(p.y - y) < SEE.farM;
      for (const p of v.villagers) if (p.out && near(p)) to.see(p.ref, VILLAGER, p.x, p.y, p.heading, p.speed, SEE.personM);
      for (const p of v.beasts) if (p.out && near(p)) to.see(p.ref, p.kind, p.x, p.y, NaN, 0, SMALL.includes(p.kind) ? SEE.smallM : SEE.animalM);
      for (const p of v.things) if (near(p)) to.see(p.ref, p.kind, p.x, p.y, NaN, 0, p.kind === HOUSE ? SEE.houseM : wideM(p.sizeM));
      g.around(x, y, SEE.propM, (i) => to.see(g.propRef(i), g.props.kind[i]!, g.props.x[i]!, g.props.y[i]!, NaN, 0, 1));
    },
    open: (x, y, r) => (r === undefined ? v.open(x, y) : g.walkable(x, y) && !g.solid(x, y, r)),
    road: (ax, ay, bx, by) => route(g.nav, { x: ax, y: flip(ay) }, { x: bx, y: flip(by) }).map((p) => ({ x: p.x, y: flip(p.y) })),
  };
}

interface Walked {
  seed: number;
  seconds: number;
  /** How long they are alone first. */
  first?: number;
  /** What they do, in place of an invented person's own ways. */
  person?: (k: number, me: Body, row: Float32Array) => void;
  /** After every tick of the figure: it, them, what it asked, and the pace it was told to begin at. */
  each?: (f: Beside, you: You, asked: Question | null, begins: number | null, ground: Ground) => void;
  /** What the point drew for it, with what it saw and asked when it did. */
  said?: (c: Command, row: Float32Array, asked: Question) => void;
}
/**
 * Somebody in the village, learned from as they go, and after `first` seconds the figure beside them. Nothing here is
 * drawn from the clock: the same seed is the same walk.
 */
function walk(o: Walked) {
  const v = openVillage({ cell: CELL, day: 12500, hour: 11, seed: o.seed }), me = v.body({ ref: "body:me", seed: `s${o.seed}` }), who = invent(o.seed).in(me, 1);
  const live = new Live({ weights: network, rand: rng(1) }), dice = rng(fnv(`beside/${o.seed}`)), row = newTick();
  const mine = new DataView(new ArrayBuffer(PACKED)), its = new DataView(new ArrayBuffer(PACKED)), ground = groundOf(v);
  const answers: (() => void)[] = [];
  let aside: Aside | null = null, f: Beside | null = null, came = 0;
  let asked: Question | null = null, begun: number | null = null;
  for (let k = 0; k < o.seconds * 10; k++) {
    v.tick();
    me.sense(row);
    pack(row, mine);
    live.tick(mine, 0);
    o.person ? o.person(k, me, row) : who.tick(row);
    if (k < (o.first ?? 30) * 10) continue;
    if (!f || f.lost) {
      const a = me.heading + 1.1, at = { x: me.x + Math.cos(a) * 1.48, y: me.y + Math.sin(a) * 1.48, heading: me.heading };
      if (!ground.open(at.x, at.y)) continue;
      came++;
      const now: Beside = (f = new Beside(
        {
          ground,
          tileM: TILE_M,
          seat: () => null,
          tell(r, begins, ask) {
            pack(r, its);
            if (begins !== null) aside = new Aside(live.net, null, begins, dice);
            const c = aside!.tick(its, ask, (zn) => (live.point.ask(zn), live.point.lean()));
            (asked = ask), (begun = begins);
            if (!c) return;
            o.said?.(c, r, ask!);
            // the worker answers between two ticks
            answers.push(() => now.led.hear(c));
          },
        },
        at,
      ));
    }
    answers.pop()?.();
    const you = { x: me.x, y: me.y, eye: me.camHeading };
    f.tick(you);
    o.each?.(f, you, asked, begun, ground);
  }
  return came;
}
const at = (n: number[], p: number) => n.slice().sort((a, b) => a - b)[Math.floor(p * (n.length - 1))]!;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

test("it keeps beside them, whoever they are, in no wall and in nobody's body", () => {
  for (const seed of [7, 9, 21]) {
    const apart: number[] = [];
    let walls = 0, inside = 0, brought = 0, jumps = 0, x = NaN, y = NaN;
    const came = walk({
      seed,
      seconds: 150,
      each(f, you, _asked, _begins, ground) {
        const d = Math.hypot(f.x - you.x, f.y - you.y);
        apart.push(d);
        if (!ground.open(f.x, f.y)) walls++;
        if (d < 0.55) inside++;
        if (f.brought) brought++;
        if (Math.hypot(f.x - x, f.y - y) > 0.7) jumps++;
        (x = f.x), (y = f.y);
      },
    });
    const n = apart.length, said = `${seed}: ${at(apart, 0.5).toFixed(1)} m apart, ${at(apart, 0.95).toFixed(1)} at p95, ${n} ticks, brought ${brought}, came ${came}, in a wall ${walls}, in them ${inside}, jumps ${jumps}`;
    assert.ok(at(apart, 0.5) < 6 && at(apart, 0.95) < 14, said);
    assert.ok(walls < n * 0.01 && inside < n * 0.01, said);
    // the most of it is played and not led, and it is never taken from one place to another in plain sight
    assert.ok(brought < n * 0.5, said);
    assert.ok(!jumps && came === 1, said);
  }
});

test("it heads for what lies near them and nothing else, and begins nothing an echo may not", () => {
  let goals = 0, acts = 0, stood = 0, went = 0;
  const drawn = new Set<string>();
  walk({
    seed: 21,
    seconds: 240,
    said(c, row, asked) {
      c.pace ? went++ : stood++;
      if (c.act) acts++, assert.ok(MAY.includes(actNo(c.act.kind, c.act.verb)), `it began ${c.act.verb} at ${c.act.kind}`);
      if (!c.goal) return;
      goals++;
      const { bearing, distM } = c.goal, { you } = asked, g = c.goal.thing >= 0 ? { b: row[HEAD + c.goal.thing * SIZE + O.bearing]!, m: row[HEAD + c.goal.thing * SIZE + O.distM]! } : { b: bearing, m: distM };
      const off = Math.hypot(Math.cos(g.b) * g.m - Math.cos(you.bearing) * you.distM, Math.sin(g.b) * g.m - Math.sin(you.bearing) * you.distM);
      // a place (not a thing) is a point of the compass and a distance, and lands somewhere about it
      assert.ok(off <= NEAR_M + (c.goal.thing >= 0 ? 1e-3 : 8), `${off.toFixed(1)} m from them`);
      drawn.add(`${c.goal.thing}`);
    },
  });
  // it is drawn and not the likeliest: it goes and stands, and heads for now one thing and now another
  assert.ok(goals > 8 && drawn.size > 3 && stood > 20 && went > 20, `${goals} goals, ${drawn.size} of them apart, stood ${stood}, went ${went}, ${acts} acts`);
});

test("left behind it is brought back at a run, its eye on them, and then goes as they go; none of that is put to the point", () => {
  const brought: { far: number; began: number[]; asked: number; ended: boolean; tail: number[]; ahead: number }[] = [];
  let was = false, ran = 0;
  walk({
    seed: 4,
    seconds: 70,
    first: 10,
    // twelve seconds of standing, six of running, and so on: nobody keeps up with that at a stroll
    person(k, me) {
      const go = k % 180 >= 120, a = Math.floor(k / 180) * 2.4;
      me.want(go ? { x: Math.cos(a), y: Math.sin(a), run: true, jump: false } : { x: 0, y: 0, run: false, jump: false });
    },
    each(f, you, asked, begins) {
      const now = brought.at(-1);
      if (f.brought && !was) brought.push({ far: Math.hypot(f.x - you.x, f.y - you.y), began: [], asked: 0, ended: false, tail: [], ahead: 0 });
      if (f.brought) {
        const b = brought.at(-1)!;
        if (asked) b.asked++;
        if (begins !== null) b.began.push(begins);
        if (f.speed > 3) ran++;
      } else if (was && now) (now.ended = true), now.tail.push(Math.hypot(f.x - you.x, f.y - you.y)), (now.ahead = Math.abs(wrap(Math.atan2(f.y - you.y, f.x - you.x) - you.eye)));
      was = f.brought;
    },
  });
  const ended = brought.filter((b) => b.ended);
  assert.ok(ended.length >= 2 && ran > 20, JSON.stringify(brought));
  for (const b of ended) {
    assert.equal(b.asked, 0, "the point was asked while it was led");
    assert.equal(b.began.length, 1, "told once that it is its own again");
    assert.ok(b.tail[0]! < 5.5, `it was let go ${b.tail[0]!.toFixed(1)} m away`);
  }
  assert.ok(ended.some((b) => b.ahead < 1.6), "never where they would see it");
});

// ── one body on open ground, told what to do by the test ────────────────────────

const ahead = (over: Partial<Command> = {}): Command => ({ bearing: 0, pace: 0, drew: true, jump: false, yaw: 0, pitch: 0, lookAt: -1, lookSlot: 0, act: null, goal: null, letGo: false, a: 0, ...over });
const bench = kindNo("bench");
/** A bench two metres off on an open field, and a seat on it. */
function field(o: { walls?: (x: number, y: number) => boolean; x?: number } = {}) {
  const rows: Float32Array[] = [], seat: Sits = { x: 2, y: 0.4, heading: Math.PI / 2, topM: 5, up: { x: 2, y: 1 } };
  const open = (x: number, y: number) => !o.walls?.(x, y);
  const ground: Ground = { cell: CELL, read() {}, about() {}, air(to) { to.waterM = to.edgeM = 999; }, things: (to) => to.see("bench:1", bench, 2, 0, NaN, 0, 1.5), open, road: () => [] };
  const f = new Beside({ ground, tileM: TILE_M, seat: () => seat, tell: (row) => void rows.push(row.slice()) }, { x: o.x ?? 0, y: 0, heading: 0 });
  const go = (ticks: number, you: You, c?: Command) => { for (let i = 0; i < ticks; i++) (c && f.led.hear(c)), f.tick(you); };
  return { f, rows, go, seat };
}

test("it sits down where there is a place, is seen to sit, and gets up beside it when it goes", () => {
  const { f, rows, go, seat } = field(), you = { x: -2, y: 0, eye: 0 }, sit = verbIndex(bench, "sit");
  go(12, you, ahead({ pace: 1 }));
  assert.ok(f.x > 0.8, "it walks");
  go(6, you, ahead({ act: { thing: 0, verb: sit, kind: bench, slot: f.senser.slot("bench:1"), pair: 0 } }));
  assert.equal(f.does?.verb.id, "sit");
  go(20, you, ahead());
  assert.ok(f.seated);
  assert.deepEqual([f.x, f.y].map((n) => +n.toFixed(3)), [seat.x, seat.y]);
  assert.equal(rows.at(-1)![T.seated], 1);
  assert.equal(rows.at(-1)![T.source], SOURCE.echo);
  go(300, you, ahead());
  assert.ok(f.seated, "it sits for as long as it is let");
  go(8, you, ahead({ pace: 1, bearing: 0 }));
  assert.ok(!f.seated && !f.does && f.y > 0.8, `up at ${f.x.toFixed(2)}, ${f.y.toFixed(2)}`);
});

test("only what is at hand is begun, and only what an echo may", () => {
  const { f, go } = field({ x: -2 }), you = { x: -3, y: 0, eye: 0 }, at = (verb: string) => ahead({ act: { thing: 0, verb: verbIndex(bench, verb), kind: bench, slot: f.senser.slot("bench:1"), pair: 0 } });
  go(8, you, at("sit"));
  assert.equal(f.does, null, "from four metres away");
  for (const v of verbsOf("bench")) {
    const { f: g, go: step } = field(), may = MAY.includes(actNo(bench, verbIndex(bench, v.id)));
    step(12, you, ahead({ pace: 1 }));
    step(7, you, ahead({ act: { thing: 0, verb: verbIndex(bench, v.id), kind: bench, slot: g.senser.slot("bench:1"), pair: 0 } }));
    assert.equal(!!g.does, may, v.id);
  }
});

test("whoever walks into it has the way, and no wall is behind it then", () => {
  const { f, go } = field({ walls: (x) => x > 0.3 });
  for (let k = 0; k < 30; k++) {
    go(1, { x: -1.5 + k * 0.05, y: 0.02, eye: 0 }, ahead());
    assert.ok(f.x <= 0.3 + 1e-6, "into the wall");
  }
  const d = Math.hypot(f.x + 0.05, f.y - 0.02);
  assert.ok(d > 0.55, `${d.toFixed(2)} m from their middle`);
});
