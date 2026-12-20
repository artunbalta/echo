/**
 * How a line is being written (C129, lib/brain/writing.ts): what is seen of it is when the box changed and how many letters
 * stood in it, and nothing is seen before a yes.
 *
 * Run:  node --import tsx --test apps/web/tests/writing.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { Line, WRITING_KEY, onWriting, setWriting, writing } from "../src/lib/brain/writing";

/** Somebody typing: one letter every so often, from a time on. */
const type = (l: Line, at: number, from: number, to: number, key: number): number => {
  for (let n = from; n !== to; ) {
    const was = n;
    n += to > from ? 1 : -1;
    l.now((at += key), n, was);
  }
  return at;
};

test("when they began, how long they typed, where they stopped and what they took back", () => {
  const l = new Line();
  l.turn(10);
  // the first letter after three seconds; ten letters, a stop of four seconds, three taken back, eight more
  let at = type(l, 12.8, 0, 10, 0.2);
  at = type(l, at + 3.8, 10, 7, 0.2);
  at = type(l, at, 7, 15, 0.2);
  assert.deepEqual(l.sent(at + 0.3), [3, 4.1, 4, 15, 3]);
  // said and gone: the next one is another line, and needs a turn of its own
  assert.equal(l.sent(at + 1), null);
  l.turn(40);
  at = type(l, 40.9, 0, 4, 0.1);
  // thought about before it was sent: that is a stop as well
  assert.deepEqual(l.sent(at + 5), [1, 0.3, 5, 4, 0]);
});

test("a line nobody typed is none: spoken, picked, pasted in, or with nobody waiting for it", () => {
  const pasted = new Line();
  pasted.turn(0);
  pasted.now(2, 90, 0);
  assert.equal(pasted.sent(3), null);
  const nobody = new Line();
  type(nobody, 1, 0, 8, 0.2);
  assert.equal(nobody.sent(4), null);
  const empty = new Line();
  empty.turn(0);
  type(empty, type(empty, 1, 0, 5, 0.2), 5, 0, 0.2);
  assert.equal(empty.sent(9), null);
  // a word the keyboard finished is their writing all the same
  const helped = new Line();
  helped.turn(0);
  helped.now(1, 3, 0);
  helped.now(1.5, 12, 3);
  assert.deepEqual(helped.sent(2), [1, 1, 0, 12, 0]);
  // put back into the box after it could not be sent, or half written when they said yes
  const back = new Line();
  back.turn(0);
  back.now(1, 13, 12);
  assert.equal(back.sent(2), null);
  back.turn(3);
  type(back, 3.5, 0, 6, 0.1);
  assert.ok(back.sent(5), "and the next one is theirs again");
});

test("another line from them while somebody is writing does not begin it again", () => {
  const l = new Line();
  l.turn(0);
  const at = type(l, 1.8, 0, 10, 0.2);
  l.turn(at);
  type(l, at, 10, 12, 0.2);
  assert.equal(l.sent(at + 0.5)![0], 2);
});

test("asked once: not asked, yes, no; and no page that cannot keep the answer breaks", () => {
  const kept = new Map<string, string>(), g = globalThis as { localStorage?: unknown };
  assert.equal(writing(), null, "a page with no store of its own");
  setWriting(true);
  g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  let heard = 0;
  const off = onWriting(() => heard++);
  assert.equal(writing(), null);
  setWriting(true);
  assert.deepEqual([writing(), kept.get(WRITING_KEY)], [true, "1"]);
  setWriting(false);
  assert.equal(writing(), false);
  off();
  setWriting(true);
  assert.equal(heard, 2);
  delete g.localStorage;
});

test("said in another window it holds in this one at once, and whatever else is kept there says nothing of it", async (t) => {
  const on = new Map<string, (e: { key: string | null }) => void>(), here = globalThis as { addEventListener?: unknown };
  here.addEventListener = (what: string, fn: (e: { key: string | null }) => void) => void on.set(what, fn);
  t.after(() => delete here.addEventListener);
  // opened now, as the page opens it: with something there that can be listened to
  const require = createRequire(import.meta.url), file = require.resolve("../src/lib/brain/writing.ts");
  delete require.cache[file];
  let told = 0;
  (require(file) as { onWriting: typeof onWriting }).onWriting(() => told++);
  on.get("storage")!({ key: "something.else" });
  assert.equal(told, 0);
  on.get("storage")!({ key: WRITING_KEY });
  assert.equal(told, 1);
});

test("the talk box hands over a length and never a letter, and only after a yes", () => {
  const src = readFileSync(fileURLToPath(new URL("../src/components/world/VillagerTalk.tsx", import.meta.url)), "utf8");
  const uses = src.split("\n").filter((l) => /pen\.current\./.test(l)).map((l) => l.trim());
  assert.deepEqual(uses.map((l) => /pen\.current\.(\w+)\((.*)\);/.exec(l)!.slice(1)), [
    ["turn", "performance.now() / 1000"],
    ["sent", "performance.now() / 1000"],
    ["now", "performance.now() / 1000, next.length, draft.length"],
  ]);
  assert.match(src, /if \(writing\(\)\) pen\.current\.now\(/);
  assert.match(src, /if \(how && writing\(\)\) doings\.wrote\(how\);/);
});
