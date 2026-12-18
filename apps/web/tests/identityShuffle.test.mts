import assert from "node:assert/strict";
import { test } from "node:test";
import { audit, panelOf, type Table } from "../src/lib/knowable/audit";
import { synthPanel, SYNTH_TWINS } from "../src/lib/knowable/synth";
import { identityShuffle } from "../src/lib/knowable/identityShuffle";
import { identityBrief, reading } from "../src/lib/knowable/identityBrief";

const small: Table = { ids: ["one", "two"], columns: ["item"], values: [[0], [1]] };
const panel = panelOf(small, small, [{ item: "item", group: "only", lo: 0, hi: 1 }]);
const close = (value: number | null, target: number) =>
  assert.ok(value != null && Math.abs(value - target) < 1e-10, String(value) + " vs " + target);

test("permutations have no fixed points, preserve IDs and do not reward identical predictions", async () => {
  const reversed = { ...small, ids: small.ids.slice().reverse() };
  const correct = await identityShuffle(panel, small),
    wrong = await identityShuffle(panel, reversed);
  assert.deepEqual([correct.own, correct.shuffled, correct.lift], [1, 0, 1]);
  assert.deepEqual([wrong.own, wrong.shuffled, wrong.lift], [0, 1, -1]);
  const same = await identityShuffle(panel, { ...small, values: [[0.25], [0.25]] });
  assert.equal(same.lift, 0);
});

test("sorted prefix sums agree with all exact no-self permutations for an asymmetric item", async () => {
  const ys = [1, 8, -3, 5],
    xs = [-2, 8, 4, 4];
  const table = { ids: ys.map(String), columns: ["x"], values: ys.map((x) => [x]) };
  const shaped = panelOf(table, table, [{ item: "x", group: "solo", lo: -3, hi: 8 }]);
  const result = await identityShuffle(shaped, { ...table, values: xs.map((x) => [x]) });
  const scores: number[] = [];
  function perm(prefix: number[]) {
    if (prefix.length === xs.length) {
      scores.push(1 - prefix.reduce((sum, j, i) => sum + Math.abs(xs[j]! - ys[i]!), 0) / (11 * xs.length));
      return;
    }
    xs.forEach((_, i) => {
      if (i !== prefix.length && !prefix.includes(i)) perm([...prefix, i]);
    });
  }
  perm([]);
  assert.equal(scores.length, 9);
  close(result.shuffled, scores.reduce((a, b) => a + b) / scores.length);
});

test("group and person means use the same complete respondents per item, singleton omitted on both sides", async () => {
  const t: Table = {
    ids: ["a", "b", "c"],
    columns: ["x", "y", "z", "only"],
    values: [
      [0, 1, 0, 0],
      [1, 1, 1, 0],
      [1, 1, 1, 0],
    ],
  };
  const e = {
    ...t,
    values: [
      [0, 1, 0, 1],
      [1, 1, 1, 1],
      [null, 1, 1, 1],
    ],
  };
  const matched = panelOf(
    t,
    e,
    t.columns.map((item) => ({ item, group: ["x", "y"].includes(item) ? "g" : "h", lo: 0, hi: 1 })),
  );
  // x compares a,b (swapped 0), y compares all (swapped 1), z compares b,c (swapped 1).
  const guess = {
    ids: ["b", "c", "a"],
    columns: ["only", "z", "y", "x"],
    values: [
      [null, 1, 1, 1],
      [null, 1, 1, 1],
      [1, null, 1, 0],
    ],
  };
  const r = await identityShuffle(matched, guess);
  assert.deepEqual([r.people, r.items, r.cells, r.complete], [3, 3, 7, 8]);
  close(r.own, 1);
  close(r.shuffled, (0.5 + 0.75 + 1) / 3);
  close(r.lift, 0.25);
});

test("no donor means unavailable rather than a zero effect", async () => {
  const r = await identityShuffle(panel, { ...small, values: [[1], [null]] });
  assert.deepEqual([r.complete, r.cells, r.own, r.shuffled, r.lift], [1, 0, null, null, null]);
  const c = new AbortController();
  c.abort();
  await assert.rejects(identityShuffle(panel, small, false, c.signal), { name: "AbortError" });
});

test("local brief contains just aggregate results, labels mock data and gives specific checks", async () => {
  const s = synthPanel({ people: 100, items: 6, groups: 2 });
  const selected = s.twins[SYNTH_TWINS.persona]!;
  const p = panelOf(s.truth, s.earlier, s.items);
  const name = "<img src='https://private.example'>";
  const twin = audit(p, { [name]: selected }).twins[name]!;
  const check = await identityShuffle(p, selected);
  close(check.own, twin.accuracy);
  const brief = identityBrief({ check, twin, model: 1, synthetic: true, when: "2026-01-01 <script>alert(1)</script>" });
  assert.match(brief, /Synthetic example/);
  assert.match(brief, /Model 01/);
  assert.doesNotMatch(brief, /<script|src=|https?:|<img|<link|private.example/);
  assert.ok(!brief.includes(p.ids[0]!) && !brief.includes(p.columns[0]!));
  assert.match(reading({ ...check, reviewScale: true }, twin).title, /scales/);
  assert.match(reading({ ...check, lift: -0.08 }, twin).title, /Shuffling improved/);
  assert.match(reading({ ...check, lift: 0.08 }, { ...twin, vs_crowd_ci95: [-0.12, -0.02] }).title, /crowd still scored higher/);
  assert.match(reading({ ...check, lift: 0 }, twin).title, /barely/);
  assert.match(reading({ ...check, lift: null }, twin).title, /overlap/);
});
