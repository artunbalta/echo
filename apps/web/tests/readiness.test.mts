import test from "node:test";
import assert from "node:assert/strict";
import { actionForecast, packMemory, readMemory, remember, toHabit } from "../src/lib/knowable/habits";
import { type Visit, decideVisit, forecastNote } from "../src/lib/knowable/visit";
import { assessRecord } from "../src/lib/knowable/standing";
import { canChoose, menuScope, progress, readiness } from "../src/lib/knowable/readiness";
import { answerStudy, startStudy } from "../src/lib/first/blindStudy";
import { studyReading } from "../src/lib/live/readings";
import { consentFor, parseReading, validAdvance } from "../src/lib/live/protocol";
import { segment } from "../src/lib/live/inference";
const empty = (): Visit => ({ initial: [], log: [] });
const menu = [{ id: "pick-up" }, { id: "examine" }];
function act(v: Visit, id = "examine") {
  const f = actionForecast(v, "shell", menu);
  return remember(v, { ...toHabit(id, "shell", f.winner?.id), trial: f.trial });
}

test("an equal first prediction and a forced action cannot earn credit", () => {
  const v = act(remember(empty(), toHabit("examine", "tablet")));
  assert.equal(readiness(remember(empty(), toHabit("pick-up", "shell"))).score, 0);
  assert.equal(readiness(act(empty())).looks, 0);
  assert.equal(readiness(v).observations, 1);
  assert.equal(canChoose(v, "shell"), false);
});

test("real frozen calls earn a handoff, mistakes and corrections remove it", () => {
  let v = empty();
  for (let i = 0; i < 7; i++) {
    const f = actionForecast(v, "shell", menu);
    assert.equal(canChoose(v, "shell", f.trial), false);
    v = act(v);
    if (i < 6) assert.equal(readiness(v).score, 10 * i);
    else assert.ok(readiness(v).score >= 60);
  }
  assert.equal(canChoose(v, "shell", actionForecast(v, "shell", menu).trial), true);
  assert.equal(readiness(v, "conversation").score, 0);
  assert.equal(readiness(v, "pace").score, 0);
  assert.deepEqual(readiness(v), readiness(readMemory(packMemory(v))!));
  const firstMiss = act(v, "pick-up");
  assert.ok(readiness(firstMiss).score < readiness(v).score);
  const changed = act(firstMiss, "pick-up");
  assert.ok(readiness(changed).score < 60);
  assert.equal(canChoose(changed, "shell", actionForecast(changed, "shell", menu).trial), false);
  const filtered = { ...v, actions: v.actions!.map((h, i) => (i === 4 ? { ...h, ignored: true } : h)) };
  assert.equal(readiness(filtered).ready, false);
  assert.equal(readiness(filtered).looks, 5);
});
test("a demonstration is never evidence and a shared history cannot unlock another cost", () => {
  const v = act(act(empty()));
  const next = decideVisit(v, "v", 0, forecastNote(v, "quick", "study", 0), 0, "study");
  const q = forecastNote(next, "quick", "study", 1);
  const demo = decideVisit(next, "v", 1, q, "echo", "study");
  assert.ok(demo.log.at(-1)?.delegated);
  assert.deepEqual(readiness(demo, "quick"), readiness(next, "quick"));
  assert.equal(readiness(demo, "comfort").looks, 0);
  assert.equal(readiness(demo, "comfort").required, 80);
  assert.equal(readiness(demo, "quick").required, 70);
});
test("readiness follows the exact standing gate across different stakes, vetoes and recent misses", () => {
  for (const level of ["low", "medium", "high", "talk"] as const) {
    for (const veto of [0, 1, 3]) {
      for (let n = 0; n < 110; n++)
        for (let m = 0; m <= Math.min(12, n); m++) {
          const r = assessRecord(
            level,
            Array.from({ length: n }, (_, i) => ({ hit: i < n - m, p: 0.99 })),
            veto,
          );
          const { score, required } = progress(r);
          assert.ok(score >= 0 && score <= 100);
          assert.equal(score >= required, r.level === "act");
        }
    }
  }
  assert.equal(menuScope("driftwood", ["pick-up", "sit"]), "gather");
  assert.notEqual(menuScope("villager", ["talk", "wave"]), "conversation");
  assert.equal(menuScope("conversation", ["ask-need", "ask-work"]), "conversation");
  assert.equal(menuScope("field", ["give-all", "look"]), "valuable");
});
test("previous studies stay readable without contaminating the new cohort", () => {
  const current = studyReading(answerStudy(startStudy(), 0, 1), 3);
  const old = { ...current, study: { ...current.study!, version: "letters-2" as const } };
  assert.ok(parseReading(old));
  assert.equal(consentFor(old), "letters-2-research");
  const third = { ...current, study: { ...current.study!, version: "letters-3" as const } };
  assert.ok(parseReading(third));
  assert.equal(consentFor(third), "letters-3-research");
  assert.equal(segment({ data: third, id: "v3", v: 1, start: "", updated: "", firstCount: 0 }), "archive3");
  assert.equal(validAdvance(third, current), false);
  const fourth = { ...current, study: { ...current.study!, version: "letters-4" as const } };
  assert.ok(parseReading(fourth));
  assert.equal(consentFor(fourth), "letters-4-research");
  assert.equal(segment({ data: fourth, id: "v4", v: 1, start: "", updated: "", firstCount: 0 }), "archive4");
  assert.equal(validAdvance(fourth, current), false);
  const fifth = { ...current, study: { ...current.study!, version: "letters-5" as const } };
  assert.ok(parseReading(fifth));
  assert.equal(consentFor(fifth), "letters-5-research");
  assert.equal(segment({ data: fifth, id: "v5", v: 1, start: "", updated: "", firstCount: 0 }), "archive5");
  assert.equal(validAdvance(fifth, current), false);
  const sixth = { ...current, study: { ...current.study!, version: "letters-6" as const } };
  assert.ok(parseReading(sixth));
  assert.equal(consentFor(sixth), "letters-6-research");
  assert.equal(segment({ data: sixth, id: "v6", v: 1, start: "", updated: "", firstCount: 0 }), "archive6");
  assert.equal(validAdvance(sixth, current), false);
  assert.equal(consentFor(current), "letters-7-research");
  assert.equal(validAdvance(old, current), false);
  assert.equal(segment({ data: old, id: "old", v: 1, start: "", updated: "", firstCount: 0 }), "archive2");
});
