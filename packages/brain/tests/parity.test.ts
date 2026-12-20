/**
 * The trainer (Python, PyTorch) and the browser (TypeScript, plain loops) must be the same network: on 1000 moments of
 * people it was not trained on, no number may differ by more than 1e-5 (section 9.2). Skipped only where the fixture
 * of another set of weights is named by hand: PARITY=<file> WEIGHTS=<file>.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { A, B, BODY, E, HEAD, Net, NUM, O, PLACE, OUT, Place, SECTORS, SIZE, THINGS, TICK, Ways, Z, actNo, newEnc, newSight } from "../src/index";

const here = import.meta.dirname;
const W = process.env.WEIGHTS ?? join(here, "../weights/v1.json"), P = process.env.PARITY ?? join(here, "fixtures/parity.bin.gz");

test("the trainer and the browser are the same network", { skip: !existsSync(W) || !existsSync(P) }, () => {
  const net = new Net(JSON.parse(readFileSync(W, "utf8"))), raw = gunzipSync(readFileSync(P));
  const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), [n, fl, ints, outs, k] = new Uint32Array(buf.slice(0, 20)), somebody = new Float32Array(buf.slice(20, 20 + 4 * k));
  // @ts-expect-error Node 24 has it, the type library not yet
  const x = new globalThis.Float16Array(buf, 20 + 4 * k, n * fl) as Float32Array;
  let o = 20 + 4 * k + n * fl * 2;
  const y = new Int16Array(buf.slice(o, (o += n * ints * 2))), t = new Float32Array(buf.slice(o, (o += n * 8))), want = new Float64Array(buf.slice(o, o + n * outs * 8));
  const e = newEnc(), s = newSight(), row = new Float32Array(TICK), bend = new Float32Array(A), L = THINGS + 1, ways = Ways.of(net), lean = new Float32Array(OUT);
  // one of the people it learned from, or whoever a network without ways has: nobody
  const place = ways && new Place(ways);
  assert.equal(place?.c.length ?? 0, k);
  place?.c.set(somebody);
  let worst = 0, where = "", pairs = 0;
  const near = (got: number, at: number, name: string) => {
    const d = Math.abs(got - want[at]);
    if (d > worst) (worst = d), (where = name);
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < BODY; j++) e.body[j] = x[i * fl + j];
    for (let j = 0; j < PLACE; j++) e.place[j] = x[i * fl + BODY + j];
    for (let j = 0; j < THINGS * NUM; j++) e.things[j] = x[i * fl + BODY + PLACE + j];
    for (let j = 0; j < THINGS; j++) e.kinds[j] = y[i * ints + j];
    e.n = y[i * ints + THINGS];
    // the acts on offer go in as the bits of the thing that has them (act + 1024 * thing)
    row.fill(0);
    const acts = Array.from({ length: 6 }, (_, k) => y[i * ints + L + 10 + k]).filter((v) => v > 0);
    for (const a of acts) for (let v = 0, thing = a >> 10; v < 8; v++) if (actNo(e.kinds[thing], v) === (a & 1023)) row[HEAD + thing * SIZE + O.verbs] |= 1 << v;
    net.see(e, row, s);
    let c = i * outs;
    for (let j = 0; j < Z; j++) near(s.z[j], c++, "z");
    for (let j = 0; j < A; j++) near(s.a[j], c++, "a");
    near(s.jump, c++, "jump");
    for (let j = 0; j < B; j++) near(s.b[j], c++, "b");
    near(s.look[0], c++, "look none");
    for (let j = 0; j < THINGS; j++, c++) if (j < e.n) near(s.look[1 + j], c, "look");
    for (let j = 0; j < SECTORS; j++) near(s.goal[j], c++, "goal place");
    for (let j = 0; j < THINGS; j++, c++) if (j < e.n) near(s.goal[SECTORS + j], c, "goal");
    for (let j = 0; j < E; j++) near(s.e[j], c++, "e");
    assert.equal(s.pairs, acts.length);
    for (let j = 0; j < 6; j++, c++) if (j < s.pairs) near(s.rate[j], c, "act"), pairs++;
    net.bend(s.z, t[i * 2], t[i * 2 + 1], bend);
    for (let j = 0; j < A; j++) near(bend[j], c++, "bend");
    if (place) place.ask(s.zn), lean.fill(0), place.lean(0, OUT, lean), lean.forEach((v) => near(v, c++, "how somebody leans"));
    assert.equal(c, (i + 1) * outs);
  }
  console.log(`  ${n} moments, ${outs} numbers each, ${pairs} acts weighed; the furthest apart: ${worst.toExponential(2)} (${where})`);
  assert.ok(n === 1000 && pairs > 50);
  assert.ok(worst < 1e-5, `${worst} at ${where}`);
});
