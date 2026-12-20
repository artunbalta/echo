import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AT, CHI, KINDS, Live, Net, OUT, THINGS, chances, describe, gameMoment, guess, kindNo, newGuess, newSight, readMoment, teachChoice } from "../src/index";

const net = new Net(JSON.parse(readFileSync(new URL("../weights/v1.json", import.meta.url), "utf8")));
const read = (text: string) => {
  const m = readMoment(text);
  assert.ok(m, text);
  const sight = newSight(), chi = new Float32Array(THINGS * CHI);
  net.see(m.enc, m.row, sight);
  describe(m.enc, chi);
  return { enc: m.enc, sight, chi };
};
const share = (live: Live, x: ReturnType<typeof read>, within = 0) => {
  const w = live.weigh(x.sight, x.chi);
  return chances(w.rate, w.total, within);
};

test("a game's moment is the village's: read back, it offers exactly the acts the game gave, in that order", () => {
  let n = 0;
  for (const k of KINDS) {
    if (k.group !== 9 || !k.verbs.length) continue;
    for (const verbs of [k.verbs.map((v) => v.id), k.verbs.slice(-1).map((v) => v.id)]) {
      const m = gameMoment(k.kind, verbs, 15), { sight } = read(m.text);
      assert.deepEqual([...sight.pairAct.subarray(0, sight.pairs)], m.acts, k.kind);
      assert.ok(m.acts.every((a) => a > 0) && m.text.length < 600);
      n++;
    }
  }
  assert.ok(n > 80);
  // the same question at the same hour is the same moment
  assert.equal(gameMoment("tide-fisher", ["bet-safe", "bet-long"], 9).text, gameMoment("tide-fisher", ["bet-safe", "bet-long"], 9).text);
  assert.throws(() => gameMoment("no-such-moment", ["x"]));
  assert.throws(() => gameMoment("tide-fisher", ["bet-on-it"]));
  assert.equal(kindNo("tide-fisher") > 0, true);
});

test("the chances add up to one, and nothing comes first where it is an answer", () => {
  const p = chances([0.2, 0.6], 0.8);
  assert.deepEqual(p.map((v) => +v.toFixed(6)), [0.25, 0.75]);
  const q = chances([0.2, 0.6], 0.8, 3);
  assert.equal(q.length, 3);
  assert.ok(Math.abs(q[0] - Math.exp(-2.4)) < 1e-12);
  assert.ok(Math.abs(q.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.deepEqual(chances([0, 0], 0), [0.5, 0.5]);
});

test("under its own chances a game's answer teaches nothing on average: what it is pushed towards is what it said", () => {
  const live = new Live({ weights: net }), x = read(gameMoment("hungry-stranger", ["give-one", "give-two", "give-all"], 12).text);
  live.point.ask(x.sight.zn);
  const g = guess(x.sight, x.chi, live.point.lean(AT.rate, AT.place), newGuess());
  for (const within of [0, 3]) {
    const p = chances(g.rate.subarray(0, x.sight.pairs), g.total, within), sum = new Float64Array(OUT), e = new Float32Array(OUT);
    p.forEach((pa, i) => {
      teachChoice(g, x.sight, within > 0 ? i : i + 1, within, e);
      for (let c = AT.rate; c < AT.place; c++) sum[c] += pa * e[c];
    });
    for (let c = AT.rate; c < AT.place; c++) assert.ok(Math.abs(sum[c]) < 1e-5, `${within} ${c} ${sum[c]}`);
  }
});

test("weighing teaches nothing; a choice moves the acts' part of the point and nothing else", () => {
  const live = new Live({ weights: net, raw: true }), m = gameMoment("tide-fisher", ["bet-safe", "bet-long"], 15), x = read(m.text);
  const at = live.point.hash();
  for (let i = 0; i < 5; i++) live.weigh(x.sight, x.chi);
  assert.equal(live.point.hash(), at);
  live.point.ask(x.sight.zn);
  const before = live.point.lean().slice();
  assert.equal(live.chose(x.enc, x.sight, x.chi, m.acts[1]), true);
  live.point.ask(x.sight.zn);
  const after = live.point.lean();
  let inside = 0;
  for (let c = 0; c < OUT; c++)
    if (c >= AT.rate && c < AT.place) inside = Math.max(inside, Math.abs(after[c] - before[c]));
    else assert.equal(after[c], before[c], `column ${c}`);
  assert.ok(inside > 0.01);
  // a game says nothing of time: no tick was learned from
  assert.equal(live.point.seen, 0);
});

test("what was not on offer, nothing where nothing is no answer, and a point that does not learn: nothing is taught", () => {
  const m = gameMoment("seed-offer", ["now", "plant"], 15), x = read(m.text), other = gameMoment("honey-stall", ["one-jar"]).acts[0];
  const live = new Live({ weights: net }), at = live.point.hash();
  assert.equal(live.chose(x.enc, x.sight, x.chi, other), false);
  assert.equal(live.chose(x.enc, x.sight, x.chi, 0), false);
  assert.equal(live.point.hash(), at);
  const still = new Live({ weights: net, learns: false });
  assert.equal(still.chose(x.enc, x.sight, x.chi, m.acts[0]), false);
  assert.equal(still.point.n, 0);
});

test("somebody who always pumps is soon guessed to pump; somebody who always keeps, to keep; the same choices make the same point", () => {
  const m = gameMoment("tide-fisher", ["bet-safe", "bet-long"], 15), x = read(m.text);
  const pumps = new Live({ weights: net }), again = new Live({ weights: net });
  const first = share(pumps, x);
  for (let i = 0; i < 12; i++) pumps.chose(x.enc, x.sight, x.chi, m.acts[1]), again.chose(x.enc, x.sight, x.chi, m.acts[1]);
  assert.ok(share(pumps, x)[1] > Math.max(0.8, first[1] + 0.25), String(share(pumps, x)));
  assert.equal(pumps.point.hash(), again.point.hash());

  const pot = gameMoment("imece-wall", ["lend-hand"], 15), y = read(pot.text), keeps = new Live({ weights: net }), gives = new Live({ weights: net });
  for (let i = 0; i < 8; i++) keeps.chose(y.enc, y.sight, y.chi, 0, 3), gives.chose(y.enc, y.sight, y.chi, pot.acts[0], 3);
  assert.ok(share(keeps, y, 3)[0] > share(new Live({ weights: net }), y, 3)[0]);
  assert.ok(share(gives, y, 3)[1] > 0.8, String(share(gives, y, 3)));
});
