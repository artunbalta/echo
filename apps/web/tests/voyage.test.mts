import { test } from "node:test";
import assert from "node:assert/strict";
import {
  choose,
  compare,
  forecast,
  intact,
  LIFETIME,
  MODEL_VERSION,
  newVoyage,
  pairedScore,
  type Voyage,
} from "../src/lib/first/voyage";
import { scenes, type Pick } from "../src/lib/first/story";

test("the first observation is unscored. All 16 paths seal before choosing, then a separate return", async () => {
  const base = newVoyage();
  for (let n = 0; n < 16; n++) {
    let v: Voyage = { ...base, self: [1, 1, 1] };
    for (let i = 0; i < 4; i++) {
      assert.equal(v.forecasts.length, i);
      if (i) {
        const { p, call } = v.forecasts[i - 1]!;
        assert.deepEqual(forecast(v.choices), { p, call });
      }
      const prev = v;
      v = await choose(v, ((n >> i) & 1) as Pick);
      assert.ok(await intact(v));
      assert.deepEqual(v.forecasts.slice(0, i), prev.forecasts);
      assert.equal(compare(v), undefined);
      assert.equal(pairedScore(v), undefined);
    }
    const full = { ...v, opened: true };
    assert.equal(full.forecasts.length, 3);
    assert.equal(full.tomorrow?.p, forecast(full.choices).p);
    assert.deepEqual(compare(full)?.actual, full.choices.slice(1));
    assert.deepEqual(compare(full), compare({ ...full, revisit: 1 }));
    const score = pairedScore(full);
    assert.ok(score);
    assert.equal(score.model, MODEL_VERSION);
    assert.equal(score.n, 3);
    assert.deepEqual(score, pairedScore({ ...full, revisit: 1 }));
    assert.ok(Math.abs(score.gain) < 1);
    await assert.rejects(() => choose(v, 0));
  }
});

test("the forecast cannot see self ratings, future choices or a friend's guesses", async () => {
  const initial = newVoyage();
  const a = await choose(initial, 0);
  const b = await choose({ ...initial, self: [1, 1, 1] }, 0);
  assert.notEqual(a.forecasts[0]!.hash, b.forecasts[0]!.hash);
  assert.equal(a.forecasts[0]!.p, b.forecasts[0]!.p);
  const [x, y] = await Promise.all([choose(a, 0), choose(a, 1)]);
  assert.deepEqual(x.forecasts[0], y.forecasts[0]);
  assert.notEqual(x.forecasts[1]?.call, y.forecasts[1]?.call);
  assert.equal(forecast([]).p, 5000);
  assert.ok(forecast([1, 0]).p > forecast([0, 1]).p);
});

test("edited choices, guesses, intent, last outcome, invalid order and expired saves cannot pass verification", async () => {
  const now = Date.now();
  let v: Voyage = { ...newVoyage(now), self: [0, 0, 1] };
  await assert.rejects(() => choose(v, 4 as Pick));
  for (const action of [1, 0, 1, 0] as const) v = await choose(v, action, now);
  assert.equal(await intact(v, now + LIFETIME), false);
  assert.equal(await intact(v, now + LIFETIME - 1), true);
  for (const edit of [
    { self: [1, 1, 1] },
    { id: newVoyage().id },
    { choices: [1, 0, 1, 1] },
    { choices: [0, 1, 1, 0] },
    { forecasts: v.forecasts.slice(0, 2) },
    { tomorrow: undefined },
    { model: undefined },
    { model: 3 },
    { tomorrow: { ...v.tomorrow, baseline: undefined } },
    { forecasts: v.forecasts.map((f) => ({ ...f, spread: 0 })) },
    { forecasts: v.forecasts.map((f) => ({ ...f, baseline: 5000 })) },
    { tomorrow: { ...v.tomorrow, p: 10000 } },
    { forecasts: v.forecasts.map((f) => ({ ...f, at: now + 1 })) },
    { forecasts: v.forecasts.map((f) => ({ ...f, hash: "a".repeat(64) })) },
  ])
    assert.equal(await intact({ ...v, ...edit } as Voyage), false);
  assert.equal(await intact({ ...newVoyage(), opened: true }), false);
});

test("both languages run exactly the same four decision scenes", () => {
  const [en, tr] = [scenes("en"), scenes("tr")];
  assert.equal(en.length, 4);
  for (const [index, s] of en.entries()) {
    assert.equal(s.key, tr[index]!.key);
    assert.equal(s.time, tr[index]!.time);
    assert.equal(new Set(tr[index]!.options).size, 2);
    assert.notEqual(s.body, tr[index]!.body);
  }
});

test("v1 saved bytes still verify, resume with v1 and stay outside the new comparison", async () => {
  // Frozen from the original client before adding the v2 discriminator.
  const at = 10 ** 10;
  let legacy: Voyage = {
    v: 1,
    id: "0".repeat(32),
    created: at,
    self: [0, 1, 1],
    opened: false,
    choices: [1, 0],
    forecasts: [
      { p: 4000, call: 1, at, hash: "124c860f719a7afc6c7b78d580b4c17353ec137a2a4169de24cc3c83554cfaca" },
      { p: 5208, call: 0, at, hash: "7a09e48b186493915fd56d4c6edd6cd86e9c57f573639f03d10bf039036feb26" },
    ],
  };
  assert.ok(await intact(legacy, at));
  assert.equal(await intact({ ...legacy, model: MODEL_VERSION }, at), false);
  assert.deepEqual(forecast(legacy.choices, 1), { p: 5208, call: 0 });
  legacy = await choose(await choose(legacy, 1, at), 0, at);
  assert.equal(legacy.tomorrow?.hash, "ad33c3ffc04945f526961e96b5c56a11f14fcf18f92e444200317d2c3702050d");
  const opened = { ...legacy, opened: true };
  assert.ok(await intact(opened, at));
  assert.ok(compare(opened));
  assert.equal(pairedScore(opened), undefined);
});

test("both Brier scores use option zero and the same three outcomes, even when the model loses", async () => {
  const at = 10 ** 10;
  let v: Voyage = { ...newVoyage(at), id: "0".repeat(32), self: [0, 1, 1] };
  let other: Voyage = { ...newVoyage(at), self: [1, 0, 0] };
  for (const action of [1, 0, 1, 0] as const) {
    v = await choose(v, action, at);
    other = await choose(other, action, at + 99);
  }
  const opened = { ...v, opened: true };
  assert.ok(await intact(opened, at));
  assert.equal(v.tomorrow?.hash, "466e5d17ed8c78202d0a52ebb7eaa0c2ba9f94a9dd6793d16c7a2e73b5b965f9");
  const score = pairedScore(opened)!;
  const own = (0.6002 ** 2 + 0.5066 ** 2 + 0.5832 ** 2) / 3;
  const baseline = (0.535 ** 2 + 0.4796 ** 2 + 0.5472 ** 2) / 3;
  assert.ok(Math.abs(score.own - own) < 1e-12);
  assert.ok(Math.abs(score.baseline - baseline) < 1e-12);
  assert.ok(Math.abs(score.gain - (baseline - own)) < 1e-12);
  assert.ok(score.gain < 0);
  assert.deepEqual(score, pairedScore({ ...other, opened: true }));
  assert.equal(
    pairedScore({ ...opened, forecasts: opened.forecasts.map((f) => ({ ...f, p: 0 })) }),
    undefined,
  );
});
