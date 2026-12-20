import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { NextRequest } from "next/server.js";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "local-stub";
const local = createRequire(import.meta.url);
const id = local.resolve("server-only");
local.cache[id] = { id, filename: id, path: id, loaded: true, exports: {}, children: [], paths: [] } as never;
const { GET } = await import("../src/app/api/playtest/owner/waitlist/route");
const { issue, cookie } = await import("../src/lib/live/server");
test("only the owner can page confirmed contacts and the summary reads no addresses", async () => {
  const real = globalThis.fetch;
  const seen: Request[] = [];
  try {
    globalThis.fetch = (async (input, init) => {
      const req = new Request(input, init);
      seen.push(req);
      return new Response(req.method === "HEAD" ? null : "[]", {
        status: 200,
        headers: { "content-range": "25-49/1001", "content-type": "application/json" },
      });
    }) as typeof fetch;
    const ask = (suffix: string, authed = false) =>
      GET(
        new NextRequest(
          "https://example.test/api/playtest/owner/waitlist" + suffix,
          authed ? { headers: { cookie: cookie + "=" + issue() } } : {},
        ),
      );
    assert.equal((await ask("?page=0")).status, 401);
    assert.equal((await ask("?page=-1", true)).status, 400);
    assert.equal(seen.length, 0);
    const totals = await ask("", true);
    assert.match(totals.headers.get("cache-control")!, /no-store/);
    assert.deepEqual(await totals.json(), { total: 1001 });
    assert.equal(seen[0].method, "HEAD");
    assert.equal(new URL(seen[0].url).searchParams.get("select"), "seat");
    const rows = await ask("?page=1", true);
    assert.deepEqual(await rows.json(), { total: 1001, more: true, rows: [] });
    const params = new URL(seen[1].url).searchParams;
    assert.equal(params.get("status"), "eq.confirmed");
    assert.equal(params.get("select"), "name,email,created_at,seat");
    assert.equal(params.get("offset"), "25");
    assert.equal(params.get("limit"), "25");
  } finally {
    globalThis.fetch = real;
  }
});
