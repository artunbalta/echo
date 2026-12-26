import { strict as assert } from "node:assert";
import { test } from "node:test";

import { HUMAN, ROOM_VILLAGES, blindPoint, crowdFor, epochFor, humanHonours, readHumanName, roomsOf, seatsOf, type HumanPass, type HumanRow, type HumanTicket } from "../src/index.js";
import { humanSecretsFor, readHumanPass, signHuman, signHumanPass, signNight, verifyHuman } from "../src/standInBrief.js";

const S = "a secret of these tests";
const NOW = 1_800_000_000_000;
const ticket: HumanTicket = { code: "ABCDE", cell: ROOM_VILLAGES[0]!, sub: "player-0001", name: "Ayşe", host: true, seats: 12, pass: "pass-0001", rooms: 1, exp: NOW + 1000 };

test("pointing at anybody at all loses, for any number of players", () => {
  for (let n = 2; n <= HUMAN.most; n++) {
    const crowd = crowdFor(n);
    assert.ok(crowd >= HUMAN.crowdLeast && crowd <= HUMAN.crowdMost);
    assert.ok(blindPoint(n) < -0.1, `${n} players among ${crowd}: ${blindPoint(n).toFixed(2)} a time`);
    // and with a friend out of three gone already it is no better
    assert.ok(blindPoint(n, crowd) >= HUMAN.wrong);
  }
});

test("a round's day begins at the hour it says, on that village day or the one beside it", () => {
  const day = 720_000;
  for (let k = 0; k < 50; k++) {
    const now = NOW + k * 31_337, e = epochFor(5_000, day, now, HUMAN.hour), at = (now - e) / day;
    assert.ok(Math.abs((at - Math.floor(at)) * 24 - HUMAN.hour) < 1e-3);
    assert.ok(Math.abs(Math.floor(at) - Math.floor((now - 5_000) / day)) <= 1);
  }
  // a round is over before it is dark
  assert.ok(HUMAN.hour + (HUMAN.roundS / (day / 1000)) * 24 <= 18);
});

test("a ticket opens what it says, until when it says, and nobody else's does", () => {
  const t = signHuman(ticket, S);
  assert.deepEqual(verifyHuman(t, [S], NOW), ticket);
  assert.deepEqual(verifyHuman(t, ["newer", S], NOW), ticket);
  assert.equal(verifyHuman(t, [S], NOW + 1000), null);
  assert.equal(verifyHuman(t, ["another"], NOW), null);
  assert.equal(verifyHuman(`${t.slice(0, -2)}xx`, [S], NOW), null);
  for (const bad of [{ seats: 99 }, { seats: 1 }, { code: "abcde" }, { cell: "elsewhere" }, { name: "" }, { sub: "x" }, { host: 1 }, { rooms: 0 }, { pass: "no" }]) assert.equal(verifyHuman(signHuman({ ...ticket, ...bad } as HumanTicket, S), [S], NOW), null, JSON.stringify(bad));
  // a night's ticket is not one of these, signed by the same secret or not
  const night = signNight({ night: "n", n: 1, code: "ABCDE", cell: ticket.cell, start: 1, end: NOW + 5, exp: NOW + 5, track: false, iat: 1 }, S);
  assert.equal(verifyHuman(night, [S], NOW), null);
  assert.equal(verifyHuman(signHumanPass({ id: "pass-0001", kind: "team", from: 1, exp: NOW + 5, by: "paid" }, S), [S], NOW), null);
});

test("a pass says what was bought, and what that opens", () => {
  const team: HumanPass = { id: "cs_test_a1b2c3d4", kind: "team", from: NOW, exp: NOW + 5, sub: "sub_12345678", by: "paid" };
  assert.deepEqual(readHumanPass(signHumanPass(team, S), [S]), team);
  assert.equal(readHumanPass(signHumanPass(team, S), ["another"]), null);
  assert.equal(readHumanPass(signHumanPass({ ...team, kind: "forever" as "team" }, S), [S]), null);
  assert.deepEqual([null, { ...team, kind: "evening" as const }, team].map((p) => [seatsOf(p), roomsOf(p)]), [[4, 1], [12, 1], [16, 3]]);
});

test("a name is one short line", () => {
  assert.equal(readHumanName("  Ayşe \n Nur  "), "Ayşe Nur");
  assert.equal(readHumanName("<b>x</b>"), "b x /b");
  assert.equal([...readHumanName("ç".repeat(50))!].length, HUMAN.nameMax);
  for (const none of ["", "   ", "\u200b\u0000", 5, null]) assert.equal(readHumanName(none), null);
});

test("the end is remembered by who was walked past and who saw best, and by nobody where nobody was", () => {
  const row = (name: string, o: Partial<HumanRow>): HumanRow => ({ n: 0, name, points: 0, round: 0, found: 0, wrong: 0, caught: 0, passed: 0, looks: [], ...o });
  assert.deepEqual(humanHonours([row("a", {}), row("b", {})]), { hidden: null, eye: null });
  const h = humanHonours([row("seen", { caught: 3, passed: 9 }), row("ghost", { passed: 4 }), row("lucky", { found: 2, wrong: 9 }), row("sharp", { found: 2, wrong: 0 })]);
  assert.equal(h.hidden?.name, "ghost");
  assert.equal(h.eye?.name, "sharp");
});

test("a game is signed with its own key where it has one, and with the village's where it has not", () => {
  const production = { NODE_ENV: "production" };
  assert.deepEqual(humanSecretsFor(production), []);
  assert.deepEqual(humanSecretsFor({ ...production, ECHO_IDENTITY_SECRET: "v", ECHO_IDENTITY_SECRET_OLD: "o" }), ["v", "o"]);
  assert.deepEqual(humanSecretsFor({ ...production, ECHO_IDENTITY_SECRET: "v", ECHO_IDENTITY_SECRET_OLD: "o", ECHO_HUMAN_SECRET: "g" }), ["g"]);
});
