import test from "node:test";
import assert from "node:assert/strict";
import { actionForecast, packMemory, readMemory, remember, toHabit } from "../src/lib/knowable/habits";
import {
  decideVisit,
  forecastNote,
  forecastVisit,
  nextNote,
  type Choice,
  type Visit,
} from "../src/lib/knowable/visit";
import { scenes, story, storyLength } from "../src/lib/knowable/notes";
import { learningRows, networkView } from "../src/lib/knowable/learning";
import { answerProbe, scoreChallenge } from "../src/lib/knowable/challenge";

const empty = (): Visit => ({ initial: [], log: [] });
function prompt(s: Visit, slot = nextNote(s)) {
  const { cost, topic } = story(slot, false, true, scenes(false, true));
  return forecastNote(s, cost, topic, slot);
}
function answer(s: Visit, pick: Choice | "echo", slot?: number) {
  const f = prompt(s, slot);
  return decideVisit(
    s,
    "local",
    (s.offset ?? 0) + s.log.length,
    f,
    pick,
    story(f.slot!, false, true, scenes(false, true)).topic,
  );
}
const menu = ["pick-up", "examine", "touch", "look"].map((id) => ({ id }));
function inspect(s: Visit, pick = 1) {
  const { trial, winner } = actionForecast(s, "shell", menu);
  return remember(s, { ...toHabit(menu[pick].id, "shell", winner?.id), trial });
}
const almost = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} versus ${b}`);
test("a measured trial is frozen before the outcome, distinct from the network probe", () => {
  const a = answer(empty(), 0),
    b = answer(empty(), 1);
  assert.deepEqual(a.log[0].forecast, b.log[0].forecast);
  const first = learningRows(a)[0];
  assert.equal(first.loss, Math.log(2));
  assert.equal(first.neuralLoss, Math.log(2));
  assert.ok(networkView(a)!.p[0] > 0.5);
  assert.ok(networkView(b)!.p[0] < 0.5);
  assert.deepEqual(learningRows(answer(a, 1))[0], first);
  const next = answer(a, "echo");
  assert.equal(next.log.length, 2);
  assert.deepEqual(networkView(next), networkView(a));
  assert.deepEqual(learningRows(next), learningRows(a));
  assert.equal(next.log[1].forecast.trial, undefined);
});
test("older choices initialise the personal history without invented scores", () => {
  const old = decideVisit(empty(), "local", 0, forecastVisit(empty(), "quick"), 0);
  const stored = JSON.parse(packMemory(old));
  delete stored.log[0].seq;
  const s = readMemory(JSON.stringify(stored))!;
  assert.deepEqual(learningRows(s), []);
  assert.equal(networkView(s), null);
  assert.ok(prompt(s).p > 0.5);
  assert.equal(learningRows(answer(s, 0)).length, 1);
});
test("interleaved activity, frozen scores, signed weights and exclusions survive reload", () => {
  let s = inspect(answer(empty(), 1));
  s = remember(s, toHabit("run", "path"));
  s = answer(inspect(s, 2), 1);
  const rows = learningRows(s);
  assert.deepEqual(
    rows.map((x) => x.id),
    [1, 2, 4, 5],
  );
  assert.deepEqual(
    rows.map((x) => x.fresh),
    [true, true, false, true],
  );
  assert.equal(rows[1].loss, Math.log(4));
  for (const r of rows) {
    for (const dist of [r.neural, r.p, r.baseline, r.ablated])
      almost(
        dist.reduce((x, y) => x + y, 0),
        1,
      );
    almost(-Math.log(r.p[r.pick]), r.loss);
    almost(-Math.log(r.neural[r.pick]), r.neuralLoss);
  }
  const restored = readMemory(packMemory(s))!;
  assert.deepEqual(networkView(restored), networkView(s));
  assert.deepEqual(learningRows(restored), rows);
  const { inputWeights, outputWeights, features, hidden, p } = networkView(s)!;
  const dot = (w: number[], x: number[]) => w.reduce((sum, v, i) => sum + v * x[i], 0);
  hidden.forEach((v, j) =>
    almost(
      v,
      Math.tanh(
        dot(
          inputWeights[j],
          features.map((x) => x.value),
        ),
      ),
    ),
  );
  const logits = outputWeights.map((w) => Math.exp(dot(w, hidden)));
  p.forEach((v, i) => almost(v, logits[i] / logits.reduce((x, y) => x + y)));
  const ignored = { ...s, actions: s.actions!.map((x, i) => (i === 0 ? { ...x, ignored: true } : x)) };
  assert.equal(learningRows(ignored)[1].ignored, true);
  assert.deepEqual(
    learningRows(ignored).map((x) => x.loss),
    rows.map((x) => x.loss),
  );
  assert.deepEqual(networkView(ignored), networkView({ ...s, actions: s.actions!.slice(1) }));
  assert.deepEqual(prompt(ignored, 0), prompt({ ...s, actions: s.actions!.slice(1) }, 0));
});
test("the control cannot see a recent movement but the full network can", () => {
  let s = empty();
  for (let i = 0; i < 14; i++)
    s = answer(remember(s, toHabit(i % 2 ? "run" : "stroll", "path")), i % 2 ? 0 : 1, 0);
  const after = (verb: string) => prompt(remember(s, toHabit(verb, "path")), 0).trial!;
  assert.deepEqual(after("run").ablated, after("stroll").ablated);
  assert.ok(after("run").neural[0] > after("stroll").neural[0]);
  assert.ok(after("run").p[0] > after("stroll").p[0]);
});
test("the action menu is a mask. Position never defines a choice", () => {
  let s = empty();
  for (let i = 0; i < 9; i++) s = inspect(s);
  const a = actionForecast(s, "shell", menu);
  const b = actionForecast(s, "shell", [...menu].reverse());
  assert.equal(a.winner?.id, "examine");
  assert.equal(b.winner, a.winner);
  for (const key of ["p", "neural", "baseline", "ablated"] as const)
    a.trial![key].forEach((v, i) => almost(v, b.trial![key][3 - i]));
  assert.equal(actionForecast(s, "shell", menu.slice(0, 1)).trial, undefined);
  assert.equal(actionForecast(s, "shell", [menu[0], menu[0]]).trial, undefined);
});
test("adaptive selection preserves pairs, covers every note and freezes two blind forecasts", () => {
  let s = empty();
  for (let i = 0; i < storyLength; i++) {
    if (i % 2) assert.equal(nextNote(s), s.log.at(-1)!.forecast.slot! + 1);
    s = answer(s, i % 3 === 1 ? 1 : 0);
    if (i === 5) assert.ok(s.challenge?.early);
    if (i < 17) assert.ok(!s.challenge?.late);
    if (i === 17) assert.ok(s.challenge?.late);
  }
  assert.equal(new Set(s.log.map((x) => x.forecast.slot)).size, storyLength);
  assert.equal(nextNote(s), 0);
  assert.equal(prompt(s).trial!.fresh, false);
  const checkpoint = structuredClone(s.challenge!);
  let c = checkpoint;
  for (let i = 0; i < 6; i++) {
    assert.equal(scoreChallenge(c), null);
    c = answerProbe(c, i, 0);
    assert.equal(answerProbe(c, i, 1), c);
  }
  const withAnswers = readMemory(packMemory({ ...s, challenge: c }))!;
  assert.deepEqual(networkView(withAnswers), networkView(s));
  assert.deepEqual(learningRows(withAnswers), learningRows(s));
  assert.deepEqual(withAnswers.challenge!.early, checkpoint.early);
  assert.deepEqual(withAnswers.challenge!.late, checkpoint.late);
  almost(scoreChallenge(c)!.late.neural, checkpoint.late!.neural.reduce((sum, n) => sum - Math.log(n), 0) / 6);
});
test("malformed forecasts, duplicate event ids and invalid blind results fail closed", () => {
  const s = inspect(answer(empty(), 1));
  for (const mutate of [
    (x: any) => (x.log[0].forecast.trial.p[1] = 0.24),
    (x: any) => (x.actions[0].trial.neural[0] = -0.1),
    (x: any) => (x.log[0].delegated = true),
    (x: any) => (x.actions[0].seq = x.log[0].seq),
    (x: any) => (x.actions[0].trial.choices[1] = "<b>"),
    (x: any) => (x.log[0].forecast.slot = 102),
    (x: any) => (x.challenge = { answers: [0] }),
  ]) {
    const r = JSON.parse(packMemory(s));
    mutate(r);
    assert.equal(readMemory(JSON.stringify(r)), null);
  }
});
test("predictable and abruptly reversed behaviour can send the loss in opposite directions", () => {
  let s = empty();
  for (let i = 0; i < 25; i++) s = answer(s, 0);
  const learned = learningRows(s).at(-1)!;
  const surprise = learningRows(answer(s, 1)).at(-1)!;
  assert.ok(learned.neuralLoss < 0.15);
  assert.ok(learned.loss < 0.2);
  assert.ok(surprise.neuralLoss > 1);
  assert.ok(surprise.loss > 1);
});
test("the bounded log replays after a full window rolls over", () => {
  let s = empty();
  for (let i = 0; i < 110; i++) s = answer(inspect(s, i % 4), i % 2 ? 1 : 0);
  assert.equal(s.log.length, 96);
  const restored = readMemory(packMemory(s))!;
  assert.deepEqual(networkView(restored), networkView(s));
  assert.deepEqual(learningRows(restored), learningRows(s));
  assert.deepEqual(nextNote(restored), nextNote(s));
});
