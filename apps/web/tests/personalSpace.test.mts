/**
 * Nobody walks through anybody else (DECISIONS C132): the room kept around each body by `personalSpace.ts`.
 *
 * Run:  node --import tsx --test apps/web/tests/personalSpace.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";

import { BODY_M, GAP_M, GROUP_GAP_M, OUT_MPS, PersonalSpace, STRANGER_M } from "../src/game/world/personalSpace";

const DT = 1 / 60;
const ROOM = BODY_M * 2 + GAP_M;

/** Walk `who` along their own ways for `seconds`; returns each frame's drawn positions. */
function run(space: PersonalSpace, who: { id: string; at: (t: number) => { x: number; y: number }; heading: number; moving?: boolean; fixed?: boolean; group?: string }[], seconds: number, stranger?: { x: number; y: number }) {
  const frames: { x: number; y: number }[][] = [];
  const out = { x: 0, y: 0 };
  for (let k = 0; k <= seconds / DT; k++) {
    const t = k * DT;
    if (stranger) space.stranger(stranger.x, stranger.y, t);
    const drawn: { x: number; y: number }[] = [];
    for (const w of who) {
      const p = w.at(t);
      space.keep(w.id, p.x, p.y, BODY_M, w.heading, w.moving ?? true, w.fixed ?? false, DT, t, out, w.group);
      space.put(w.id, out.x, out.y, BODY_M, w.heading, w.moving ?? true, w.fixed ?? false, t, w.group);
      drawn.push({ ...out });
    }
    frames.push(drawn);
  }
  return frames;
}
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

test("C132: two sent down one way together walk side by side, not inside each other", () => {
  const way = (t: number) => ({ x: -4 + 1.2 * t, y: 0 });
  const frames = run(new PersonalSpace(), [{ id: "a", at: way, heading: 0 }, { id: "b", at: way, heading: 0 }], 6);
  const [a, b] = frames.at(-1)!;
  assert.ok(gap(a!, b!) >= ROOM - 0.02, `${gap(a!, b!).toFixed(2)} m apart at the end`);
  assert.ok(Math.abs(a!.x - b!.x) < 0.1, "one is not left behind: they walk abreast");
  // Apart within the first second, and never again inside each other.
  for (const [i, [p, q]] of frames.entries()) if (i > 60) assert.ok(gap(p!, q!) > ROOM - 0.05, `inside each other at frame ${i}`);
  // Without the room kept, they would be one body.
  assert.equal(gap(way(6), way(6)), 0);
});

test("C132: two who meet head on each keep to their right in good time", () => {
  const frames = run(new PersonalSpace(), [
    { id: "east", at: (t) => ({ x: -5 + 1.2 * t, y: 0 }), heading: 0 },
    { id: "west", at: (t) => ({ x: 5 - 1.2 * t, y: 0 }), heading: Math.PI },
  ], 9);
  let least = Infinity;
  for (const [p, q] of frames) least = Math.min(least, gap(p!, q!));
  assert.ok(least >= ROOM - 0.05, `they came within ${least.toFixed(2)} m`);
  const mid = frames[Math.round(4.17 / DT)]!;
  assert.ok(mid[0]!.y < 0 && mid[1]!.y > 0, "each passes on their own right");
  // Past each other, both are back on their own way, near enough.
  const end = frames.at(-1)!;
  assert.ok(Math.abs(end[0]!.y) < 0.05 && Math.abs(end[1]!.y) < 0.05, `still ${end[0]!.y.toFixed(2)} and ${end[1]!.y.toFixed(2)} off their way`);
});

test("C132: a walker goes round somebody sitting, who is not moved", () => {
  const frames = run(new PersonalSpace(), [
    { id: "sitter", at: () => ({ x: 0, y: 0.1 }), heading: Math.PI / 2, moving: false, fixed: true },
    { id: "walker", at: (t) => ({ x: -4 + 1.2 * t, y: 0 }), heading: 0 },
  ], 7);
  for (const [s, w] of frames) {
    assert.equal(s!.x, 0);
    assert.equal(s!.y, 0.1);
    assert.ok(gap(s!, w!) >= ROOM - 0.03, `the walker came within ${gap(s!, w!).toFixed(2)} m of the sitter`);
  }
});

test("C132: nobody is ever inside the stranger, though the people of a moment may walk up to them", () => {
  const frames = run(new PersonalSpace(), [{ id: "passer", at: (t) => ({ x: -3 + 1.3 * t, y: 0.05 }), heading: 0, group: "moment:1" }], 5, { x: 0, y: 0 });
  let least = Infinity;
  for (const [p] of frames) least = Math.min(least, gap(p!, { x: 0, y: 0 }));
  assert.ok(least >= BODY_M + STRANGER_M + GROUP_GAP_M - 0.02, `inside the stranger: ${least.toFixed(2)} m`);
  // Not stepped aside in advance: a metre before, still on their own way.
  const before = frames[Math.round((2 - 1) / 1.3 / DT)]![0]!;
  assert.ok(Math.abs(before.y - 0.05) < 0.01, "the passer stepped aside before reaching the stranger");
});

test("C132: two the day puts on one spot both give way, and a moment's own people stand closer", () => {
  const still = { at: () => ({ x: 1, y: 1 }), heading: 0, moving: false };
  const [a, b] = run(new PersonalSpace(), [{ id: "p", ...still }, { id: "q", ...still }], 1).at(-1)!;
  assert.ok(gap(a!, b!) >= ROOM - 0.02);
  for (const p of [a!, b!]) assert.ok(gap(p, { x: 1, y: 1 }) > ROOM * 0.2, `one of them did not give way: ${gap(p, { x: 1, y: 1 }).toFixed(2)} m`);
  const [c, d] = run(new PersonalSpace(), [{ id: "p", ...still, group: "g" }, { id: "q", ...still, group: "g" }], 1).at(-1)!;
  assert.ok(gap(c!, d!) < ROOM - 0.05 && gap(c!, d!) >= BODY_M * 2 + GROUP_GAP_M - 0.02);
});

test("C132: two who find themselves inside each other part at a quick shuffle, never in a leap", () => {
  // the second comes into sight on the very spot where the first stands
  const space = new PersonalSpace(), out = { x: 0, y: 0 }, DT10 = 0.1;
  const at = { p: { x: 2, y: 2 }, q: { x: 2, y: 2 } }, was = new Map<string, { x: number; y: number }>();
  let most = 0, apartAt = -1;
  for (let k = 0; k < 20; k++) {
    const t = k * DT10;
    for (const id of k < 3 ? (["p"] as const) : (["p", "q"] as const)) {
      space.keep(id, at[id].x, at[id].y, BODY_M, 0, false, false, DT10, t, out);
      space.put(id, out.x, out.y, BODY_M, 0, false, false, t);
      const before = was.get(id);
      if (before) most = Math.max(most, gap(before, out));
      was.set(id, { ...out });
    }
    if (k >= 3 && apartAt < 0 && gap(was.get("p")!, was.get("q")!) >= ROOM - 0.02) apartAt = t;
  }
  // a leap is more than a brisk 2.6 m/s: out at once, it was 0.31 m in one tenth of a second
  assert.ok(most <= 0.26 && OUT_MPS * DT10 <= 0.26, `one of them moved ${most.toFixed(2)} m in a tenth of a second`);
  assert.ok(apartAt > 0 && apartAt - 0.3 <= 0.5, `apart only at ${apartAt.toFixed(1)} s`);
});

test("C132: the stranger who runs up to somebody standing is never inside them: out of the stranger's way they go at once", () => {
  // the stranger runs at five metres a second and stops where the other's day has them standing
  const space = new PersonalSpace(), out = { x: 0, y: 0 };
  let least = Infinity;
  for (let k = 0; k <= 90; k++) {
    const t = k * DT, sx = Math.min(0, -2 + 5 * t);
    space.stranger(sx, 0.02, t);
    space.keep("stander", 0, 0, BODY_M, Math.PI / 2, false, false, DT, t, out);
    space.put("stander", out.x, out.y, BODY_M, Math.PI / 2, false, false, t);
    least = Math.min(least, gap(out, { x: sx, y: 0.02 }));
  }
  assert.ok(least >= BODY_M + STRANGER_M + GROUP_GAP_M - 1e-9, `the stranger was ${least.toFixed(2)} m from somebody's middle`);
});
