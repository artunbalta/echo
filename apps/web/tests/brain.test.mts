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
import test from "node:test";
import assert from "node:assert/strict";

import { HEAD, Live, O, OUT, PACKED, SIZE, SOURCE, T, TICK, Z, blankWeights, encodeF32, kindNo, pack, type Weights } from "@echo/brain";

import { Brain, type Talks } from "../src/lib/brain/client";
import { Mind, type FromMind, type ToMind } from "../src/lib/brain/mind";
import { RING_MINUTES, type KeptEvents, type KeptMinute, type KeptPoint, type KeptSession, type Store } from "../src/lib/brain/store";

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
  let point: KeptPoint | null = null;
  let full = 0, taken = 0, open = 0, thinned = 0;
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
      for (const m of byKey(ticks).slice(0, Math.max(0, ticks.size - RING_MINUTES))) ticks.delete(`${m.session}:${m.minute}`);
    },
    thin: async () => void thinned++,
    sessions: async () => [...sessions.values()],
    minutes: async (s) => byKey(ticks).filter((m) => m.session === s),
    events: async (s) => byKey(events).filter((m) => m.session === s),
    newest: async (n) => byKey(ticks).slice(-n),
    count: async () => ({ ticks: ticks.size, events: events.size, sessions: sessions.size, point: point ? 1 : 0 }),
    clear: async () => (ticks.clear(), events.clear(), sessions.clear(), void (point = null)),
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
    full: (times: number) => void (full = times),
    thinned: () => thinned,
  };
}

/** A worker that is not one: messages are copied, buffers taken away, and nothing is answered at once. */
function worker(d: ReturnType<typeof device> | null, opts: { slow?: number; wrong?: string; deaf?: boolean; now?: () => number; weights?: Weights; /** So many of them never come: their code does not arrive. */ lost?: number } = {}) {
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
      weights: async () => {
        await breathe(opts.slow ?? 0);
        if (opts.wrong) throw new Error(opts.wrong);
        return opts.weights ?? weights;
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
