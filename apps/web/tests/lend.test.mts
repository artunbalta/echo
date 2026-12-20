/**
 * A copy of what an echo has learned, lent to a room (DECISIONS C119), from the page's side and the web app's.
 *
 * What is held: the web app vouches for a copy only with a yes, keeps nothing of it and is never sent more than its
 * fingerprint; the copy the worker makes out of somebody's play is one a room's own reader takes, leans as the point does
 * and leaves the point as it was; it is made when there is enough to make it from and not again before there is more; an
 * erasure and a no leave none behind, also one that was being made; "not me" of a moment far away moves the point away
 * from what was done there, and the point that moved is the one that is kept; and what an echo may begin by itself in a
 * room is what it may on the page.
 *
 * Run:  node --import tsx --test tests/lend.test.mts   (in apps/web)
 */
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { CHI, HEAD, O, PACKED, SECTORS, SOURCE, T, THINGS, TICK, apart, describe, guess, kindNo, momentText, newGuess, newSight, pack, readMoment, type Enc, type Probe, type Weights } from "@echo/brain";
import { STAND_IN, type CopySeal } from "@echo/shared";
import { signIdentity } from "@echo/shared/identity";
import { verifyBrief } from "@echo/shared/standin";
import { FREE } from "@echo/sim";

process.env.VILLAGE_STORE = "memory";
const require_ = createRequire(import.meta.url);
const SERVER_ONLY = require_.resolve("server-only");
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;

const STANDIN = await import("../src/app/api/echo/standin/route");
const { resetMemoryStore } = await import("../src/lib/villageStore");
const { Mind } = await import("../src/lib/brain/mind");
const { MAY } = await import("../src/lib/brain/play");
const { eraseBrain } = await import("../src/lib/brain/store");
const { setWriting } = await import("../src/lib/brain/writing");
const { RECAP_KEY, recapKey } = await import("../src/lib/recap");
const LEND = await import("../src/lib/lend");
const { readCopy } = await import("../../realtime/src/mind");
import type { FromMind, Mind as MindType } from "../src/lib/brain/mind";
import type { Made } from "../src/lib/brain/copy";

const weights = JSON.parse(readFileSync(resolve(import.meta.dirname, "../public/brain/v1.json"), "utf8")) as Weights;
const SECRET = "lend-secret-aaaa";
const ME = "e1f3e0fc-1111-4222-8333-444455550003";
const saved = { secret: process.env.ECHO_IDENTITY_SECRET };
before(() => void (process.env.ECHO_IDENTITY_SECRET = SECRET));
after(() => void (process.env.ECHO_IDENTITY_SECRET = saved.secret));
beforeEach(() => {
  resetMemoryStore();
  LEND.dropLending();
});

const auth = { authorization: `Bearer ${signIdentity(ME, SECRET, Date.now())}`, "content-type": "application/json" };
const post = (body: unknown) => STANDIN.POST(new Request("https://echo.test/api/echo/standin", { method: "POST", headers: auth, body: JSON.stringify(body) }));
const sealOf = (m: Made): CopySeal => ({ net: m.net, sha256: createHash("sha256").update(m.text).digest("hex") });

/** The worker's mind with nothing to keep it in, and what it says. */
async function mind(): Promise<{ mind: MindType; said: FromMind[]; ask<K extends FromMind["kind"]>(m: Parameters<MindType["hear"]>[0], kind: K): Extract<FromMind, { kind: K }> }> {
  const said: FromMind[] = [];
  const m = new Mind({ weights: async () => weights, skill: async () => null, store: async () => null, post: (x) => void said.push(x), later: (fn) => void setImmediate(fn) });
  for (let i = 0; i < 50 && !m.live; i++) await new Promise((r) => setTimeout(r, 5));
  await new Promise((r) => setTimeout(r, 5));
  return {
    mind: m,
    said,
    ask(q, kind) {
      const from = said.length;
      m.hear(q);
      return said.slice(from).find((x) => x.kind === kind) as never;
    },
  };
}

/** Somebody who walks and stops among a few things, as the sense writes them. `turns`: which way they go when something is near. */
function play(m: MindType, ticks: number, seed = 11): void {
  const row = new Float32Array(TICK);
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let until = 0, going = 1, x = 0, h = 0;
  for (let k = 0; k < ticks; k++) {
    if (k >= until) (until = k + 10 + Math.floor(rnd() * 40)), (going = rnd() < 0.6 ? 1 : 0), (h += (rnd() - 0.5) * 1.5);
    x += going * 0.165;
    row.fill(0);
    row[T.t] = k / 10;
    row[T.source] = SOURCE.person;
    row[T.stepF] = going * 0.165;
    row[T.speed] = going * 1.65;
    row[T.free] = 10;
    row[T.n] = 2;
    row[HEAD + O.slot] = 1;
    row[HEAD + O.kind] = kindNo("bench");
    row[HEAD + O.distM] = 2 + Math.sin(x / 3);
    row[HEAD + O.bearing] = h;
    row[HEAD + O.verbs] = 3;
    const o = HEAD + (TICK - HEAD) / THINGS;
    row[o + O.slot] = 2;
    row[o + O.kind] = kindNo("villager");
    row[o + O.distM] = 6 + 3 * Math.sin(x / 5);
    row[o + O.bearing] = h + 1;
    const buf = new ArrayBuffer(PACKED);
    pack(row, new DataView(buf));
    m.hear({ kind: "tick", buf });
  }
}

test("the web app vouches for a copy by its fingerprint, with a yes and not without, and is sent nothing else of it", async () => {
  const seal = { net: "v1", sha256: "ab".repeat(32) };
  assert.equal((await post({ copy: seal })).status, 409, "nothing is vouched for before a yes");
  assert.equal((await post({ on: true })).status, 200);
  for (const copy of [null, "", {}, { net: "v1" }, { net: "v 1\n", sha256: seal.sha256 }, { net: "v1", sha256: "ab" }, { ...seal, sha256: seal.sha256.toUpperCase() }]) assert.equal((await post({ copy })).status, 400, JSON.stringify(copy));
  const r = await post({ copy: seal });
  assert.equal(r.status, 200);
  const d = (await r.json()) as { on: boolean; brief: string; lent: string };
  assert.equal(d.on, true);
  const one = verifyBrief(d.brief, [SECRET], Date.now())!, two = verifyBrief(d.lent, [SECRET], Date.now())!;
  assert.equal(one.copy, undefined, "the brief a room from before can read says nothing of a copy");
  assert.deepEqual(two, { ...one, copy: seal }, "and the other is the same brief with the copy in it");
  // a word more in the question changes nothing: it is not read
  const more = (await (await post({ copy: { ...seal, text: "the copy itself" } })).json()) as { lent: string };
  assert.deepEqual(verifyBrief(more.lent, [SECRET], Date.now())!.copy, seal);
  const get = (await (await STANDIN.GET(new Request("https://echo.test/api/echo/standin", { headers: auth }))).json()) as Record<string, unknown>;
  assert.equal(get.lent, undefined);
  assert.equal(JSON.stringify(get).includes(seal.sha256), false, "nothing of it was kept");
  assert.equal((await post({ on: false })).status, 200);
  assert.equal((await post({ copy: seal })).status, 409, "nor after a no");
});

test("the copy made of somebody's play is one a room takes, leans as the point does, and leaves the point as it was", async () => {
  const { mind: m, ask } = await mind();
  assert.equal(ask({ kind: "copy" }, "copy").made, null, "nobody has played: there is nobody to copy");
  play(m, 3000);
  const was = m.live!.point.hash();
  const began = performance.now();
  const made = ask({ kind: "copy" }, "copy").made!;
  const took = performance.now() - began;
  assert.equal(m.live!.point.hash(), was, "making a copy moved the point");
  assert.equal(made.net, "v1");
  assert.equal(made.ticks, 3000);
  assert.ok(Buffer.byteLength(made.text) < STAND_IN.copyMaxBytes, `${made.text.length}`);
  const got = readCopy(made.text, sealOf(made));
  assert.ok("mind" in got, "a room would not take it");
  // moments it was not made from: the second half of every two and a half seconds
  const fresh: Probe[] = [];
  m.live!.point.ask(m.live!.now.sight.zn);
  for (let k = 0; k < 40; k++) play(m, 13, 100 + k), fresh.push({ sight: structuredClone(m.live!.now.sight), chi: m.live!.now.chi.slice() });
  const kl = apart(m.live!.point, got.mind.copy, fresh);
  assert.ok(kl < 0.05, `${kl} nats from the point it was made of, which has learned a minute since`);
  assert.equal(made.text.includes("\"z\""), false);
  console.log(`    a copy of five minutes: ${(made.text.length / 1024).toFixed(1)} KB, ${took.toFixed(0)} ms, ${kl.toFixed(4)} nats`);
});

test("a page that has only just opened makes one all the same, from moments the point remembers", async () => {
  const { mind: m } = await mind();
  play(m, 3000);
  const kept = m.live!.save();
  const said: FromMind[] = [];
  const again = new Mind({ weights: async () => weights, skill: async () => null, store: async () => ({ point: async () => ({ at: Date.now(), net: "v1", ticks: 3000, data: kept }), pen: async () => null, close: () => {}, keep: async () => {}, thin: async () => {} }) as never, post: (x) => void said.push(x), later: (fn) => void setImmediate(fn) });
  for (let i = 0; i < 50 && !again.live; i++) await new Promise((r) => setTimeout(r, 5));
  await new Promise((r) => setTimeout(r, 5));
  again.hear({ kind: "copy" });
  const made = said.find((x) => x.kind === "copy")!.made!;
  assert.ok("mind" in readCopy(made.text, sealOf(made)));
  assert.equal((JSON.parse(made.text) as { probes: number }).probes, Math.min(48, again.live!.point.n), "it was tried on nothing");
  assert.ok(again.live!.point.n > 0);
});

/** A page's brain as `lend.ts` sees it. */
const someone = (ticks: number, net = "v1") => {
  const s = { made: 0, report: { ticks, net: { version: net } } as never, copy: async () => (s.made++, { net, text: `{"copy":${s.made}}`, ticks: (s.report as { ticks: number }).ticks }) };
  return s;
};

test("one copy once there is a minute of them, another when a few minutes have passed and a minute more was learned", async () => {
  const b = someone(500);
  assert.equal(await LEND.renew(["v1"], b, 0), false, "too little to be anybody");
  (b.report as { ticks: number }).ticks = 700;
  assert.equal(await LEND.renew([], b, 1000), false, "a server that has no network");
  assert.equal(await LEND.renew(["v0"], b, 1000), false, "a server that has another");
  assert.equal(b.made, 0);
  assert.equal(await LEND.renew(["v0", "v1"], b, 1000), true);
  const first = LEND.lending()!;
  assert.equal(first.sha256, createHash("sha256").update(first.text).digest("hex"));
  (b.report as { ticks: number }).ticks = 9000;
  assert.equal(await LEND.renew(["v1"], b, 60_000), false, "too soon");
  (b.report as { ticks: number }).ticks = 900;
  assert.equal(await LEND.renew(["v1"], b, 10 * 60_000), false, "too little is new");
  (b.report as { ticks: number }).ticks = 1400;
  assert.equal(await LEND.renew(["v1"], b, 10 * 60_000), true);
  assert.notEqual(LEND.lending()!.sha256, first.sha256);
  assert.equal(b.made, 2);
});

test("an erasure and a no leave none, take one that was being made with them, and the key to what a room told goes too", async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, "localStorage"), kept = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
  for (const end of [() => Promise.resolve(LEND.dropLending()), () => eraseBrain()]) {
    const b = someone(700);
    assert.equal(await LEND.renew(["v1"], b, 0), true);
    assert.ok(LEND.lending());
    const key = recapKey();
    assert.ok(key && recapKey() === key && kept.get(RECAP_KEY) === key);
    await end();
    assert.equal(LEND.lending(), null);
    assert.equal(kept.has(RECAP_KEY), false, "what a room told could still be opened");
    let give!: (m: Made) => void;
    const slow = { report: b.report, copy: () => new Promise<Made>((ok) => (give = ok)) };
    const going = LEND.renew(["v1"], slow, 0);
    await end();
    give({ net: "v1", text: "{}", ticks: 700 });
    assert.equal(await going, false);
    assert.equal(LEND.lending(), null, "a copy came back after it was erased");
  }
  if (had) Object.defineProperty(globalThis, "localStorage", had);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

test("the yes to how they write taken back: the copy with it in goes at once, and one that was being made; a first no takes nothing", async (t) => {
  const had = Object.getOwnPropertyDescriptor(globalThis, "localStorage"), kept = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
  t.after(() => (had ? Object.defineProperty(globalThis, "localStorage", had) : void delete (globalThis as { localStorage?: unknown }).localStorage));
  const b = someone(700);
  assert.equal(await LEND.renew(["v1"], b, 0), true);
  const key = recapKey();
  setWriting(false);
  assert.ok(LEND.lending(), "there was nothing of it in this one");
  setWriting(true);
  assert.ok(LEND.lending(), "and a yes is no reason to make it again before its time");
  setWriting(false);
  assert.equal(LEND.lending(), null, "it would have been used for as long as three quarters of an hour");
  assert.equal(recapKey(), key, "what a room told of their echo is still theirs to read");
  // and the next look makes another, without waiting three minutes
  assert.equal(await LEND.renew(["v1"], b, 1000), true);
  setWriting(true);
  LEND.dropLending();
  let give!: (m: Made) => void;
  const going = LEND.renew(["v1"], { report: b.report, copy: () => new Promise<Made>((ok) => (give = ok)) }, 2000);
  setWriting(false);
  give({ net: "v1", text: '{"pen":[0,0,0,0,0,0]}', ticks: 700 });
  assert.equal(await going, false);
  assert.equal(LEND.lending(), null);
});

test("\"not me\" of a moment somewhere else moves the point away from what was done there, and that is what is kept", async () => {
  const { mind: m, ask } = await mind();
  play(m, 2400);
  const { live } = m, { row } = live!.now;
  // a moment an echo had in a room: what it saw, written down there
  const there = momentText((live as unknown as { ring: { enc: Enc }[] }).ring[live!.at]!.enc, row);
  const seen = readMoment(there)!, at = newSight(), say = new Float32Array(THINGS * CHI);
  live!.net.see(seen.enc, seen.row, at), describe(seen.enc, say);
  const now = () => (live!.point.ask(at.zn), guess(at, say, live!.point.lean(), newGuess()));
  const before = now(), act = 0, goal = 1 + (before.goal.slice(1, SECTORS).indexOf(Math.max(...before.goal.slice(1, SECTORS)))), p = before.rate[act]!, g = before.goal[goal]!, body = before.a.slice();
  assert.ok(at.pairs > 0, "nothing was on offer there");
  const hash = live!.point.hash();
  assert.equal(ask({ kind: "notMe", moment: there, did: { act } }, "notMe").moved, true);
  assert.ok(now().rate[act]! < p, `${p} ${now().rate[act]}`);
  assert.equal(ask({ kind: "notMe", moment: there, did: { goal } }, "notMe").moved, true);
  assert.ok(now().goal[goal]! < g);
  assert.ok(now().a.every((v, i) => Math.abs(v - body[i]!) < 1e-6), "how they walk is as it was");
  assert.notEqual(live!.point.hash(), hash);
  assert.equal(ask({ kind: "notMe", moment: "nothing that can be read", did: { act } }, "notMe").moved, false);
  assert.equal(live!.point.seen, 2400, "it counted as play");
});

test("what it may begin by itself in a room is what it may on the page", () => {
  assert.deepEqual([...FREE].sort((a, b) => a - b), [...MAY].sort((a, b) => a - b));
  assert.ok(MAY.length > 20);
});
