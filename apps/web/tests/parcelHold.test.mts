/**
 * A parcel held for two days and kept by an email (DECISIONS C115): what may be held, that the browser asks
 * once and finds the same one again, that the waitlist keeps it for the address, and the planet its link shows.
 *
 * The rules the database keeps (one holder, the lapse, three to an address) are migration 0044's; what is
 * held here is everything either side of it.
 *
 * Run:  node --import tsx --test apps/web/tests/parcelHold.test.mts
 */
import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { cellCentre } from "@echo/planet";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-stub";
process.env.RESEND_API_KEY = "re_stub";
process.chdir(resolve(import.meta.dirname, ".."));

const require_ = createRequire(import.meta.url);
const SERVER_ONLY = require_.resolve("server-only");
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;

const { drawParcel, holdable, holdParcel: holdOnServer, parcelClaim, promised } = await import("../src/lib/parcelHold");
const { holdParcel, heldParcel, hoursLeft, markKept, forgetParcel, PARCEL_KEY, shortId } = await import("../src/lib/heldParcel");
const { OPEN_VILLAGE } = await import("../src/lib/openVillage");
const { parcelGlobe, isParcel } = await import("../src/lib/parcelGlobe");
const { planet } = await import("../src/lib/planet");
const hold = await import("../src/app/api/parcel/hold/route");
const waitlist = await import("../src/app/api/waitlist/route");
const atlas = (await import("../src/game/planet/atlas.json", { with: { type: "json" } })).default;

type Mail = { subject: string; text: string; html: string };
const savedFetch = globalThis.fetch;
/** What the database was asked, and how it answers about a cell. */
let held: { cell: string; hash: string }[] = [];
let taken = new Set<string>();
let holdError: { code: string } | null = null;
let keep = "kept";
let kept: Record<string, unknown>[] = [];
let list = new Set<string>();
let mails: Mail[] = [];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const body = typeof init?.body === "string" && init.body ? JSON.parse(init.body) : null;
  if (url.hostname === "api.resend.com") {
    mails.push(body);
    return json({ id: "stub" });
  }
  switch (url.pathname) {
    case "/rest/v1/rpc/rate_limit_hit":
      return json(1);
    case "/rest/v1/rpc/parcel_hold":
      if (holdError) return json(holdError, 404);
      held.push({ cell: body.p_cell, hash: body.p_key_hash });
      return json(taken.has(body.p_cell) ? null : new Date(Date.now() + body.p_hours * 3_600_000).toISOString());
    case "/rest/v1/rpc/parcel_keep":
      kept.push(body);
      return json(keep);
    case "/rest/v1/parcel_holds":
      return json(taken.has(url.searchParams.get("cell")!.slice(3)) ? [{ kept_at: null, held_until: new Date(Date.now() + 1000).toISOString() }] : []);
    case "/rest/v1/waitlist":
      return json(list.has(url.searchParams.get("email")!.slice(3)) ? [{ character_source: "premade", character_ref: null, updated_at: null }] : []);
    case "/rest/v1/rpc/waitlist_join":
      return json({ ok: true, already: list.has(body.p_email), full: false, seat: 10, taken: 10, remaining: 100 });
  }
  return json({ message: "not stubbed" }, 404);
}) as typeof fetch;
after(() => {
  globalThis.fetch = savedFetch;
});
beforeEach(() => {
  held = [];
  taken = new Set();
  holdError = null;
  keep = "kept";
  kept = [];
  list = new Set();
  mails = [];
});

const PARCEL = { cell: "8482589ffffffff", key: "0123456789abcdef0123456789abcdef" };
const ask = (body: unknown, headers: Record<string, string> = {}) =>
  hold.POST(new Request("https://echovirtualworld.com/api/parcel/hold", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
const join = (body: Record<string, unknown>) =>
  waitlist.POST(
    new Request("https://echovirtualworld.com/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" },
      body: JSON.stringify({ entry: "landing", lang: "en", website: "", ...body }),
    }),
  );

test("a parcel drawn for someone is land to stand on, founding size, and never a shared village or the commons", () => {
  const drawn = Array.from({ length: 40 }, () => drawParcel()!);
  // Drawn by chance from some tens of thousands: once in a hundred runs two of the forty are the same, and whoever comes second is told it is taken.
  assert.ok(new Set(drawn).size >= 38, "the same parcel was drawn again and again");
  for (const cell of drawn) assert.ok(holdable(cell), cell);
  assert.equal(holdable(OPEN_VILLAGE), false);
  for (const cell of planet().commons.reserved) assert.equal(holdable(cell), false);
  for (const bad of ["", "84dcee5", "nonsense", "8928308280fffff"]) assert.equal(holdable(bad), false, bad);
  // The short name says which: no two founding parcels share their first seven letters.
  assert.equal(new Set(drawn.map(shortId)).size, 40);
});

test("the parcel asked for is held if it is free, and another if it is not; the key itself is never stored", async () => {
  const want = drawParcel()!;
  const first = (await holdOnServer(want))!;
  assert.equal(first.cell, want);
  assert.ok(Math.abs(first.until - Date.now() - 48 * 3_600_000) < 5000);
  assert.match(first.key, /^[0-9a-f]{32}$/);
  assert.equal(held[0]!.hash.length, 64);
  assert.notEqual(held[0]!.hash, first.key);
  taken.add(want);
  assert.notEqual((await holdOnServer(want))!.cell, want);
  assert.notEqual((await holdOnServer(OPEN_VILLAGE))!.cell, OPEN_VILLAGE, "everybody's village was held for one person");
  assert.equal(await promised(want), true);
  assert.equal(await promised(first.cell === want ? PARCEL.cell : want), false);
});

test("where a hold cannot be written down, nothing is promised", async () => {
  holdError = { code: "PGRST202" };
  const res = await ask({});
  assert.equal(res.status, 503);
  assert.equal(((await res.json()) as { cell?: string }).cell, undefined);
});

test("only our own page may have a parcel held for somebody", async () => {
  assert.equal((await ask({}, { origin: "https://elsewhere.org", host: "echovirtualworld.com" })).status, 403);
  assert.equal((await ask({}, { "content-type": "text/plain" })).status, 403);
  assert.equal(held.length, 0);
  assert.equal((await ask({})).status, 200);
});

test("the browser asks once, finds the same parcel again, and asks anew only when it has lapsed", async () => {
  const store = new Map<string, string>();
  const g = globalThis as unknown as Record<string, unknown>;
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const stub = globalThis.fetch;
  const sent: string[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent.push(String(init.body));
    return json({ ...PARCEL, until: Date.now() + 48 * 3_600_000 });
  }) as never;
  try {
    const [a, b] = await Promise.all([holdParcel(), holdParcel()]);
    assert.deepEqual(a, b);
    await holdParcel();
    assert.equal(sent.length, 1, "a second parcel was asked for");
    // Lapsed: the same one is asked for again, so a returning visitor keeps it if it is still free.
    store.set(PARCEL_KEY, JSON.stringify({ ...PARCEL, until: Date.now() - 1 }));
    assert.equal(heldParcel(), null);
    await holdParcel();
    assert.equal(JSON.parse(sent[1]!).cell, PARCEL.cell);
    // Kept: it no longer lapses.
    markKept(PARCEL.cell);
    const saved = JSON.parse(store.get(PARCEL_KEY)!);
    store.set(PARCEL_KEY, JSON.stringify({ ...saved, until: 0 }));
    assert.equal(heldParcel()?.kept, true);
    forgetParcel();
    assert.equal(store.size, 0);
    assert.equal(heldParcel(), null);
  } finally {
    globalThis.fetch = stub;
    delete g.localStorage;
  }
});

test("the hours said are the hours left", () => {
  const now = 1_000_000;
  assert.equal(hoursLeft(now + 48 * 3_600_000, now), 48);
  assert.equal(hoursLeft(now + 48 * 3_600_000 - 60_000, now), 48);
  assert.equal(hoursLeft(now + 30.2 * 3_600_000, now), 31);
  assert.equal(hoursLeft(now + 1, now), 1);
});

test("leaving an email keeps the parcel, and the one message says which and where it is", async () => {
  const res = await join({ email: "deniz@example.com", parcel: PARCEL });
  assert.deepEqual(await res.json(), { ok: true, kept: true });
  assert.equal(kept[0]!.p_cell, PARCEL.cell);
  assert.equal(kept[0]!.p_email, "deniz@example.com");
  assert.notEqual(kept[0]!.p_key_hash, PARCEL.key);
  assert.equal(mails.length, 1);
  assert.equal(mails[0]!.subject, "Parcel 8482589 is kept for you");
  const url = `https://echovirtualworld.com/parcel/${PARCEL.cell}?ref=mail`;
  assert.ok(mails[0]!.text.includes(url));
  assert.ok(mails[0]!.html.includes(`<a href="${url}"`));
  assert.ok(mails[0]!.text.includes("Your place in the line: 10."));
});

test("someone already on the list keeps a parcel too, and is written to only when it is new", async () => {
  list.add("deniz@example.com");
  assert.deepEqual(await (await join({ email: "deniz@example.com", parcel: PARCEL, lang: "tr" })).json(), { ok: true, kept: true });
  assert.equal(mails.length, 1);
  assert.match(mails[0]!.subject, /8482589 numaralı parsel/);
  keep = "already";
  assert.deepEqual(await (await join({ email: "deniz@example.com", parcel: PARCEL })).json(), { ok: true, kept: true });
  keep = "no";
  assert.deepEqual(await (await join({ email: "deniz@example.com", parcel: PARCEL })).json(), { ok: true, kept: false });
  assert.equal(mails.length, 1, "a press was answered with another email");
});

test("a place on the list does not wait on a parcel: none, a made-up one or a lost one still joins", async () => {
  assert.deepEqual(await (await join({ email: "a@example.com" })).json(), { ok: true });
  assert.deepEqual(await (await join({ email: "b@example.com", parcel: { cell: "x", key: "y" } })).json(), { ok: true });
  keep = "no";
  assert.deepEqual(await (await join({ email: "c@example.com", parcel: PARCEL })).json(), { ok: true, kept: false });
  assert.equal(mails.length, 3);
  for (const m of mails) assert.equal(m.subject, "You are on the ECHO waitlist (place 10)");
  assert.equal(parcelClaim({ cell: PARCEL.cell, key: "short" }), null);
  assert.equal(parcelClaim(null), null);
});

test("the planet a link shows is the landing's, with the spot on the side that faces you", async () => {
  // The file is written out in the code so the build carries it; this is what holds it to the atlas.
  const { readFileSync } = await import("node:fs");
  assert.ok(readFileSync("src/lib/parcelGlobe.ts", "utf8").includes(`"public${atlas.url}"`));
  for (const cell of [OPEN_VILLAGE, PARCEL.cell, drawParcel()!, drawParcel()!]) {
    const size = 120;
    const g = await parcelGlobe(cell, size);
    const off = Math.hypot(g.x - 0.5, g.y - 0.5);
    assert.ok(off < 0.36, `${cell} sits ${off} from the middle`);
    // North is up: a parcel north of the line is above the middle.
    const { lat } = cellCentre(cell);
    if (Math.abs(lat) > 5) assert.equal(g.y < 0.5, lat > 0, cell);
    assert.equal(g.rgba[3], 0, "the corner is not clear");
    assert.equal(g.rgba[4 * (size * (size / 2) + size / 2) + 3], 255);
  }
  assert.equal(isParcel(OPEN_VILLAGE), true);
  for (const bad of ["84dcee5", "../../etc/passwd", "zzzzzzzzzzzzzzz", "fffffffffffffff"]) assert.equal(isParcel(bad), false);
});
