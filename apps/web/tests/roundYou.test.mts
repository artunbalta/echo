/**
 * Nobody walks through the stranger, and nobody leaps round them (C46, roundYou.ts).
 *
 * WRITTEN DOWN BEFORE THE RESULT. Whoever comes past at any distance from the middle, at a walk, with the stranger
 * standing: never nearer than 0.72 m, never faster than twice their own pace, on one side only, back on their way to the
 * centimetre once they are 2.6 m past. And with the stranger walking about among them: never nearer than 0.55 m, and no
 * step longer than the stranger's own plus three metres a second.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { RoundYou, SEEN_M } from "@echo/sim/roundYou";

const HZ = 60;

test("whoever comes at somebody who stands there goes round them, on one side, at a walk", () => {
  for (const mps of [0.7, 1.2, 1.9])
    for (const aside of [-0.7, -0.3, -0.01, 0, 0.004, 0.2, 0.5, 0.79, 1.2])
      for (const heading of [0, 1.1, -2.4]) {
        const r = new RoundYou(), c = Math.cos(heading), s = Math.sin(heading);
        let was: { x: number; y: number } | null = null, nearest = 9, fastest = 0, left = 9, right = -9, off = 0, turned = 0;
        for (let k = 0; k <= (12 / mps) * HZ; k++) {
          const a = -6 + (mps * k) / HZ, w = { x: 3 + a * c - aside * s, y: -2 + a * s + aside * c, heading };
          r.give("a", w, mps, 3, -2, 1 / HZ);
          const d = Math.hypot(w.x - 3, w.y + 2), q = -(w.x - 3) * s + (w.y + 2) * c;
          nearest = Math.min(nearest, d);
          if (was) fastest = Math.max(fastest, Math.hypot(w.x - was.x, w.y - was.y) * HZ);
          if (Math.abs(a) < 1) (left = Math.min(left, q)), (right = Math.max(right, q));
          if (a < -SEEN_M || a > 2.6) off = Math.max(off, Math.abs(q - aside));
          turned = Math.max(turned, Math.abs(w.heading - heading));
          was = w;
        }
        const at = `${mps} m/s, ${aside} m aside, heading ${heading}`;
        assert.ok(nearest >= 0.72, `${at}: ${nearest} m near`);
        assert.ok(fastest <= 2 * mps, `${at}: ${fastest} m/s`);
        assert.ok(left > 0 || right < 0, `${at}: from ${left} to ${right}, on both sides`);
        assert.ok(off < 0.01, `${at}: ${off} m off their way`);
        assert.ok(turned < 0.7 && (Math.abs(aside) >= 0.79 || turned > 0.02), `${at}: turned ${turned}`);
      }
});

test("the stranger may walk and run among them: nobody is walked through and nobody leaps", () => {
  let n = 0;
  for (let way = 0; way < 40; way++) {
    const r = new RoundYou(), all = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, x: Math.sin(i * 7.1 + way) * 5, y: Math.cos(i * 3.3 + way) * 5, h: i * 0.9, mps: i % 3 ? 1.2 : 0 }));
    const was = new Map<string, { x: number; y: number }>(), v = way % 2 ? 1.65 : 3.9;
    let mx = 0, my = 0;
    for (let k = 0; k < 20 * HZ; k++) {
      const a = Math.sin(k / 130 + way) * 3, px = mx, py = my;
      (mx += (Math.cos(a) * v) / HZ), (my += (Math.sin(a) * v) / HZ);
      const mine = Math.hypot(mx - px, my - py);
      for (const p of all) {
        p.h += 0.004;
        p.x += (Math.cos(p.h) * p.mps) / HZ;
        p.y += (Math.sin(p.h) * p.mps) / HZ;
        // they live where the stranger is
        if (Math.hypot(p.x - mx, p.y - my) > 9) (p.x = mx - Math.cos(a + p.h) * 7), (p.y = my - Math.sin(a + p.h) * 7), was.delete(p.id), r.forget(p.id);
        const w = { x: p.x, y: p.y, heading: p.h };
        r.give(p.id, w, p.mps, mx, my, 1 / HZ);
        const d = Math.hypot(w.x - mx, w.y - my), q = was.get(p.id);
        if (d < SEEN_M) n++;
        assert.ok(d >= 0.55, `${way}/${k}: ${d} m`);
        if (q) assert.ok(Math.hypot(w.x - q.x, w.y - q.y) <= mine + 3 / HZ, `${way}/${k}: ${Math.hypot(w.x - q.x, w.y - q.y) * HZ} m/s`);
        was.set(p.id, w);
      }
    }
  }
  assert.ok(n > 2000, `${n} times near`);
});

test("whoever is not near is not touched at all, and neither is whoever is forgotten", () => {
  const r = new RoundYou(), w = { x: 5, y: 0, heading: 1 };
  r.give("a", w, 1.2, 0, 0, 1 / HZ);
  assert.deepEqual(w, { x: 5, y: 0, heading: 1 });
  r.give("a", w, 1.2, Infinity, Infinity, 1 / HZ);
  assert.deepEqual(w, { x: 5, y: 0, heading: 1 });
  const near = { x: 0.5, y: 0, heading: 1 };
  r.give("b", near, 0, 0, 0, 1 / HZ);
  assert.ok(near.x > 0.5);
  r.forget("b");
  const again = { x: 4, y: 0, heading: 1 };
  r.give("b", again, 0, 0, 0, 1 / HZ);
  assert.deepEqual(again, { x: 4, y: 0, heading: 1 });
});

test("a tab nobody looked at, a village nobody was in: whoever was going round somebody then is where their way has them now", () => {
  const r = new RoundYou(), at = (a: number) => ({ x: a, y: 0.1, heading: 0 });
  let w = at(-3);
  for (let a = -3; a < -0.5; a += 0.12) r.give("a", (w = at(a)), 1.2, 0, 0, 0.1);
  assert.ok(w.y > 0.5, `${w.y}: they were going round`);
  r.give("a", (w = at(300)), 1.2, 0, 0, 0.1);
  assert.deepEqual(w, at(300), "and not on their way there through every wall");
});
