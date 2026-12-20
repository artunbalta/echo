import test from "node:test";
import assert from "node:assert/strict";
import { DT, HEAD, O, PACKED, SENSE, SIZE, SOURCE, Senser, T, THINGS, TICK, kindNo, newTick, pack, unpack } from "../src/index";

const run = (s: Senser, n: number, each: (i: number) => void, rows: Float32Array[] = []) => {
  for (let i = 0; i < n; i++) {
    each(i);
    s.begin();
    s.see("well", kindNo("well"), 10, 0, NaN, 0, 1.2, 0);
    s.see("villager:1", kindNo("villager"), 0, 5, -Math.PI / 2, 0, 0.5, 2);
    const r = newTick();
    s.end(r);
    rows.push(r);
    s.body.t += DT;
  }
  return rows;
};
const thing = (r: Float32Array, kind: string) => {
  for (let i = 0; i < r[T.n]; i++) if (r[HEAD + i * SIZE] === kindNo(kind)) return r.subarray(HEAD + i * SIZE, HEAD + (i + 1) * SIZE);
  throw new Error("not there");
};

test("standing still for a minute is six hundred ticks, and each of them says how long", () => {
  const s = new Senser(), rows = run(s, 600, () => undefined);
  assert.equal(rows.length, 600);
  assert.ok(Math.abs(rows[599][T.stillS] - 60) < 0.05);
  assert.equal(rows[599][T.goingS], 0);
});

test("after ninety seconds without a hand on anything nobody is there", () => {
  const s = new Senser(), rows = run(s, 1000, () => undefined);
  assert.equal(rows[890][T.source], SOURCE.person);
  assert.equal(rows[905][T.source], SOURCE.away);
  s.body.touched = true;
  assert.equal(run(s, 1, () => undefined)[0][T.source], SOURCE.person);
});

test("everything is told from the body: move the whole world and nothing changes", () => {
  const walk = (ox: number, oy: number, turn: number) => {
    const s = new Senser(), rows: Float32Array[] = [], c = Math.cos(turn), n = Math.sin(turn);
    s.open = () => true;
    const at = (x: number, y: number) => [ox + x * c - y * n, oy + x * n + y * c] as const;
    for (let i = 0; i < 40; i++) {
      const b = s.body;
      [b.x, b.y] = at(i * 0.16, Math.sin(i / 9));
      b.heading = turn + 0.1 * Math.cos(i / 9);
      b.camHeading = turn - 0.2;
      b.speed = 1.6;
      s.begin();
      const [wx, wy] = at(9, 3), [vx, vy] = at(4, -2);
      s.see("well", kindNo("well"), wx, wy, NaN, 0, 1, 0);
      s.see("v", kindNo("villager"), vx, vy, turn + 2, 0.4, 0.5, 3);
      const r = newTick();
      s.end(r);
      rows.push(r);
      b.t += DT;
    }
    return rows;
  };
  const a = walk(0, 0, 0), b = walk(812.25, -377.5, 1.1);
  for (let i = 0; i < a.length; i++)
    for (let k = 0; k < TICK; k++) {
      if (k === T.novelty) continue; // squares of ground lie differently under a turned walk
      assert.ok(Math.abs(a[i][k] - b[i][k]) < 2e-2 || Math.abs(Math.abs(a[i][k] - b[i][k]) - 2 * Math.PI) < 2e-2, `tick ${i} place ${k}: ${a[i][k]} ${b[i][k]}`);
    }
});

test("ahead, right, bearing and the middle of the screen", () => {
  const s = new Senser();
  s.body.zoom = 0;
  const r = run(s, 1, () => undefined)[0];
  const well = thing(r, "well"), man = thing(r, "villager");
  assert.ok(Math.abs(well[O.bearing]) < 1e-6 && Math.abs(well[O.distM] - 10) < 1e-6);
  assert.ok(Math.abs(man[O.bearing] - Math.PI / 2) < 1e-6, "y is south: to the right of a body facing east");
  assert.ok(Math.abs(man[O.faces] - 1) < 1e-6, "he looks north, at us");
  assert.equal(r[T.look], well[O.slot]);
  s.body.t += DT;
  s.body.y = 0.2; // a step to the right
  const q = run(s, 1, () => undefined)[0];
  assert.ok(Math.abs(q[T.stepR] - 0.2) < 1e-6 && Math.abs(q[T.stepF]) < 1e-6);
});

test("what is in reach is never dropped for what is only near", () => {
  const s = new Senser();
  s.begin();
  for (let i = 0; i < 100; i++) s.see("tree" + i, kindNo("broadleaf"), 3 + i * 0.01, 1, NaN, 0, 1, 0);
  s.see("stone", kindNo("boulder"), 4, 4, NaN, 0, 1, 1);
  const r = newTick();
  s.end(r);
  assert.equal(r[T.n], THINGS);
  assert.equal(thing(r, "boulder")[O.verbs], 1);
});

test("packed into 400 bytes and read back, a tick says the same", () => {
  assert.equal(PACKED, 400);
  const s = new Senser(), b = s.body;
  Object.assign(b, { speed: 1.65, heading: 0.4, camHeading: 1.1, pitch: 0.35, zoom: 7.25, inX: 1, run: true, hour: 19.5, weather: 2, edgeM: 120.3, waterM: 14.2, watchers: 5, state: 2, act: 180, actK: 0.5, holding: true, talking: true });
  const rows = run(s, 30, (i) => ((b.x = i * 0.15), (b.heading = 0.4 + i * 0.01), (b.touched = true)));
  const d = new DataView(new ArrayBuffer(PACKED)), back = newTick();
  for (const r of rows) {
    pack(r, d);
    unpack(d, 0, back);
    for (let k = 0; k < TICK; k++) {
      const slack = k >= HEAD ? 0.03 + Math.abs(r[k]) * 0.04 : k === T.edgeM || k === T.waterM || (k >= T.free && k < T.free + 8) ? 0.06 : 0.011;
      assert.ok(Math.abs(r[k] - back[k]) <= slack, `place ${k}: ${r[k]} ${back[k]}`);
    }
    // what was read back packs to the same bytes: the network may be fed from either for ever
    const again = new DataView(new ArrayBuffer(PACKED));
    pack(back, again);
    assert.deepEqual(new Uint8Array(again.buffer), new Uint8Array(d.buffer));
  }
});

test("a no forgets at once", () => {
  const s = new Senser();
  run(s, 20, () => undefined);
  assert.ok(s.slot("well") > 0);
  s.forget();
  assert.equal(s.slot("well"), 0);
  s.body.t = 0;
  assert.equal(run(s, 1, () => undefined)[0][T.stillS], Math.fround(DT));
});

test("a tick costs little: well under a tenth of a millisecond", () => {
  const s = new Senser(), r = newTick();
  s.open = (x, y) => Math.hypot(x - 5, y) > 2;
  const go = (n: number) => {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      s.body.x = Math.sin(i / 50) * 20;
      s.begin();
      for (let k = 0; k < 120; k++) s.see(NAMES[k], (k % 60) + 1, Math.sin(k) * 30, Math.cos(k) * 30, 0, 0, 1, k % 9 ? 0 : 1);
      s.end(r);
      s.body.t += DT;
    }
    return (performance.now() - t0) / n;
  };
  go(2000);
  // the least of five: what another program took meanwhile is not its cost
  const ms = Math.min(...Array.from({ length: 5 }, () => go(800)));
  assert.ok(ms < 0.1, `${ms} ms`);
});
const NAMES = Array.from({ length: 120 }, (_, i) => "thing:" + i);
void SENSE;
