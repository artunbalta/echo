/**
 * The games beside the village (C134, C138), from the page's side and the worker's: a game's answer reaches the network and the
 * record as the village's acts do, under a session of its own that nothing which counts visits counts; nothing is weighed,
 * taught or kept without a yes, or after a "stop"; a point built again from the record learns the games' answers again; and
 * nothing a game is made of can send anything anywhere.
 *
 * The worker is the real `Mind` behind a post that copies as a browser's does, the record a few maps that behave as
 * `openStore`'s store does, and the network the real one (`public/brain/v1.json`).
 *
 * Run:  node --import tsx --test tests/games.test.mts   (in apps/web)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { gameMoment, kindNo, verbIndex, type Weights } from "@echo/brain";

import { Brain, type Talks } from "../src/lib/brain/client";
import { GAMES } from "../src/lib/brain/games";
import { Mind, type FromMind, type ToMind } from "../src/lib/brain/mind";
import type { KeptEvents, KeptMinute, KeptPoint, KeptSession, Store } from "../src/lib/brain/store";
import { GAMES as RULES, IDS } from "../src/components/games/list";

const weights = JSON.parse(readFileSync(resolve(import.meta.dirname, "../public/brain/v1.json"), "utf8")) as Weights;
const breathe = (ms = 0) => new Promise<void>((on) => setTimeout(on, ms));

/** The device: what `openStore` opens, kept between "reloads". */
function device() {
  const ticks = new Map<string, KeptMinute>(), events = new Map<string, KeptEvents>(), sessions = new Map<number, KeptSession>();
  let point: KeptPoint | null = null;
  const byKey = <V extends { session: number; minute: number }>(m: Map<string, V>) => [...m.values()].sort((a, b) => a.session - b.session || a.minute - b.minute);
  const open = async (): Promise<Store> => ({
    point: async () => point && structuredClone(point),
    async keep(w) {
      const c = structuredClone(w);
      for (const m of c.minutes) ticks.set(`${m.session}:${m.minute}`, m);
      for (const e of c.events) events.set(`${e.session}:${e.minute}`, e);
      sessions.set(c.session.id, c.session);
      if (c.point) point = c.point;
    },
    thin: async () => {},
    sessions: async () => [...sessions.values()],
    minutes: async (s) => byKey(ticks).filter((m) => m.session === s),
    events: async (s) => byKey(events).filter((m) => m.session === s),
    newest: async (n) => byKey(ticks).slice(-n),
    keys: async () => byKey(ticks).map((m) => [m.session, m.minute]),
    minute: async (s, m) => structuredClone(ticks.get(`${s}:${m}`) ?? null),
    networks: async () => null,
    decided: async () => {},
    pen: async () => null,
    unwrite: async () => {},
    count: async () => ({ ticks: ticks.size, events: events.size, sessions: sessions.size, point: point ? 1 : 0 }),
    clear: async () => (ticks.clear(), events.clear(), sessions.clear(), void (point = null)),
    close: () => {},
  });
  return { open, ticks: () => byKey(ticks), events: () => byKey(events), sessions: () => [...sessions.values()], point: () => point, put: (p: KeptPoint | null) => void (point = p) };
}

/** A worker that is not one: messages are copied, and nothing is answered at once. */
function worker(d: ReturnType<typeof device>) {
  const made: { mind: Mind; ended: boolean }[] = [];
  const spawn = (): Talks => {
    const me = { mind: null as unknown as Mind, ended: false };
    const talks: Talks = {
      onmessage: null,
      onerror: null,
      postMessage(m: ToMind, transfer: Transferable[] = []) {
        const copy = structuredClone(m, { transfer });
        setImmediate(() => !me.ended && me.mind.hear(copy));
      },
      terminate: () => void (me.ended = true),
    };
    me.mind = new Mind({
      weights: async () => weights,
      skill: async () => null,
      store: async () => d.open(),
      post: (m: FromMind, transfer = []) => {
        const copy = structuredClone(m, { transfer });
        setImmediate(() => !me.ended && talks.onmessage?.({ data: copy }));
      },
      later: (fn) => void setImmediate(fn),
    });
    made.push(me);
    return talks;
  };
  return { spawn, made };
}
const settled = async (w: ReturnType<typeof worker>) => {
  for (let i = 0; i < 4000; i++) {
    await breathe();
    const mind = w.made.at(-1)?.mind as unknown as { waiting: unknown; writing: Promise<void>; live: unknown } | undefined;
    if (mind?.live && mind.waiting === null) return void (await mind.writing, await breathe(2));
  }
  assert.fail("the mind never woke");
};
const balloon = gameMoment("tide-fisher", ["bet-safe", "bet-long"], 15);
const fisher = kindNo("tide-fisher"), pump = verbIndex(fisher, "bet-long"), take = verbIndex(fisher, "bet-safe");

test("a game's answer reaches the network and the record, under a session of its own that no visit counts", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open({ id: 7000, at: 7000, cell: GAMES });
  const weighed = await b.weigh(balloon.text);
  assert.ok(weighed, "nothing was weighed");
  assert.deepEqual(weighed.acts, balloon.acts);
  assert.ok(weighed.rate.every((r) => r > 0) && Math.abs(weighed.total - weighed.rate[0]! - weighed.rate[1]!) < 1e-6);
  const before = await b.hash();
  assert.equal(await b.weigh(balloon.text).then(() => b.hash()).then((h) => h?.hash), before?.hash, "weighing taught something");
  for (let i = 0; i < 6; i++) assert.equal(await b.chose(balloon.text, fisher, pump, 0, 2 + i), true);
  const after = await b.hash();
  assert.notEqual(after?.hash, before?.hash);
  assert.equal(after?.ticks, 0, "a game made a tick");
  const now = await b.weigh(balloon.text);
  assert.ok(now!.rate[1]! / now!.total > weighed.rate[1]! / weighed.total + 0.2, "it did not learn that they pump");
  // doing nothing, where that is an answer
  const pot = gameMoment("imece-wall", ["lend-hand"], 15);
  assert.equal(await b.chose(pot.text, kindNo("imece-wall"), -1, 3, 20), true);
  assert.equal(await b.chose(pot.text, kindNo("imece-wall"), -1, 0, 21), false, "nothing was taught where nothing was no answer");
  assert.equal(await b.chose("not a moment", fisher, pump, 0, 22), false);
  b.rest();
  await settled(w);

  const [session, ...more] = d.sessions();
  assert.equal(more.length, 0);
  assert.equal(session!.cell, GAMES);
  assert.equal(session!.ticks, 0, "a visit to a village would count it");
  assert.equal(d.ticks().length, 0);
  const told = d.events().flatMap((e) => e.list);
  assert.equal(told.length, 7);
  assert.ok(told.every((e) => e.what === "chose" && !e.echo && e.slot === 0));
  assert.deepEqual(told.slice(0, 6).map((e) => [e.kind, e.verb, e.n, e.moment]), Array.from({ length: 6 }, () => [fisher, pump, 0, balloon.text]));
  assert.deepEqual([told[6]!.verb, told[6]!.n], [-1, 3]);
  assert.ok(d.point(), "the point was not kept");
});

test("a point that cannot be read is built again from the record, and learns the games' answers again", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open({ id: 8000, at: 8000, cell: GAMES });
  for (let i = 0; i < 5; i++) await b.chose(balloon.text, fisher, i < 4 ? pump : take, 0, i);
  const was = (await b.weigh(balloon.text))!;
  b.rest();
  await settled(w);
  // a save from some other version of this code
  const data = d.point()!.data.slice(0), u = new Uint8Array(data), at = new TextDecoder().decode(u).indexOf("echo.point/1");
  u[at + 11] = "9".charCodeAt(0);
  d.put({ ...d.point()!, data });
  const again = worker(d), c = new Brain(again.spawn);
  c.said("accepted");
  c.open({ id: 9000, at: 9000, cell: GAMES });
  const now = (await c.weigh(balloon.text))!, share = (x: typeof now) => x.rate[1]! / x.total;
  // as it was, but for the little that the time since then takes away (`Point.leave`)
  assert.ok(share(was) > 0.65 && Math.abs(share(now) - share(was)) < 0.03, `${share(now)} ${share(was)}`);
  const fresh = worker(device()), e = new Brain(fresh.spawn);
  e.said("accepted");
  e.open({ id: 9100, at: 9100, cell: GAMES });
  assert.ok(share(now) > share((await e.weigh(balloon.text))!) + 0.15, "it was built again from nothing");
});

test("without a yes, after a stop, or once it cannot run: nothing is weighed, taught or kept", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("unset");
  assert.equal(await b.weigh(balloon.text), null);
  assert.equal(await b.chose(balloon.text, fisher, pump, 0, 1), false);
  b.said("declined");
  assert.equal(await b.chose(balloon.text, fisher, pump, 0, 1), false);
  assert.equal(w.made.length, 0, "a worker was started without a yes");

  const kept = new Map<string, string>(), g = globalThis as { localStorage?: unknown };
  g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  try {
    const e = device(), x = worker(e), c = new Brain(x.spawn);
    c.said("accepted");
    c.open({ id: 9500, at: 9500, cell: GAMES });
    assert.equal(await c.chose(balloon.text, fisher, pump, 0, 1), true);
    c.pause(true);
    assert.equal(await c.weigh(balloon.text), null);
    assert.equal(await c.chose(balloon.text, fisher, pump, 0, 2), false);
    await settled(x);
    assert.equal(e.events().flatMap((k) => k.list).length, 1, "an answer after a stop was kept");
  } finally {
    delete g.localStorage;
  }
});

test("nothing a game is made of can send anything anywhere: no request, no beacon, no socket", () => {
  const root = resolve(import.meta.dirname, "../src/components/games");
  const files = [resolve(import.meta.dirname, "../src/lib/brain/games.ts"), ...readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => resolve(f.parentPath, f.name)), resolve(import.meta.dirname, "../src/components/world/GamesRail.tsx")];
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    for (const way of ["fetch(", "sendBeacon", "XMLHttpRequest", "WebSocket", "EventSource", "/api/"]) assert.ok(!text.includes(way), `${f} has ${way}`);
  }
  assert.ok(files.length > 20, "the games' files were not all read");
  assert.equal(IDS.length, 13);
  for (const id of IDS) for (const m of RULES[id].moments) assert.doesNotThrow(() => gameMoment(m.kind, m.verbs), `${id} ${m.kind}`);
});
