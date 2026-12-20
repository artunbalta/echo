/**
 * The short story of what an echo did in a room, as its person reads it, and "not me" of a line of it (DECISIONS C119): from the copy
 * their own page made, through ten minutes of the room's own playing of it, back to the point in their browser.
 *
 * What is held: every line reads as words in both languages and has no score in it; nobody in it is said to be a person, a villager or
 * an echo; "not me" raises what the echo has to show where the line is of a moment, and moves the point away from what was chosen
 * wherever the moment came with it, and says so when it could do neither; the web app keeps the story for its person only, with the
 * moments closed, and hands them back as they came; this browser's key opens them and another's does not.
 *
 * Run:  node --import tsx --test tests/recap.test.mts   (in apps/web)
 */
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { KINDS, PACKED, newTick, pack, rng, type Weights } from "@echo/brain";
import { RECAP, TALK_KIND, readRecap, type AwayEntry, type AwayReport, type Recap, type RecapLine } from "@echo/shared";
import { signIdentity } from "@echo/shared/identity";
import { closeFor, signReport } from "@echo/shared/standin";
import { flip, invent, openVillage } from "@echo/sim";

process.env.VILLAGE_STORE = "memory";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-stub";
const require_ = createRequire(import.meta.url);
const SERVER_ONLY = require_.resolve("server-only");
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;

const KEEPING = await import("../src/app/api/echo/keeping/route");
const STANDIN = await import("../src/app/api/echo/standin/route");
const { awayColumn, awayLines, resetMemoryStore } = await import("../src/lib/villageStore");
const { Mind } = await import("../src/lib/brain/mind");
const { RECAP_KEY, opened, recapKey } = await import("../src/lib/recap");
const { notMe, recapWords } = await import("../src/components/world/Recap");
const { readCopy } = await import("../../realtime/src/mind");
const { Home } = await import("../../realtime/src/played");
const { Trail, advanceKept, keepBody } = await import("../../realtime/src/echoBody");
import type { FromMind, Mind as MindType } from "../src/lib/brain/mind";
import type { KeptBody } from "../../realtime/src/echoBody";

const weights = JSON.parse(readFileSync(resolve(import.meta.dirname, "../public/brain/v1.json"), "utf8")) as Weights;
const SECRET = "recap-secret-aaaa", ME = "e1f3e0fc-1111-4222-8333-444455550003", CELL = "84dcee5ffffffff";
const saved = { secret: process.env.ECHO_IDENTITY_SECRET, vercel: process.env.VERCEL_ENV, fetch: globalThis.fetch };
const store = new Map<string, string>();
before(() => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/rpc/rate_limit_hit")) return new Response("1", { status: 200, headers: { "content-type": "application/json" } });
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
  process.env.ECHO_IDENTITY_SECRET = SECRET;
  process.env.VERCEL_ENV = "production";
  (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
});
after(() => {
  process.env.ECHO_IDENTITY_SECRET = saved.secret;
  process.env.VERCEL_ENV = saved.vercel;
  globalThis.fetch = saved.fetch;
});
beforeEach(() => {
  resetMemoryStore();
  store.clear();
});

/** The worker's mind, after an invented person has played three minutes of a village under it. */
async function played(): Promise<MindType & { said: FromMind[] }> {
  const said: FromMind[] = [];
  const m = new Mind({ weights: async () => weights, skill: async () => null, store: async () => null, post: (x) => void said.push(x), later: (fn) => void setImmediate(fn) });
  for (let i = 0; i < 50 && !m.live; i++) await new Promise((r) => setTimeout(r, 5));
  const v = openVillage({ cell: CELL, day: 12490, hour: 9, seed: 5 }), b = v.body({ ref: "body:me", seed: "5" }), who = invent(5).in(b, 0), row = newTick();
  for (let k = 0; k < 1800; k++) {
    v.tick(), b.sense(row);
    const buf = new ArrayBuffer(PACKED);
    pack(row, new DataView(buf));
    m.hear({ kind: "tick", buf });
    who.tick(row);
  }
  return Object.assign(m, { said });
}

const MORNING = Date.UTC(2026, 11, 19, 9);
/** Twelve minutes of a room with their echo in it, somebody beside it for a while: what it did, as the room tells it. */
function kept(text: string, may: "watch" | "act"): { recap: Recap; log: AwayEntry[] } {
  const got = readCopy(text, { net: "v1", sha256: createHash("sha256").update(text).digest("hex") });
  assert.ok("mind" in got);
  const home = new Home(CELL, MORNING, (id) => `the look of ${id}`), a = home.village.ground.arrival, r = rng(4);
  const at = { x: a.x, y: flip(a.y), yaw: Math.PI / 2 - a.heading, speed: 0, activity: "stand" as const };
  const calls = { greeting: { call: "greet-warm", p: 0.8, may }, "lost-purse": { call: "leave", p: 0.7, may }, litter: { call: "tidy", p: 0.7, may }, "spilled-basket": { call: "help", p: 0.7, may }, "narrow-way": { call: "aside", p: 0.7, may } };
  const echo = keepBody(at, new Trail(), { sub: ME, exp: MORNING + 3_600_000, calls }, "echo|unit", MORNING);
  const body: KeptBody = { id: "me", here: true, ...at, echo }, them: KeptBody = { id: "them", here: true, ...at, echo: null };
  echo.play = home.enter("me", at, got.mind, echo, r);
  for (let k = 1; k <= 12 * 1200; k++) {
    advanceKept([body, them], MORNING + k * 50, 50, r, home);
    if (k === 4000) (them.x = body.x + 2), (them.y = body.y), echo.play!.spokenTo("them", true);
    if (k !== 4300) continue;
    const e = { at: MORNING + k * 50, kind: TALK_KIND, call: "answer", p: 0.9, may: "act" as const, did: "answer", said: "I think so, yes." };
    echo.log.push(e), echo.play!.said("them", e);
  }
  return { recap: echo.play!.recap(), log: echo.log };
}

const asRoom = (r: AwayReport, key = SECRET) => {
  const body = JSON.stringify(r);
  return KEEPING.POST(new Request("https://echo.test/api/echo/keeping", { method: "POST", headers: { "content-type": "application/json", "x-echo-room": signReport(body, key) }, body }));
};
const auth = () => ({ authorization: `Bearer ${signIdentity(ME, SECRET, Date.now())}`, "content-type": "application/json" });
const records = async () => ((await (await KEEPING.GET(new Request("https://echo.test/api/echo/keeping", { headers: auth() }))).json()) as { records: AwayReport[] }).records;

const me = await played();
me.said.length = 0;
me.hear({ kind: "copy" });
const made = me.said.find((x) => x.kind === "copy")!.made!;
const quiet = kept(made.text, "watch"), free = kept(made.text, "act");

test("every line is words in both languages, and none of them is a score or says who was a person", () => {
  const lines = [...quiet.recap.lines, ...free.recap.lines];
  for (const what of ["went", "with", "did", "left"]) assert.ok(lines.some((l) => l.what === what), what);
  for (const l of lines) {
    const en = recapWords("en", l), tr = recapWords("tr", l);
    for (const w of [en, tr]) {
      assert.ok(w.head.trim() && !/[{}_]|undefined|NaN|%/.test(w.head + w.more), `${JSON.stringify(l.what)}: ${w.head} · ${w.more}`);
      // what is counted is how long, and nothing else is
      assert.ok(!/\d/.test((w.head + w.more).replace(/\d+ (s|min|sn|dk)\b/g, "").replace(l.who ?? "", "").replace(l.e?.said ?? "", "")), `${w.head} · ${w.more}`);
    }
    if (l.thing && l.what === "went") assert.notEqual(en.head, tr.head, `${l.thing} has a Turkish name`);
    if (l.what === "with") assert.ok(!/villager|person|echo'?s|köylü|insan/i.test(en.head + en.more + tr.head), `${en.head} · ${en.more}`);
  }
  console.log([...quiet.recap.lines.map((l) => [l.what, recapWords("en", l), recapWords("tr", l)] as const)].map(([what, a, b]) => `    ${what}: ${a.head}${a.more && ` · ${a.more}`}  /  ${b.head}${b.more && ` · ${b.more}`}`).join("\n"));
});

test("\"not me\" of a line moves the point away from what was chosen there, and raises what the echo has to show where it is of a moment", async () => {
  const vetoes: AwayEntry[] = [], veto = async (e: AwayEntry) => (vetoes.push(e), true);
  const point = { notMe: async (moment: string, did: NonNullable<RecapLine["chose"]>) => ((me.said.length = 0), me.hear({ kind: "notMe", moment, did }), me.said.find((x) => x.kind === "notMe")!.moved) };
  for (const l of [...quiet.recap.lines, ...free.recap.lines]) {
    const was = me.live!.point.hash(), asked = vetoes.length;
    assert.equal(await notMe(l, veto, point), !!l.m || !!l.e, JSON.stringify({ ...l, m: !!l.m }));
    assert.equal(me.live!.point.hash() !== was, !!l.m, "the point moved, where the moment came with the line");
    assert.equal(vetoes.length > asked, !!l.e, "and what it has to show was raised, where the line is of a moment or a line said");
  }
  // neither can be done: nothing learned on this page, and no moment of C104 in the line
  const bare = quiet.recap.lines.find((l) => l.m && !l.e)!;
  assert.equal(await notMe(bare, veto, { notMe: async () => false }), false);
});

test("the story is kept for its person alone, its moments closed, and only the browser that has the key opens them", async () => {
  const key = recapKey()!;
  assert.equal(recapKey(), key, "one key to a browser");
  const { recap, log } = quiet, moments = recap.lines.flatMap((l, i) => (l.m ? [[i, l.m, l.chose]] : []));
  const bare = recap.lines.map(({ m: _m, chose: _c, ...l }) => l), report: AwayReport = { sub: ME, cell: CELL, room: "WATCH", since: MORNING, until: MORNING + 720_000, log, recap: { metres: recap.metres, lines: bare, sealed: closeFor(key, JSON.stringify(moments))! } };
  assert.equal((await STANDIN.POST(new Request("https://echo.test/api/echo/standin", { method: "POST", headers: auth(), body: JSON.stringify({ on: true }) }))).status, 200);
  const took = await asRoom(report);
  assert.equal(took.status, 200, await took.clone().text());
  assert.equal((await asRoom(report, "not-the-secret")).status, 401);
  const back = (await records())[0]!;
  assert.deepEqual(back.recap, report.recap, "handed back as it came");
  assert.ok(moments.every(([, m]) => !JSON.stringify(back).includes(m as string)), "and what the echo saw cannot be read in it");
  assert.deepEqual(await opened(back.recap!), recap, "opened here, it is the story the room tells its person itself");
  store.set(RECAP_KEY, Buffer.alloc(32, 9).toString("base64"));
  assert.deepEqual(await opened(back.recap!), { metres: recap.metres, lines: bare }, "with another browser's key it is read without them");
  store.delete(RECAP_KEY);
  assert.deepEqual(await opened(back.recap!), { metres: recap.metres, lines: bare });
  assert.ok(JSON.stringify(report).length < 60_000, `${JSON.stringify(report).length} characters`);
  // one column for both, and the records from before are read as they were
  assert.deepEqual(awayLines(JSON.parse(JSON.stringify(awayColumn(back)))), { log, recap: report.recap });
  assert.deepEqual(awayLines(awayColumn({ ...back, recap: undefined })), { log });
  // a no takes it with the rest
  await STANDIN.POST(new Request("https://echo.test/api/echo/standin", { method: "POST", headers: auth(), body: JSON.stringify({ on: false }) }));
  assert.deepEqual(await records(), []);
});

test("a story that is none is refused, and what is not known of one is left out", async () => {
  const entry = (e: unknown) => (e && typeof e === "object" && "kind" in e ? (e as AwayEntry) : null), line: RecapLine = { what: "went", at: MORNING, thing: "well", s: 12.4 };
  assert.deepEqual(readRecap({ metres: 10.6, lines: [{ ...line, sure: 0.9, m: "1.x.y", who: " " }], score: 3 }, entry), { metres: 11, lines: [{ what: "went", at: MORNING, thing: "well", s: 12 }] });
  const most = RECAP.went + RECAP.with + RECAP.did + RECAP.left;
  for (const bad of [null, "x", { metres: -1, lines: [] }, { metres: 1 }, { metres: 1, lines: Array(most + 1).fill(line) }, { metres: 1, lines: [{ ...line, what: "scored" }] }, { metres: 1, lines: [{ ...line, at: NaN }] }, { metres: 1, lines: [null] }, { metres: 1, lines: [{ ...line, e: "x" }] }]) assert.equal(readRecap(bad, entry), null, JSON.stringify(bad)?.slice(0, 80));
  await STANDIN.POST(new Request("https://echo.test/api/echo/standin", { method: "POST", headers: auth(), body: JSON.stringify({ on: true }) }));
  assert.equal((await asRoom({ sub: ME, cell: CELL, room: "WATCH", since: MORNING, until: MORNING + 1000, log: [], recap: { metres: 1, lines: [{ ...line, e: { at: 1, kind: "made-up", call: "x", p: 1, may: "act", did: "x" } }] } })).status, 400);
  assert.ok(KINDS.length > 50);
});
