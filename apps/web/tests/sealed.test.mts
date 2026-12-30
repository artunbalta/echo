/**
 * At the table ten friends sit at there are no keys (C127): what the page tells them, "nothing goes anywhere", is true whatever
 * the owner's `.env.local` holds, and everybody meets the same two villages.
 *
 * What is held: which requests come to the table; the database, the engine, the models and the voices are absent for those and
 * there for the others; nothing can be fetched while one of them is answered, also by code that never heard of the table; and no
 * road of the village reads a key past the one place that knows.
 *
 * Run:  node --import tsx --test tests/sealed.test.mts   (in apps/web)
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const KEYS = { NEXT_PUBLIC_SUPABASE_URL: "https://base.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "a", SUPABASE_SERVICE_ROLE_KEY: "s", ML_SERVICE_URL: "https://ml.invalid", ML_SERVICE_TOKEN: "t", ANTHROPIC_API_KEY: "k", ELEVENLABS_API_KEY: "v", ECHO_OPEN_CROWD: "1", VILLAGE_STORE: "memory" };
const was = Object.fromEntries(Object.keys(KEYS).map((k) => [k, process.env[k]]));
Object.assign(process.env, KEYS);
const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve("server-only");
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;

const reach = globalThis.fetch;
const { closeTheTable, toTheTable, withTheTable } = (await import("../../../infra/table.mjs" as string)) as {
  closeTheTable(): void;
  toTheTable(q: { url: string; headers: { host?: string } }): boolean;
  withTheTable<T>(handle: (q: unknown, a: unknown) => T): (q: unknown, a?: unknown) => T;
};
closeTheTable();
const { keyOf, sealed } = await import("../src/lib/sealed");
const { adminClient, anonServer, hasAdmin } = await import("../src/lib/supabaseAdmin");
const { villageStore } = await import("../src/lib/villageStore");
const { openCountStore } = await import("../src/lib/openCount");
const { observeEvent } = await import("../src/lib/ml");
const { twinOn } = await import("../src/lib/twinModel");
const { voiceList } = await import("../src/lib/voices");

let here: Server, port = 0;
let freePipe: undefined | (() => Promise<void>);
before(async () => {
  here = createServer((_, a) => a.end("here"));
  if(process.env.FORENOD_TEST_TRANSPORT === 'pipes'){
    console.info('sealed fixture · in-memory HTTP');
    freePipe = require_('./fixtures/pipe-http.cjs').local(here);
    port=8090;
    return;
  }
  await new Promise<void>((ok,fail) => here.once('error',fail).listen(0, "127.0.0.1", ok));
  port = (here.address() as { port: number }).port;
});
after(async () => {
  if(freePipe) await freePipe();
  else if(here.listening) here.close();
  globalThis.fetch = reach;
  for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k];
  else process.env[k] = v;
});

const asked = (host: string, url = "/api/village/talk") => ({ url, headers: { host } });
const at = <T,>(host: string, f: () => T): T => withTheTable(f)(asked(host));

test("the table is the other name of this computer, and the product's own API is not at it", () => {
  for (const host of ["127.0.0.1", "127.0.0.1:4747"]) assert.ok(toTheTable(asked(host)), host);
  for (const host of ["localhost:4747", "[::1]:4747", "echovirtualworld.com", "127.0.0.1.example.com", "", "1127.0.0.1"]) assert.ok(!toTheTable(asked(host)), host);
  for (const url of ["/v1/health", "/v1", "/mcp", "/mcp?x=1", "/v1?x"]) assert.ok(!toTheTable(asked("127.0.0.1:4747", url)), url);
  for (const url of ["/", "/ten", "/parcel/8463801ffffffff", "/v1x", "/api/identity/session"]) assert.ok(toTheTable(asked("127.0.0.1:4747", url)), url);
  assert.ok(!toTheTable({ url: "/ten", headers: {} }), "a request that says no address");
});

test("at the table there is no database, no engine, no model and no voice; elsewhere they are there", async () => {
  const look = () => ({ sealed: sealed(), key: keyOf("ANTHROPIC_API_KEY"), db: !!adminClient(), anon: !!anonServer(), has: hasAdmin(), store: villageStore()?.kind ?? null, count: openCountStore()?.kind ?? null, twin: twinOn() });
  assert.deepEqual(at("localhost:4747", look), { sealed: false, key: "k", db: true, anon: true, has: true, store: "memory", count: "memory", twin: true });
  assert.deepEqual(at("127.0.0.1:4747", look), { sealed: true, key: "", db: false, anon: false, has: false, store: null, count: null, twin: false });
  assert.equal(sealed(), false, "and it ends with the request");
  // what the engine and the voices say without a key, and not what they say when a call to them failed
  const ml = (await at("127.0.0.1:4747", () => observeEvent({ userId: "u" }))) as { reason?: string };
  assert.equal(ml.reason, "ml_service_url_unset");
  assert.equal(await at("127.0.0.1:4747", () => voiceList()), null);
});

test("while somebody at the table is answered nothing can be fetched, also late and by whoever did not ask", async () => {
  const url = `http://127.0.0.1:${port}/`;
  assert.equal(await at("localhost:4747", async () => (await fetch(url)).text()), "here");
  await assert.rejects(at("127.0.0.1:4747", () => fetch(url)), /nothing leaves the table/);
  const late = at("127.0.0.1:4747", async () => {
    await new Promise((ok) => setTimeout(ok, 5));
    return fetch(url).then(() => "out", () => "kept in");
  });
  // two at once: the one does not open the door for the other
  const [a, b] = await Promise.all([late, at("localhost:4747", async () => (await fetch(url)).text())]);
  assert.deepEqual([a, b], ["kept in", "here"]);
});

test("no road of the village reads a key but through the one place that knows of the table", () => {
  const root = resolve(import.meta.dirname, "../src"), KEY = /process\.env\.(ANTHROPIC_API_KEY|ELEVENLABS_API_KEY|SUPABASE_SERVICE_ROLE_KEY|ML_SERVICE_TOKEN)/;
  const roads = ["calls", "echo", "home", "player", "planet", "twin", "village", "voice", "world"].flatMap((d) => readdirSync(join(root, "app/api", d), { recursive: true, encoding: "utf8" }).map((f) => `app/api/${d}/${f}`));
  const read = roads.filter((f) => f.endsWith(".ts"));
  assert.ok(read.length > 20, "the roads are where they were");
  for (const f of [...read, "lib/ml.ts", "lib/voices.ts", "lib/echoOuting.ts", "lib/twinModel.ts", "lib/villageStore.ts", "lib/villageTalk.ts"]) assert.doesNotMatch(readFileSync(join(root, f), "utf8"), KEY, f);
});
