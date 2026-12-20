/**
 * The first night (DECISIONS C131): the ticket in, signed with a word of its own, and a walk kept in sixteen
 * bytes a sample.
 *
 * Run:  node --import tsx --test packages/shared/tests/night.test.ts
 */
import test from "node:test";
import assert from "node:assert/strict";

import { NIGHT, hasMet, nightBody, nightGuestOf, nightPhase, pairKey, readSamples, writeSample, type NightSample, type NightTicket } from "../src/night";
import { signBrief, signHand, signNight, signNightRoom, signReport, verifyBrief, verifyHand, verifyNight, verifyNightRoom, verifyReport } from "../src/standInBrief";
import { ROOM_VILLAGES } from "../src/village";

const NOW = Date.UTC(2026, 11, 20, 20, 55);
const ticket: NightTicket = { night: "n-1", n: 7, code: "ABCDE", cell: ROOM_VILLAGES[0]!, start: NOW + 5 * 60_000, end: NOW + 45 * 60_000, exp: NOW + 45 * 60_000, track: true, iat: NOW };

test("a ticket signed is read back as it was written", () => {
  assert.deepEqual(verifyNight(signNight(ticket, "k1"), ["k1"], NOW), ticket);
  assert.deepEqual(verifyNight(signNight(ticket, "old"), ["new", "old"], NOW), ticket, "an old key during a rotation");
});

test("another key, a changed byte, a ticket past its time, or one for a village with no rooms is nothing", () => {
  const token = signNight(ticket, "k1");
  assert.equal(verifyNight(token, ["k2"], NOW), null);
  assert.equal(verifyNight(token, ["k1"], ticket.exp), null, "at exp it opens nothing");
  const [v, body, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ ...ticket, n: 3 })).toString("base64url");
  assert.equal(verifyNight(`${v}.${forged}.${sig}`, ["k1"], NOW), null, "another guest's number under this signature");
  assert.equal(verifyNight(signNight({ ...ticket, cell: "8400403ffffffff" }, "k1"), ["k1"], NOW), null);
  assert.equal(verifyNight(signNight({ ...ticket, n: NIGHT.guests + 1 }, "k1"), ["k1"], NOW), null);
  assert.equal(verifyNight(signNight({ ...ticket, code: "abcde" }, "k1"), ["k1"], NOW), null, "a code as the page writes it, or none");
  assert.equal(verifyNight(`${v}.${body}`, ["k1"], NOW), null);
  assert.equal(verifyNight(42, ["k1"], NOW), null);
});

test("no other signature passes for a ticket, and a ticket's passes for nothing else", () => {
  const token = signNight(ticket, "k1");
  const sig = token.split(".")[2]!;
  const payload = token.split(".").slice(0, 2).join(".");
  assert.equal(verifyReport(payload, sig, ["k1"]), false);
  assert.equal(verifyHand(payload, sig, ["k1"]), false);
  assert.equal(verifyNightRoom(payload, sig, ["k1"]), false);
  assert.equal(verifyBrief(token.replace(/^night1/, "standin1"), ["k1"], NOW), null);
  // And a room's word is its own.
  const body = JSON.stringify({ kind: "sync", night: "n-1" });
  assert.equal(verifyNightRoom(body, signNightRoom(body, "k1"), ["k1"]), true);
  assert.equal(verifyNightRoom(body, signReport(body, "k1"), ["k1"]), false);
  assert.equal(verifyNightRoom(body, signHand(body, "k1"), ["k1"]), false);
  assert.equal(verifyNightRoom(`${body} `, signNightRoom(body, "k1"), ["k1"]), false);
  assert.ok(signBrief({ sub: "x", exp: NOW + 1, calls: {} }, "k1"));
});

test("a body's handle is its guest's number, and only a number a night has", () => {
  assert.equal(nightBody(0), "g0");
  assert.equal(nightGuestOf("g12"), 12);
  assert.equal(nightGuestOf("g0"), 0);
  for (const bad of ["g13", "g01", "x3", "g", "G3", 3, null]) assert.equal(nightGuestOf(bad), null, String(bad));
  assert.equal(pairKey(9, 2), "2:9");
});

test("where a night is: the door opens ten minutes before, it ends at its end, and the answers show at noon", () => {
  const n = { start: 1_000_000, end: 1_000_000 + NIGHT.minutes * 60_000, reveal: 9_000_000 };
  assert.equal(nightPhase(n, n.start - NIGHT.doorS * 1000 - 1), "before");
  assert.equal(nightPhase(n, n.start - NIGHT.doorS * 1000), "door");
  assert.equal(nightPhase(n, n.start), "on");
  assert.equal(nightPhase(n, n.end), "over");
  assert.equal(nightPhase(n, n.reveal), "shown");
});

test("met: a line passed with T, or a minute close in all", () => {
  assert.equal(hasMet({ s: 59.9, talked: false }), false);
  assert.equal(hasMet({ s: 60, talked: false }), true);
  assert.equal(hasMet({ s: 0, talked: true }), true);
});

test("a walk is kept in sixteen bytes a sample, and read back to the precision it was kept at", () => {
  const samples: NightSample[] = [
    { kind: "pose", t: 0, x: 12.5, y: -3.25, yaw: 1.2, speed: 1.6, activity: "walk" },
    { kind: "pose", t: 100, x: 12.66, y: -3.25, yaw: -3.1, speed: 0, activity: "sit" },
    { kind: "said", t: 150, other: 4, letters: 23 },
    { kind: "heard", t: 2_399_900, other: 254, letters: 0 },
  ];
  const bytes = new Uint8Array(samples.length * NIGHT.sampleBytes);
  const view = new DataView(bytes.buffer);
  samples.forEach((s, i) => writeSample(view, i * NIGHT.sampleBytes, s));
  const back = readSamples(bytes);
  assert.equal(back.length, 4);
  const a = back[0] as Extract<NightSample, { kind: "pose" }>;
  assert.equal(a.t, 0);
  assert.ok(Math.abs(a.x - 12.5) < 1e-4 && Math.abs(a.y + 3.25) < 1e-4);
  assert.ok(Math.abs(a.yaw - 1.2) < 1e-3 && Math.abs(a.speed - 1.6) < 0.026 && a.activity === "walk");
  assert.equal((back[1] as { activity: string }).activity, "sit");
  assert.deepEqual(back[2], { kind: "said", t: 150, other: 4, letters: 23 });
  assert.deepEqual(back[3], { kind: "heard", t: 2_399_900, other: 254, letters: 0 });
  // Twelve people for the whole of a night stay under five megabytes, as the plan asks.
  assert.ok(NIGHT.guests * NIGHT.minutes * 60 * NIGHT.trackHz * NIGHT.sampleBytes < 5 * 1024 * 1024);
});
