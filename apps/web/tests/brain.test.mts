/**
 * The brain on a page (C117, C118): the page's side, the mind in its worker, and the record on the device.
 *
 * The worker here is the real `Mind` behind a post that copies and takes buffers away as a browser's does, the record
 * is a few maps that behave as `openStore`'s store does, and the network is the real one with empty weights: what is
 * held is what nobody could see go wrong on a screen. That a reload goes on with the same point, that nothing is
 * skipped while it wakes, that an echo playing teaches nothing, that a "stop" is kept and a "forget" leaves nothing.
 * The browser's own store is tested in a browser (tests/e2e/brain.spec.ts).
 *
 * Run:  node --import tsx --test apps/web/tests/brain.test.mts
 */
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { HEAD, Live, O, OUT, PACKED, SIZE, SOURCE, T, TICK, Z, blankWeights, encodeF32, kindNo, pack, type Weights } from "@echo/brain";
import { recordDay } from "@echo/sim";

import { Brain, type Talks } from "../src/lib/brain/client";
import { Mind, type FromMind, type ToMind } from "../src/lib/brain/mind";
import { Across, LIMITS, between } from "../src/lib/brain/across";
import { setWriting } from "../src/lib/brain/writing";
import { addWritten, penOf, type PenSums } from "@echo/shared";
import { RING_MINUTES, type KeptEvents, type KeptMinute, type KeptPoint, type KeptSession, type Networks, type Store } from "../src/lib/brain/store";

const weights = blankWeights(1);
/** The same, with three ways in which people would differ: one place along them, the same for every question. */
const withWays = ((): Weights => {
  const r = 4, k = 3, mats = { ...weights.mats };
  const put = (name: string, shape: number[], f: (i: number) => number) => void (mats[`ways.${name}`] = { shape, data: encodeF32(Float32Array.from({ length: shape.reduce((a, b) => a * b, 1) }, (_, i) => f(i))) });
  put("q.weight", [r, Z], (i) => Math.sin(i * 1.7) / 4);
  put("q.bias", [r], () => 0);
  put("who.weight", [r, k], (i) => Math.cos(i * 2.3));
  put("out.weight", [OUT, r], (i) => Math.sin(i * 0.9) / 3);
  put("every.weight", [OUT, k], (i) => Math.cos(i * 1.3) / 3);
  put("spread", [k, k], (i) => (i % (k + 1) ? 0 : 0.5));
  return { ...weights, mats };
})();
const breathe = (ms = 0) => new Promise<void>((on) => setTimeout(on, ms));

/** Where somebody is along those ways, and how sure that is. */
const placeOf = (m: Mind) => m.live!.point.place!;

/** The device: what `openStore` opens, kept between "reloads" of a test. */
function device() {
  const ticks = new Map<string, KeptMinute>();
  const events = new Map<string, KeptEvents>();
  const sessions = new Map<number, KeptSession>();
  let point: KeptPoint | null = null, networks: Networks | null = null, pen: PenSums | null = null;
  let full = 0, taken = 0, open = 0, thinned = 0, asked = 0, stuck = 0;
  const byKey = <V extends { session: number; minute: number }>(m: Map<string, V>) => [...m.values()].sort((a, b) => a.session - b.session || a.minute - b.minute);
  const opened = async (mine = taken, closed = false): Promise<Store> => (open++, {
    point: async () => point && structuredClone(point),
    async keep(w) {
      if (mine !== taken || closed) throw new Error("UnknownError: connection lost");
      if (full > 0) {
        full--;
        throw new Error("QuotaExceededError");
      }
      const c = structuredClone(w);
      for (const m of c.minutes) ticks.set(`${m.session}:${m.minute}`, m);
      for (const e of c.events) events.set(`${e.session}:${e.minute}`, e);
      sessions.set(c.session.id, c.session);
      if (c.point) point = c.point;
      if (c.pen) pen = c.pen;
      for (const m of byKey(ticks).slice(0, Math.max(0, ticks.size - RING_MINUTES))) ticks.delete(`${m.session}:${m.minute}`);
    },
    thin: async () => void thinned++,
    sessions: async () => [...sessions.values()],
    minutes: async (s) => byKey(ticks).filter((m) => m.session === s),
    events: async (s) => byKey(events).filter((m) => m.session === s),
    newest: async (n) => byKey(ticks).slice(-n),
    keys: async () => byKey(ticks).map((m) => [m.session, m.minute]),
    minute: async (s, m) => (asked++, structuredClone(ticks.get(`${s}:${m}`) ?? null)),
    networks: async () => networks && structuredClone(networks),
    decided: async (n) => void (networks = structuredClone(n)),
    pen: async () => pen && structuredClone(pen),
    async unwrite() {
      if (mine !== taken || closed) throw new Error("UnknownError: connection lost");
      if (stuck > 0) {
        stuck--;
        throw new Error("UnknownError: connection lost");
      }
      pen = null;
      for (const [k, e] of events) events.set(k, { ...e, list: e.list.filter((x) => x.what !== "wrote") });
    },
    count: async () => ({ ticks: ticks.size, events: events.size, sessions: sessions.size, point: point ? 1 : 0 }),
    clear: async () => (ticks.clear(), events.clear(), sessions.clear(), void (point = networks = pen = null)),
    close: () => void (closed || ((closed = true), open--)),
  });
  return {
    open: () => opened(),
    /** How many have it open. */
    held: () => open,
    /** The browser takes it away from whoever has it open. */
    take: () => void taken++,
    ticks: () => byKey(ticks),
    events: () => byKey(events),
    sessions: () => [...sessions.values()],
    point: () => point,
    put: (p: KeptPoint | null) => void (point = p),
    /** A visit that is in the record already. */
    visit(s: KeptSession, data: Uint8Array): void {
      sessions.set(s.id, s);
      for (let m = 0, o = 0; o < data.byteLength; m++, o += 600 * PACKED) ticks.set(`${s.id}:${m}`, { session: s.id, minute: m, n: Math.min(600, (data.byteLength - o) / PACKED), data: data.slice(o, o + 600 * PACKED).buffer as ArrayBuffer });
    },
    networks: () => networks,
    pen: () => pen,
    /** How many minutes were read again one at a time. */
    asked: () => asked,
    full: (times: number) => void (full = times),
    /** So many times nothing can be taken out of it. */
    stuck: (times: number) => void (stuck = times),
    /** The oldest of it is gone, up to this visit. */
    drop(before: number): void {
      for (const [k, m] of ticks) if (m.session < before) ticks.delete(k);
    },
    thinned: () => thinned,
  };
}

/** A worker that is not one: messages are copied, buffers taken away, and nothing is answered at once. */
function worker(d: ReturnType<typeof device> | null, opts: { slow?: number; wrong?: string; deaf?: boolean; now?: () => number; weights?: Weights; /** Earlier networks whose files are still there. */ older?: Weights[]; /** So many of them never come: their code does not arrive. */ lost?: number } = {}) {
  const made: { mind: Mind | null; posted: FromMind[]; ended: boolean }[] = [];
  const spawn = (): Talks => {
    const me: (typeof made)[number] = { mind: null, posted: [], ended: false };
    if (made.length < (opts.lost ?? 0)) {
      made.push(me);
      return { onmessage: null, onerror: null, postMessage: () => {}, terminate: () => void (me.ended = true) };
    }
    const talks: Talks = {
      onmessage: null,
      onerror: null,
      postMessage(m: ToMind, transfer: Transferable[] = []) {
        const copy = structuredClone(m, { transfer });
        if (!opts.deaf) setImmediate(() => !me.ended && me.mind!.hear(copy));
      },
      terminate: () => void (me.ended = true),
    };
    me.mind = new Mind({
      weights: async (net) => {
        await breathe(opts.slow ?? 0);
        if (opts.wrong) throw new Error(opts.wrong);
        const now = opts.weights ?? weights, found = net === undefined ? now : [now, ...(opts.older ?? [])].find((w) => w.version === net);
        if (!found) throw new Error(`${net}.json: 404`);
        return found;
      },
      skill: async () => null,
      store: async () => (d ? d.open() : null),
      post: (m, transfer = []) => {
        const copy = structuredClone(m, { transfer });
        me.posted.push(copy);
        setImmediate(() => !me.ended && talks.onmessage?.({ data: copy }));
      },
      later: (fn) => void setImmediate(fn),
      now: opts.now,
    });
    made.push(me);
    return talks;
  };
  return { spawn, made };
}

/** Somebody who walks and stops, as the sense would write them: one tick after another. */
function somebody(brain: Brain) {
  const row = new Float32Array(TICK);
  let k = 0, x = 0, h = 0, seed = 11;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let until = 0, going = 1;
  return {
    get k() {
      return k;
    },
    at: (tick: number) => void (k = tick),
    play(ticks: number, source: number = SOURCE.person, seated = 0): number {
      let made = 0;
      for (let i = 0; i < ticks; i++, k++) {
        if (k >= until) (until = k + 10 + Math.floor(rnd() * 40)), (going = rnd() < 0.6 ? 1 : 0), (h += (rnd() - 0.5) * 1.5);
        x += going * 0.165;
        row.fill(0);
        row[T.t] = k / 10;
        row[T.source] = source;
        row[T.seated] = seated;
        row[T.stepF] = going * 0.165;
        row[T.speed] = going * 1.65;
        row[T.free] = 10;
        row[T.n] = 1;
        row[HEAD + O.slot] = 1;
        row[HEAD + O.kind] = kindNo("fern");
        row[HEAD + O.distM] = 3 + Math.sin(x);
        row[HEAD + O.bearing] = h;
        const view = brain.room();
        if (!view) continue;
        pack(row, view);
        brain.tick();
        made++;
      }
      return made;
    },
  };
}
void SIZE;
/** A long play, a part at a time: a worker more than a minute behind is given up, and rightly. */
const long = async (p: ReturnType<typeof somebody>, ticks: number) => {
  for (let left = ticks; left > 0; left -= 300) {
    p.play(Math.min(300, left));
    for (let i = 0; i < 12; i++) await breathe();
  }
};
const session = (id = 1) => ({ id, at: id, cell: "84dcee5ffffffff" });
/** Everything that was said has been heard, every buffer is back, and what was to be written is. */
const settled = async (w: ReturnType<typeof worker>, b: Brain) => {
  type Inside = { waiting: unknown; writing: Promise<void> };
  for (let i = 0, quiet = 0; i < 2000; i++) {
    await breathe();
    const mind = w.made.at(-1)?.mind as unknown as Inside | undefined;
    quiet = !mind || (mind.waiting === null && (b as unknown as { away: number }).away === 0) ? quiet + 1 : 0;
    if (quiet < 4) continue;
    await mind?.writing;
    return breathe(2);
  }
  assert.fail("the mind never woke");
};

test("nothing is started for somebody who has not said yes, and the state says where it stands", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  const heard: (string | null)[] = [];
  b.subscribe(() => heard.push(b.state));
  assert.equal(b.state, "off");
  b.said("unset");
  assert.equal(b.state, "asking");
  assert.equal(b.room(), null, "a buffer was lent before anybody said yes");
  b.said("accepted");
  assert.equal(b.state, "learning");
  assert.equal(w.made.length, 0, "a worker was started before there was a tick");
  b.open(session());
  assert.equal(w.made.length, 1);
  b.said("declined");
  assert.equal(b.state, "off");
  assert.deepEqual(heard, ["asking", "learning", "learning", "off"]);
});

test("a minute is six hundred ticks in one entry, and none of them waits for the network to load", async () => {
  const d = device(), w = worker(d, { slow: 40 }), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  assert.equal(p.play(600), 600);
  b.event({ t: 3.21, what: "begun", slot: 1, kind: 4, verb: 0, n: 0, echo: false });
  b.rest();
  await settled(w, b);
  const [minute, ...more] = d.ticks();
  assert.equal(more.length, 0);
  assert.equal(minute!.n, 600);
  assert.equal(minute!.data.byteLength, 600 * PACKED);
  assert.equal(d.sessions()[0]!.ticks, 600);
  assert.equal(d.events()[0]!.list[0]!.t, 3.21);
  assert.equal(w.made[0]!.mind!.live!.point.seen, 600);
  // every buffer came back
  assert.equal((b as unknown as { away: number }).away, 0);
});

test("a report twice a second, four times while somebody looks, and the picture only then", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  let n = 0;
  b.subscribe((r) => void (r && n++));
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(100);
  await settled(w, b);
  assert.equal(n, 20);
  assert.equal(b.report!.ticks, 100);
  assert.equal(b.report!.picture, null);
  b.draw(true);
  n = 0;
  p.play(100);
  await settled(w, b);
  assert.equal(n, 40);
  assert.ok(b.report!.picture);
  b.draw(false);
  n = 0;
  await breathe(20);
  assert.equal(n, 0, "it reports with nobody playing");
});

test("a reload goes on with the same point", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  await long(p, 1500);
  b.rest();
  await settled(w, b);
  const before = w.made[0]!.mind!.live!;
  before.point.leave(); // today's half does not outlive the page (7.5); the rest does, to the last bit
  // the page is gone; another opens
  const again = worker(d), c = new Brain(again.spawn);
  c.said("accepted");
  c.open(session(2));
  await settled(again, c);
  const after = again.made[0]!.mind!.live!;
  assert.equal(after.point.hash(), before.point.hash());
  assert.equal(after.point.seen, 1500);
  assert.deepEqual(after.report().asked.body, before.report().asked.body, "how well it guessed did not come along");
  somebody(c).play(50);
  await settled(again, c);
  assert.equal(after.point.seen, 1550);
});

test("while the echo has the body nothing is learned, though every tick is recorded as the echo's", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  const did: string[] = [];
  b.hands = { begin: () => (did.push("begin"), null), end: () => void did.push("end"), command: (c) => void did.push(`command ${c.pace >= 0}`) };
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(400);
  await settled(w, b);
  assert.ok(b.handOver());
  assert.equal(b.state, "echo");
  // half a second may still belong to questions asked of the person
  p.play(50, SOURCE.echo);
  await settled(w, b);
  const hash = (await b.hash())!.hash;
  p.play(600, SOURCE.echo);
  b.decide({ has: false, bearing: 0, distM: 0, age: 0, reached: false }, []);
  await settled(w, b);
  assert.equal((await b.hash())!.hash, hash, "the echo taught itself");
  assert.deepEqual(did, ["begin", "command true"]);
  b.takeBack();
  assert.equal(b.state, "learning");
  assert.deepEqual(did, ["begin", "command true", "end"]);
  p.play(100);
  await settled(w, b);
  assert.notEqual((await b.hash())!.hash, hash);
});

test("an echo stands no longer than somebody who is learned from can: after ninety seconds it sets off (5.3)", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn), paces: number[] = [];
  b.hands = { begin: () => null, end: () => {}, command: (c) => void paces.push(c.pace) };
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(400);
  await settled(w, b);
  assert.ok(b.handOver());
  p.play(50, SOURCE.echo);
  await settled(w, b);
  const hash = (await b.hash())!.hash;
  // luck with which whatever it might go on doing it goes on doing, and to stand is the first thing it might
  (w.made[0]!.mind!.live!.player as unknown as { rand: () => number }).rand = () => 1e-9;
  const ask = async (times: number, seated = 0): Promise<string> => {
    paces.length = 0;
    for (let k = 0; k < times; k++) {
      p.play(5, SOURCE.echo, seated);
      b.decide({ has: false, bearing: 0, distM: 0, age: 0, reached: false }, []);
      if (k % 50 === 49) await settled(w, b);
    }
    await settled(w, b);
    return paces.map((pace) => (pace ? "-" : ".")).join("");
  };
  const stand = ".".repeat(180);
  assert.equal(await ask(400), `-${stand}-${stand}-${".".repeat(37)}`, "at once when it is handed over, and again after ninety seconds of standing");
  assert.equal(await ask(200, 1), ".".repeat(200), "on a bench it sits for as long as it likes");
  assert.equal(await ask(181), `${stand}-`, "and that did not count as standing");
  assert.equal((await b.hash())!.hash, hash, "and the point is not told");
});

test("the figure beside them is asked and not taught: their point, their record and what is saved are the same without it", async () => {
  const d = [device(), device()], w = d.map((x) => worker(x, { weights: withWays })), b = w.map((x) => new Brain(x.spawn)), [alone, two] = b as [Brain, Brain];
  const said: string[] = [], row = new Float32Array(TICK);
  two.figure = (c) => void said.push(`${c.pace}`);
  two.walkBeside(true);
  assert.ok(!two.accompanied, "before a yes there is nobody to be");
  for (const x of b) x.said("accepted"), x.open(session());
  const p = b.map(somebody);
  for (let s = 0; s < 120; s++) {
    for (const x of p) x.play(10);
    for (let k = 0; k < 10; k++) {
      row.fill(0);
      (row[T.t] = s + k / 10), (row[T.source] = SOURCE.echo), (row[T.free] = 10), (row[T.stepF] = 0.42), (row[T.speed] = 4.2);
      two.aside(row, s || k ? null : 0, k % 5 ? null : { goal: { has: false, bearing: 0, distM: 0, age: 0, reached: false }, may: [], you: { bearing: 0, distM: 2 } });
    }
    await breathe();
    if (s === 60) assert.ok(two.canAccompany && two.accompanied && !alone.accompanied);
  }
  for (const i of [0, 1]) await settled(w[i]!, b[i]!);
  assert.equal(said.length, 240, "asked twice a second, answered each time");
  assert.equal((await two.hash())!.hash, (await alone.hash())!.hash, "it was taught");
  for (const x of b) x.pause(true);
  for (const i of [0, 1]) await settled(w[i]!, b[i]!);
  assert.deepEqual(d[1]!.ticks().map((m) => [m.n, Buffer.from(m.data).toString("base64")]), d[0]!.ticks().map((m) => [m.n, Buffer.from(m.data).toString("base64")]));
  assert.ok(d[0]!.point());
  assert.deepEqual(Buffer.from(d[1]!.point()!.data), Buffer.from(d[0]!.point()!.data));
  // one echo of somebody at a time: while it has their body there is none beside them, and then there is again
  two.pause(false);
  two.open(session(2));
  await long(p[1]!, 300);
  await settled(w[1]!, two);
  two.hands = { begin: () => null, end: () => {}, command: () => {} };
  assert.ok(two.accompanied && two.handOver());
  assert.ok(!two.accompanied);
  two.takeBack();
  assert.ok(two.accompanied);
  two.said("declined");
  assert.ok(!two.accompanied);
});

test("stop is kept, over a reload too, and what was learned stays; going on goes on", async () => {
  const kept = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  try {
    const d = device(), w = worker(d), b = new Brain(w.spawn);
    b.said("accepted");
    b.open(session());
    const p = somebody(b);
    p.play(300);
    b.pause(true);
    assert.equal(b.state, "off");
    assert.ok(b.paused);
    assert.equal(p.play(10), 0, "a tick was made after they said stop");
    await settled(w, b);
    assert.ok(d.point(), "what it learned was not kept");
    const c = new Brain(w.spawn);
    assert.ok(c.paused, "a reload began again by itself");
    c.said("accepted");
    assert.ok(c.paused, "the yes this page opened with took back a stop");
    c.pause(false);
    assert.equal(c.state, "learning");
    assert.equal(kept.size, 0);
  } finally {
    delete (globalThis as Record<string, unknown>).localStorage;
  }
});

test("forget: the worker lets go, not one tick more on this page, and a new yes begins from nothing", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  let last: unknown = "never told";
  b.subscribe((r) => (last = r));
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(300);
  await settled(w, b);
  const first = w.made[0]!;
  const going = b.forget();
  assert.equal(b.state, "off");
  assert.equal(p.play(5), 0);
  assert.equal(last, null, "a report of somebody forgotten was still shown");
  // a new yes before the last of it is gone: said at once, heard when the record has been removed
  b.said("declined");
  b.said("accepted");
  b.open(session(2));
  p.at(0);
  assert.equal(p.play(20), 20);
  assert.equal(w.made.length, 1, "a record was opened while the last one was being removed");
  await going;
  assert.ok(first.ended);
  assert.equal(first.mind!.live, null);
  await breathe(5);
  await settled(w, b);
  assert.equal(w.made.length, 2);
  // (here the device is a few maps nobody erased: what is held is that the new mind heard what was said meanwhile)
  assert.equal(d.sessions().length > 0, true);
  const now = w.made[1]!.mind!;
  assert.equal(now.live!.point.seen - (d.point()?.ticks ?? 0), 20);
});

test("a write on its way when they say forget is over before the record is let go of", async () => {
  const d = device(), order: string[] = [];
  const open = d.open;
  d.open = async () => {
    const s = await open();
    return { ...s, keep: async (w) => (order.push("writing"), await breathe(15), await s.keep(w), void order.push("written")), close: () => void order.push("closed") };
  };
  const w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  somebody(b).play(50);
  b.rest();
  await settled(w, b);
  await b.forget();
  assert.deepEqual(order, ["writing", "written", "closed"]);
});

test("with no store everything works, and it says that nothing is kept", async () => {
  const w = worker(null), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  somebody(b).play(300);
  await settled(w, b);
  assert.equal(b.keeps, false);
  assert.equal(b.state, "learning");
  assert.equal(b.report!.ticks, 300);
});

test("a full disk: the oldest goes and it is written again; if that fails too, they play on and are told", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  d.full(1);
  p.play(50);
  b.rest();
  await settled(w, b);
  assert.equal(d.ticks().length, 1);
  assert.equal(b.keeps, true);
  d.full(2);
  p.play(50);
  b.rest();
  await settled(w, b);
  assert.equal(b.keeps, false);
  p.play(50);
  b.rest();
  await settled(w, b);
  assert.equal(b.keeps, true, "one failure and it never tried again");
  assert.equal(d.ticks()[0]!.n, 150);
});

test("a store the browser takes away in the middle of a visit is opened anew, and nothing that was learned is lost", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  for (const [keeps, held] of [[true, 1], [false, 1], [true, 1]] as const) {
    p.play(50);
    b.rest();
    await settled(w, b);
    assert.equal(b.keeps, keeps);
    assert.equal(d.held(), held, "one that cannot be written to was left open");
    if (keeps && d.ticks()[0]!.n === 50) d.take();
  }
  assert.deepEqual([d.ticks()[0]!.n, d.point()!.ticks], [150, 150]);
  await b.forget();
  assert.equal(d.held(), 0);
});

test("cleared in the browser's own settings while the village is open: it is forgotten here too, and not written back", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(50);
  b.rest();
  await settled(w, b);
  assert.ok(d.point());
  d.take();
  d.put(null);
  for (let i = 0; i < 3; i++) {
    p.play(50);
    b.rest();
    await settled(w, b);
  }
  assert.equal(d.point(), null, "what they had cleared was there again");
  assert.deepEqual([b.state, b.report, d.held()], ["off", null, 0]);
});

test("a disk that stays full does not cost the record: room is made once, and not again before something could be written", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  d.full(Infinity);
  for (let i = 0; i < 6; i++) {
    p.play(50);
    b.rest();
    await settled(w, b);
  }
  assert.equal(b.keeps, false);
  assert.equal(d.thinned(), 1, "a tenth of the record at every try");
  d.full(0);
  p.play(50);
  b.rest();
  await settled(w, b);
  assert.equal(b.keeps, true);
  d.full(1);
  p.play(50);
  b.rest();
  await settled(w, b);
  assert.deepEqual([b.keeps, d.thinned()], [true, 2], "the next time the disk is full, room is made again");
});

test("a point that cannot be read is built again from the record", async () => {
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  await long(somebody(b), 1300);
  b.rest();
  await settled(w, b);
  const moments = w.made[0]!.mind!.live!.point.n;
  assert.ok(moments > 0);
  // a save written by some other version of this code: its head says another kind
  const data = d.point()!.data.slice(0);
  const u = new Uint8Array(data), at = new TextDecoder().decode(u).indexOf("echo.point/1");
  u[at + 11] = "9".charCodeAt(0);
  // and one of which only the beginning is there
  for (const part of [data, data.slice(0, 100)]) {
    d.put({ ...d.point()!, data: part });
    const again = worker(d), c = new Brain(again.spawn, soon);
    c.said("accepted");
    c.open(session(2));
    await settled(again, c);
    assert.equal(c.state, "learning", c.trouble);
    const live = again.made[0]!.mind!.live!;
    assert.equal(live.point.seen, 1300);
    assert.equal(live.point.n, moments);
  }
});

test("time away: a reload is none; after a day it is the same person and less surely so; however it passed", async () => {
  const DAY = 86_400_000, start = 1_000_000_000;
  let now = start;
  const d = device(), w = worker(d, { now: () => now, weights: withWays }), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  await long(p, 600);
  b.rest();
  await settled(w, b);
  const mine = w.made[0]!.mind!, left = d.point()!;
  const spread = placeOf(mine).ways.spread, were = placeOf(mine).P.slice();
  assert.ok(spread.some((s, i) => s > 0 && were[i]! < s * 0.9), "after a minute it is as unsure as at first");
  /** How much of the first unsureness has come back since. */
  const back = (m: Mind) => {
    const { P } = placeOf(m);
    let a = 0, of = 0;
    for (let i = 0; i < P.length; i++) if (spread[i]! > 0) (a += P[i]! - were[i]!), (of += spread[i]! - were[i]!);
    return a / of;
  };
  const opened = async (): Promise<Mind> => {
    const again = worker(d, { now: () => now, weights: withWays }), c = new Brain(again.spawn);
    c.said("accepted");
    c.open(session(2));
    await settled(again, c);
    return again.made[0]!.mind!;
  };
  now = start + 60_000;
  const soon = back(await opened());
  assert.ok(Math.abs(soon) < 1e-6, `a reload brought ${soon} of it back`);
  now = start + DAY;
  const next = await opened();
  assert.ok(Math.abs(back(next) - 0.25) < 0.02, `a day brought ${back(next)} of it back`);
  assert.equal(next.live!.point.seen, 600);
  now = start + 7 * DAY;
  assert.ok(back(await opened()) > 0.8, "a week is no more than a day");
  // the same night with the page left open
  now = start + DAY;
  p.at(600 + DAY / 100);
  b.event({ t: 60 + DAY / 1000, what: "back", slot: 0, kind: 0, verb: -1, n: 0, echo: false });
  await settled(w, b);
  assert.ok(Math.abs(back(mine) - back(next)) < 1e-6, `${back(mine)} with the page open, ${back(next)} without`);
  // the same night with the computer asleep: the page's own clock stood still meanwhile, and the page may never have been told
  for (const told of [true, false]) {
    const e = device(), x = worker(e, { now: () => now, weights: withWays }), s = new Brain(x.spawn);
    now = start;
    s.said("accepted");
    s.open(session());
    const q = somebody(s);
    await long(q, 600);
    if (told) s.rest();
    await settled(x, s);
    now = start + DAY;
    if (told) s.event({ t: 60.1, what: "back", slot: 0, kind: 0, verb: -1, n: 0, echo: false });
    else q.play(1);
    await settled(x, s);
    assert.ok(Math.abs(back(x.made[0]!.mind!) - back(next)) < 0.01, `asleep for a day brought ${back(x.made[0]!.mind!)} of it back, ${back(next)} with the page closed`);
  }
  // and the same night with the village in sight and nobody in front of it
  const e = device(), x = worker(e, { now: () => now, weights: withWays }), s = new Brain(x.spawn);
  now = start;
  s.said("accepted");
  s.open(session());
  const q = somebody(s);
  await long(q, 600);
  for (let h = 0; h < 24; h++) {
    (now += DAY / 24), q.at(600 + ((h + 1) * DAY) / 2400);
    q.play(10, SOURCE.away);
    await settled(x, s);
  }
  assert.ok(Math.abs(back(x.made[0]!.mind!)) < 1e-6);
  q.play(1);
  await settled(x, s);
  assert.ok(Math.abs(back(x.made[0]!.mind!) - back(next)) < 0.01, `a day with nobody there brought ${back(x.made[0]!.mind!)} of it back`);
  // and when the point has to be built again from the record
  now = start + DAY;
  const data = left.data.slice(0), u = new Uint8Array(data), at = new TextDecoder().decode(u).indexOf("echo.point/1");
  u[at + 11] = "9".charCodeAt(0);
  d.put({ ...left, data });
  const built = await opened();
  assert.equal(built.live!.point.seen, 600);
  assert.ok(Math.abs(back(built) - 0.25) < 0.02, `built again, a day brought ${back(built)} of it back`);
});

test("coming back to a tab: what another one learned meanwhile is gone on from, and today fades by the time away", async () => {
  let now = 1_000_000;
  const d = device(), w = worker(d, { now: () => now }), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(300);
  b.rest();
  await settled(w, b);
  const mine = w.made[0]!.mind!;
  // another tab: the same point, played on for a minute
  now += 1000;
  const other = new Live({ weights, saved: d.point()!.data, raw: true });
  const row = new Float32Array(TICK);
  for (let i = 0; i < 600; i++) {
    row[T.t] = i / 10;
    other.step(row);
  }
  d.put({ at: now, net: other.net.version, ticks: other.point.seen, data: other.save() });
  now += 59_000;
  p.at(900);
  b.event({ t: 90, what: "back", slot: 0, kind: 0, verb: -1, n: 0, echo: false });
  p.play(10);
  await settled(w, b);
  assert.equal(mine.live!.point.seen, 910, "it went on from its own, older point");
  // its own last word is not taken for somebody else's
  b.rest();
  await settled(w, b);
  p.at(1900);
  b.event({ t: 190, what: "back", slot: 0, kind: 0, verb: -1, n: 0, echo: false });
  p.play(10);
  await settled(w, b);
  assert.equal(mine.live!.point.seen, 920);
});

test("two windows side by side: the one nobody is at does not put its old point over what the other learns, and goes on from that", async () => {
  let now = 1_000_000;
  const d = device(), w = worker(d, { now: () => now }), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(300);
  b.rest();
  await settled(w, b);
  // the other one: the same point, played on for two minutes
  const other = new Live({ weights, saved: d.point()!.data, raw: true }), row = new Float32Array(TICK);
  for (let i = 0; i < 1200; i++) (row[T.t] = i / 10), other.step(row);
  // this one stands open all the while, in sight. For a minute and a half nobody can tell that they have gone
  await long(p, 900);
  p.play(1, SOURCE.away);
  await settled(w, b);
  assert.equal(d.point()!.ticks, 1200, "what it learned last is not kept when they go");
  now += 110_000;
  const theirs: KeptPoint = { at: now, net: other.net.version, ticks: other.point.seen, data: other.save() };
  d.put(theirs);
  now += 10_000;
  p.play(250, SOURCE.away);
  await settled(w, b);
  assert.equal(d.point()!.ticks, theirs.ticks, "an old point was put over a newer one");
  // somebody is at this one again
  p.play(10);
  await settled(w, b);
  assert.equal(w.made[0]!.mind!.live!.point.seen, 300 + 1200 + 9, "it went on from its own, older point");
});

/** The page's own waits, a hundred times shorter. */
const soon = { silent: [40, 60], broke: [5, 10, 20], slow: 15 };
const until = async (what: string, so: () => boolean) => {
  for (let i = 0; !so(); i++) {
    assert.ok(i < 1000, what);
    await breathe(5);
  }
};

test("a worker that never comes is started again: the corner says that it waits, and a minute of what they do is held for it", async () => {
  const d = device(), w = worker(d, { lost: 2 }), b = new Brain(w.spawn, soon), told: boolean[] = [];
  b.subscribe(() => told.push(b.waiting));
  b.said("accepted");
  const s = session();
  b.open(s);
  const p = somebody(b);
  p.play(30);
  assert.equal(b.waiting, false, "it complains at once");
  await until("it never says that it waits", () => b.waiting);
  assert.equal(b.state, "learning");
  assert.equal(b.handOver(), false);
  assert.equal(b.notNow, "asleep");
  await until("the one that said nothing was not given up on", () => w.made.length === 2);
  assert.equal(w.made[0]!.ended, true);
  await until("only one was tried again", () => w.made.length === 3);
  await until("it still waits for one that is there", () => !b.waiting);
  assert.ok(told.includes(true) && told.at(-1) === false, "nobody was told");
  p.play(50);
  await settled(w, b);
  const mind = w.made[2]!.mind!;
  assert.equal(mind.live!.point.seen, 50, "it does not learn from what they do now");
  b.rest();
  await settled(w, b);
  assert.deepEqual(d.sessions().map((x) => x.id), [s.id], "the session is another one");
  // and it is left alone once it is there
  await breathe(90);
  assert.equal(w.made.length, 3);
});

test("what they do between the start that failed and the next one is learned from; the network may take longer than a minute", async () => {
  const quiet = console.warn;
  console.warn = () => {};
  try {
    const w = worker(device(), { slow: 60 }), b = new Brain(w.spawn, soon);
    b.said("accepted");
    b.open(session());
    const p = somebody(b);
    // the network is an age in coming: a minute is held, what is done after it is not, and it is no reason to give up
    assert.equal(p.play(700), 600);
    assert.equal(b.state, "learning");
    await until("it never says that it waits", () => b.waiting);
    await until("it never came", () => !b.waiting);
    await settled(w, b);
    assert.equal(w.made[0]!.mind!.live!.point.seen, 600);
    assert.equal(p.play(40), 40);
    await settled(w, b);
    assert.equal(w.made[0]!.mind!.live!.point.seen, 640);

    // one that breaks before it was ready: what was sent to it is gone with it, what is done before the next is held
    let n = 0;
    const good = worker(device()), bad = worker(null, { wrong: "a line that dropped" }), c = new Brain(() => (n++ ? good : bad).spawn(), { ...soon, broke: [40] });
    c.said("accepted");
    c.open(session());
    const q = somebody(c);
    q.play(10);
    await until("the one that broke was kept", () => bad.made[0]!.ended);
    assert.equal(c.state, "learning");
    assert.equal(q.play(25), 25);
    await until("no other was started", () => good.made.length === 1);
    await settled(good, c);
    assert.equal(good.made[0]!.mind!.live!.point.seen, 25);
  } finally {
    console.warn = quiet;
  }
});

test("one that breaks later on is started again too, and goes on from what was last kept", async () => {
  const d = device(), w = worker(d), s = session();
  let last: Talks;
  const b = new Brain(() => (last = w.spawn()), soon);
  b.said("accepted");
  b.open(s);
  const p = somebody(b);
  p.play(40);
  await settled(w, b);
  b.rest();
  await settled(w, b);
  p.play(15);
  await settled(w, b);
  assert.equal(b.handOver(), false, "there is no body here to hand over");
  last!.onerror!(null);
  assert.equal(b.state, "learning");
  p.play(10);
  await until("no other was started", () => w.made.length === 2);
  await settled(w, b);
  assert.equal(w.made[1]!.mind!.live!.point.seen, 50, "what was kept, and what was done since");
  assert.equal(w.made[0]!.ended, true);
  // the same minute goes on, under a number of its own: what the first one had written of it is still there
  b.rest();
  await settled(w, b);
  assert.deepEqual(d.ticks().map((m) => [m.session - s.id, m.minute, m.n]), [[0, 0, 40], [1, 0, 10]]);
  assert.ok(d.sessions().every((x) => x.at === s.at));
});

test("it cannot run here: said once, no tick is made, and the village is none the wiser", async () => {
  const quiet = console.warn;
  console.warn = () => {};
  try {
    const broken = worker(device(), { wrong: "no network" }), wrong = new Brain(broken.spawn, soon);
    wrong.said("accepted");
    wrong.open(session());
    somebody(wrong).play(10);
    await until("it is tried for ever", () => wrong.state === "cannot");
    assert.equal(broken.made.length, 4, "it was not tried three times more");
    assert.equal(wrong.trouble, "no network");
    assert.equal(wrong.room(), null);
    const none = new Brain(() => {
      throw new Error("no workers here");
    });
    none.said("accepted");
    none.open(session());
    assert.equal(none.state, "cannot");
    // workers that are ready and then answer nothing: a minute of ticks is as far as one may fall behind, and the fourth is the last
    const deaf = worker(device(), { deaf: true }), late = new Brain(deaf.spawn, soon);
    late.said("accepted");
    late.open(session());
    const p = somebody(late);
    for (let k = 1; k <= 4; k++) {
      await until(`there was no worker number ${k}`, () => deaf.made.length === k);
      await breathe(20);
      p.play(700);
      assert.equal(late.state, k < 4 ? "learning" : "cannot");
    }
    assert.equal(late.trouble, "the worker is a minute late");
    assert.equal(late.room(), null);
  } finally {
    console.warn = quiet;
  }
});

// ── a new shared network (section 9.3, C128) ─────────────────────────────────────────────

const v1 = JSON.parse(readFileSync(new URL("../public/brain/v1.json", import.meta.url), "utf8")) as Weights;
const DAY_MS = 86_400_000, BEGAN = 1_700_000_000_000;
/** Two visits of one invented walker, two minutes and four, a day apart; and the third begins a day after that. */
const VISITS = [2, 4].map((minutes, day) => ({ at: BEGAN + day * DAY_MS, ms: minutes * 60_000, bytes: recordDay(90001, day, minutes).bytes }));
const THIRD = BEGAN + 2 * DAY_MS;
const hear = (live: Live, bytes: Uint8Array) => {
  const d = new DataView(bytes.buffer, bytes.byteOffset);
  for (let o = 0; o < bytes.byteLength; o += PACKED) live.tick(d, o);
};
/** The point their record leaves under a network, as it stands when the third visit begins. */
const learnedUnder = (w: Weights): Live => {
  const live = new Live({ weights: w, raw: true });
  VISITS.forEach((v, i) => {
    if (i) between(live, (v.at - VISITS[i - 1]!.at - VISITS[i - 1]!.ms) / 1000);
    hear(live, v.bytes);
  });
  return live;
};
/** Their device, on which they were learned from under this network. */
const known = (w: Weights) => {
  const d = device(), live = learnedUnder(w), until = VISITS[1]!.at + VISITS[1]!.ms;
  VISITS.forEach((v, i) => d.visit({ id: i + 1, at: v.at, cell: "84dcee5ffffffff", ticks: v.bytes.byteLength / PACKED, until: v.at + v.ms, net: w.version }, v.bytes));
  d.put({ at: until, net: w.version, ticks: live.point.seen, data: live.save() });
  return { d, live, until };
};
/** The same ticks, with the body in their echo's hands. */
const asEcho = (bytes: Uint8Array): Uint8Array => {
  const b = bytes.slice();
  for (let o = 5; o < b.byteLength; o += PACKED) b[o] = (b[o]! & 15) | (SOURCE.echo << 4);
  return b;
};
/** Their third visit: they play until `enough`, and a little more. */
async function third(d: ReturnType<typeof device>, opts: Parameters<typeof worker>[1], enough: (m: Mind, b: Brain) => boolean) {
  const w = worker(d, { now: () => THIRD, ...opts }), b = new Brain(w.spawn), p = somebody(b);
  b.said("accepted");
  b.open({ id: 3, at: THIRD, cell: "84dcee5ffffffff" });
  const first: string[] = [];
  for (let i = 0; i < 4000 && !(w.made[0]!.mind!.live && enough(w.made[0]!.mind!, b)); i++) {
    if (i % 4 === 0 && p.k < 1200) p.play(3);
    await breathe();
    if (b.report && !first.length) first.push(b.report.net.version);
  }
  p.play(30);
  b.rest();
  await settled(w, b);
  return { b, w, mind: w.made[0]!.mind!, first: first[0] };
}

test("a new shared network is tried on their last visit while they play on under the old one, and takes over in the middle of the walk", async () => {
  const blank = { ...blankWeights(3), version: "v0" }, { d } = known(blank);
  const { b, mind, first } = await third(d, { weights: v1, older: [blank] }, (m) => m.live!.net.version === "v1");
  assert.equal(first, "v0", "nobody is to wait for the new one");
  assert.equal(mind.live!.net.version, "v1");
  const said = d.networks()!;
  assert.deepEqual([said.from, said.to, said.taken], ["v0", "v1", true]);
  assert.ok(said.bits[1] < said.bits[0] && said.changes > 50, JSON.stringify(said));
  assert.deepEqual(b.networks, said);
  // the point there is now is the one the new network would have made of it all: no tick missing, none heard twice
  const other = learnedUnder(v1), now = d.ticks().filter((m) => m.session === 3);
  between(other, (THIRD - VISITS[1]!.at - VISITS[1]!.ms) / 1000);
  assert.ok(now.length);
  for (const m of now) hear(other, new Uint8Array(m.data));
  assert.equal(mind.live!.point.hash(), other.point.hash());
  assert.equal(d.point()!.net, "v1");
  assert.equal(d.point()!.ticks, other.point.seen);
  assert.equal(d.sessions().at(-1)!.net, "v1");
  // and from then on it is the one in use: nothing is asked again
  const asked = d.asked(), next = worker(d, { weights: v1, older: [blank], now: () => THIRD + 60_000 }), c = new Brain(next.spawn);
  c.said("accepted");
  c.open(session(4));
  await settled(next, c);
  const later = next.made[0]!.mind!.live!;
  assert.deepEqual([later.net.version, later.point.seen, later.point.n], ["v1", other.point.seen, other.point.n]);
  assert.equal(d.asked(), asked);
  assert.equal(c.networks, null);
});

test("one that guesses their last visit worse is not taken: this device goes on as if it had never come, and does not ask again", async () => {
  const worse = { ...blankWeights(3), version: "v9" }, { d } = known(v1), { d: same } = known(v1);
  const { b, mind } = await third(d, { weights: worse, older: [v1] }, (_m, b) => !!b.networks);
  const said = d.networks()!;
  assert.deepEqual([said.from, said.to, said.taken], ["v1", "v9", false]);
  assert.ok(said.bits[1] > said.bits[0]);
  assert.deepEqual(b.networks, said);
  assert.equal(mind.live!.net.version, "v1");
  assert.equal(d.point()!.net, "v1");
  // the same visit on a device nothing new ever came to
  const plain = new Live({ weights: v1, raw: true, saved: same.point()!.data });
  between(plain, (THIRD - same.point()!.at) / 1000);
  for (const m of d.ticks().filter((m) => m.session === 3)) hear(plain, new Uint8Array(m.data));
  assert.equal(mind.live!.point.hash(), plain.point.hash());
  const asked = d.asked(), next = worker(d, { weights: worse, older: [v1], now: () => THIRD + 60_000 }), c = new Brain(next.spawn);
  c.said("accepted");
  c.open(session(4));
  await settled(next, c);
  assert.equal(next.made[0]!.mind!.live!.net.version, "v1");
  assert.deepEqual(c.networks, said, "it is said at every visit why there is a newer one and it is not used");
  assert.equal(d.asked(), asked, "it was asked again");
  // a third one is another question
  const third_ = worker(d, { weights: { ...worse, version: "v10" }, older: [v1], now: () => THIRD + 120_000 }), e = new Brain(third_.spawn);
  e.said("accepted");
  e.open(session(5));
  await settled(third_, e);
  for (let i = 0; i < 4000 && !e.networks; i++) await breathe();
  assert.equal(e.networks?.to, "v10");
});

test("a new network that cannot be opened, and an old one that is no longer there", async () => {
  const { d, live } = known(v1);
  const { mind, b } = await third(d, { weights: { ...v1, version: "v9", mats: {} }, older: [v1] }, (m) => m.live!.point.seen > live.point.seen + 100);
  assert.equal(b.state, "learning", b.trouble);
  assert.equal(mind.live!.net.version, "v1");
  assert.equal(d.networks(), null);
  // without its file there is nothing to compare with: the moments that were kept are read again through the new one
  const gone = known(v1), blank = { ...blankWeights(3), version: "v9" };
  const after = await third(gone.d, { weights: blank }, (m) => m.live!.point.seen > gone.live.point.seen + 100);
  assert.equal(after.mind.live!.net.version, "v9");
  assert.ok(after.mind.live!.point.seen > gone.live.point.seen);
  assert.equal(gone.d.networks(), null);
});

test("what their echo played decides nothing: a new network is tried on the last visit they were at themselves", async () => {
  const worse = { ...blankWeights(3), version: "v9" }, { d, until } = known(v1), long_ = recordDay(90003, 0, 12).bytes;
  // since then their echo has played for twelve minutes, and nothing was learned from that
  d.visit({ id: 2.5, at: until + 60_000, cell: "84dcee5ffffffff", ticks: 7200, until: until + 13 * 60_000, net: "v1" }, asEcho(long_));
  const { mind } = await third(d, { weights: worse, older: [v1] }, (_m, b) => !!b.networks);
  const said = d.networks()!;
  assert.deepEqual([said.to, said.taken], ["v9", false], "it was let in by a visit nobody was learned from");
  assert.ok(said.changes > 50 && said.bits[1] > said.bits[0], JSON.stringify(said));
  assert.equal(mind.live!.net.version, "v1");
});

test("too little of them left in the record: nothing is decided, what was learned stays, and it is asked again another time", async () => {
  for (const left of ["none", "a minute"]) {
    const { d, live, until } = known(v1), better = { ...v1, version: "v9" };
    d.drop(3);
    const rest = { cell: "84dcee5ffffffff", net: "v1" };
    d.visit({ id: 2.4, at: until + 60_000, ticks: 7200, until: until + 13 * 60_000, ...rest }, asEcho(recordDay(90003, 0, 12).bytes));
    if (left === "a minute") d.visit({ id: 2.5, at: until + 14 * 60_000, ticks: 600, until: until + 15 * 60_000, ...rest }, recordDay(90001, 2, 1).bytes);
    const { mind, b } = await third(d, { weights: better, older: [v1] }, (m) => m.live!.point.seen > live.point.seen && !(m as unknown as { across: unknown }).across);
    const inside = mind as unknown as { across: unknown };
    assert.equal(inside.across, null, "it goes on keeping what they do for a trial that is over");
    assert.equal(mind.live!.net.version, "v1", left);
    assert.ok(mind.live!.point.seen > live.point.seen, `${mind.live!.point.seen} ticks of ${live.point.seen} are left`);
    assert.ok(d.point()!.ticks > live.point.seen);
    assert.deepEqual([d.networks(), b.networks], [null, null]);
  }
});

test("a window nobody is at does not put the new network's point over what another one has learned meanwhile", async () => {
  const blank = { ...blankWeights(3), version: "v0" }, { d } = known(blank), w = worker(d, { weights: v1, older: [blank], now: () => THIRD }), b = new Brain(w.spawn), p = somebody(b);
  b.said("accepted");
  b.open({ id: 3, at: THIRD, cell: "84dcee5ffffffff" });
  p.play(5);
  for (let i = 0; i < 400 && d.asked() < 2; i++) p.play(1, SOURCE.away), await breathe();
  const inside = w.made[0]!.mind! as unknown as { across: unknown };
  assert.ok(inside.across, "it was not being tried");
  // the other one, under the network there was: closed again before this one is through
  const other = learnedUnder(blank);
  hear(other, recordDay(90001, 2, 3).bytes);
  const theirs: KeptPoint = { at: THIRD + 1, net: "v0", ticks: other.point.seen, data: other.save() };
  d.put(theirs);
  await until("the trial goes on for ever", () => !inside.across);
  await settled(w, b);
  assert.deepEqual([d.point()!.at, d.point()!.ticks], [theirs.at, theirs.ticks]);
  assert.equal(d.networks(), null);
  // whoever comes back to it goes on from that one
  p.at(p.k + 100);
  p.play(5);
  await settled(w, b);
  assert.equal(w.made[0]!.mind!.live!.point.seen, theirs.ticks + 4);
});

test("forgotten while a new network was being tried: both are gone, and nothing of it is written", async () => {
  const blank = { ...blankWeights(3), version: "v0" }, { d } = known(blank), w = worker(d, { weights: v1, older: [blank], now: () => THIRD }), b = new Brain(w.spawn), p = somebody(b);
  b.said("accepted");
  b.open({ id: 3, at: THIRD, cell: "84dcee5ffffffff" });
  for (let i = 0; i < 400 && d.asked() < 2; i++) p.play(3), await breathe();
  const mind = w.made[0]!.mind! as unknown as { across: unknown; live: unknown };
  assert.ok(mind.across, "it was not being tried");
  const was = d.point();
  await b.forget();
  const asked = d.asked();
  for (let i = 0; i < 50; i++) await breathe();
  assert.equal(mind.across, null);
  assert.equal(mind.live, null);
  assert.equal(d.asked(), asked);
  assert.equal(d.networks(), null);
  assert.deepEqual(d.point(), was);
  assert.equal(d.held(), 0);
});

test("another window went over to the new network meanwhile: this one goes on from its point, and stops trying", async () => {
  const blank = { ...blankWeights(3), version: "v0" }, { d, until } = known(blank), w = worker(d, { weights: v1, older: [blank], now: () => THIRD }), b = new Brain(w.spawn), p = somebody(b);
  b.said("accepted");
  b.open({ id: 3, at: THIRD, cell: "84dcee5ffffffff" });
  for (let i = 0; i < 400 && d.asked() < 2; i++) p.play(3), await breathe();
  const mind = w.made[0]!.mind!, inside = mind as unknown as { across: unknown };
  assert.equal(mind.live!.net.version, "v0");
  assert.ok(inside.across);
  const other = new Live({ weights: v1, raw: true });
  hear(other, VISITS[0]!.bytes);
  assert.ok(until < THIRD);
  d.put({ at: THIRD + 1, net: "v1", ticks: other.point.seen, data: other.save() });
  p.at(p.k + 100);
  p.play(1);
  await settled(w, b);
  assert.equal(mind.live!.net.version, "v1");
  assert.equal(inside.across, null);
  assert.equal(mind.live!.point.seen, other.point.seen);
  p.play(20);
  await settled(w, b);
  assert.equal(mind.live!.point.seen, other.point.seen + 20);
  assert.equal(b.state, "learning", b.trouble);
});

test("they are compared on the last visits with ten minutes in them, and what came before is learned from first", async () => {
  // a minute here is six seconds: five of them, four, and eight
  const all = recordDay(90002, 0, 2).bytes, N = 60, sizes = [5, 4, 8], blank = { ...blankWeights(3), version: "v0" };
  let o = 0;
  const visits = sizes.map((n, i) => ({ id: i + 1, at: BEGAN + i * DAY_MS, cell: "", ticks: n * N, until: BEGAN + i * DAY_MS + 1000, net: "v0", parts: Array.from({ length: n }, () => all.slice(o, (o += N * PACKED))) }));
  const minute = async (s: number, m: number): Promise<KeptMinute | null> => ({ session: s, minute: m, n: N, data: visits[s - 1]!.parts[m]!.buffer as ArrayBuffer });
  const a = new Across({ keys: async () => visits.flatMap((v) => v.parts.map((_, m): [number, number] => [v.id, m])), minute }, visits, blank, v1, null, THIRD, () => breathe(), 0, { ...LIMITS, asked: 10 * N });
  const said = (await a.weigh())!;
  const by = [blank, v1].map((w) => {
    let bits = 0, on = false;
    const live = new Live({ weights: w, onScore: (_q, each) => void (on && (bits += each[0]!)) });
    visits.forEach((v, i) => {
      if (i) between(live, (v.at - visits[i - 1]!.until) / 1000);
      on = i >= 1;
      for (const p of v.parts) hear(live, p);
    });
    return bits;
  });
  assert.deepEqual(said.bits, by);
});

/** A browser that keeps their answer to how they write, for as long as a test takes. */
const answering = (t: TestContext) => {
  const kept = new Map<string, string>(), g = globalThis as { localStorage?: unknown };
  g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  t.after(() => delete g.localStorage);
  return kept;
};
const wroteIn = (d: ReturnType<typeof device>) => d.events().flatMap((e) => e.list).filter((e) => e.what === "wrote").length;
const aLine = (t: number) => ({ t, what: "wrote", slot: 1, kind: 3, verb: -1, n: 25, echo: false, pen: [3, 4.1, 2, 25, 3] }) as const;

test("taken back while nothing can be written: it is tried again until it is out, and at the next visit if this one ends first (C129)", async (t) => {
  answering(t);
  setWriting(true);
  for (const ends of [false, true]) {
    setWriting(true);
    const d = device(), w = worker(d), b = new Brain(w.spawn);
    b.said("accepted");
    b.open(session());
    const p = somebody(b);
    p.play(60);
    b.event(aLine(p.k / 10));
    b.rest();
    await settled(w, b);
    assert.ok(d.pen() && wroteIn(d) === 1);
    d.stuck(ends ? Infinity : 1);
    setWriting(false);
    await settled(w, b);
    assert.ok(d.pen(), "this test tests nothing");
    if (ends) {
      // the page is closed, and another opens the next day
      w.made[0]!.ended = true;
      d.stuck(0);
      const next = worker(d), c = new Brain(next.spawn);
      c.said("accepted");
      c.open(session(2));
      await settled(next, c);
    } else {
      p.play(30);
      b.rest();
      await settled(w, b);
    }
    assert.deepEqual([d.pen(), wroteIn(d)], [null, 0], ends ? "the next visit found it and left it" : "it was tried once");
  }
});

test("taken back in one window: the other one, where the line was typed, does not bring it back (C129)", async (t) => {
  answering(t);
  setWriting(true);
  const d = device(), w = [worker(d), worker(d)], b = w.map((x) => new Brain(x.spawn)), [one, two] = b as [Brain, Brain];
  one.said("accepted");
  one.open(session());
  const p = somebody(one);
  p.play(60);
  one.event(aLine(p.k / 10));
  one.rest();
  await settled(w[0]!, one);
  two.said("accepted");
  two.open(session(2));
  await settled(w[1]!, two);
  assert.equal(wroteIn(d), 1);
  setWriting(false);
  for (const i of [0, 1]) await settled(w[i]!, b[i]!);
  assert.deepEqual([d.pen(), wroteIn(d)], [null, 0]);
  // and somebody is at the first one again, in the same minute
  p.play(60);
  one.rest();
  await settled(w[0]!, one);
  assert.deepEqual([d.pen(), wroteIn(d)], [null, 0]);
  assert.equal(d.ticks().find((m) => m.session === 1)!.n, 120, "nothing else of that minute was kept");
});

test("a new yes after one that could not be taken out: what they write from then on stays (C129)", async (t) => {
  answering(t);
  setWriting(true);
  const d = device(), w = worker(d), b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b);
  p.play(60);
  for (let i = 0; i < 3; i++) b.event(aLine(p.k / 10));
  b.rest();
  await settled(w, b);
  assert.equal(d.pen()![0], 3);
  d.stuck(2);
  setWriting(false);
  await settled(w, b);
  setWriting(true);
  for (let i = 0; i < 3; i++) {
    p.play(30);
    if (!i) b.event(aLine(p.k / 10));
    b.rest();
    await settled(w, b);
  }
  assert.equal(d.pen()![0], 1);
});

test("how they write is kept beside the point, goes with a copy of it, and is gone the moment they take the yes back (C129)", async (t) => {
  answering(t);
  setWriting(true);
  const d = device(), w = worker(d);
  let b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session());
  const p = somebody(b), lines = [[3, 4.1, 2, 25, 3], [5, 6, 0, 40, 0]] as const;
  const asked = async () => {
    const got = b.copy();
    await settled(w, b);
    return JSON.parse((await got)!.text) as { pen?: number[] };
  };
  await long(p, 600);
  assert.equal((await asked()).pen, undefined, "nothing was said about how they write");
  for (const pen of lines) b.event({ t: p.k / 10, what: "wrote", slot: 1, kind: 3, verb: -1, n: pen[3], echo: false, pen });
  await long(p, 60);
  b.rest();
  await settled(w, b);
  const sums = lines.reduce<PenSums | null>(addWritten, null)!;
  assert.deepEqual(d.pen(), sums);
  assert.equal(d.events().flatMap((e) => e.list).filter((e) => e.what === "wrote").length, 2);
  const want = penOf(sums).map((v) => Math.round(v * 1e4) / 1e4);
  assert.deepEqual((await asked()).pen, want);
  // it teaches the network that is there nothing: the point is the one it would have been
  const seen = w.made[0]!.mind!.live!.point.seen;
  assert.equal(seen, 660);

  // another visit goes on from it
  b = new Brain(w.spawn);
  b.said("accepted");
  b.open(session(2));
  const again = somebody(b);
  await long(again, 300);
  assert.deepEqual((await asked()).pen, want);

  setWriting(false);
  await long(again, 60);
  b.rest();
  await settled(w, b);
  assert.equal(d.pen(), null);
  assert.deepEqual(d.events().flatMap((e) => e.list).filter((e) => e.what === "wrote"), []);
  assert.equal((await asked()).pen, undefined);
  assert.ok(w.made.at(-1)!.mind!.live!.point.seen > seen, "everything else about them stays");
});
