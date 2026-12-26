/**
 * "Who's human?" (DECISIONS C140), the page's half, through its routes as the real handlers: a game opened and entered by a
 * name alone; whoever opened it, and nobody else, is its host; the same browser is the same player again; a pass makes a
 * game larger, runs out, and cannot be made up; nothing is sold until its own word is set; and nothing about a plate, the
 * way to the village or the words over it says whose a body is.
 *
 * The room's own half is `apps/realtime/src/human.test.mts`; the till's, `apps/api/test/human.test.ts`.
 *
 * Run:  node --import tsx --test apps/web/tests/human.test.mts
 */
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

import { NextRequest } from "next/server";

import { HUMAN, type HumanPass } from "@echo/shared";
import { signHuman, signHumanPass, verifyHuman } from "@echo/shared/standin";

const SECRET = "human-test-only";
for (const k of ["STRIPE_SECRET_KEY", "ECHO_HUMAN_SALES", "APP_URL", "FORENOD_LOCAL", "ECHO_IDENTITY_SECRET_OLD", "ECHO_HUMAN_SECRET"]) delete process.env[k];
process.env.ECHO_IDENTITY_SECRET = SECRET;
process.env.NEXT_PUBLIC_REALTIME_URL = "wss://rooms.test";

const require_ = createRequire(import.meta.url);
const SERVER_ONLY = require_.resolve("server-only");
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;

const OPEN = await import("../src/app/api/human/open/route");
const ENTER = await import("../src/app/api/human/enter/route");
const BUY = await import("../src/app/api/human/buy/route");
const PAID = await import("../src/app/api/human/paid/route");
const PASS = await import("../src/app/api/human/pass/route");
const { HUMAN_COOKIE, HUMAN_PASS_COOKIE, passNow, playable, sales, ticketFor } = await import("../src/lib/human");
const { VILLAGE, parked } = await import("../village.mjs");

const SITE = "https://site.test", HOUR = 3_600_000;
const env = process.env as Record<string, string | undefined>;
beforeEach(() => {
  env.NODE_ENV = "production";
  delete env.STRIPE_SECRET_KEY;
  delete env.ECHO_HUMAN_SALES;
  delete env.APP_URL;
});

type Jar = Record<string, string>;
const ask = (path: string, body?: unknown, jar: Jar = {}) =>
  new NextRequest(`${SITE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), cookie: Object.entries(jar).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ") },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const cookie = (r: { cookies: { get(n: string): { value: string; httpOnly?: boolean; secure?: boolean; sameSite?: unknown } | undefined } }, n: string) => r.cookies.get(n);
const pass = (o: Partial<HumanPass> = {}): HumanPass => ({ id: "given-0001", kind: "evening", from: Date.now(), exp: Date.now() + HOUR, by: "given", ...o });
const open = async (body: unknown, jar?: Jar) => {
  const r = await OPEN.POST(ask("/api/human/open", body, jar)), d = (await r.json()) as { path?: string; error?: string }, c = cookie(r, HUMAN_COOKIE);
  return { status: r.status, ...d, c, t: c ? verifyHuman(c.value, [SECRET], Date.now())! : null, code: d.path?.split("/").pop() ?? "" };
};
const enter = async (body: unknown, jar?: Jar) => {
  const r = await ENTER.POST(ask("/api/human/enter", body, jar)), d = (await r.json()) as { path?: string; error?: string }, c = cookie(r, HUMAN_COOKIE);
  return { status: r.status, ...d, c, t: c ? verifyHuman(c.value, [SECRET], Date.now())! : null };
};

test("a name opens a game of four, and its way in is a cookie no page can read", async () => {
  const g = await open({ name: "  Ayşe  " });
  assert.equal(g.status, 200);
  assert.match(g.path!, /^\/human\/[A-Z0-9]{5}$/);
  assert.ok(g.t!.host && g.t!.seats === HUMAN.free && g.t!.pass === null && g.t!.name === "Ayşe" && g.t!.code === g.code);
  assert.ok(g.c!.httpOnly && g.c!.secure && g.c!.sameSite === "lax");
  for (const name of ["", "   ", 7, undefined]) assert.equal((await open({ name })).status, 400);
  // no two games, and no two players, are the same
  const h = await open({ name: "Ayşe" });
  assert.ok(h.code !== g.code && h.t!.sub !== g.t!.sub);
});

test("a friend comes in by the code and a name, is not the host, and is the same player when they come back", async () => {
  const g = await open({ name: "Ayşe" }), a = await enter({ code: g.code.toLowerCase(), name: "Mert" });
  assert.equal(a.path, g.path);
  assert.ok(!a.t!.host && a.t!.name === "Mert" && a.t!.sub !== g.t!.sub);
  const b = await enter({ code: g.code, name: "Somebody else" }, { [HUMAN_COOKIE]: a.c!.value });
  assert.ok(b.t!.sub === a.t!.sub && b.t!.name === "Mert");
  // in another game they are somebody new
  const c = await enter({ code: "ABCDE", name: "Mert" }, { [HUMAN_COOKIE]: a.c!.value });
  assert.ok(c.t!.sub !== a.t!.sub);
  assert.equal((await enter({ code: "not a code", name: "Mert" })).error, "code");
  assert.equal((await enter({ code: g.code })).error, "name");
});

test("whoever opened a game is still its host when they come back, and nobody makes themselves one", async () => {
  const g = await open({ name: "Ayşe" });
  const back = await enter({ code: g.code, name: "x" }, { [HUMAN_COOKIE]: g.c!.value });
  assert.ok(back.t!.host && back.t!.sub === g.t!.sub);
  const mert = await enter({ code: g.code, name: "Mert" });
  assert.equal((await open({ code: g.code }, { [HUMAN_COOKIE]: mert.c!.value })).error, "not_yours");
  assert.equal((await open({ code: g.code, name: "Mert" })).error, "not_yours");
  const forged = signHuman({ ...mert.t!, host: true, seats: 16 }, "another secret");
  assert.equal((await open({ code: g.code }, { [HUMAN_COOKIE]: forged })).error, "not_yours");
  assert.equal(ticketFor(forged, g.code, Date.now()), null);
  assert.equal(ticketFor(g.c!.value, "ABCDE", Date.now()), null);
});

test("a pass opens a larger game, and makes larger one that is open", async () => {
  const evening = signHumanPass(pass(), SECRET), team = signHumanPass(pass({ id: "given-0002", kind: "team" }), SECRET);
  const g = await open({ name: "Ayşe" }, { [HUMAN_PASS_COOKIE]: evening });
  assert.ok(g.t!.seats === HUMAN.evening && g.t!.pass === "given-0001" && g.t!.rooms === 1);
  const small = await open({ name: "Ayşe" }), large = await open({ code: small.code }, { [HUMAN_COOKIE]: small.c!.value, [HUMAN_PASS_COOKIE]: team });
  assert.ok(large.code === small.code && large.t!.sub === small.t!.sub && large.t!.seats === HUMAN.most && large.t!.rooms === HUMAN.teamRooms);
  for (const bad of [signHumanPass(pass({ exp: Date.now() - 1 }), SECRET), signHumanPass(pass(), "another secret"), "made-up"])
    assert.equal((await open({ name: "Ayşe" }, { [HUMAN_PASS_COOKIE]: bad })).t!.seats, HUMAN.free);
  // a friend's own pass makes nobody else's game larger
  assert.equal((await enter({ code: small.code, name: "Mert" }, { [HUMAN_PASS_COOKIE]: team })).t!.seats, HUMAN.free);
});

test("a pass is opened from its link, and a link that is not ours opens nothing", async () => {
  const token = signHumanPass(pass(), SECRET), r = await PASS.GET(ask(`/api/human/pass?p=${encodeURIComponent(token)}`));
  assert.equal(r.headers.get("location"), "/human?paid=yes#passes");
  assert.ok(cookie(r, HUMAN_PASS_COOKIE)!.value === token && cookie(r, HUMAN_PASS_COOKIE)!.httpOnly);
  for (const p of ["", "x", signHumanPass(pass(), "another secret"), signHumanPass(pass({ exp: Date.now() - 1 }), SECRET)]) {
    const no = await PASS.GET(ask(`/api/human/pass?p=${encodeURIComponent(p)}`));
    assert.ok(no.headers.get("location")!.includes("paid=no") && !cookie(no, HUMAN_PASS_COOKIE));
  }
});

test("nothing is sold until its own word is set; practice is for a computer of one's own", async () => {
  const buy = async (kind: unknown) => {
    const r = await BUY.POST(ask("/api/human/buy", { kind }));
    return { status: r.status, ...((await r.json()) as { url?: string; error?: string }) };
  };
  assert.deepEqual(await buy("evening"), { status: 503, error: "closed" });
  env.STRIPE_SECRET_KEY = "a key of the plans";
  assert.equal((await buy("evening")).error, "closed");
  delete env.STRIPE_SECRET_KEY;
  let r = await PAID.GET(ask("/api/human/paid?practice=team"));
  assert.ok(r.headers.get("location")!.includes("paid=no") && !cookie(r, HUMAN_PASS_COOKIE), "no practice on the live site");
  env.APP_URL = "http://localhost:4747";
  assert.equal((await buy("evening")).url, "/api/human/paid?practice=evening");
  assert.equal((await buy("castle")).status, 400);
  r = await PAID.GET(ask("/api/human/paid?practice=evening"));
  const p = (await passNow(cookie(r, HUMAN_PASS_COOKIE)!.value, Date.now()))!.pass;
  assert.ok(p.by === "practice" && p.kind === "evening" && Math.abs(p.exp - Date.now() - HUMAN.eveningH * HOUR) < 5000);
  assert.equal(await passNow(cookie(r, HUMAN_PASS_COOKIE)!.value, p.exp + 1), null);
});

test("with no key to sign with there are no games, and it says so", async () => {
  delete env.ECHO_IDENTITY_SECRET;
  try {
    assert.equal((await open({ name: "Ayşe" })).status, 503);
    assert.equal((await enter({ code: "ABCDE", name: "Mert" })).error, "identity_unconfigured");
  } finally {
    env.ECHO_IDENTITY_SECRET = SECRET;
  }
});

test("no page offers a game, and nothing is sold, until one can be had", () => {
  env.STRIPE_SECRET_KEY = "a key of the plans";
  env.ECHO_HUMAN_SALES = "1";
  assert.deepEqual([playable(), sales()], [true, "open"]);
  for (const k of ["ECHO_IDENTITY_SECRET", "NEXT_PUBLIC_REALTIME_URL"]) {
    const was = env[k];
    delete env[k];
    try {
      assert.deepEqual([playable(), sales()], [false, "closed"], k);
    } finally {
      env[k] = was;
    }
  }
  const src = (p: string) => readFileSync(new URL(`../src/app/${p}`, import.meta.url), "utf8");
  for (const p of ["(site)/games/page.tsx", "(site)/human/page.tsx", "sitemap.ts"]) assert.match(src(p), /playable\(\)/, p);
});

test("the game has a key of its own, and with it is open where the village is not", async () => {
  delete env.ECHO_IDENTITY_SECRET;
  env.ECHO_HUMAN_SECRET = "the-game-only";
  try {
    assert.equal(playable(), true);
    const r = await OPEN.POST(ask("/api/human/open", { name: "Ayşe" })), raw = cookie(r, HUMAN_COOKIE)!.value;
    assert.equal(r.status, 200);
    assert.ok(verifyHuman(raw, ["the-game-only"], Date.now())?.host);
    // the village's key, once it is there too, opens no game
    env.ECHO_IDENTITY_SECRET = SECRET;
    assert.equal(await passNow(signHumanPass(pass(), SECRET), Date.now()), null);
    assert.ok(await passNow(signHumanPass(pass(), "the-game-only"), Date.now()));
  } finally {
    env.ECHO_IDENTITY_SECRET = SECRET;
    delete env.ECHO_HUMAN_SECRET;
  }
});

test("the game is in the village's part of the site, and its front page is not", () => {
  assert.ok(parked("/human/ABCDE") && !parked("/human") && !parked("/humane"));
  assert.ok(VILLAGE.includes("human/"));
});

test("nothing on the page says whose a body is", () => {
  const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  const panel = src("components/world/HumanPanel.tsx");
  // the names of friends are drawn in the way in and on the table: never over a body, never beside who is near
  const finger = panel.slice(panel.indexOf("function Finger"), panel.indexOf("function Told"));
  assert.ok(!/mates|seed|table/.test(finger));
  // whoever is near is told the same way, a villager of the village's own among them
  assert.ok(finger.includes("nearestToTalk(world()?.context(), false)"));
  // the world of a game: nobody's own things in it, and nobody measured
  const game = src("components/world/HumanGame.tsx");
  assert.ok(game.includes("game: true") && game.includes("createMeasureChain({ preview: true })") && !/ConsentCard|Sense\b|brain/.test(game));
});
