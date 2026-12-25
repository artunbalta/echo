/**
 * The villagers' lives on a page (C121): the page's own villagers layer, what its worker runs and the messages between
 * the two, without a screen and with the worker on this thread. What a life is, `villagers.test.ts` asks; here it is
 * what a page makes of one.
 *
 * WRITTEN DOWN BEFORE THE RESULT. T7, on two pages: ten seconds after the later of them was opened, everybody both of
 * them draw stands in the same place to a millionth of a metre (the first seconds are for going over from the plan to
 * where everybody else has them). Nobody moves more than 0.45 m in a tenth of a second unless their plan has them leap.
 * T2: a frame of the layer, with what came from the worker since the last one, takes at most 0.3 ms longer at the 95th
 * percentile than on a page whose villagers walk their plans. And a page that has no lives, for whatever reason, draws
 * exactly what it drew before any of this.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { dayPlans, whereabouts, type LifeChange, type SettledParcel } from "@echo/planet";
import { LivesHost, type FromLives, type ToLives } from "../../../apps/web/src/lib/villagers/host";
import { SEEN_M } from "../src/roundYou";
import { NEAR_M } from "../../../apps/web/src/lib/villagers/lives";
import { sinceOf } from "../../../apps/web/src/lib/villagers/which";
import { Net, blankSkill, type Weights } from "@echo/brain";
import { CELLS, DAY_TICKS, Lives, TILE_M, groundOf, newStance, poseAt, sceneOf } from "../src/index";
import { DAY, mountPage } from "./page";

type Page = Awaited<ReturnType<typeof mountPage>>;
const PUBLIC = new URL("../../../apps/web/public/", import.meta.url);
/** The one the villagers have, and the one before it, which the site no longer gives out. */
const NET = "/brain/v1.json", OTHER = "/brain/v0.json", LIST = "/brain/villagers.json";

/** What is to be had at an address, when it is not what the folder has; an error is one. */
const says = new Map<string, unknown>();
const kept = new Map<string, unknown>([[OTHER, JSON.parse(readFileSync(new URL("../../brain/weights/v0.json", import.meta.url), "utf8"))]]);
const load = async (path: string): Promise<unknown> => {
  const s = says.get(path);
  if (s instanceof Error) throw s;
  if (s !== undefined) return s;
  if (!kept.has(path)) kept.set(path, JSON.parse(readFileSync(new URL(path.slice(1), PUBLIC), "utf8")));
  return kept.get(path);
};
/** A worker that is no thread: what is said to it and by it is copied, as it would be, and heard a moment later. */
class Thread {
  static all: Thread[] = [];
  static get last(): Thread {
    return Thread.all[Thread.all.length - 1];
  }
  onmessage: ((e: { data: FromLives }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  gone = false;
  /** The days it has answered for, and by what. */
  days: { day: number; version: string | null }[] = [];
  /** Milliseconds the page has spent on what came from here. */
  spent = 0;
  private host = new LivesHost({
    load,
    post: (m, transfer) => {
      const c = structuredClone(m, { transfer: transfer as ArrayBuffer[] });
      if (m.kind === "ready") this.days.push({ day: m.day, version: m.version });
      setImmediate(() => {
        if (this.gone) return;
        const t0 = performance.now();
        this.onmessage?.({ data: c });
        this.spent += performance.now() - t0;
      });
    },
  });
  constructor(readonly url: URL) {
    Thread.all.push(this);
  }
  postMessage(m: ToLives): void {
    const c = structuredClone(m);
    setImmediate(() => this.gone || this.host.hear(c));
  }
  take(): number {
    const s = this.spent;
    this.spent = 0;
    return s;
  }
  terminate(): void {
    this.gone = true;
  }
}
const g = globalThis as unknown as { Worker?: unknown; window?: unknown };
const withWorker = (w: unknown = Thread): void => void (w ? (g.Worker = w) : delete g.Worker);
after(() => (delete g.Worker, delete g.window));
const warned: string[] = [];
console.warn = (...a: unknown[]) => void warned.push(a.join(" "));

/** Everybody a page draws out of doors, as its other layers are told. */
const drawn = (p: Page) => {
  const out = new Map<string, { x: number; y: number; heading: number; mps: number }>();
  p.people.each((id, x, y, heading, mps) => out.set(id, { x, y, heading, mps }));
  return out;
};
const HZ = 10;
/** The pages' frames, one after another, as the hour goes; and the worker has its turn between two of them. */
async function run(pages: Page[], seconds: number, each: (k: number) => void = () => {}): Promise<void> {
  for (let k = 0; k < seconds * HZ; k++) {
    for (const p of pages) {
      const t = p.at.day * DAY_TICKS + Math.round(p.at.hour01 * DAY_TICKS) + 10 / HZ;
      (p.at.day = Math.floor(t / DAY_TICKS)), (p.at.hour01 = (t % DAY_TICKS) / DAY_TICKS);
      p.people.update!(1 / HZ, p.ctx);
    }
    for (let q = 0; q < 3; q++) await new Promise(setImmediate);
    each(k);
  }
}
/** Where the day itself has somebody: the plan, as the page without lives would draw it. */
const days = new Map<string, ReturnType<typeof dayPlans>>();
const planned = (p: Page, id: string, tick: number) => {
  const key = `${p.ctx.region.cell}/${p.at.day}/${p.village.changes.length}`;
  if (!days.has(key)) days.set(key, dayPlans(p.village.settlement, p.village.plan, p.at.day, p.village.changes));
  const { plans, boats, moorings } = days.get(key)!;
  return whereabouts(plans.find((x) => x.person === id)!, tick / DAY_TICKS, boats, moorings);
};
/** The page's player, so many metres from the middle of the green. */
const stand = (p: Page, dx: number, dy: number): void => void ((p.me.x = (p.village.plan.centre.x + dx) / TILE_M), (p.me.y = -(p.village.plan.centre.y + dy) / TILE_M));
const leave = (...all: Page[]): void => all.reverse().forEach((p) => (p.people.dispose!(), p.leave()));
/** The longest step anybody takes in a tenth of a second that their plan does not take then too. */
function stepsOf(p: Page) {
  let was = drawn(p), most = 0, who = "";
  return {
    look() {
      const now = drawn(p), tick = Math.round(p.at.hour01 * DAY_TICKS);
      for (const [id, a] of now) {
        const b = was.get(id), d = p.people.plans().find((x) => x.person === id);
        if (!b || !d || d.stays.some((s) => s.activity === "row" || s.activity === "fish")) continue;
        const u = planned(p, id, tick), v = planned(p, id, tick - 1), step = Math.hypot(a.x - b.x, a.y - b.y);
        if (step > most && (step > 0.45 ? Math.hypot(u.x - v.x, u.y - v.y) < 0.3 : true)) (most = step), (who = `${id} at ${tick}`);
      }
      was = now;
    },
    most: () => most,
    who: () => who,
  };
}

test("the list says who lives by what, from which day", () => {
  const a = { from: 5, net: "/a" }, b = { from: 9, net: "/b", skill: "/s" }, off = { from: 12, net: null };
  for (const [list, day, want] of [[[a, b, off], 4, null], [[b, a], 5, a], [[a, b], 8, a], [[b, a, off], 9, b], [[a, b, off], 12, null], [[a, b, off], 900, null], [[], 9, null], [null, 9, null], [{}, 9, null], [[{ net: "/x" }, a], 7, a]] as const)
    assert.deepEqual(sinceOf(list, day), want);
});

test("a page that has none draws what it always drew", async () => {
  const none = new Error("404"), at = { hour01: 0.4 };
  const why: [string, unknown, () => void][] = [
    ["no list", Thread, () => says.set(LIST, none)],
    ["an empty list", Thread, () => says.set(LIST, [])],
    ["switched off", Thread, () => says.set(LIST, [{ from: 0, net: null }])],
    ["a list that begins tomorrow", Thread, () => says.set(LIST, [{ from: DAY + 1, net: NET }])],
    ["no network where the list says", Thread, () => (says.set(LIST, [{ from: 0, net: "/brain/none.json" }]), says.set("/brain/none.json", none))],
    ["a worker that will not start", class { constructor() { throw new Error("not here"); } }, () => says.set(LIST, [{ from: 0, net: NET }])],
    ["no workers at all", null, () => {}],
  ];
  withWorker(null);
  const plain = await mountPage(at), was: Map<string, object>[] = [];
  await run([plain], 24, () => was.push(drawn(plain)));
  plain.leave();
  for (const [name, worker, set] of why) {
    withWorker(worker), set(), (warned.length = 0);
    const p = await mountPage(at);
    let k = 0;
    await run([p], 24, () => assert.deepEqual(drawn(p), was[k++], `${name}, ${k} frames in`));
    assert.equal(warned.length, /will not start|no network/.test(name) ? 1 : 0, `${name}: ${warned}`);
    p.people.dispose!();
    p.leave();
  }
  assert.ok(was[200].size > 4);
});

test("T7: two pages opened at different moments draw everybody in the same place, and nobody leaps", async (t) => {
  withWorker(), says.set(LIST, [{ from: 0, net: NET }]);
  for (const [cell, hour01] of [[CELLS[0], 0.33], [CELLS[3], 0.7]] as const) {
    const a = await mountPage({ cell, hour01 });
    stand(a, 16, 9);
    const sa = stepsOf(a);
    await run([a], 47, () => sa.look());
    const b = await mountPage({ cell, hour01: a.at.hour01 });
    stand(b, -14, -12);
    const sb = stepsOf(b);
    // whoever is far from one of the two players is on their plan there, and goes over to their life as they come near
    const near = new Map<string, number>();
    let most = 0, n = 0, off = 0, apart = 0, who = "";
    await run([a, b], 100, () => {
      sa.look(), sb.look();
      const p = drawn(a), q = drawn(b);
      for (const [id, u] of p) {
        const v = q.get(id), tick = Math.round(a.at.hour01 * DAY_TICKS), w = planned(a, id, tick);
        const from = [a, b].map((z) => Math.hypot(w.x - z.me.x * TILE_M, w.y + z.me.y * TILE_M)), long = (near.get(id) ?? 0) + 1;
        if (!v || Math.max(...from) > NEAR_M) {
          near.delete(id);
          continue;
        }
        near.set(id, long);
        // whoever comes up to one of the players goes round them, on that page and nowhere else
        if (Math.min(Math.hypot(u.x - a.me.x * TILE_M, u.y + a.me.y * TILE_M), Math.hypot(v.x - b.me.x * TILE_M, v.y + b.me.y * TILE_M)) < SEEN_M + 0.3) continue;
        const d = Math.hypot(u.x - v.x, u.y - v.y);
        if (long < 100) {
          apart = Math.max(apart, d);
          continue;
        }
        n++;
        if (d > most) (most = d), (who = `${id} at ${tick}`);
        if (Math.hypot(w.x - u.x, w.y - u.y) > 0.3) off++;
      }
    });
    t.diagnostic(`${cell}: ${n} poses on both pages, ${most.toExponential(1)} m apart at most, ${((100 * off) / n).toFixed(0)} % of them over 0.3 m from the plan; ${apart.toFixed(2)} m in the first ten seconds; longest step ${sa.most().toFixed(2)} and ${sb.most().toFixed(2)} m (${sa.who()}, ${sb.who()})`);
    assert.ok(n > 1500 && off > n / 20, `${n} seen on both, ${off} of them not just on the plan`);
    assert.ok(most <= 1e-6, `${who}: ${most} m apart`);
    assert.ok(Math.max(sa.most(), sb.most()) <= 0.45, `${sa.who()}, ${sb.who()}: ${sa.most()}, ${sb.most()} m in a tenth of a second`);
    leave(a, b);
  }
  assert.deepEqual(warned.filter((w) => w.includes("keep to their plans")), []);
});

test("what somebody does about the stranger is on that page only, and comes on top", async () => {
  withWorker(), says.set(LIST, [{ from: 0, net: NET }]);
  const at = { cell: CELLS[3], hour01: 0.68 }, a = await mountPage(at), b = await mountPage(at);
  stand(a, 16, 9), stand(b, 16, 9);
  await run([a, b], 15);
  assert.deepEqual(drawn(a), drawn(b));
  // the stranger goes up to somebody on one of the pages and talks to them for nine seconds
  const [id, u] = [...drawn(a)].find(([, v]) => v.mps > 0.9 && Math.hypot(v.x - a.me.x * TILE_M, v.y + a.me.y * TILE_M) < 50)!, sa = stepsOf(a);
  (a.me.x = (u.x + 1.5) / TILE_M), (a.me.y = -(u.y + 1.2) / TILE_M);
  a.people.hold(id);
  // whoever comes up to the stranger meanwhile goes round them, on this page only (`RoundYou`), and is a while getting back to their way;
  // and the two strangers are not in one place now, so somebody at the edge of what lives is near one of them and not the other
  const rounded = new Set<string>();
  let compared = 0;
  const others = (p: Page) => new Map([...drawn(p)].filter(([q, v]) => {
    const from = [a, b].map((z) => Math.hypot(v.x - z.me.x * TILE_M, v.y + z.me.y * TILE_M));
    if (from[0] < SEEN_M + 0.3 || Math.max(...from) > NEAR_M - 1) rounded.add(q);
    return q !== id && !rounded.has(q) && Math.hypot(v.x - u.x, v.y - u.y) > 4;
  }));
  await run([a, b], 9, () => {
    sa.look();
    const now = drawn(a).get(id)!;
    assert.ok(Math.hypot(now.x - u.x, now.y - u.y) < 1e-9 && now.mps === 0, "whoever is talked to stays where they were drawn");
    const there = others(b);
    for (const [q, v] of others(a)) if (there.has(q)) compared++, assert.deepEqual(v, there.get(q), "and nobody else is any different for it");
  });
  assert.ok(compared > 100, `${compared} looked at`);
  a.people.hold(null);
  stand(a, 16, 9);
  await run([a, b], 1, () => sa.look());
  const back = drawn(a).get(id)!;
  assert.ok(Math.hypot(back.x - u.x, back.y - u.y) > 0.3, "and then goes on, from where they were");
  assert.ok(sa.most() <= 0.45, `${sa.who()}: ${sa.most()} m`);
  // nine seconds late at 1.18 times their pace: after the better part of a minute they are where the other page has them
  await run([a, b], 60);
  assert.deepEqual(drawn(a), drawn(b));
  leave(a, b);
});

test("a conversation that changes nobody's day changes nothing that is drawn, and one that changes somebody's changes it at once", async () => {
  withWorker(), says.set(LIST, [{ from: 0, net: NET }]);
  const at = { cell: CELLS[3], hour01: 0.6 }, a = await mountPage(at), b = await mountPage(at);
  stand(a, 10, 5), stand(b, 10, 5);
  await run([a, b], 12);
  const who = a.people.plans()[3].person, met: LifeChange = { id: "t1", person: who, kind: "met", goalId: "berries", madeDay: DAY, day: DAY }, v = a.settle([met]);
  assert.deepEqual(dayPlans(v.settlement, v.plan, DAY, v.changes).plans, a.people.plans(), "somebody was brought what they had asked for: no reason to go another way today");
  a.people.apply(v);
  await run([a, b], 45, () => assert.deepEqual(drawn(a), drawn(b)));
  assert.equal(Thread.all.filter((q) => !q.gone).length, 2);
  // and somebody who leaves this very day is gone
  a.people.apply(a.settle([{ id: "t2", person: who, kind: "leave", madeDay: DAY - 1, day: DAY }]));
  await run([a, b], 6);
  assert.ok(drawn(a).size > 8 && !a.people.plans().some((d) => d.person === who));
  leave(a, b);
  assert.deepEqual(warned.filter((w) => w.includes("keep to their plans")), []);
});

test("whoever stands by somebody as they are drawn is not told by the server that they are too far away", async (t) => {
  const { metresFrom } = await import("../../../apps/web/src/lib/villager");
  const p = await mountPage({ cell: CELLS[7] }), { settlement: s, plan } = p.village;
  const L = new Lives(sceneOf(groundOf(CELLS[7], DAY), p.ctx.seed, DAY), new Net((await load(NET)) as Weights)), at = newStance();
  let n = 0, far = 0, most = 0;
  for (const d of p.people.plans())
    for (let tick = 2000; tick < 6400; tick += 211) {
      const a = L.stretch(d.person, tick);
      if (!a || !poseAt(a, tick, at)) continue;
      const w = planned(p, d.person, tick), me = s.people.find((q) => q.id === d.person)!;
      n++;
      if (Math.hypot(w.x - at.x, w.y + at.y) > 5) far++;
      most = Math.max(most, metresFrom(s, plan, me, DAY, tick / DAY_TICKS, [], { x: at.x, y: -at.y }));
    }
  t.diagnostic(`${n} poses, ${far} of them over 5 m from where the plan has them at that moment; ${most.toFixed(2)} m at most as the server measures it, which lets 8 m pass`);
  assert.ok(n > 250 && far > 5 && most < 5, `${most} m`);
  p.leave();
});

test("in a room everybody walks their plan, and outside it they live again", async () => {
  withWorker(), says.set(LIST, [{ from: 0, net: NET }]);
  const address = { search: "?room=ABCDE" };
  g.window = { location: address };
  try {
    const at = { hour01: 0.4 }, was: Map<string, object>[] = [];
    withWorker(null);
    const plain = await mountPage(at);
    stand(plain, 16, 9);
    await run([plain], 65, () => was.push(drawn(plain)));
    leave(plain), withWorker();
    const made = Thread.all.length, a = await mountPage(at);
    let k = 0, other = 0;
    stand(a, 16, 9);
    await run([a], 20, () => assert.deepEqual(drawn(a), was[k++]));
    assert.equal(Thread.all.length, made, "nothing is asked for in a room");
    address.search = "";
    await run([a], 30, () => (other += isDeepStrictEqual(drawn(a), was[k++]) ? 0 : 1));
    assert.equal(Thread.all.length, made + 1);
    assert.ok(other > 100, "they live once the room is left");
    address.search = "?room=ABCDE";
    await run([a], 5, () => k++);
    assert.ok(Thread.last.gone, "and the worker goes when one is gone into");
    await run([a], 10, () => assert.deepEqual(drawn(a), was[k++]));
    leave(a);
  } finally {
    delete g.window;
  }
});

test("a day keeps its network to its end, and a page left open over midnight is where a page opened in the morning is", async (t) => {
  // a skill goes with the network it was learned with: named beside another one, it is left out
  const name = async (f: string) => ((await load(f)) as Weights).version, SKILL = "/brain/skill.json";
  withWorker(), says.set(LIST, [{ from: 0, net: OTHER, skill: SKILL }, { from: DAY + 1, net: NET, skill: SKILL }]), says.set(SKILL, { ...blankSkill(await name(NET)), version: "s1" });
  const a = await mountPage({ cell: CELLS[3], hour01: 0.985 });
  stand(a, 16, 9);
  await run([a], 175);
  const left = Thread.last, b = await mountPage({ cell: CELLS[3], day: DAY + 1, hour01: a.at.hour01 });
  stand(b, 16, 9);
  assert.deepEqual(left.days, [{ day: DAY, version: `${await name(OTHER)}/none` }, { day: DAY + 1, version: `${await name(NET)}/s1` }]);
  await run([a, b], 10);
  let n = 0;
  await run([a, b], 40, () => {
    const p = drawn(a), q = drawn(b);
    for (const [id, u] of p) if (q.has(id)) n++, assert.ok(Math.hypot(u.x - q.get(id)!.x, u.y - q.get(id)!.y) <= 1e-6, `${id}, ${a.at.hour01}`);
  });
  t.diagnostic(`${n} poses from ${((a.at.hour01 - 40 / 720) * 24).toFixed(1)} h on`);
  // they get up one after another since C141, so there are fewer of them out in this first light than there were
  assert.ok(n > 600, `${n}`);
  leave(a, b);
});

test("C132: the people of the village are drawn with room between them, and are where their day has them", async (t) => {
  withWorker(null);
  const FIXED = new Set(["sit", "work", "stoop", "fish", "row"]);
  let close = 0, seenClose = 0, pairs = 0, stranger = Infinity, most = 0;
  // when the day has people on one another's way: home from work, and over to their friends after supper
  for (const [hour01, dx, dy] of [[0.69, 2, 2], [0.7067, -3, 1], [0.7233, 0, -3], [0.54, 2, 2]] as const) {
    const p = await mountPage({ hour01 });
    stand(p, dx, dy);
    await run([p], 12, (k) => {
      if (k < 20) return; // two seconds to come into sight and settle
      const where = drawn(p), eye: { id: string; x: number; y: number; fixed: boolean }[] = [];
      p.people.eachDrawn((id, x, y, activity) => eye.push({ id, x, y, fixed: FIXED.has(activity) }));
      for (let i = 0; i < eye.length; i++)
        for (let j = i + 1; j < eye.length; j++) {
          const a = eye[i]!, b = eye[j]!, u = where.get(a.id), v = where.get(b.id);
          if ((a.fixed && b.fixed) || !u || !v) continue;
          pairs++;
          if (Math.hypot(u.x - v.x, u.y - v.y) < 0.5) close++;
          if (Math.hypot(a.x - b.x, a.y - b.y) < 0.5) seenClose++;
        }
      const me = { x: p.me.x * TILE_M, y: -p.me.y * TILE_M };
      for (const a of eye) {
        stranger = Math.min(stranger, Math.hypot(a.x - me.x, a.y - me.y));
        const u = where.get(a.id);
        if (u) most = Math.max(most, Math.hypot(a.x - u.x, a.y - u.y));
      }
    });
    leave(p);
  }
  t.diagnostic(`${pairs} pairs looked at: ${close} closer than 0.5 m where their days have them, ${seenClose} as they are drawn; the stranger ${stranger.toFixed(2)} m from the nearest body; drawn at most ${most.toFixed(2)} m from where they are`);
  assert.ok(close >= 15, `the day put only ${close} pairs inside each other: nothing was tried`);
  assert.ok(seenClose * 10 <= close, `${seenClose} of ${close} still drawn inside each other`);
  assert.ok(stranger >= 0.5, `somebody was drawn ${stranger.toFixed(2)} m from the stranger`);
  assert.ok(most <= 1.4 + 1e-9, `somebody was drawn ${most.toFixed(2)} m from where they are`);
});

test("T2: a frame of the villagers takes at most 0.3 ms longer at the 95th percentile", async (t) => {
  withWorker(), says.set(LIST, [{ from: 0, net: NET }]);
  const at = { cell: CELLS[7], hour01: 0.7 }, a = await mountPage(at), thread = Thread.last;
  withWorker(null);
  const b = await mountPage(at), ms: [number[], number[]] = [[], []], FPS = 60;
  stand(a, 5, 4), stand(b, 5, 4);
  const frame = (p: Page): number => {
    p.at.hour01 += 1 / FPS / (DAY_TICKS / 10);
    const t0 = performance.now();
    p.people.update!(1 / FPS, p.ctx);
    return performance.now() - t0;
  };
  for (let k = 0; k < 4200; k++) {
    const first = k % 2;
    const mine = first ? frame(a) : 0, plain = frame(b), all = (first ? mine : frame(a)) + thread.take();
    if (k >= 600) ms[0].push(all), ms[1].push(plain);
    await new Promise(setImmediate);
  }
  const at95 = (v: number[], q = 0.95) => v.sort((x, y) => x - y)[Math.floor(v.length * q)];
  const [x, y] = [at95(ms[0]), at95(ms[1])], [x5, y5] = [at95(ms[0], 0.5), at95(ms[1], 0.5)], [x9, y9] = [at95(ms[0], 0.99), at95(ms[1], 0.99)];
  t.diagnostic(`${a.people.plans().length} people, ${drawn(a).size} of them out: half ${x5.toFixed(3)} and ${y5.toFixed(3)} ms, 95 in 100 ${x.toFixed(3)} and ${y.toFixed(3)} ms, 99 in 100 ${x9.toFixed(3)} and ${y9.toFixed(3)} ms`);
  assert.ok(x - y <= 0.3, `${(x - y).toFixed(3)} ms more`);
  leave(a, b);
});
