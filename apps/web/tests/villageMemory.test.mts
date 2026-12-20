import test from "node:test";
import assert from "node:assert/strict";
import { emptyBook } from "../src/lib/knowable/envelopes";
import { anticipate, prompts, reply } from "../src/lib/knowable/encounter";
import { forecastVisit, decideVisit, visitResults, type Visit } from "../src/lib/knowable/visit";
import {
  historyOf,
  remember,
  toHabit,
  selectAction,
  packMemory,
  readMemory,
  keyForMemory,
  replyLimit,
  memoryLimit,
} from "../src/lib/knowable/habits";
import { styleOf } from "../src/game/world/companion";
import { story, storyLength } from "../src/components/world/villageStories";
const empty: Visit = { initial: [], log: [] };
const add = (v: Visit, verb: string, kind = "shell") => remember(v, toHabit(verb, kind));

test("the same object elicits opposite demonstrations after two real play styles", () => {
  const options = [{ id: "pick-up" }, { id: "examine" }];
  assert.equal(selectAction(empty, "shell", options), undefined);
  for (const chosen of options) {
    const v = add(empty, chosen.id);
    const resume = readMemory(packMemory(v))!;
    assert.equal(selectAction(resume, "shell", options), chosen);
    resume.actions![0]!.ignored = true;
    assert.equal(selectAction(resume, "shell", options), undefined);
  }
});
test("a repeated collection or fast gait never becomes a refusal to help", () => {
  let a = empty,
    b = empty;
  for (let i = 0; i < 80; i++) {
    a = add(add(a, "run", "path"), "pick-up");
    b = add(b, "stroll", "path");
  }
  assert.equal(forecastVisit(a, "quick").p, 0.5);
  assert.ok(styleOf(a).speed > styleOf(b).speed);
  assert.equal(historyOf(a).tally.pace, 32);
  assert.ok(forecastVisit(a, "comfort", "collect").p > 0.5);
  assert.ok(styleOf(add(empty, "examine")).attention > styleOf(empty).attention);
});
test("world evidence transfers into dialogue and the private rehearsal without polluting the study", async () => {
  const a = add(empty, "stroke", "dog"),
    b = add(empty, "shoo", "dog");
  assert.ok(forecastVisit(a, "quick").p > forecastVisit(b, "quick").p);
  assert.equal(forecastVisit(a, "comfort").p, 0.5);
  const book = emptyBook(),
    copy = JSON.stringify(book);
  const guess = (s: Visit) => anticipate(book, false, [reply(prompts[0]!, false)], "2026-12-18T14:00:00Z", s);
  const p = await guess(a),
    q = await guess(b);
  assert.notEqual(p.p, q.p);
  assert.equal(JSON.stringify(book), copy);
  const v = decideVisit(a, "resident", 0, forecastVisit(a, "quick"), "echo");
  assert.equal(visitResults(v).n, 0);
  assert.deepEqual(forecastVisit(a, "quick"), forecastVisit(v, "quick"));
  assert.deepEqual(historyOf(a), historyOf(v));
});
test("stories continue beyond six and replay the last choice across a reload", () => {
  assert.equal(storyLength, 24);
  for (const tr of [true, false]) {
    const lines = new Set<string>();
    for (let i = 6; i < storyLength; i++) {
      const a = story(i, tr, true, []),
        b = story(i, tr, false, []);
      if (i % 2) assert.notEqual(a.line, b.line);
      assert.equal(a.line.includes("/"), false);
      assert.deepEqual(story(i + storyLength, tr, true, []), a);
      lines.add(a.line);
    }
    assert.equal(lines.size, 18);
  }
});
test("storage never retains imported ferry answers or unbounded raw history", () => {
  let state: Visit = { initial: [{ cost: "quick", choice: 1 }], log: [] };
  for (let scene = 0; scene < 245; scene++) {
    state = decideVisit(state, "villager", scene, forecastVisit(state, "delay"), scene % 2 ? 0 : 1);
    state = add(
      state,
      ["help", "talk", "make", "run", "sit", "ask-back", "stroke", "jump", "examine", "play"][scene % 10]!,
    );
  }
  const restored = readMemory(packMemory(state))!;
  assert.equal(restored.initial.length, 0);
  assert.equal(restored.log.at(-1)?.scene, 244);
  assert.ok(restored.log.length <= replyLimit && restored.actions!.length <= memoryLimit);
  assert.equal(restored.offset! % 2, 0);
  assert.equal(restored.log[0]!.scene, restored.offset);
  assert.deepEqual(visitResults(state), visitResults(restored));
  assert.equal(decideVisit(restored, "villager", 244, forecastVisit(restored, "delay"), 1), restored);
  assert.notEqual(keyForMemory("a"), keyForMemory("b"));
  assert.equal(readMemory("not JSON"), null);
  assert.equal(readMemory(packMemory(state).replace('"version":1', '"version":3')), null);
  assert.equal(readMemory(packMemory(state).replace('"choice":0', '"choice":48')), null);
});
