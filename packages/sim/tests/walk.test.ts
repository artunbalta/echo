/**
 * A body stays where a body can be, the same two numbers are the same walk, and nobody walks against a wall for long (C119).
 * The people are invented (stage S0).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { PACKED, SOURCE, T, newTick, unpack } from "@echo/brain";
import { CELLS, DRURNSCREE, inBox, invent, openVillage, recordDay, type Body, type BodyEvent } from "../src/index";

/** What is wrong with where this body is; null when nothing is. A seat may stand against a wall, and a boat on the sea. */
const stands = (b: Body): string | null => {
  const g = b.ground;
  if (b.aboard) return g.height(b.x, b.y) < 0.1 || Math.hypot(b.x - b.aboard.x, b.y - b.aboard.y) < 3 ? null : "in a boat on land";
  if (b.seated) return null;
  return !g.walkable(b.x, b.y) ? "in the sea" : g.boxes.some((q) => inBox(q, b.x, b.y, 0)) ? "in a house" : null;
};

test("however it is pushed, a body is never in a house or in the sea", () => {
  for (const [i, cell] of [DRURNSCREE, CELLS[3], CELLS[8]].entries()) {
    const v = openVillage({ cell, day: 12480, hour: 10, seed: i }), bodies = Array.from({ length: 6 }, (_, k) => v.body({ ref: `body:${k}`, moments: false, ...v.somewhere(`t${k}`) }));
    // run straight at things from every side, with a jump now and then
    const { plan, centre } = v.ground, aims = [...plan.plots.map((p) => ({ x: p.x, y: -p.y })), ...v.things.filter((t) => t.id === "boat"), centre];
    for (let n = 0; n < 2400; n++) {
      bodies.forEach((b, k) => {
        const a = aims[(Math.floor(n / 120) * 5 + k) % aims.length];
        b.want({ x: a.x - b.x, y: a.y - b.y, run: k % 2 === 0, jump: n % 37 === k });
      });
      v.tick();
      for (const b of bodies) assert.equal(stands(b), null, `${cell} ${b.ref} at ${b.x.toFixed(2)}, ${b.y.toFixed(2)}`);
    }
  }
});

test("sixty seconds of standing still are six hundred ticks, and every one of them says so", () => {
  const v = openVillage({ cell: DRURNSCREE, day: 12480, hour: 9, seed: 2 }), b = v.body(), row = newTick();
  let n = 0;
  for (let k = 0; k < 600; k++) {
    v.tick();
    b.sense(row);
    n++;
    assert.ok(row[T.speed] === 0 && row[T.stepF] === 0 && row[T.stepR] === 0 && row[T.inF] === 0);
    assert.ok(Math.abs(row[T.t] - n / 10) < 1e-3 && Math.abs(row[T.stillS] - n / 10) < 0.02);
  }
  assert.equal(n, 600);
  // and half a minute later, with nobody's hand on anything, nobody is there
  for (let k = 0; k < 320; k++) v.tick(), b.sense(row);
  assert.equal(row[T.source], SOURCE.away);
});

test("the same person on the same day is the same record, byte for byte; another day is another one", () => {
  const one = recordDay(7, 1, 2), two = recordDay(7, 1, 2), other = recordDay(7, 2, 2);
  assert.equal(one.bytes.length, 1200 * PACKED);
  assert.deepEqual(one.of, two.of);
  assert.ok(Buffer.from(one.bytes).equals(Buffer.from(two.bytes)));
  assert.notEqual(one.of.cell, other.of.cell);
  assert.ok(!Buffer.from(one.bytes).equals(Buffer.from(other.bytes)));
  const d = new DataView(two.bytes.buffer), row = newTick();
  for (let k = 0; k < 1200; k++) {
    unpack(d, k * PACKED, row);
    assert.ok(Math.abs(row[T.t] - (k + 1) / 10) < 1e-3, `no tick is missing at ${k}`);
    assert.ok(row.every((x) => Number.isFinite(x)));
  }
});

test("invented people get about: in no wall, stuck seldom and not for long, and at a fair speed", () => {
  const days = 12, minutes = 6, long: string[] = [];
  let stuckS = 0, ticks = 0, gone = 0, acts = 0, s = 0;
  for (let seed = 1; seed <= days; seed++) {
    const v = openVillage({ cell: CELLS[(seed * 7) % CELLS.length], day: 12480 + seed * 11, hour: (seed * 5) % 24, seed }), b = v.body(), w = invent(seed).in(b, 1), row = newTick(), drain = b.drain.bind(b);
    let mine: BodyEvent[] = [], far = 0;
    const t0 = performance.now();
    b.drain = () => (mine = drain());
    for (let n = 0; n < minutes * 600; n++, ticks++) {
      const x = b.x, y = b.y;
      v.tick();
      b.sense(row);
      w.tick(row);
      far += Math.hypot(b.x - x, b.y - y);
      assert.equal(stands(b), null, `seed ${seed} at ${b.t} s: ${b.x.toFixed(2)}, ${b.y.toFixed(2)}`);
      for (const e of mine) {
        if (e.kind === "began") acts++;
        if (e.kind !== "stuck") continue;
        stuckS++;
        if (e.s! > 5 && e.s! <= 6) long.push(`seed ${seed} at ${b.t.toFixed(0)} s`);
      }
    }
    if (far > 40 * minutes * 0.5) gone++;
    s += (performance.now() - t0) / 1000;
  }
  assert.ok(long.length <= days / 4, `longer than five seconds: ${long.join(", ")}`);
  assert.ok(stuckS / (ticks / 10) < 0.01, `${stuckS} s of ${ticks / 10} against something`);
  assert.ok(gone >= days * 0.75, `only ${gone} of ${days} went anywhere`);
  assert.ok(acts > days, `${acts} acts`);
  console.log(`# ${(ticks / 10 / s).toFixed(0)} body-seconds a second, one alone in a village: the village, the sense and the walker`);
  // some two to three thousand when the computer has nothing else to do
  assert.ok(ticks / 10 / s > 400);
});
