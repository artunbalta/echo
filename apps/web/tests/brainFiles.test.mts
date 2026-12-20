/**
 * What the brain waits for from outside (C118): the network's file (`lib/brain/weights.ts`) and the browser's own store
 * (`lib/brain/store.ts`), when they are slow, or do not come. A first visit to a server that was busy with something
 * else once left somebody in the village for a minute with nothing learned from them: neither of the two may hold a
 * person up for ever, and a file is asked for until it comes.
 *
 * Run:  node --import tsx --test apps/web/tests/brainFiles.test.mts
 */
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { openStore } from "../src/lib/brain/store";
import { itsWeights, load } from "../src/lib/brain/weights";

Object.assign(globalThis, { self: { location: { origin: "http://village" } } });

/** What the line does with each time the file is asked for, the last of them from then on. */
type Line = "drops" | "stalls" | "half" | "busy" | "wait" | "none" | "comes";
function line(t: TestContext, ...does: Line[]) {
  const asked: { stopped: boolean; path: string }[] = [], file = new TextEncoder().encode(JSON.stringify({ version: "v", mats: [1, 2, 3] }));
  t.mock.method(globalThis, "fetch", async (url: URL, o: { signal: AbortSignal }) => {
    const me = { stopped: false, path: String(url.pathname) }, what = does[Math.min(asked.length, does.length - 1)]!;
    asked.push(me);
    const stopped = new Promise<never>((_, no) => o.signal.addEventListener("abort", () => ((me.stopped = true), no(o.signal.reason))));
    stopped.catch(() => {});
    if (what === "drops") throw new TypeError("Failed to fetch");
    if (what === "stalls") return stopped;
    if (what === "busy" || what === "wait" || what === "none") return new Response("", { status: { busy: 503, wait: 429, none: 404 }[what] });
    let k = 0;
    const parts = [file.slice(0, 9), file.slice(9)];
    return { ok: true, status: 200, body: { getReader: () => ({ read: async () => (what === "half" && k === 1 ? stopped : k < 2 ? { done: false, value: parts[k++] } : { done: true, value: undefined }) }) } };
  });
  return asked;
}
/** The clock, moved on until it has come to something. */
async function wait<T>(t: TestContext, p: Promise<T>, most: number): Promise<{ after: number; got?: T; why?: unknown }> {
  let over: { got?: T; why?: unknown } | null = null;
  p.then((got) => (over = { got }), (why) => (over = { why }));
  for (let after = 0; after <= most; after += 100) {
    for (let i = 0; i < 20; i++) await Promise.resolve();
    await new Promise((on) => setImmediate(on));
    if (over) return { after, ...(over as object) };
    t.mock.timers.tick(100);
  }
  return { after: Infinity };
}

test("the network's file is asked for until it comes, whatever became of it before", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const asked = line(t, "drops", "stalls", "half", "busy", "busy", "comes"), r = await wait(t, load<{ version: string }>("/brain/v.json"), 120_000);
  assert.equal(r.got?.version, "v");
  assert.equal(asked.length, 6);
  assert.deepEqual(asked.map((a) => a.stopped), [false, true, true, false, false, false], "one that stopped coming was not given up on, or one that had come was");
  assert.ok(r.after < 65_000, `${r.after} ms`);
});

test("one that comes slowly is not stopped, and one that is not there is not asked for twice", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const there = line(t, "comes");
  assert.equal((await wait(t, load<{ version: string }>("/brain/v.json"), 1000)).got?.version, "v");
  assert.equal(there.length, 1);
  t.mock.reset();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const none = line(t, "none"), r = await wait(t, load("/brain/v.json"), 60_000);
  assert.match(String(r.why), /v\.json: 404/);
  assert.equal(none.length, 1);
});

test("the network a point was learned through is believed to be gone only from a server that says so (C128)", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const gone = line(t, "none", "comes");
  assert.equal((await wait(t, itsWeights("v0", 3), 60_000)).got?.version, "v");
  assert.deepEqual(gone.map((a) => a.path), ["/brain/v0.json", "/brain/v1.json"]);
  for (const what of ["drops", "busy", "wait"] as const) {
    t.mock.reset();
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const asked = line(t, what), r = await wait(t, itsWeights("v0", 3), 60_000);
    assert.ok(r.why, `${what}: their point was put under another network`);
    assert.ok(asked.every((a) => a.path === "/brain/v0.json"));
    // and where they play it is waited for, however long that takes
    t.mock.reset();
    t.mock.timers.enable({ apis: ["setTimeout"] });
    line(t, ...Array<Line>(12).fill(what), "comes");
    assert.equal((await wait(t, itsWeights("v0"), 600_000)).got?.version, "v");
  }
});

test("whoever would rather be told is told after so many times", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const asked = line(t, "drops"), r = await wait(t, load("/brain/v.json", 3), 60_000);
  assert.match(String(r.why), /Failed to fetch/);
  assert.equal(asked.length, 3);
});

test("a browser whose store does not answer keeps nothing, instead of holding everything up; should it open later it is closed", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let closed = 0;
  const open: { result: { close(): void }; onsuccess: (() => void) | null } = { result: { close: () => closed++ }, onsuccess: null };
  Object.assign(globalThis, { indexedDB: { open: () => open } });
  t.after(() => delete (globalThis as { indexedDB?: unknown }).indexedDB);
  const r = await wait(t, openStore(), 60_000);
  assert.equal(r.got, null);
  assert.ok(r.after >= 4900 && r.after <= 5200, `${r.after} ms`);
  open.onsuccess!();
  assert.equal(closed, 1);
});

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
/** Every file of this app that comes with one, whatever brings it along. */
function broughtBy(entry: string): Set<string> {
  const all = new Set<string>();
  const go = (path: string): void => {
    const file = [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`].find((x) => /\.tsx?$/.test(x) && existsSync(x));
    assert.ok(file, path);
    if (all.has(file)) return;
    all.add(file);
    for (const [, , from] of readFileSync(file, "utf8").matchAll(/^(import|export)\b(?! type\b)[^;]*?["']([^"';]+)["'];/gm)) {
      if (from!.startsWith(".")) go(resolve(dirname(file), from!));
      else if (from!.startsWith("@/")) go(join(SRC, from!.slice(2)));
    }
  };
  go(entry);
  return all;
}
test("nothing that a worker brings along speaks of a window or a document: it has neither, though the bundler says it has", () => {
  const workers = new Set<string>();
  for (const name of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(name)) continue;
    for (const [, at] of readFileSync(join(SRC, name), "utf8").matchAll(/new Worker\(new URL\(["']([^"']+)["']/g)) workers.add(resolve(dirname(join(SRC, name)), at!));
  }
  assert.ok([...workers].some((w) => w.endsWith("lib/brain/worker.ts")) && workers.size >= 6, `${workers.size} workers`);
  for (const worker of workers)
    for (const file of broughtBy(worker)) {
      const said = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/ .*$/gm, "");
      assert.doesNotMatch(said, /\b(window|document)\s*[.)[!=]|typeof (window|document)\b/, `${worker} brings ${file}`);
    }
});
