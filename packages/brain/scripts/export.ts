/**
 * Records in, numbers for the trainer out (section 9).
 *
 *   node --import tsx scripts/export.ts <folder with index.json and *.bin> <out folder> [--part i/n] [--only train|test] [--keep 0.12] [--thin 1]
 *
 * The moments and what followed them are read with the same code the browser learns with (`Labels`, `History`), so
 * the trainer never has an opinion of its own about what somebody did. Not every tick is written: a moment in which
 * something happened always is, a dull one sometimes, and each row says how many moments it stands for (`w`), so the
 * chances the network learns are the true ones. With more people than there is room for, `--thin 0.5` writes every
 * second one of them all, each standing for twice as many.
 */
import { closeSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync, writeSync } from "node:fs";
import { basename, join } from "node:path";
import { ACTS, ACT_PSI, AHEAD_M, BODY, GOALS, KIND_HASH, KIND_NAME, Labels, NUM, PACKED, PLACE, THINGS, WAITING, newEnc, newTick, rng, fnv, unpack, actNo, groupOf, HEAD, SIZE, O, T, HZ, ARRIVE_S, type Enc, type Truth } from "../src/index";

const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const [from, to] = process.argv.slice(2);
const [part, parts] = arg("part", "0/1").split("/").map(Number), KEEP = Number(arg("keep", "0.12")), THIN = Number(arg("thin", "1")), only = arg("only", "");
const ACTS_MAX = 6;
/**
 * body, place, things, kinds, n | a jump b look curA curB curLook | pairs, things with any, truth, six acts | goal | e×4 | goal bearing, distance | w, person, day
 *
 * An act is written with the thing it can be done at (act + OF * thing): the prompt's thing and somebody within
 * talking distance offer theirs in the same tick, and each act's rate is read from its own thing.
 */
export const OF = 1024;
export const FLOATS = BODY + PLACE + THINGS * NUM;
export const INTS = THINGS + 1 + 7 + 3 + ACTS_MAX + 1 + 4;
export const TAIL = 5;

interface Entry { file: string; seed: number; day: number; split?: string; person?: string }
const index: Entry[] = JSON.parse(readFileSync(join(from, "index.json"), "utf8")).records ?? JSON.parse(readFileSync(join(from, "index.json"), "utf8"));
const have = new Set(readdirSync(from));
const files = index.filter((e) => have.has(basename(e.file)) && (!only || e.split === only)).filter((_, i) => i % parts === part);
mkdirSync(to, { recursive: true });
const F = openSync(join(to, `x-${part}.f16`), "w"), I = openSync(join(to, `y-${part}.i16`), "w"), R = openSync(join(to, `t-${part}.f32`), "w");
// @ts-expect-error Node 24 has it, the type library not yet
const F16 = globalThis.Float16Array as new (n: ArrayBuffer | number) => Float32Array;
let rows = 0, ticks = 0;

for (const e of files) {
  const buf = readFileSync(join(from, basename(e.file))), d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), n = Math.floor(buf.length / PACKED);
  const die = rng(fnv(e.file)), person = e.seed;
  interface Row { enc: Enc; i: Int16Array; t: Float32Array; tick: number; p: number; x: number; y: number; at: number }
  const ring: (Row | null)[] = Array.from({ length: WAITING + 1 }, () => null), goals: (Row | null)[] = Array.from({ length: GOALS }, () => null);
  const kept: Row[] = [];
  const path = new Float32Array(n * 2), come: number[] = [];
  let now = 0;
  const L = 0 + THINGS + 1;
  const labels = new Labels({
    soon: (i, t, m) => { const r = ring[i]; if (!r) return; r.i.set([t.a, t.jump, t.b, t.look, m.curA, m.curB, m.curLook], L); if (t.a !== m.curA) r.p = 1; else if (t.b !== m.curB || t.look !== m.curLook) r.p = Math.max(r.p, 0.4); },
    act: (i, t) => { const r = ring[i]; if (!r) return; r.i[L + 9] = t.act; if (t.act > 0) r.p = 1; else r.p = Math.max(r.p, 0.35); },
    goal: (j, t) => { const r = goals[j]; if (r) (r.i[L + 10 + ACTS_MAX] = t.goal), (r.p = Math.max(r.p, 0.5)); },
    people: (i, t) => { const r = ring[i]; if (r) (t as Truth).e.forEach((v, k) => v >= 0 && ((r.i[L + 11 + ACTS_MAX + k] = v), (r.p = 1))); },
    hold: (i) => { ring[WAITING] = ring[i]; },
    arrived: () => come.push(now),
  });
  const r = newTick(), pose = { x: 0, y: 0, at: 0, cam: 0, pitch: 0 };
  let started = 0;
  for (let k = 0; k < n; k++) {
    unpack(d, k * PACKED, r);
    now = k;
    const { at, goal } = labels.push(r);
    if (labels.hist.count === 1) started = k;
    labels.hist.pose(pose);
    path[k * 2] = pose.x;
    path[k * 2 + 1] = pose.y;
    const row: Row = { enc: newEnc(), i: new Int16Array(INTS).fill(-1), t: new Float32Array(TAIL), tick: k, p: KEEP, x: pose.x, y: pose.y, at: pose.at };
    if (r[T.source] !== 0) { ring[at] = null; if (goal >= 0) goals[goal] = null; continue; }
    labels.hist.encode(r, row.enc);
    for (let t = 0; t < THINGS; t++) row.i[t] = row.enc.kinds[t];
    row.i[THINGS] = row.enc.n;
    let m = 0, at1 = -1, many = 0;
    for (let t = 0; t < row.enc.n; t++) for (let v = 0; v < 8; v++) if ((r[HEAD + t * SIZE + O.verbs] >> v) & 1) { const a = actNo(row.enc.kinds[t], v); if (a && m < ACTS_MAX) (many += t === at1 ? 0 : 1), (at1 = t), (row.i[L + 10 + m++] = a + OF * t); }
    row.i[L + 7] = m;
    row.i[L + 8] = many;
    ring[at] = row;
    if (goal >= 0) goals[goal] = row;
    kept.push(row);
    void started;
  }
  ticks += n;
  // where each moment was headed, with what followed known: the arrival within a minute, and the point of the way there AHEAD_M on
  let c = 0;
  const X: Enc[] = [], out: Row[] = [];
  for (const row of kept) {
    if (row.i[L] < 0 || die() > row.p * THIN) continue;
    while (c < come.length && come[c] <= row.tick) c++;
    const T1 = come[c];
    if (T1 !== undefined && T1 - row.tick <= ARRIVE_S * HZ) {
      const gx = path[T1 * 2] - row.x, gy = path[T1 * 2 + 1] - row.y;
      let ax = gx, ay = gy;
      for (let k = row.tick; k < T1; k++) { const dx = path[k * 2] - row.x, dy = path[k * 2 + 1] - row.y; if (Math.hypot(dx, dy) >= AHEAD_M) { ax = dx; ay = dy; break; } }
      row.t[0] = Math.atan2(Math.sin(Math.atan2(ay, ax) - row.at), Math.cos(Math.atan2(ay, ax) - row.at));
      row.t[1] = Math.hypot(gx, gy);
    } else row.t[1] = -1;
    row.t[2] = 1 / (row.p * THIN);
    row.t[3] = person;
    row.t[4] = e.day;
    out.push(row);
    X.push(row.enc);
  }
  const f = new F16(out.length * FLOATS), i = new Int16Array(out.length * INTS), t = new Float32Array(out.length * TAIL);
  out.forEach((row, q) => {
    f.set(row.enc.body, q * FLOATS);
    f.set(row.enc.place, q * FLOATS + BODY);
    f.set(row.enc.things, q * FLOATS + BODY + PLACE);
    i.set(row.i, q * INTS);
    t.set(row.t, q * TAIL);
  });
  writeSync(F, new Uint8Array(f.buffer)), writeSync(I, new Uint8Array(i.buffer)), writeSync(R, new Uint8Array(t.buffer));
  rows += out.length;
}
closeSync(F), closeSync(I), closeSync(R);
// what the trainer has to know of kinds and acts, so it keeps no list of its own (row 0 of psi is "no act")
if (part === 0) writeFileSync(join(to, "table.json"), JSON.stringify({ group: Array.from({ length: 256 }, (_, k) => groupOf(k)), psi: [...new Array(32).fill(0), ...Array.from(ACT_PSI)], acts: ACTS.length, names: Array.from(KIND_NAME), name: KIND_HASH }));
writeFileSync(join(to, `part-${part}.json`), JSON.stringify({ rows, ticks, files: files.length, floats: FLOATS, ints: INTS, tail: TAIL, body: BODY, place: PLACE, things: THINGS, num: NUM, acts: ACTS_MAX }));
console.log(`part ${part}: ${files.length} records, ${ticks} ticks, ${rows} rows`);
