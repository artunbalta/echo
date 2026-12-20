/** What an echo that keeps its person's place needs of the brain (C119): a moment that can be sent back, "that is not me" about where it went, how near it goes to people, and a copy that can be forgotten. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { CHI, Copy, E_AT, E_N, G, HEAD, History, Live, Net, O, OUT, Player, RANK_MOST, SECTORS, SIZE, T, THINGS, apartOf, compile, describe as tell, groupOf, guess, momentText, newEnc, newGuess, newSight, noGoal, readMoment, rng, type Enc, type Sight } from "../src/index";
import { somebody } from "./helpers";

const net = new Net(JSON.parse(readFileSync(join(import.meta.dirname, "../weights/v0.json"), "utf8")));
interface Seen {
  row: Float32Array;
  enc: Enc;
  sight: Sight;
  chi: Float32Array;
}
function moments(seed: number, ticks: number, step: number): Seen[] {
  const out: Seen[] = [], h = new History();
  let i = 0;
  for (const r of somebody(seed, ticks)) {
    h.push(r);
    if (i++ % step) continue;
    const enc = newEnc(), sight = newSight(), chi = new Float32Array(THINGS * CHI);
    h.encode(r, enc), net.see(enc, r, sight), tell(enc, chi);
    out.push({ row: r.slice(), enc, sight, chi });
  }
  return out;
}

test("a moment sent back is the moment it was: the network says the same of it", () => {
  let longest = 0;
  for (const m of moments(3, 1500, 30)) {
    const text = momentText(m.enc, m.row), back = readMoment(text)!, s = newSight();
    longest = Math.max(longest, text.length);
    assert.ok(back);
    net.see(back.enc, back.row, s);
    assert.equal(s.pairs, m.sight.pairs, "the same acts on offer");
    assert.deepEqual([...s.pairAct.subarray(0, s.pairs)], [...m.sight.pairAct.subarray(0, s.pairs)]);
    const chi = new Float32Array(THINGS * CHI), p = newGuess(), q = newGuess();
    tell(back.enc, chi);
    guess(m.sight, m.chi, null, p), guess(s, chi, null, q);
    p.a.forEach((v, i) => assert.ok(Math.abs(v - q.a[i]) < 2e-3, `${v} ${q.a[i]}`));
    p.goal.forEach((v, i) => assert.ok(Math.abs(v - q.goal[i]) < 2e-3, `${v} ${q.goal[i]}`));
  }
  assert.ok(longest < 1600, `${longest} characters`);
  for (const junk of ["", "1", "1..", "2..AAAA", "1.zzzzz.AAAA", "1.1.AAAA", `1.${"1-".repeat(30)}1.AAAA`, "1.1.AAAA.x", "1.1.%%%"]) assert.equal(readMoment(junk), null, junk);
});

test("\"that is not me\" about where it went makes that less likely there, and leaves the rest of the person alone", () => {
  const live = new Live({ weights: net });
  for (const r of somebody(8, 1200)) live.step(r);
  const { sight, chi } = live.now, at = () => (live.point.ask(sight.zn), guess(sight, chi, live.point.lean(), newGuess()));
  const before = at(), goal = [...before.goal.subarray(0, SECTORS + sight.n)].reduce((b, v, i, l) => (v > l[b] ? i : b), 0), was = before.goal[goal], a = before.a.slice(), rate = before.rate.slice();
  live.notMe(sight, chi, { goal });
  const after = at();
  assert.ok(after.goal[goal] < was, `${was} ${after.goal[goal]}`);
  after.a.forEach((v, i) => assert.ok(Math.abs(v - a[i]) < 1e-6, "how they walk is as it was"));
  after.rate.forEach((v, i) => assert.ok(Math.abs(v - rate[i]) < 1e-6, "and what they do"));
  const seen = live.point.seen;
  live.notMe(sight, chi, { goal: 999 });
  assert.equal(live.point.seen, seen);
  assert.equal(at().goal[goal], after.goal[goal], "a place that was not there teaches nothing");
});

test("headed for somebody, it goes as near as this person does to those they speak with", () => {
  const all = moments(5, 6000, 20).filter((m) => m.row[T.talking] === 0);
  const near: number[] = [], leaning = new Float32Array(OUT), far = new Float32Array(OUT), from = OUT - (E_N[0] + E_N[1] + E_N[2] + E_N[3]);
  // two people: one who stands close, one who keeps their distance
  for (let c = 0; c < E_N[0]; c++) (leaning[from + E_AT[0] + c] = c < 2 ? 8 : -8), (far[from + E_AT[0] + c] = c > 5 ? 8 : -8);
  for (const [lean, want] of [[leaning, (c: number) => c < 2], [far, (c: number) => c > 5]] as const) {
    const p = new Player(net, rng(4));
    let who = 0, thing = 0;
    for (let n = 0; n < 12; n++)
      for (const m of all) {
        p.begin();
        const c = p.decide(m.row, m.sight, m.chi, lean, noGoal());
        if (!c.goal) continue;
        assert.ok(c.goal.pick! > 0 && c.goal.pick! < SECTORS + m.sight.n);
        const g = c.goal.thing < 0 ? -1 : groupOf(m.row[HEAD + c.goal.thing * SIZE + O.kind]);
        if (g !== G.villager && g !== G.person) thing++, assert.equal(c.goal.nearM, undefined);
        else who++, assert.ok(want(apartOf(c.goal.nearM!)), `${c.goal.nearM}`), near.push(c.goal.nearM!);
      }
    assert.ok(who > 10 && thing > 10, `${who} ${thing}`);
  }
  assert.ok(near.every((m) => m >= 0.6 && m <= 4.5));
});

test("where it may head is kept to, by the same odds among what is left; with everything open nothing is changed", () => {
  const all = moments(5, 900, 10), p = new Player(net, rng(2)), free = new Player(net, rng(2)), open = new Player(net, rng(2));
  let one = 0, none = 0;
  for (const m of all) {
    const n = SECTORS + m.sight.n;
    assert.deepEqual(open.decide(m.row, m.sight, m.chi, null, noGoal(), () => true, () => true), free.decide(m.row, m.sight, m.chi, null, noGoal()));
    for (let k = 0; k < 4; k++) {
      const only = SECTORS + (k % Math.max(1, m.sight.n));
      p.begin(1);
      const c = p.decide(m.row, m.sight, m.chi, null, noGoal(), () => true, (a) => a === only && only < n);
      if (c.goal) assert.equal(c.goal.pick, only), one++;
      p.begin(1);
      const d = p.decide(m.row, m.sight, m.chi, null, noGoal(), () => true, () => false);
      assert.equal(d.goal, null, "nothing is open and it set out");
      none++;
    }
  }
  assert.ok(one > 20 && none > 20, `${one} ${none}`);
});

test("handed over while it walks, it walks on until it is asked again", () => {
  const m = moments(5, 100, 50)[1], p = new Player(net, rng(9));
  const paces = [0, 1, 2].map((pace) => {
    let same = 0;
    for (let i = 0; i < 200; i++) {
      p.begin(pace);
      const c = p.decide(m.row, m.sight, m.chi, null, noGoal());
      if (!p.drew) assert.ok(c.pace === pace && Math.abs(c.bearing) < 1e-9), same++;
    }
    return same;
  });
  for (const n of paces) assert.ok(n > 60, `${paces}`);
});

test("a copy is under 64 KB whatever it was made from, and once forgotten it is nobody", () => {
  const live = new Live({ weights: net });
  for (const r of somebody(9, 1500)) live.step(r);
  const seen = moments(9, 1500, 15), c = compile(live.point, net, seen), copy = new Copy(c, net);
  assert.ok(c.rank <= RANK_MOST && JSON.stringify(c).length < 64 * 1024);
  // the most a copy can ever be: every direction there is room for, and a place in every way people differ
  assert.ok((512 * RANK_MOST + RANK_MOST * OUT + OUT + 4 * 48) * 2 * (4 / 3) + 400 < 64 * 1024);
  const g = guess(seen[4].sight, seen[4].chi, copy.lean(seen[4].sight.zn), newGuess()).a.slice(), nobody = guess(seen[4].sight, seen[4].chi, null, newGuess()).a.slice();
  assert.ok(g.some((v, i) => Math.abs(v - nobody[i]) > 1e-3), "it leans while it is there");
  copy.forget();
  assert.ok(copy.lean(seen[4].sight.zn).every((v) => v === 0));
  assert.equal(JSON.stringify(c).includes("left\":\"\""), true);
  assert.equal(c.place, undefined);
});

test("asked to play, it sets off at once, and only then does as it would", () => {
  const all = moments(5, 600, 10);
  let off = 0, would = 0, n = 0;
  all.forEach((m, i) => {
    const row = m.row.slice();
    row[T.act] = row[T.seated] = 0;
    for (let k = 0; k < 8; k++) row[T.free + k] = 5;
    for (const asked of [true, false]) {
      const p = new Player(net, rng(100 + i));
      p.begin(0, asked);
      const c = p.decide(row, m.sight, m.chi, null, noGoal());
      if (asked) off += c.pace ? 1 : 0;
      else would += c.pace ? 1 : 0;
    }
    n++;
    // sitting or at work it gets up when they would; shut in on every side there is nowhere to go
    row[T.seated] = 1;
    const p = new Player(net, rng(100 + i)), q = new Player(net, rng(100 + i));
    p.begin(0, true), q.begin();
    assert.deepEqual(p.decide(row, m.sight, m.chi, null, noGoal()), q.decide(row, m.sight, m.chi, null, noGoal()));
    // and once it is off, it is off: the next it draws as ever
    row[T.seated] = 0;
    const a = new Player(net, rng(7 + i)), b = new Player(net, rng(7 + i));
    a.begin(0, true), a.decide(row, m.sight, m.chi, null, noGoal());
    b.begin(1), b.decide(row, m.sight, m.chi, null, noGoal());
    assert.ok(a.scores[0] < 1e-9 && b.scores[0] > 0);
    a.decide(row, m.sight, m.chi, null, noGoal());
    assert.ok(Math.abs(a.scores[0] - b.scores[0]) < 1e-6);
  });
  assert.equal(off, n);
  assert.ok(would < n * 0.9, `${would} of ${n} would have anyway`);
});
