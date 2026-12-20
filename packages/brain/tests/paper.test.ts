/**
 * The paper's numbers come out of measurements and from nowhere else (docs/paper/fill.mjs): a blank without a number is
 * refused, a number typed among the measured ones is refused, and every blank there is either has its number or waits
 * for real people.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const PAPER = join(import.meta.dirname, "../../../docs/paper");
// @ts-expect-error a plain script, without types
const { fill, write, ofPeople } = (await import("../../../docs/paper/fill.mjs")) as { fill: (text: string, numbers: unknown) => { out: string; missing: string[]; typed: string[] }; write: (v: unknown, how?: string) => string; ofPeople: (h: Record<string, unknown>) => { why: string; tell: string[] } };

test("a number is written the way its blank says, and what is no number is refused", () => {
  assert.deepEqual([write(6.74, ".1"), write(0.6833, "%"), write(0.6833, "%.1"), write(-0.0123, "+.3"), write(0.0123, "+.3"), write(1140, ","), write(0.00366, "p"), write(0.00001, "p"), write(-0.0001, "+.2")], ["6.7", "68 %", "68.3 %", "−0.012", "+0.012", "1,140", "0.0037", "less than 0.0001", "0.00"]);
  for (const v of [NaN, null, undefined, Infinity, {}]) assert.throws(() => write(v, ".1"));
  assert.throws(() => write(1, "as you like"));
});

test("nothing is filled that was not measured, and nothing measured may be typed by hand", () => {
  const r = fill("<!-- measured -->\n### 6.1 Title\nT3: [[a.b:.1]] of ten, [[a.c]] more, Table 2.\n<!-- /measured -->\nplain 12", { a: { b: 6.66 } });
  assert.deepEqual([r.missing, r.typed], [["a.c"], []]);
  assert.ok(r.out.includes("T3: 6.7 of ten, [[a.c]] more"));
  assert.equal(fill("<!-- measured -->\nT3: 7 of ten\n<!-- /measured -->", {}).typed.length, 1);
});

test("every blank of the draft has its number, or is about people who have not played yet", { skip: !existsSync(join(PAPER, "numbers.json")) }, () => {
  const { human: _, ...numbers } = JSON.parse(readFileSync(join(PAPER, "numbers.json"), "utf8")), { missing, typed } = fill(readFileSync(join(PAPER, "DRAFT.md"), "utf8"), numbers);
  assert.deepEqual(missing.filter((m) => !m.startsWith("human.")), []);
  assert.deepEqual(typed, []);
  assert.ok(missing.length > 0 || existsSync(join(PAPER, "human.json")), "numbers about people, and no file of people");
});

test("a file speaks for people only if people played, enough of them, with their own days, and the control does not leak", () => {
  const h = { who: "people", shuffled: false, enough: true, control: [1, 0, 3, 1, 2], looked: 1, builds: 1 };
  assert.deepEqual(ofPeople(h), { why: "", tell: [] });
  for (const no of [{ who: "not said" }, { shuffled: true }, { enough: false }, { control: [3, 0, 4, 1, 1] }]) assert.ok(ofPeople({ ...h, ...no }).why, JSON.stringify(no));
  assert.equal(ofPeople({ ...h, control: undefined, looked: 3, builds: 2 }).tell.length, 3);
  // all ten with a mouse is as it should be; five and five is told
  assert.deepEqual([ofPeople({ ...h, hands: { mouse: 10, pad: 0 } }).tell, ofPeople({ ...h, hands: { mouse: 6, pad: 4 } }).tell], [[], ["6 with a mouse and 4 with a touchpad"]]);
});
