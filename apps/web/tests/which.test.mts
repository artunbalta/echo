/**
 * "Which one is you?": the test that travels in a link (`lib/which/link.ts`), and the two walks in it
 * (`lib/which/walk.ts`), made with the network the page loads and two invented people who have played ten minutes each.
 *
 * What is held is what a friend and whoever sends it are told: that it is all in the link and fits in a message, that
 * nothing of anybody's record or of who lives in that village is in it, that the two walks begin alike and nothing
 * but whose they are tells them apart, that a second person may stand where the invented one did without the first one's
 * walk being touched, and that the two kinds of answer are counted apart. The pages are in `tests/e2e/which.spec.ts`.
 *
 * Run:  node --import tsx --test apps/web/tests/which.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { Copy, Live, PACKED, newTick, pack as packTick, rng, type Weights } from "@echo/brain";
import { invent, openVillage } from "@echo/sim";

import { atLeast, blankWalk, lineOf, nameOf, pack, POSES, tally, unpack, type Walk, type Which } from "../src/lib/which/link";
import { again, GOES_M, instead, make, walkAs, walked, type Who } from "../src/lib/which/walk";

const network = JSON.parse(readFileSync(new URL("../public/brain/v1.json", import.meta.url), "utf8")) as Weights;

/** Somebody who goes, stands and runs, as far in a fifth of a second as anybody can. */
function anybody(seed: number): Walk {
  const w = blankWalk(), r = rng(seed);
  let a = r() * 7, v = 0, x = 12.34, y = -20.56;
  for (let i = 0; i <= POSES; i++) {
    if (r() < 0.1) v = [0, 1.65, 4.2][Math.floor(r() * 3)]!;
    a += (r() - 0.5) * 0.8;
    if (i) (x += Math.cos(a) * v * 0.2), (y += Math.sin(a) * v * 0.2);
    (w.x[i] = x), (w.y[i] = y), (w.heading[i] = a), (w.eye[i] = a + (r() - 0.5)), (w.does[i] = v ? 0 : Math.floor(r() * 3));
  }
  return w;
}
const some = (over: Partial<Which> = {}): Which => ({ seed: 0x7f3a, hour: 13.4, name: "Deniz", walks: [anybody(1), anybody(2)], mine: 1, real: false, ...over });
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test("a test goes into a link and comes out of it the same, and fits in a message", () => {
  for (const mine of [0, 1] as const)
    for (const [name, real] of [["", false], ["Deniz", true], ["Çağrı Ömer", false], ["李小龍", true]] as const) {
      const w = some({ mine, name, real, walks: [anybody(mine + 3), anybody(mine + 9)] }), text = pack(w), back = unpack(text)!;
      assert.ok(back, name);
      assert.match(text, /^[\w-]+$/, "a messenger may take anything else for the end of a link");
      assert.ok(`https://echovirtualworld.com/which?lang=tr#${text}`.length < 6000, `${text.length} characters`);
      assert.deepEqual([back.seed, back.name, back.mine, back.real, +back.hour.toFixed(1)], [w.seed, name, mine, real, 13.4]);
      back.walks.forEach((k, q) => {
        const was = w.walks[q]!;
        assert.equal(k.x.length, was.x.length);
        for (let i = 0; i < k.x.length; i++) {
          assert.ok(Math.hypot(k.x[i]! - was.x[i]!, k.y[i]! - was.y[i]!) < 0.012, `${i}: ${Math.hypot(k.x[i]! - was.x[i]!, k.y[i]! - was.y[i]!)} m off`);
          assert.ok(turn(k.heading[i]!, was.heading[i]!) < 0.0125 && turn(k.eye[i]!, was.eye[i]!) < 0.0125);
          assert.equal(k.does[i], was.does[i]);
        }
      });
      assert.equal(pack(back), text, "packed again it is the same link");
    }
});

test("a link that was cut, changed or is another thing is none", () => {
  const text = pack(some());
  for (const bad of ["", "x", "%%%", "meet-your-echo", text.slice(0, -1), text.slice(0, 300), text.slice(1), `${text}AAAA`, text.replace(/.{4}$/, "AAAA"), text.slice(0, 900) + (text[900] === "A" ? "B" : "A") + text.slice(901)]) assert.equal(unpack(bad), null, bad.slice(0, 30));
});

test("a name is one short line of what was typed", () => {
  assert.equal(nameOf("  Deniz\n\t K.  "), "Deniz K.");
  assert.equal(nameOf("a".repeat(90)).length, 24);
  assert.equal(nameOf("\u202edrow\u0000"), "drow");
});

// ── the walks ───────────────────────────────────────────────────────────────────

/** Ten minutes of somebody invented: their record, and what was learned of them from it. */
function played(seed: number) {
  const village = openVillage({ cell: "84dcee5ffffffff", day: 12500, hour: 10, seed: "who" }), body = village.body({ ref: "body:me" }), hand = invent(seed).in(body, 1);
  const live = new Live({ weights: network, rand: rng(1) }), record = new Uint8Array(6000 * PACKED), view = new DataView(record.buffer), row = newTick();
  for (let i = 0; i < 6000; i++) village.tick(), body.sense(row), packTick(row, view, i * PACKED), live.tick(view, i * PACKED), hand.tick(row);
  const who: Who = { net: live.net, lean: (z) => (live.point.ask(z), live.point.lean()) };
  return { village, live, record, who };
}
const { village, live, record, who: mine } = played(35), second = played(36);
const copy = new Copy(network.other!, live.net), other: Who = { net: live.net, lean: (z) => copy.lean(z) };
const drawn = (seed: number) => rng(seed);
/** No eight bytes of it are eight bytes of anything they did. */
function nothingOf(record: Uint8Array, bytes: Uint8Array): void {
  const seen = new Set<string>(), hex = (b: Uint8Array, i: number) => Buffer.from(b.buffer, b.byteOffset + i, 8).toString("hex"), plain = (h: string) => new Set(h.match(/../g)).size < 5;
  for (let i = 0; i + 8 <= record.length; i++) seen.add(hex(record, i));
  for (let i = 0; i + 8 <= bytes.length; i++) assert.ok(plain(hex(bytes, i)) || !seen.has(hex(bytes, i)), `bytes ${i} to ${i + 8} are in the record`);
}

test("the same seed is the same walk twice, from one place, and the point is as it was", () => {
  const before = live.point.hash(), a = walkAs(mine, 77, "a"), b = walkAs(other, 77, "b");
  assert.deepEqual(walkAs(mine, 77, "a"), a);
  assert.deepEqual(walkAs(other, 77, "b"), b);
  assert.deepEqual([a.x[0], a.y[0], a.heading[0]], [b.x[0], b.y[0], b.heading[0]], "both begin at one place, facing one way");
  assert.notDeepEqual(a.x, b.x);
  assert.notDeepEqual(walkAs(mine, 78, "a").x, a.x);
  assert.equal(live.point.hash(), before, "walking taught it");
});

test("a whole test: both go somewhere, which side theirs is on is drawn, and the other is the one the network brings", () => {
  const sides = new Set<number>();
  for (let k = 0; k < 6; k++) {
    const w = make(mine, other, "Deniz", drawn(k + 1));
    sides.add(w.mine);
    assert.ok(walked(w.walks[0]) >= GOES_M && walked(w.walks[1]) >= GOES_M, `${walked(w.walks[0])} ${walked(w.walks[1])}`);
    assert.deepEqual(w.walks[w.mine], walkAs(mine, w.seed, "a"));
    assert.deepEqual(w.walks[1 - w.mine], walkAs(other, w.seed, "b"));
    assert.deepEqual(make(mine, other, "Deniz", drawn(k + 1)), w);
  }
  assert.equal(sides.size, 2);
});

test("what is in the link is two walks, a name, an hour and a number: nobody who lives there, and no tick of the record", () => {
  const w = make(mine, other, "Deniz", drawn(3)), text = pack(w), bytes = Buffer.from(text, "base64url"), said = bytes.toString("latin1").toLowerCase();
  const n = POSES;
  assert.equal(bytes.length, 11 + 5 + 2 * (2 + 4 * n + Math.ceil((n + 1) / 4)) + 2, "there is something else in it");
  const { settlement, plan } = village.ground, names = [plan.name, ...settlement.people.flatMap((p) => [p.given, p.family, p.id])].filter((s) => s.length > 3);
  assert.ok(names.length > 10);
  // in what it says, any name; in the two thousand letters it is written in, any but the shortest, which chance spells there now and then
  for (const s of names) assert.ok(!said.includes(s.toLowerCase()) && (s.length < 6 || !text.toLowerCase().includes(s.toLowerCase())), `${s} is in the link`);
  assert.ok(!said.includes("84dcee5ffffffff") && !text.includes("84dcee5ffffffff"));
  nothingOf(record, bytes);
});

test("a second person in the invented one's place: the first one's walk as it came, the same village, and it says that both are real", () => {
  const came = unpack(pack(make(mine, other, "Deniz", drawn(3))))!, first = came.walks[came.mine], before = second.live.point.hash(), sides = new Set<number>(), draw = drawn(1);
  assert.equal(came.real, false);
  for (let k = 0; k < 6; k++) {
    const w = instead(came, second.who, "Deniz", draw)!, theirs = w.walks[1 - w.mine]!;
    sides.add(w.mine);
    assert.deepEqual([w.seed, w.hour, w.name, w.real], [came.seed, came.hour, "Deniz", true]);
    assert.equal(w.walks[w.mine], first, "the first one's walk was made again");
    assert.ok(walked(theirs) >= GOES_M, `${walked(theirs)} m`);
    assert.ok(Math.hypot(theirs.x[0]! - first.x[0]!, theirs.y[0]! - first.y[0]!) < 0.02 && turn(theirs.heading[0]!, first.heading[0]!) < 0.0125, "they do not begin at one place, facing one way");
    const text = pack(w), back = unpack(text)!;
    assert.deepEqual([back.real, back.mine, back.name], [true, w.mine, "Deniz"]);
    // packed a second time the first one's walk has lost nothing
    assert.deepEqual([...back.walks[back.mine].x], [...first.x]);
    if (!k) nothingOf(second.record, Buffer.from(text, "base64url"));
  }
  assert.equal(sides.size, 2, "which side is whose is not drawn anew");
  assert.equal(second.live.point.hash(), before, "walking taught it");
  // whoever it is about is told so, instead of being asked to tell their own echo from itself
  assert.equal(instead(came, mine, "Deniz", draw), null);
});

test("whoever opens it has the same people about each walker as there were", () => {
  for (const k of [4, 5]) {
    const w = make(mine, other, "", drawn(k)), { people } = again(unpack(pack(w))!);
    w.walks.forEach((_, q) => {
      const were: number[][] = [], theirs = q === w.mine;
      walkAs(theirs ? mine : other, w.seed, theirs ? "a" : "b", (v) => were.push(v.villagers.filter((p) => p.out && !p.atSea).flatMap((p) => [p.x - v.ground.centre.x, p.y - v.ground.centre.y])));
      assert.equal(people[q]!.length, were.length);
      let far = 0, n = 0;
      were.forEach((now, i) => {
        const is = people[q]![i]!;
        assert.equal(is.length / 3, now.length / 2);
        for (let p = 0; p < now.length / 2; p++, n++) far = Math.max(far, Math.hypot(is[p * 3]! - now[p * 2]!, is[p * 3 + 1]! - now[p * 2 + 1]!));
      });
      assert.ok(n > 400 && far < 0.15, `${n} places, ${far.toFixed(3)} m off at most`);
    });
  }
});

// ── what comes back ─────────────────────────────────────────────────────────────

test("lines that came back are counted, each once, whatever stands round them", () => {
  const seed = 0x7f3a, game = { seed, real: false }, people = { seed, real: true };
  const sent = `Ali: ${lineOf(true, game, 0x0c1e)}\n> ${lineOf(true, game, 0x0c1e)}\nhaha ${lineOf(false, game, 2)} :)\n${lineOf(true, { seed: 5, real: false }, 2)}\nwhich: 1 of 1 right, seed 7f3a\nWHICH: 2 of 3 right, seed 00ff\nwhich: 4 of 3 right, seed 00ff\nwhich: none`;
  assert.equal(lineOf(true, game, 0x0c1e), "which: 1 of 1 right, seed 7f3a, answer 0c1e");
  const t = tally(sent);
  assert.deepEqual([t.invented.right, t.invented.of, t.real.of], [5, 7, 0]);
  assert.deepEqual(tally("nothing of the kind"), { real: { right: 0, of: 0, least: 0 }, invented: { right: 0, of: 0, least: 0 } });
  // two people told apart is another question, and is never added to the game
  assert.equal(lineOf(false, people, 0x0c1e), "which, both real: 0 of 1 right, seed 7f3a, answer 0c1e");
  const both = tally(`${sent}\n${lineOf(true, people, 0x0c1e)}\n${lineOf(true, people, 0x0c1e)}\n${lineOf(true, people, 9)}`);
  assert.deepEqual([both.invented, both.real], [t.invented, { right: 2, of: 2, least: atLeast(2, 2) }]);
});

test("the bound is the exact one-sided one", () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 5e-4, `${a} is not ${b}`);
  // Clopper and Pearson, one-sided 95%: k = n is .05^(1/n); the rest from the beta distribution's table
  near(atLeast(10, 10), 0.7411);
  near(atLeast(9, 10), 0.6058);
  near(atLeast(8, 10), 0.4931);
  near(atLeast(1, 1), 0.05);
  near(atLeast(5, 10), 0.2224);
  near(atLeast(1, 10), 0.0051);
  assert.equal(atLeast(0, 10), 0);
  // the share at which k or more come up once in twenty, by adding up the chances one by one
  const n = 40, k = 27, p = atLeast(k, n), choose = (a: number, b: number) => Array.from({ length: b }, (_, i) => (a - i) / (i + 1)).reduce((x, y) => x * y, 1);
  near(Array.from({ length: n - k + 1 }, (_, i) => choose(n, k + i) * p ** (k + i) * (1 - p) ** (n - k - i)).reduce((a, b) => a + b, 0), 0.05);
});
