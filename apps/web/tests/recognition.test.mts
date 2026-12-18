import assert from "node:assert/strict";
import test from "node:test";
import { personalisation, predict, type Evidence, type Forecasts } from "../src/lib/knowable/adaptive";
import { emptyBook, openAll, sealMoment, settle } from "../src/lib/knowable/envelopes";
import { brokenAt } from "../src/lib/knowable/seal";
import {
  helpedThisWeek,
  continueWith,
  countVisit,
  packNote,
  recall,
  rememberLine,
  unpackNote,
  welcome,
} from "../src/lib/villagerRecall";
import { approachAngle, strideHz } from "../src/game/world/footing";
import { grove } from "../src/game/world/grove";
import { palm } from "../src/game/world/botany";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
const entry = req.resolve("server-only");
req.cache[entry] = {
  id: entry,
  filename: entry,
  path: entry,
  loaded: true,
  exports: {},
  children: [],
  paths: [],
} as never;
const { villageStore, resetMemoryStore } = await import("../src/lib/villageStore");

test("memory survives a storage round trip, old notes remain plain and new topics are bounded", () => {
  assert.deepEqual(unpackNote("A visitor from across the water."), { note: "A visitor from across the water." });
  const row = packNote({
    topics: ["help", "work", "well", "home"],
    note: "a".repeat(600),
    meetings: 3,
    firstDay: 1,
    lastDay: 2,
  });
  assert.equal(row.length, 600);
  assert.deepEqual(unpackNote(row).topics, ["help", "work", "well"]);
  assert.deepEqual(unpackNote("~1[arbitrary]xyz"), { note: "~1[arbitrary]xyz" });
});

test("visits are counted under contention, and a forgotten or superseded encounter cannot write back", async () => {
  process.env.VILLAGE_STORE = "memory";
  resetMemoryStore();
  const s = villageStore()!,
    other = villageStore("K6Y9")!;
  const args = ["guest", "84dcee5ffffffff", "abc"] as const;
  const visits = await Promise.all([1, 2].map(() => countVisit(s, ...args, 7)));
  assert.deepEqual(visits.map((v) => v?.current.meetings).sort(), [1, 2]);
  const latest = await s.memoryOf(...args);
  assert.ok(latest && latest !== "none");
  assert.equal(await rememberLine(s, ...args, latest, "Yardım edebilir miyim? 555-0000"), true);
  assert.equal(await rememberLine(s, ...args, latest, "What do you do?", "stale"), false);
  const stored = await s.memoryOf(...args);
  assert.ok(stored && stored !== "none");
  assert.equal(stored.note, "");
  assert.deepEqual(stored.topics, ["help"]);
  assert.match(recall(stored, true)!, /eksiğim/);
  assert.match(welcome(stored, false, 8)!, /yesterday/);
  assert.equal(await other.memoryOf(...args), "none");
  assert.equal(await s.memoryOf("someone else", args[1], args[2]), "none");
  assert.equal(await s.memoryOf(args[0], args[1], "def"), "none");
  await s.forget(...args);
  assert.equal(await rememberLine(s, ...args, stored, "Where is the pier?", "stale"), false);
  assert.equal(await s.memoryOf(...args), "none");
  assert.equal((await countVisit(s, ...args, 9))?.current.meetings, 1);
  assert.equal(await countVisit(null, ...args, 12), null);
});

test("time pressure is known before a choice and separates otherwise conflicting behaviour", () => {
  const kind = "fallen-elder" as const;
  const history: { kind: typeof kind; arm: string; did: string; forecasts: Forecasts; evidence: Evidence }[] = [];
  const forecast = (pressure: boolean) => predict(history, kind, "alone", () => null, pressure);
  for (let i = 0; i < 44; i++) {
    const pressure = i % 2 === 0;
    const { evidence, forecasts } = forecast(pressure);
    assert.equal(evidence.matched, Math.floor(i / 2));
    history.push({ kind, arm: "alone", forecasts, evidence, did: pressure ? "on" : "help-up" });
  }
  assert.equal(forecast(true).call.outcome, "on");
  assert.equal(forecast(false).call.outcome, "help-up");
  assert.deepEqual(forecast(true).evidence.baseline, forecast(false).evidence.baseline);
});

test("pre-choice distributions are sealed, first visits and unopened predictions do not inflate skill", async () => {
  let b = emptyBook();
  for (let i = 0; i < 24; i++) {
    const ref = "p" + i;
    b = await sealMoment(
      b,
      { ref, kind: "woodpile", arm: null, pressure: false },
      new Date(1000 * i).toISOString(),
    );
    b = settle(b, { ref, kind: "woodpile", outcome: "stack" });
  }
  assert.equal(personalisation(b.chain).paired, 0);
  const rows = openAll(b).chain,
    score = personalisation(rows);
  assert.equal(score.paired, 23);
  assert.equal(score.repeat.n, 23);
  assert.ok(score.skill! > 0.5);
  assert.equal(await brokenAt(rows), null);
  rows[5].evidence!.baseline.stack += 0.01;
  assert.equal(await brokenAt(rows), 5);
  assert.equal(personalisation(rows).paired, 22);
});

test("shortest turn at the wrap and measured stance speed for each gait", () => {
  const { yaw } = approachAngle(Math.PI - 0.02, -Math.PI + 0.07, 1 / 60);
  assert.ok(yaw > Math.PI - 0.02 && yaw < Math.PI + 0.07);
  assert.ok(approachAngle(0, Math.PI, 1 / 60).yaw < 0.2);
  assert.equal(strideHz(0, 0), 0);
  assert.equal(strideHz(1.42, 0), 1);
  assert.equal(strideHz(2.88, 1), 1);
});
test("near trees have finite branches, non-empty foliage and complete attribute streams", () => {
  for (const g of [grove("acacia"), grove("broadleaf"), grove("conifer"), grove("buttress-tree"), palm("near")]) {
    for (const key of ["normal", "position", "uv", "color"]) {
      assert.equal(g.attributes[key].count, g.attributes.position.count);
      assert.ok(g.attributes[key].array.every(Number.isFinite));
    }
    assert.ok(g.boundingSphere!.radius > 2);
    g.dispose();
  }
});

test("remembering an offer never awards credit for someone else’s help", () => {
  const memory = { topics: ["help" as const], firstDay: 2, lastDay: 3, meetings: 2, note: "" };
  assert.equal(continueWith(memory, true), "Hâlâ bir şeye ihtiyacın var mı?");
  assert.equal(helpedThisWeek([], "a", 3), false);
  const deed = { day: 2, met: ["a"] } as import("@echo/planet").Deed;
  assert.equal(helpedThisWeek([deed], "a", 3), true);
  assert.equal(helpedThisWeek([deed], "b", 3), false);
  assert.equal(helpedThisWeek([deed], "a", 1), false);
  assert.equal(helpedThisWeek([deed], "a", 90), false);
});
