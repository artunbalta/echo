/**
 * A walk drawn again from its record is the walk that was walked (C117, `lib/brain/replay.ts`), and saved as a file it is
 * one day of it and nothing else (`lib/brain/save.ts`).
 *
 * The record says no places: only how far, which way and how much turned, ten times a second, in four hundred bytes
 * each. What is held here is that this is enough. A made-up body goes about for ten minutes, the real sense writes it
 * down and packs it, and the path, the stops, the looks and the place of a well are read back out of the bytes.
 *
 * Run:  node --import tsx --test apps/web/tests/brainReplay.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";

import { DT, PACKED, SOURCE, Senser, TICK, kindNo, openWalk, pack } from "@echo/brain";
import type { Written } from "@echo/shared";

import { things, tickAt, walkOf } from "../src/lib/brain/replay";
import { dayFile, daysOf } from "../src/lib/brain/save";
import type { KeptEvents, KeptMinute, KeptSession } from "../src/lib/brain/store";

/** Ten minutes of somebody, as the device keeps them, and where they really were. */
function played(ticks: number, each: (i: number, s: Senser) => void) {
  const s = new Senser(), r = new Float32Array(TICK), minutes: { n: number; data: ArrayBuffer }[] = [];
  const true_: { x: number; y: number; h: number }[] = [];
  s.open = () => true;
  for (let i = 0; i < ticks; i++) {
    each(i, s);
    s.begin();
    s.see("well", kindNo("well"), 14, -6, NaN, 0, 1.2, 0);
    s.see("v", kindNo("villager"), -9, 11, 0, 0, 0.5, 2);
    s.end(r);
    if (i % 600 === 0) minutes.push({ n: 0, data: new ArrayBuffer(600 * PACKED) });
    const m = minutes.at(-1)!;
    pack(r, new DataView(m.data), m.n++ * PACKED);
    true_.push({ x: s.body.x, y: s.body.y, h: s.body.heading });
    s.body.t += DT;
  }
  return { minutes, true_ };
}

test("ten minutes of walking about come out of the bytes within a hand's breadth of where they were walked", () => {
  let seed = 11;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let way = 0.7, speed = 1.6, until = 0;
  const { minutes, true_ } = played(6000, (i, s) => {
    const b = s.body;
    if (i >= until) (until = i + 20 + Math.floor(rand() * 60)), (way += (rand() - 0.5) * 3), (speed = rand() < 0.2 ? 0 : 1 + rand() * 2);
    b.speed = speed;
    b.heading += Math.atan2(Math.sin(way - b.heading), Math.cos(way - b.heading)) * 0.3;
    b.x += Math.cos(way) * speed * DT;
    b.y += Math.sin(way) * speed * DT;
    b.camHeading = b.heading + 0.4 * Math.sin(i / 40);
    b.touched = true;
  });
  const w = walkOf(minutes);
  assert.equal(w.n, 6000);
  assert.equal(w.holes.length, 0);
  assert.deepEqual(w.by, [6000, 0, 0]);
  // the truth, moved to where the record begins and turned so that the first way faced is up
  const o = true_[0]!, turn = -Math.PI / 2 - o.h, c = Math.cos(turn), q = Math.sin(turn);
  let worst = 0, far = 0, walked = 0;
  true_.forEach((p, i) => {
    const dx = p.x - o.x, dy = p.y - o.y, x = dx * c - dy * q, y = dx * q + dy * c;
    worst = Math.max(worst, Math.hypot(w.x[i]! - x, w.y[i]! - y));
    far = Math.max(far, Math.hypot(dx, dy));
    if (i) walked += Math.hypot(p.x - true_[i - 1]!.x, p.y - true_[i - 1]!.y);
  });
  assert.ok(far > 40, "a walk that goes nowhere tests nothing");
  assert.ok(worst < 0.1, `the path is ${worst.toFixed(3)} m off after ${walked.toFixed(0)} m`);
  assert.ok(Math.abs(w.walkedM - walked) < walked * 0.002);
  // the well has not moved, wherever it was seen from: as near as the bytes can say which way it was
  const o2 = { x: 14 - o.x, y: -6 - o.y }, well = { x: o2.x * c - o2.y * q, y: o2.x * q + o2.y * c };
  let seen = 0;
  for (let i = 0; i < w.n; i += 50) {
    const t = things(w, i).find((k) => k.kind === kindNo("well"));
    if (!t) continue;
    seen++;
    const off = Math.hypot(t.x - well.x, t.y - well.y);
    assert.ok(off < 0.12 + 0.015 * t.distM, `from ${t.distM.toFixed(1)} m the well was drawn ${off.toFixed(2)} m from where it is`);
  }
  assert.ok(seen > 20, `seen ${seen} times`);
});

test("a stop is as long as it was, and a look is at what was looked at", () => {
  // five seconds towards the well, eight seconds standing before it, then on
  const { minutes } = played(300, (i, s) => {
    const b = s.body, to = Math.atan2(-6 - b.y, 14 - b.x);
    const going = i < 50 || i >= 130;
    b.speed = going ? 1.6 : 0;
    b.heading = i < 130 ? to : 2;
    b.camHeading = b.heading;
    if (going) (b.x += Math.cos(b.heading) * 0.16), (b.y += Math.sin(b.heading) * 0.16);
  });
  const w = walkOf(minutes);
  assert.equal(w.stops.length, 1);
  assert.ok(Math.abs(w.stops[0]!.s - 7.9) < 0.15, `${w.stops[0]!.s} s`);
  assert.ok(Math.abs(w.stoodS - 8) < 0.15);
  const well = w.looks.find((l) => l.kind === kindNo("well"))!;
  assert.ok(well && well.s > 12.5 && well.s < 13.5, `looked for ${well?.s} s`);
  // straight ahead of where they began, which is up
  assert.ok(Math.abs(well.x) < 0.2 && well.y < -14, `${well.x.toFixed(2)}, ${well.y.toFixed(2)}`);
  assert.equal(things(w, 100).find((t) => t.looked)?.kind, kindNo("well"));
});

test("a hole is a hole, the echo's part is the echo's, and an empty record is an empty walk", () => {
  const { minutes } = played(400, (i, s) => {
    const b = s.body;
    if (i === 200) b.t += 42;
    b.source = i >= 300 ? SOURCE.echo : SOURCE.person;
    b.speed = 1.6;
    b.x += 0.16;
    // a key now and then, or nobody is there
    b.touched = true;
  });
  const w = walkOf(minutes);
  assert.deepEqual(w.holes, [200]);
  assert.deepEqual(w.by, [300, 100, 0]);
  assert.equal(tickAt(w, 19.95), 199);
  assert.equal(tickAt(w, 40), 199, "in a hole it is the last thing seen");
  assert.equal(tickAt(w, 1e9), 399);
  const none = walkOf([]);
  assert.deepEqual([none.n, none.walkedM, none.stops.length, none.looks.length], [0, 0, 0, 0]);
});

/** A sitting that began then and lasted so many minutes, where they live. */
const sitting = (id: number, at: Date, minutes: number): KeptSession => ({ id, at: +at, cell: "84dcee5ffffffff", ticks: minutes * 600, until: +at + minutes * 60_000, net: "v1" });

test("a day is a person's: an evening that goes past midnight is one, and the next morning is another", () => {
  const on = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
  // in no order: a store gives them back by their own number
  const days = daysOf([sitting(5, on(21, 9), 12), sitting(1, on(20, 9), 20), sitting(3, on(20, 23, 30), 40), sitting(4, on(21, 0, 30), 10), sitting(2, on(20, 18), 5), sitting(6, on(24, 9), 7)]);
  assert.deepEqual(days.map((d) => [d.date, d.sessions.map((s) => s.id), d.ticks / 600]), [
    ["2026-12-20", [1, 2, 3, 4], 75],
    ["2026-12-21", [5], 12],
    ["2026-12-24", [6], 7],
  ]);
  assert.deepEqual(daysOf([]), []);
});

test("a day saved as a file is that day's ticks and when they began, and not where it was", async () => {
  const { minutes } = played(1500, (i, s) => {
    const b = s.body;
    b.speed = i % 200 < 120 ? 1.5 : 0;
    b.x += b.speed * DT * Math.cos(i / 300);
    b.y += b.speed * DT * Math.sin(i / 300);
    b.touched = true;
  });
  const first = sitting(1, new Date(2026, 11, 20, 20), 3), next = sitting(2, new Date(2026, 11, 21, 8), 3);
  const kept = new Map<number, KeptMinute[]>([first, next].map((s) => [s.id, minutes.map((m, k) => ({ session: s.id, minute: k, n: m.n, data: m.data.slice(0, m.n * PACKED) }))]));
  // the ring has let the second sitting's first minute go
  kept.set(2, kept.get(2)!.slice(1));
  const store = { minutes: async (id: number) => kept.get(id) ?? [], events: async () => [] };
  const [one, two] = daysOf([next, first]);
  const file = await dayFile(store, one!, +new Date(2026, 11, 22, 12)), { about, parts } = openWalk(file);
  assert.deepEqual([about.saved, about.sessions.length, about.sessions[0]!.began, about.sessions[0]!.ticks], ["2026-12-22", 1, new Date(first.at).toISOString(), 1500]);
  assert.deepEqual(Object.keys(about).sort(), ["forenod", "saved", "sessions", "v"]);
  assert.deepEqual(Object.keys(about.sessions[0]!).sort(), ["began", "hour", "ticks"]);
  assert.ok(!Buffer.from(file).includes(first.cell), "the village is in the file");
  // the same walk comes out of it
  const was = walkOf(minutes), p = parts[0]!, is = walkOf([{ n: p.byteLength / PACKED, data: p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength) as ArrayBuffer }]);
  assert.deepEqual([is.n, is.walkedM, is.x.at(-1), is.y.at(-1)], [was.n, was.walkedM, was.x.at(-1), was.y.at(-1)]);
  // the other day is the other sitting alone, and it begins where what is left of it does
  const other = openWalk(await dayFile(store, two!)).about.sessions;
  assert.deepEqual(other.map((s) => [s.began, s.ticks]), [[new Date(next.at + 60_000).toISOString(), 900]]);
});

test("how lines were written is in the file only where they let it be learned, from when what is left of the sitting begins", async () => {
  const { minutes } = played(1300, (_, s) => void (s.body.touched = true));
  const one = sitting(1, new Date(2026, 11, 20, 20), 3), at = (t: number, what: "wrote" | "line", pen?: Written) => ({ t, what, slot: 1, kind: 3, verb: -1, n: 4, echo: false, ...(pen ? { pen } : {}) });
  const events = [{ session: 1, minute: 0, list: [at(20, "line"), at(31, "wrote", [1, 2, 0, 12, 1])] }, { session: 1, minute: 1, list: [at(92.04, "wrote", [3, 4.1, 4, 15, 3])] }];
  const file = async (from: number, list: KeptEvents[]) => openWalk(await dayFile({ minutes: async () => minutes.map((m, k) => ({ session: 1, minute: k, n: m.n, data: m.data.slice(0, m.n * PACKED) })).slice(from), events: async () => list }, daysOf([one])[0]!)).about.sessions[0]!;
  assert.deepEqual((await file(0, events)).wrote, [[31, 1, 2, 0, 12, 1], [92, 3, 4.1, 4, 15, 3]]);
  assert.deepEqual((await file(1, events)).wrote, [[32, 3, 4.1, 4, 15, 3]]);
  assert.deepEqual(Object.keys(await file(0, [{ ...events[0]!, list: [at(20, "line")] }])).sort(), ["began", "hour", "ticks"]);
});
