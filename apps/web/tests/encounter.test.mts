import test from "node:test";
import assert from "node:assert/strict";
import { emptyBook, sealMoment, settle, openAll, learnFrom } from "../src/lib/knowable/envelopes";
import { anticipate, memories, prompts, reply, trace, tryWithout } from "../src/lib/knowable/encounter";
import { outcomesOf } from "../src/lib/knowable/calls";
import { brokenAt } from "../src/lib/knowable/seal";
import { PlanetWorld } from "../src/game/world/PlanetWorld";
import { MomentClock } from "../src/game/world/momentClock";

const at = "2026-12-18T15:00:00Z";
test("time in a portrait never advances dwell or deadlines, even across re-entry, while sightings keep their dates", () => {
  let now = 10;
  const wall = (s: number) => Date.parse(at) + s * 1000;
  const clock = new MomentClock(
    () => now,
    () => wall(now),
  );
  const started = clock.seconds();
  now = 14;
  clock.pause(true);
  now += 360;
  clock.pause(true);
  assert.equal(clock.seconds() - started, 4);
  assert.equal(Date.parse(clock.wall(started)), wall(10));
  assert.equal(Date.parse(clock.wall(clock.seconds())), wall(14));
  clock.pause(false);
  clock.pause(false);
  now += 3;
  const seen = clock.seconds();
  assert.equal(seen - started, 7);
  assert.equal(Date.parse(clock.wall(seen)), wall(377));
  now++;
  clock.pause(true);
  now += 180;
  clock.pause(false);
  now += 2;
  assert.equal(clock.seconds() - started, 10);
  assert.equal(Date.parse(clock.wall(started)), wall(10));
  assert.equal(Date.parse(clock.wall(seen)), wall(377));
  assert.equal(Date.parse(clock.wall(clock.seconds())), wall(560));
});
async function fixture() {
  let book = emptyBook();
  for (const p of prompts) {
    book = await sealMoment(book, { ref: p.kind, kind: p.kind, arm: null }, at, null, { here: p === prompts[2] });
    book = settle(book, { ref: p.kind, kind: p.kind, outcome: p === prompts[1] ? "passed" : p.help });
  }
  return book;
}

test("only opened, consented, non-demo choices are discussable", async () => {
  const book = await fixture();
  assert.equal(memories(book, true).length, 0);
  assert.equal(memories(openAll(book), false).length, 0);
  const rows = memories(openAll(book), true);
  assert.deepEqual(
    rows.map((x) => x.kind),
    ["heavy-jugs", "caught-lamb", "stuck-cart"],
  );
  assert.equal(trace(rows[0]).previous, "none");
  assert.equal(trace(rows[1]).passed, true);
  assert.equal(trace(rows[1]).previous, "family");
  assert.equal(trace(rows[1]).prior, 0.5);
  assert.equal(trace({ ...rows[1], evidence: undefined }).prior, null);
  assert.equal(memories({ ...book, chain: [{ ...rows[0], did: "not-an-outcome" }] }, true).length, 0);
});

test("counterfactual and correction use the same scenario and leave the old seal intact", async () => {
  const book = openAll(await fixture());
  const ref = prompts[0].kind;
  const whatIf = tryWithout(book, true, ref)!;
  assert.ok(whatIf.using > whatIf.skipping);
  assert.equal(tryWithout(book, false, ref), null);
  assert.equal(tryWithout(book, true, prompts[2].kind), null);
  const corrected = learnFrom(book, ref, false);
  assert.deepEqual(tryWithout(corrected, true, ref), whatIf);
  assert.equal(memories(corrected, true)[0].ignored, true);
  assert.equal(await brokenAt(corrected.chain), null);
  assert.equal(corrected.chain[0].hash, book.chain[0].hash);
});

test("private rehearsal seals before the next response and never changes the village book", async () => {
  const book = openAll(await fixture());
  const before = JSON.stringify(book);
  const yes = reply(prompts[0], true);
  const no = reply(prompts[0], false);
  for (const p of prompts) assert.deepEqual(outcomesOf(p.kind), [p.help, "on"]);
  const a = await anticipate(book, false, [yes], at);
  const b = await anticipate(book, false, [no], at);
  assert.equal(a.kind, prompts[1].kind);
  assert.equal(a.looks.anywhere, 1);
  assert.equal(a.call, prompts[1].help);
  assert.equal(b.call, "on");
  assert.equal(await brokenAt([a]), null);
  assert.equal(await brokenAt([{ ...a, call: b.call }]), 0);
  const reduced = learnFrom(book, prompts[0].kind, false);
  assert.equal((await anticipate(reduced, true, [yes], at)).looks.anywhere, 3);
  assert.deepEqual(await anticipate(book, false, [yes], at), await anticipate(emptyBook(), false, [yes], at));
  assert.deepEqual(await anticipate(await fixture(), true, [yes], at), a);
  assert.equal(JSON.stringify(book), before);
  await assert.rejects(anticipate(book, true, [], at));
  await assert.rejects(
    anticipate(
      book,
      true,
      prompts.map((p) => reply(p, true)),
      at,
    ),
  );
});

test("portrait takes one frame loop, stale closes and teardown cannot double dispose", () => {
  const owner = { phase: "ready", disposed: false, portrait: null, lastT: 9000 } as unknown as PlanetWorld;
  const present = PlanetWorld.prototype.showPortrait.bind(owner);
  let first = 0,
    second = 0;
  const a = present({
    draw() {},
    dispose() {
      first++;
    },
  });
  const b = present({
    draw() {},
    dispose() {
      second++;
    },
  });
  a();
  a();
  assert.equal(first, 1);
  assert.equal(second, 0);
  b();
  b();
  assert.equal(second, 1);
  assert.equal((owner as unknown as { lastT: number }).lastT, 0);
  owner.phase = "idle";
  present({
    draw() {},
    dispose() {
      second++;
    },
  })();
  assert.equal(second, 2);
});
