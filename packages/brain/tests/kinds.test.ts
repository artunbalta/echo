import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verbsOf } from "@echo/planet";
import { ACTS, ACT_PSI, KINDS, PSI, actNo, groupOf, kindNo, verbIndex } from "../src/index";
// @ts-expect-error a plain script
import { render } from "../scripts/kinds.mjs";

test("the list of kinds is the world's own, and no number has moved", () => {
  assert.equal(readFileSync(new URL("../src/kinds.gen.ts", import.meta.url), "utf8"), render(), "run `npm run kinds -w @echo/brain`");
});

test("every act has a number, and the number finds it again", () => {
  for (const [i, a] of ACTS.entries()) {
    assert.equal(actNo(a.kind, a.verb), i + 1);
    assert.equal(verbIndex(a.kind, a.id), a.verb);
  }
  assert.equal(actNo(0, 0), 0);
  assert.equal(actNo(1, 99), 0);
  assert.equal(kindNo("no such thing"), 0);
  assert.equal(groupOf(0), -1);
  for (const k of KINDS) if (k.kind !== "person" && k.kind !== "bird") assert.equal(k.verbs.length, verbsOf(k.kind as never).length);
  assert.ok(KINDS.length < 255 && KINDS.every((k) => k.verbs.length <= 8), "a kind's number and its verbs each fit a byte");
});

test("two acts are as near as the words they share", () => {
  const dot = (a: number, b: number) => ACT_PSI.subarray((a - 1) * PSI, a * PSI).reduce((s, v, i) => s + v * ACT_PSI[(b - 1) * PSI + i], 0);
  const at = (k: string, v: string) => actNo(kindNo(k), verbIndex(kindNo(k), v));
  assert.ok(Math.abs(dot(at("bench", "sit"), at("bench", "sit")) - 1) < 1e-5);
  const twins = dot(at("bench", "sit"), at("boulder", "sit"));
  const strangers = dot(at("bench", "sit"), at("house", "force-door"));
  assert.ok(twins > 0.6 && strangers < 0.45, `${twins} ${strangers}`);
});
