/**
 * The first night (DECISIONS C131), through its routes as the real handlers and the in-process store: only
 * the door's POST hands a ticket; a link opened a hundred times changes nothing; nobody is shown anything
 * before noon, and then only the yeses that were mutual, a no and no answer alike byte for byte; a pair who
 * stopped seeing each other is never introduced; a guest who deletes the night is in nobody's list; a walk
 * is kept only with a yes; the room's word is signed and a room that comes up again is told what the last
 * one knew; the host sees numbers, never who said what of whom; and the ring's plate and T in a night.
 *
 * The room's own half (the door of the room, one body a guest, no echo, blocks on the wire, the walk as
 * sampled, a restart) is `apps/realtime/src/night.test.mts`.
 *
 * Run:  node --import tsx --test apps/web/tests/night.test.mts
 */
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

import { NIGHT, writeSample, type NightPair, type NightRoomAnswer } from "@echo/shared";
import { signIdentity } from "@echo/shared/identity";
import { signNight, signNightRoom, verifyNight } from "@echo/shared/standin";

process.env.VILLAGE_STORE = "memory";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-stub";

const require_ = createRequire(import.meta.url);
const SERVER_ONLY = require_.resolve("server-only");
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;

const ENTER = await import("../src/app/api/night/enter/route");
const ANSWERS = await import("../src/app/api/night/answers/route");
const RESULT = await import("../src/app/api/night/result/route");
const ERASE = await import("../src/app/api/night/erase/route");
const ROOM = await import("../src/app/api/night/room/route");
const HOST = await import("../src/app/api/night/host/route");
const DELETE = await import("../src/app/api/account/delete/route");
const { viewOf } = await import("../src/app/(village)/night/[key]/view");
const { NOT_YET_BODY, keyHash, metBy, nightOfCookie, numbersOf } = await import("../src/lib/night");
const { nightMemoryRows, nightStore, resetNightMemory } = await import("../src/lib/nightStore");
const { resetMemoryStore, villageStore } = await import("../src/lib/villageStore");
const { nearestToTalk, nightLine } = await import("../src/game/world/othersLayer");
const { t } = await import("../src/lib/i18n");

type NightRow = import("../src/lib/nightStore").NightRow;

const SECRET = "night-secret-aaaaaaaa";
const HOST_ID = "a0a0a0a0-1111-4222-8333-444455550001";
const STRANGER = "b0b0b0b0-1111-4222-8333-444455550002";
const GUEST_ID = "c0c0c0c0-1111-4222-8333-444455550003";

/** 21:00 in Istanbul on a winter evening, and noon the next day there. */
const START = Date.UTC(2026, 11, 21, 18, 0, 0);
const END = START + NIGHT.minutes * 60_000;
const REVEAL = Date.UTC(2026, 11, 22, 9, 0, 0);
const MADE = START - 3 * 3_600_000;
const BEFORE = START - 20 * 60_000;
const DOOR = START - 5 * 60_000;
const ON = START + 10 * 60_000;
const OVER = END + 20 * 60_000;
const SHOWN = REVEAL + 60_000;

let now = MADE;
const saved = { env: { ...process.env }, fetch: globalThis.fetch, now: Date.now };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

before(() => {
  process.env.ECHO_IDENTITY_SECRET = SECRET;
  process.env.VERCEL_ENV = "production";
  process.env.ECHO_MODERATORS = HOST_ID;
  process.env.ML_SERVICE_URL = "https://ml.test";
  delete process.env.ECHO_NIGHT_PAY_URL;
  Date.now = () => now;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/rpc/rate_limit_hit")) return json(1);
    if (url.startsWith("https://stub.supabase.test")) return json([]);
    if (url.startsWith("https://ml.test/user/")) return json({ deleted: true });
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
});
after(() => {
  process.env = saved.env;
  globalThis.fetch = saved.fetch;
  Date.now = saved.now;
});
beforeEach(() => {
  resetNightMemory();
  resetMemoryStore();
  now = MADE;
});

const JSON_H = { "content-type": "application/json" };
const auth = (subject: string) => ({ authorization: `Bearer ${signIdentity(subject, SECRET, now)}` });
type Route = { POST: (req: Request) => Promise<Response> };
const post = (route: Route, path: string, body: unknown, headers: Record<string, string> = {}) =>
  route.POST(new Request(`https://echo.test${path}`, { method: "POST", headers: { ...JSON_H, ...headers }, body: JSON.stringify(body) }));
const host = (body: unknown, as = HOST_ID) => post(HOST, "/api/night/host", body, auth(as));
const enter = (key: string, body: Record<string, unknown> = {}, headers: Record<string, string> = {}) => post(ENTER, "/api/night/enter", { key, adult: true, ...body }, headers);
const answer = (key: string, body: Record<string, unknown>) => post(ANSWERS, "/api/night/answers", { key, ...body });
const result = async (key: string) => {
  const r = await post(RESULT, "/api/night/result", { key });
  return { status: r.status, body: await r.text() };
};
const erase = (key: string) => post(ERASE, "/api/night/erase", { key });
const fromRoom = (m: unknown, secret = SECRET, tamper = (b: string) => b) => {
  const body = JSON.stringify(m);
  return ROOM.POST(new Request("https://echo.test/api/night/room", { method: "POST", headers: { ...JSON_H, "x-echo-room": signNightRoom(body, secret) }, body: tamper(body) }));
};
const store = () => nightStore()!;

/** A night of twelve made by the host three hours before it starts: the night, and each guest's key by number. */
async function makeNight(): Promise<{ night: NightRow; key: (n: number) => string }> {
  now = MADE;
  const r = await host({ do: "make", start: START, reveal: REVEAL });
  assert.equal(r.status, 200);
  const b = (await r.json()) as { night: NightRow; keys: { n: number; key: string; url: string }[] };
  return { night: b.night, key: (n: number) => b.keys.find((k) => k.n === n)!.key };
}

/** Guests come in at the door, then the room tells what it saw of who met whom. */
async function nightWith(came: number[], pairs: NightPair[], track: number[] = []) {
  const made = await makeNight();
  now = DOOR;
  for (const n of came) assert.equal((await enter(made.key(n), { track: track.includes(n) })).status, 200, `guest ${n} comes in`);
  now = ON;
  const r = await sync(made.night, { pairs });
  assert.equal(r.status, 200);
  return made;
}
const sync = (night: NightRow, extra: Record<string, unknown> = {}, kind = "sync") => fromRoom({ kind, night: night.id, code: night.code, at: now, ...extra });
const talked = (a: number, b: number, at = START + 60_000): NightPair => ({ a, b, first: at, s: 5, talked: true });
const close = (a: number, b: number, s: number, at = START + 120_000): NightPair => ({ a, b, first: at, s, talked: false });

/** Everything the in-process store holds, as it would be read back. */
const dump = () =>
  JSON.stringify((globalThis as { __echoNightStore?: unknown }).__echoNightStore, (_k, v) => (v instanceof Map ? [...v.entries()] : v instanceof Uint8Array ? Array.from(v) : v));

// ── the door ──────────────────────────────────────────────────────────────────────

test("only the door's POST hands a ticket: from when the door opens to the end, to an adult, by a key that is the guest's", async () => {
  // A link opened by anything (a messaging app drawing a preview) is a GET: none of these answers one.
  for (const route of [ENTER, ANSWERS, RESULT, ERASE, ROOM, HOST]) assert.equal((route as Record<string, unknown>).GET, undefined);
  const { night, key } = await makeNight();

  now = BEFORE;
  assert.equal((await enter(key(1))).status, 425, "before the door opens");
  now = DOOR;
  assert.equal((await enter("A".repeat(22))).status, 404, "a key nobody was given");
  assert.equal((await enter("not a key")).status, 404);
  assert.equal((await enter(key(1), { adult: false })).status, 400, "not said to be an adult");
  assert.equal((await post(ENTER, "/api/night/enter", { key: key(1) })).status, 400, "adult left out");

  const r = await enter(key(1), { track: true });
  assert.equal(r.status, 200);
  const b = (await r.json()) as { ticket: string; path: string };
  const ticket = verifyNight(b.ticket, [SECRET], now)!;
  assert.deepEqual({ night: ticket.night, n: ticket.n, code: ticket.code, cell: ticket.cell, start: ticket.start, end: ticket.end, exp: ticket.exp, track: ticket.track }, { night: night.id, n: 1, code: night.code, cell: night.cell, start: START, end: END, exp: END, track: true });
  assert.equal(b.path, `/parcel/${night.cell}?room=${night.code}`);
  const cookie = r.headers.get("set-cookie") ?? "";
  assert.match(cookie, new RegExp(`^echo_night=${key(1)}\\.${b.ticket.replace(/\./g, "\\.")};`));
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, new RegExp(`Expires=${new Date(END).toUTCString()}`));
  assert.equal(verifyNight(b.ticket, ["another-secret-aaaaaaa"], now), null, "signed with the server's own secret");

  // Who they are is kept only where their browser already has an identity, and only for an erasure.
  assert.equal((await store().guests(night.id))!.find((g) => g.n === 1)!.subject, null);
  assert.equal((await enter(key(2), {}, auth(GUEST_ID))).status, 200);
  assert.equal((await store().guests(night.id))!.find((g) => g.n === 2)!.subject, GUEST_ID);

  // Taken out by the host: kept out. Over: the door is shut.
  assert.equal((await host({ do: "remove", night: night.id, n: 3 })).status, 200);
  assert.equal((await enter(key(3))).status, 403);
  now = END;
  assert.equal((await enter(key(4))).status, 410);
});

test("the world's page knows a guest by the cookie the door set, for this copy of the village only, and never gives them the thirty-second look", async () => {
  const { night, key } = await nightWith([], []);
  now = DOOR;
  const r = await enter(key(5));
  const raw = /^echo_night=([^;]+)/.exec(r.headers.get("set-cookie") ?? "")![1]!;
  const ticket = raw.slice(raw.indexOf(".") + 1);
  assert.deepEqual(nightOfCookie(raw, night.cell, night.code, now), { ticket, key: key(5), code: night.code, n: 5, start: START, end: END });
  assert.equal(nightOfCookie(raw, night.cell, "ZZZZZZ", now), null, "another copy");
  assert.equal(nightOfCookie(raw, "8f2830828052d25", night.code, now), null, "another village");
  assert.equal(nightOfCookie(undefined, night.cell, night.code, now), null);
  assert.equal(nightOfCookie(`${key(5)}.${signNight({ ...verifyNight(ticket, [SECRET], now)!, n: 6 }, "forged-secret-aaaaaa")}`, night.cell, night.code, now), null, "forged");
  assert.equal(nightOfCookie(raw, night.cell, night.code, END), null, "over");
  const page = readFileSync(new URL("../src/app/(village)/parcel/[cell]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /const look = !night && \(/, "a guest of a night is never given the look");
});

// ── 9: a link opened a hundred times ──────────────────────────────────────────────

test("criterion 9: opening a guest's link a hundred times, at any hour, changes nothing", async () => {
  const { night, key } = await nightWith([1, 2, 3], [talked(1, 2), close(1, 3, 70)], [1]);
  now = OVER;
  assert.equal((await answer(key(1), { votes: { 2: true, 3: true }, again: true, contact: "one" })).status, 200);
  assert.equal((await answer(key(2), { votes: { 1: true }, contact: "two" })).status, 200);
  const before = dump();
  assert.ok(before.includes('"contact":"two"') && before.includes(night.id));
  let opened = 0;
  // Every hour a link can be opened at, for a guest who came, one who never did, one taken out, and keys that open nothing;
  // a month after the answers, when a contact is past its days, too: only "Show" erases those, never a look.
  const hours = [BEFORE, DOOR, ON, OVER, SHOWN, REVEAL + 15 * 86_400_000];
  const keys = [key(1), key(2), key(4), "A".repeat(22), "nope"];
  while (opened < 100) {
    for (const h of hours) for (const k of keys) if (opened++ < 100) await viewOf(k, h);
  }
  assert.equal(dump(), before, "the store is as it was");
  // The page reads through `viewOf` and nothing else.
  const page = readFileSync(new URL("../src/app/(village)/night/[key]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<NightDoor view=\{await viewOf\(key\)\} \/>/);
  assert.doesNotMatch(page, /nightStore|enter\(|vote\(|answer\(|erase\(/);
});

test("the page shows the door until a guest has come in, then whom they met with only their own answers", async () => {
  const { night, key } = await nightWith([1, 2], [talked(1, 2)]);
  assert.equal((await viewOf(key(1), BEFORE)).kind, "door");
  assert.equal((await viewOf(key(3), ON)).kind, "door", "never came: the door while it is open");
  assert.equal((await viewOf("A".repeat(22), ON)).kind, "not_found");
  now = OVER;
  await answer(key(1), { votes: { 2: true } });
  const b = await viewOf(key(2), OVER);
  assert.equal(b.kind, "exit");
  // What the other said is nowhere on this page: the one they met, and their own answer (none yet).
  assert.deepEqual(b.kind === "exit" && b.met.map((m) => [m.n, m.yes]), [[1, null]]);
  const a = await viewOf(key(1), OVER);
  assert.deepEqual(a.kind === "exit" && a.met.map((m) => [m.n, m.yes]), [[2, true]]);
  assert.equal((await viewOf(key(1), SHOWN)).kind, "shown");
  void night;
});

// ── 5: a no and no answer, byte for byte ──────────────────────────────────────────

test("criterion 5: before noon nobody is shown anything; after, a no, no answer and a stop read alike, byte for byte", async () => {
  // 1 met 2 (who will say nothing, then no, then yes, then stop seeing 1), 3 and 5 (mutual), and 4 too briefly to count.
  const { night, key } = await nightWith([1, 2, 3, 4, 5], [talked(1, 2), close(1, 3, 61), close(1, 4, 59), talked(1, 5), talked(2, 3)]);
  now = OVER;
  assert.equal((await answer(key(1), { votes: { 2: true, 3: true, 4: true, 5: true }, again: true, contact: "a@one" })).status, 200);
  assert.equal((await answer(key(3), { votes: { 1: true }, contact: "  call me\n0555  " })).status, 200);
  assert.equal((await answer(key(5), { votes: { 1: true }, contact: "" })).status, 200);
  const votes = (await store().votes(night.id))!.filter((v) => v.from === 1).map((v) => [v.to, v.yes]);
  assert.deepEqual(votes.sort(), [[2, true], [3, true], [5, true]], "of someone not met, nothing is kept");

  // Before noon: the same answer to everyone, those with a mutual yes, those without, one who never came.
  for (const at of [ON, OVER, REVEAL - 1]) {
    now = at;
    for (const n of [1, 2, 3, 4, 5, 6]) assert.deepEqual(await result(key(n)), { status: 425, body: NOT_YET_BODY }, `guest ${n} at ${at - START}`);
  }
  assert.equal((await answer(key(1), { votes: { 2: false } })).status, 200, "answers can be changed until noon");
  assert.equal((await answer(key(1), { votes: { 2: true } })).status, 200);

  now = SHOWN;
  assert.equal((await answer(key(2), { votes: { 1: false } })).status, 410, "and not after");
  const noAnswer = await result(key(1));
  assert.equal(noAnswer.status, 200);
  const shown = (JSON.parse(noAnswer.body) as { shown: { n: number; contact: string | null }[] }).shown;
  assert.deepEqual(shown.map((s) => [s.n, s.contact]), [[3, "call me 0555"], [5, null]]);

  await store().vote(night.id, 2, 1, false, now);
  assert.equal((await result(key(1))).body, noAnswer.body, "a no reads as no answer, byte for byte");
  await store().vote(night.id, 2, 1, null, now);
  assert.equal((await result(key(1))).body, noAnswer.body, "an answer taken back too");
  await store().vote(night.id, 2, 1, true, now);
  const yes = await result(key(1));
  assert.notEqual(yes.body, noAnswer.body, "a yes, and only a yes, shows");
  assert.deepEqual((JSON.parse(yes.body) as { shown: { n: number }[] }).shown.map((s) => s.n), [2, 3, 5]);
  await store().block(night.id, 2, 1, now);
  assert.equal((await result(key(1))).body, noAnswer.body, "a stop reads as no answer too, even over a yes");
  assert.equal((await result(key(2))).body, JSON.stringify({ shown: [] }), "and the one who stopped is shown nothing of them");
});

// ── 7: a stop, on the web's side ──────────────────────────────────────────────────

test("criterion 7: a pair who stopped seeing each other is never introduced, though both said yes; the one stopped is not told", async () => {
  const { night, key } = await nightWith([1, 3], [close(1, 3, 120)]);
  now = OVER;
  await answer(key(1), { votes: { 3: true }, again: true });
  await answer(key(3), { votes: { 1: true }, again: true });
  // 3 stopped seeing 1, in the room; the room says so.
  now = OVER + 1000;
  const r = (await (await sync(night, { blocks: [[3, 1]] })).json()) as NightRoomAnswer;
  assert.deepEqual(r.blocks, [[3, 1]], "the room is told it back, so a room that comes up again keeps it");
  const one = await viewOf(key(1), OVER + 2000);
  assert.deepEqual(one.kind === "exit" && one.met.map((m) => m.n), [3], "the one stopped still finds the other: nothing tells them");
  const three = await viewOf(key(3), OVER + 2000);
  assert.deepEqual(three.kind === "exit" && three.met.map((m) => m.n), [], "the one who stopped does not");
  now = SHOWN;
  assert.equal((await result(key(1))).body, JSON.stringify({ shown: [] }));
  assert.equal((await result(key(3))).body, JSON.stringify({ shown: [] }));
  const data = { guests: (await store().guests(night.id))!, pairs: (await store().pairs(night.id))!, votes: (await store().votes(night.id))! };
  const numbers = numbersOf(data.guests, data.pairs, data.votes);
  assert.equal(numbers.mutual, 0);
  assert.equal(numbers.blocks, 1);
});

// ── 8: a guest who deletes the night ──────────────────────────────────────────────

test("criterion 8: a guest who deletes the night is in nobody's list, with everything of theirs on both sides", async () => {
  const { night, key } = await nightWith([1, 2, 3], [talked(1, 2), talked(2, 3), talked(1, 3)], [2]);
  now = ON + 1000;
  const bytes = new Uint8Array(NIGHT.sampleBytes);
  writeSample(new DataView(bytes.buffer), 0, { kind: "pose", t: 1000, x: 1, y: 2, yaw: 0, speed: 1, activity: "walk" });
  assert.equal((await fromRoom({ kind: "track", night: night.id, code: night.code, n: 2, part: 0, bytes: Buffer.from(bytes).toString("base64") })).status, 200);
  now = OVER;
  await answer(key(1), { votes: { 2: true, 3: true } });
  await answer(key(2), { votes: { 1: true, 3: true }, contact: "two" });
  await answer(key(3), { votes: { 1: true, 2: true } });
  assert.deepEqual(nightMemoryRows().tracks.map((x) => x.n), [2]);
  const listed = async (n: number) => {
    const v = await viewOf(key(n), OVER + 1);
    return v.kind === "exit" ? v.met.map((m) => m.n) : v.kind;
  };
  assert.deepEqual(await listed(1), [2, 3]);

  const r = await erase(key(2));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("set-cookie") ?? "", /^echo_night=;/);
  assert.deepEqual(await listed(1), [3], "gone from the others' lists");
  assert.deepEqual(await listed(3), [1]);
  assert.equal(await listed(2), "not_found", "and their link opens nothing");
  assert.equal((await enter(key(2))).status, 404);
  const left = { pairs: (await store().pairs(night.id))!, votes: (await store().votes(night.id))! };
  assert.ok(left.pairs.every((p) => p.a !== 2 && p.b !== 2) && left.votes.every((v) => v.from !== 2 && v.to !== 2), "whom they met and every answer either way");
  assert.deepEqual(nightMemoryRows().tracks, [], "and their walk");
  now = SHOWN;
  assert.deepEqual((JSON.parse((await result(key(1))).body) as { shown: { n: number }[] }).shown.map((s) => s.n), [3]);
  assert.ok(((await (await sync(night, {}, "hello")).json()) as NightRoomAnswer).removed.includes(2), "a room still holding them lets them go");
  assert.equal((await erase(key(2))).status, 200, "deleting twice says nothing about which");
});

test("criterion 8, by an account's erasure: a guest who came with an identity goes with it, from everyone's lists", async () => {
  const { night, key } = await makeNight();
  now = DOOR;
  await enter(key(1));
  await enter(key(2), {}, auth(GUEST_ID));
  now = ON;
  await sync(night, { pairs: [talked(1, 2)] });
  now = OVER;
  await answer(key(1), { votes: { 2: true } });
  await answer(key(2), { votes: { 1: true } });
  const r = await post(DELETE, "/api/account/delete", { userId: GUEST_ID }, auth(GUEST_ID));
  assert.equal(r.status, 200, JSON.stringify(await r.clone().json()));
  const one = await viewOf(key(1), OVER + 1);
  assert.deepEqual(one.kind === "exit" && one.met, []);
  assert.equal((await viewOf(key(2), OVER + 1)).kind, "not_found");
  assert.equal(nightMemoryRows().votes, 0);
});

// ── 6: a walk only with a yes ─────────────────────────────────────────────────────

test("criterion 6: a walk is kept only for a guest who said yes, and a later no takes back what was kept", async () => {
  const { night, key } = await nightWith([1, 2], [], [1]);
  const part = (n: number, p: number, samples = 1) => {
    const bytes = new Uint8Array(NIGHT.sampleBytes * samples);
    for (let i = 0; i < samples; i++) writeSample(new DataView(bytes.buffer), i * NIGHT.sampleBytes, { kind: "pose", t: p + i * 100, x: i, y: 0, yaw: 0, speed: 1, activity: "walk" });
    return { kind: "track", night: night.id, code: night.code, n, part: p, bytes: Buffer.from(bytes).toString("base64") };
  };
  assert.equal((await fromRoom(part(1, 0, 3))).status, 200);
  assert.equal((await fromRoom(part(2, 0, 3))).status, 200, "the room is answered alike");
  assert.deepEqual(nightMemoryRows().tracks.map((x) => [x.n, x.part]), [[1, 0]], "and only the yes is kept");
  assert.equal((await fromRoom({ ...part(1, 300_000), bytes: Buffer.from(new Uint8Array(NIGHT.sampleBytes + 3)).toString("base64") })).status, 400, "whole samples only");
  assert.equal((await fromRoom(part(1, 300_000), "not-the-secret")).status, 401);
  now = ON + 60_000;
  assert.equal((await enter(key(1), { track: false })).status, 200, "the same guest comes in again, now saying no");
  assert.deepEqual(nightMemoryRows().tracks, [], "what was kept goes");
  assert.equal((await fromRoom(part(1, 600_000))).status, 200);
  assert.deepEqual(nightMemoryRows().tracks, []);
});

// ── the room's word, and a room that comes up again ───────────────────────────────

test("the room's word is signed with its own word over exactly what it sent, and a room that comes up again is told what the last one knew", async () => {
  const { night, key } = await nightWith([1, 2, 3], []);
  const m = { kind: "sync", night: night.id, code: night.code, at: now, pairs: [close(1, 2, 30, START + 300_000)] };
  assert.equal((await fromRoom(m, "not-the-secret")).status, 401, "another key");
  assert.equal((await fromRoom(m, SECRET, (b) => b.replace('"s":30', '"s":3000'))).status, 401, "changed on the way");
  const asBrief = JSON.stringify(m);
  const { signReport } = await import("@echo/shared/standin");
  assert.equal(
    (await ROOM.POST(new Request("https://echo.test/api/night/room", { method: "POST", headers: { ...JSON_H, "x-echo-room": signReport(asBrief, SECRET) }, body: asBrief }))).status,
    401,
    "a village room's signature is not a night room's",
  );
  assert.equal((await fromRoom({ ...m, code: "ZZZZZZ" })).status, 404, "another copy's night");
  assert.equal((await fromRoom(m)).status, 200);
  // Later, an earlier first meeting and a line: the longest time, the first meeting, a line passed stays passed.
  await fromRoom({ ...m, pairs: [{ a: 2, b: 1, first: START + 100_000, s: 12, talked: true }], seen: [{ n: 1, in: DOOR + 1, out: null }], tells: [{ from: 1, about: 3, at: now }] });
  await fromRoom({ ...m, pairs: [{ a: 1, b: 2, first: START + 400_000, s: 20, talked: false }] });
  assert.deepEqual(await store().pairs(night.id), [{ a: 1, b: 2, first: START + 100_000, s: 30, talked: true }]);

  const hello = (await (await sync(night, {}, "hello")).json()) as NightRoomAnswer;
  assert.deepEqual(hello.pairs, [{ a: 1, b: 2, first: START + 100_000, s: 30, talked: true }], "who met whom survives a restart");
  assert.deepEqual(hello.seen!.map((s) => s.n).sort(), [1, 2, 3]);
  assert.deepEqual([hello.start, hello.end, hello.reveal], [START, END, REVEAL]);
  assert.deepEqual(hello.removed, [], "nobody is out");
  const plain = (await (await sync(night)).json()) as NightRoomAnswer;
  assert.equal(plain.pairs, undefined, "and only a room that has just come up");

  // What a guest told the host is kept where reports go, as two numbers.
  const reports = (await villageStore()!.reports(50))!;
  assert.deepEqual(reports.map((r) => r.note), [`night ${night.id}: 1 about 3`]);
  void key;
});

test("the night's pages scroll by themselves: the village's frame holds the window still", () => {
  const frame = readFileSync(new URL("../src/app/(village)/globals.css", import.meta.url), "utf8");
  assert.match(frame, /html,\s*body\s*\{[^}]*overflow: hidden/, "the frame does not scroll");
  const page = /\.page\s*\{([^}]*)\}/.exec(readFileSync(new URL("../src/app/(village)/night/Night.module.css", import.meta.url), "utf8"))![1]!;
  for (const rule of [/position: fixed/, /inset: 0/, /overflow-y: auto/]) assert.match(page, rule);
});

// ── the host ──────────────────────────────────────────────────────────────────────

test("the host's page: moderators only; twelve links shown once; a lost one replaced; a guest taken out; the night moved", async () => {
  now = MADE;
  assert.equal((await post(HOST, "/api/night/host", { do: "list" })).status, 403, "nobody");
  assert.equal((await host({ do: "list" }, STRANGER)).status, 403, "not a moderator");
  assert.equal((await host({ do: "make", start: START, reveal: START })).status, 400, "the answers shown before the night ends");
  const r = await host({ do: "make", start: START, reveal: REVEAL });
  const made = (await r.json()) as { night: NightRow; keys: { n: number; key: string; url: string }[] };
  assert.deepEqual(made.keys.map((k) => k.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(new Set(made.keys.map((k) => k.key)).size, 12);
  for (const k of made.keys) assert.equal(k.url, `https://echo.test/night/${k.key}`);
  // Kept as hashes only: the links are shown this once.
  const guests = (await store().guests(made.night.id))!;
  assert.deepEqual(guests.map((g) => g.keyHash), made.keys.map((k) => keyHash(k.key)));
  assert.ok(!dump().includes(made.keys[0]!.key));

  // A host who reads the site in Turkish hands out links that open in Turkish.
  const tr = (await (await post(HOST, "/api/night/host", { do: "key", night: made.night.id, n: 5 }, { ...auth(HOST_ID), cookie: "x=1; lang=tr" })).json()) as { key: string; url: string };
  assert.equal(tr.url, `https://echo.test/night/${tr.key}?lang=tr`);

  // A lost link: a new one, and the old one opens nothing.
  const again = (await (await host({ do: "key", night: made.night.id, n: 4 })).json()) as { key: string; url: string };
  assert.equal(again.url, `https://echo.test/night/${again.key}`);
  now = DOOR;
  assert.equal((await enter(made.keys[3]!.key)).status, 404);
  assert.equal((await enter(again.key)).status, 200);

  // The host's own way in: number 0, never a guest.
  const h = await host({ do: "enter", night: made.night.id });
  assert.equal(h.status, 200);
  const raw = /^echo_night=host\.([^;]+)/.exec(h.headers.get("set-cookie") ?? "")![1]!;
  assert.equal(verifyNight(raw, [SECRET], now)!.n, 0);

  // Moved: a postponed night is a later night.
  assert.equal((await host({ do: "postpone", night: made.night.id, start: START + 86_400_000, reveal: REVEAL + 86_400_000 })).status, 200);
  assert.deepEqual(((await store().night(made.night.id))!.start - START) / 3_600_000, 24);
  assert.equal((await enter(made.keys[0]!.key)).status, 425, "and its door is not open yet");
});

test("the host sees who is inside by number, and at the end only numbers: never who said yes or no to whom", async () => {
  const { night, key } = await nightWith([1, 2, 3, 4, 5, 6, 7, 8], [talked(1, 2), talked(3, 4), close(5, 6, 90), close(7, 8, 10)]);
  const list = async () => (await (await host({ do: "list" })).json()) as { nights: { guests: { n: number; came: boolean; inside: boolean }[]; numbers: Record<string, unknown> | null }[] };
  now = ON;
  const during = (await list()).nights[0]!;
  assert.deepEqual(during.guests.filter((g) => g.came).map((g) => g.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(during.numbers, null, "no numbers while it is on");
  now = OVER;
  await sync(night, { stayed: [1, 2, 3, 4, 5, 6] }, "end");
  for (const [n, votes, again] of [
    [1, { 2: true }, true],
    [2, { 1: true }, true],
    [3, { 4: true }, true],
    [4, { 3: false }, false],
    [5, { 6: true }, null],
  ] as const) await answer(key(n), { votes, again, contact: `contact of ${n}` });
  const res = await host({ do: "list" });
  const text = await res.text();
  const numbers = (JSON.parse(text) as Awaited<ReturnType<typeof list>>).nights[0]!.numbers;
  assert.deepEqual(numbers, { invited: 12, came: 8, stayed: 6, met: 3, mutual: 1, again: 3, againNeeded: 4, paidNeeded: 3, counted: true, blocks: 0 });
  for (const word of ['"yes"', '"votes"', '"to"', '"contact"', "contact of", '"subject"', "keyHash", GUEST_ID]) assert.ok(!text.includes(word), `the host's page carries ${word}`);
});

// ── C131's thresholds ─────────────────────────────────────────────────────────────

test("the thresholds are C131's, written before any night: half come again, a third pay, fewer than eight is no night", () => {
  assert.equal(NIGHT.guests, 12);
  assert.equal(NIGHT.minCame, 8);
  assert.equal(Math.ceil(12 * NIGHT.again), 6);
  assert.equal(Math.ceil(12 * NIGHT.paid), 4);
  const decisions = readFileSync(new URL("../../../docs/DECISIONS.md", import.meta.url), "utf8");
  const c131 = decisions.slice(decisions.indexOf("## C131")).replace(/\s+/g, " ");
  assert.ok(decisions.includes("## C131"), "C131 is written");
  for (const line of ["at least half of those who came (6 of 12)", "at least a third of those who came (4 of 12)", "fewer than 8 came"]) assert.ok(c131.includes(line), line);
  const g = (n: number, came: boolean) => ({ night: "x", n, keyHash: "", subject: null, adult: came, track: false, enteredAt: came ? 1 : null, leftAt: null, stayed: false, removedAt: null, again: null, contact: null, answeredAt: null });
  const seven = numbersOf(Array.from({ length: 12 }, (_, i) => g(i + 1, i < 7)), [], []);
  assert.equal(seven.counted, false);
  assert.equal(numbersOf(Array.from({ length: 12 }, (_, i) => g(i + 1, i < 8)), [], []).counted, true);
  // The host is number 0 and is never anyone's pair.
  assert.deepEqual(metBy({ id: "x", cell: "", code: "", start: 0, end: 1, reveal: 2, madeBy: null, madeAt: 0 }, 1, [g(1, true)], [{ a: 0, b: 1, first: 1, s: 99, talked: true }], []), []);
});

// ── the ring, the plate and T ─────────────────────────────────────────────────────

test("in a night, T speaks to the guest within reach before any villager, and the plate says whose night it is", () => {
  const ctxWith = (villager: unknown, person: unknown) => ({ layer: (name: string) => ({ villagers: { nearest: () => villager }, others: { nearest: () => person } })[name] }) as never;
  const villager = { id: "p17", name: "Brannoc Velt", occupation: "potter", age: 51, distanceM: 1 };
  const guest = { id: "g4", name: "Maren Holtscree", occupation: "weaver", age: 34, distanceM: 4, room: true };
  assert.equal(nearestToTalk(ctxWith(villager, guest), true)?.id, "g4");
  assert.equal(nearestToTalk(ctxWith(villager, guest), false)?.id, "p17", "elsewhere the nearer, as before");
  assert.equal(nearestToTalk(ctxWith(villager, null), true)?.id, "p17", "with no guest in reach, a villager");
  assert.equal(nightLine("g4", "tr"), "Bu gecenin konuğu");
  assert.equal(nightLine("g4", "en"), "Tonight's guest");
  assert.equal(nightLine("g0", "tr"), t("tr", "night.plate.host"));
  assert.equal(nightLine("AbC123xyz", "en"), null);
  assert.equal(NIGHT.ring, "#a06cd5");
});

test("every word a night shows is in both languages, and the plan's sentences are word for word", () => {
  const src = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  const keys = [...new Set([...src.matchAll(/"(night\.[\w.]+)":/g)].map((m) => m[1]!))];
  assert.ok(keys.length > 40);
  for (const k of keys) assert.ok(t("tr", k as never) && t("en", k as never) && t("tr", k as never) !== t("en", k as never), k);
  assert.equal(t("tr", "night.door"), "Mor halkası olan herkes bu gece davet edilmiş gerçek bir insan. Ötekiler köylü, onları bilgisayar oynatıyor.");
  assert.equal(t("tr", "night.consent"), "Nasıl yürüdüğümü, kime yaklaştığımı ve ne kadar hızlı cevap verdiğimi kaydedebilirsiniz. Yazdıklarım kaydedilmez.");
  assert.equal(t("tr", "night.shownNote"), "Evet dediğin biri burada yoksa ya istememiştir ya da cevap vermemiştir. Hangisi olduğunu söylemiyoruz.");
  assert.equal(t("tr", "night.again"), "Bir gece daha gelir misin?");
  assert.equal(t("tr", "night.contactQ"), "Karşılıklı olursa ona ne verelim?");
  assert.equal(t("tr", "night.noContact"), "iletişim bırakmadı");
  assert.equal(t("tr", "night.enter"), "İçeri gir");
  assert.equal(t("tr", "night.tell"), "Ev sahibine söyle");
  // The pages say nothing of their own: every word through the strings.
  for (const file of ["app/(village)/night/[key]/NightDoor.tsx", "app/(village)/night/host/NightHost.tsx", "components/world/NightPanel.tsx"]) {
    const code = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(code, /[çğışöüÇĞİŞÖÜ]/, `${file} has Turkish of its own`);
    assert.doesNotMatch(code, />\s*[A-Z][a-z]+( [a-z]+){2,}[.!?]?\s*</, `${file} has English of its own`);
  }
});
