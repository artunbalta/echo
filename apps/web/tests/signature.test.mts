/**
 * How somebody's echo plays, sent to Forenod once a day for the question that is asked in the dark (docs/MODEL.md).
 *
 * What is held: without a yes nothing is asked of the echo and nothing is sent; with one, not before ten minutes of them are
 * learned and not twice a day; what is sent is sixty-four numbers, a name and a count, as Forenod takes it, and not the point;
 * an erasure asks Forenod for what it has, once, and goes on asking until it has gone; and nobody else is asked anything.
 *
 * Run:  node --import tsx --test tests/signature.test.mts   (in apps/web)
 */
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Live, Net, compile, type Weights } from "@echo/brain";
import { dark } from "@forenod/api";

import { THERE_KEY, eraseThere, markThere } from "../src/lib/atForenod";
import { AGAIN_MS, TICKS, lendSignature, type Door, type Hands } from "../src/lib/signature";
import { netOf, signatureOf } from "../src/lib/signatureMake";
import { somebody } from "../../../packages/brain/tests/helpers";

const T = Date.UTC(2026, 11, 20, 9);
const read = (f: string) => JSON.parse(readFileSync(resolve(import.meta.dirname, "../public/brain", f), "utf8"));
const SIG = Array.from({ length: 64 }, (_, i) => i / 100);

function hands(door: Partial<Door>, ticks: number | null, over: Partial<Hands> = {}): Hands & { did: string[]; sent: unknown[] } {
  const did: string[] = [], sent: unknown[] = [];
  return {
    did,
    sent,
    ask: async () => (did.push("ask"), { on: true, net: null, at: null, ...door }),
    copy: async () => (did.push("copy"), ticks === null ? null : { net: "v1", text: "{}", ticks }),
    make: async () => (did.push("make"), SIG),
    send: async (x) => (did.push("send"), void sent.push(x)),
    now: () => T,
    ...over,
  };
}

test("without a yes the echo is not even asked", async () => {
  const h = hands({ on: false }, 90_000);
  assert.equal(await lendSignature(h), "off");
  assert.deepEqual(h.did, ["ask"]);
});

test("not before ten minutes of them, and not twice a day", async () => {
  const few = hands({}, TICKS - 1);
  assert.equal(await lendSignature(few), "few");
  assert.deepEqual(few.did, ["ask", "copy"]);
  assert.equal(await lendSignature(hands({}, null)), "few");
  const soon = hands({ at: new Date(T - AGAIN_MS + 1000).toISOString() }, 90_000);
  assert.equal(await lendSignature(soon), "soon");
  assert.deepEqual(soon.did, ["ask"]);
  assert.equal(await lendSignature(hands({ at: new Date(T - AGAIN_MS - 1000).toISOString() }, 90_000)), "sent");
  // what Forenod asks for and what the page waits for are the same ten minutes
  assert.equal(TICKS, dark.TICKS);
});

test("the numbers are read off under the network the copy was made for, and not under the newest (C128)", () => {
  const v1 = read("v1.json") as Weights, list = (read("moments.json") as { moments: string[] }).moments.slice(0, 8), live = new Live({ weights: v1 });
  for (const r of somebody(77, 2000)) live.step(r);
  const text = JSON.stringify(compile(live.point, live.net, live.held(48)));
  assert.equal(netOf(text), "v1");
  assert.equal(signatureOf(v1, list, text).length, 64);
  assert.throws(() => signatureOf({ ...v1, version: "v2" }, list, text), /a copy for v1 under v2/);
  const src = readFileSync(resolve(import.meta.dirname, "../src/lib/signature.worker.ts"), "utf8");
  assert.ok(src.includes("loadWeights(undefined, netOf(e.data))"), "the worker loads another network than the copy's");
});

test("what could not be made is not sent", async () => {
  const h = hands({}, 90_000, { make: async () => null });
  assert.equal(await lendSignature(h), "cannot");
  assert.deepEqual(h.sent, []);
});

test("what is sent is what Forenod takes and nothing else, made from a real copy", async () => {
  const weights = read("v1.json") as Weights, net = new Net(weights), live = new Live({ weights: net });
  for (const r of somebody(77, 6200)) live.step(r);
  const text = JSON.stringify(compile(live.point, net, live.held(48)));
  const h = hands({}, 90_000, {
    copy: async () => ({ net: net.version, text, ticks: live.point.seen }),
    make: async (t) => signatureOf(weights, read("moments.json").moments, t),
  });
  assert.equal(await lendSignature(h), "sent");
  const [x] = h.sent as [Record<string, unknown>];
  assert.deepEqual(Object.keys(x).sort(), ["net", "sig", "ticks"]);
  assert.deepEqual(dark.SignIn.parse(x), x);
  assert.ok((x.sig as number[]).some((v) => Math.abs(v) > 1e-3), "it says nothing of them");
  assert.ok(JSON.stringify(x).length < 1200, "more went than sixty-four numbers");
  // a copy for another network is refused and not read as if it were for this one
  assert.throws(() => signatureOf(weights, read("moments.json").moments, JSON.stringify({ ...JSON.parse(text), net: "v9" })));
});

test("the worker and the page hand on the numbers and keep the copy where it is", () => {
  const src = (f: string) => readFileSync(resolve(import.meta.dirname, "../src", f), "utf8");
  // the page's side never reads the copy, and Forenod's address is asked by the hook alone
  assert.equal((src("lib/signature.ts").match(/made\.text/g) ?? []).length, 1);
  assert.doesNotMatch(src("lib/signature.worker.ts"), /v1\/|localStorage|indexedDB/);
  assert.match(src("components/world/useSignature.ts"), /ask\("\/shadow", x\)/);
});

// ── an erasure ──────────────────────────────────────────────────────────────────────
const store = new Map<string, string>();
const asked: string[] = [];
let answer: () => Promise<Response> = async () => new Response('{"ok":true}');
beforeEach(() => {
  store.clear();
  asked.length = 0;
  answer = async () => new Response('{"ok":true}');
  const g = globalThis as Record<string, unknown>;
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  g.fetch = async (url: string, o: { method?: string }) => (asked.push(`${o.method} ${url}`), answer());
});

test("an erasure asks Forenod for what it has, where it may have something, and nobody else is asked", async () => {
  assert.equal(await eraseThere(), true);
  assert.deepEqual(asked, []);
  markThere();
  assert.equal(await eraseThere(), true);
  assert.deepEqual(asked, ["DELETE /v1/walks", "DELETE /v1/shadow"]);
  assert.equal(store.has(THERE_KEY), false);
});

test("what could not be taken back is remembered, and asked for again", async () => {
  markThere();
  for (const bad of [async () => new Response("{}", { status: 503 }), async () => Promise.reject(new Error("offline"))]) {
    answer = bad;
    assert.equal(await eraseThere(), false);
    assert.equal(store.get(THERE_KEY), "1");
  }
  answer = async () => new Response("{}");
  assert.equal(await eraseThere(), true);
  assert.equal(store.has(THERE_KEY), false);
});

test("the one place that erases a person goes there too, and a guest on somebody else's machine does not", () => {
  const src = readFileSync(resolve(import.meta.dirname, "../src/lib/knowable/erase.ts"), "utf8");
  assert.match(src, /opts\.count === false \? null : eraseThere\(\)/);
});
