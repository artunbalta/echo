/**
 * A game of "Who's human?" (DECISIONS C140), headless: the real entry point as its own process, and real `colyseus.js`
 * clients that play it, at a fourteenth of its time.
 *
 *   1. THE DOOR: no ticket, a forged one, a guest's where nobody has opened, one more than may play, one more game than
 *      a pass may have: each refused, and by its own word.
 *   2. NOTHING SAYS WHO IS WHO: a player's body and the computer's have the same fields and the same kind of handle; no
 *      message names a body as a player's before the table; the computer's bodies move at a page's gaps.
 *   3. THE GAME: only the host begins, and not alone; everybody has a new body each morning; a friend pointed at, a
 *      body that is nobody, somebody too far off, and pointing again too soon each do what the rules say.
 *   4. ERRANDS AND THE BELL.
 *   5. THE TABLE, THE END AND AGAIN.
 *   6. A PAGE LOADED AGAIN has the same body; a host who goes leaves it to the next; nobody is heard.
 *
 * Run:  npm run test:human -w @echo/realtime
 */
import "./env.js";
import { spawn } from "node:child_process";
import { strict as assert } from "node:assert";
import { createServer, type AddressInfo } from "node:net";
import { Client, type Room } from "colyseus.js";
import { HUMAN, HUMAN_C2S, HUMAN_ROOM, HUMAN_S2C, ROOM_VILLAGES, VILLAGE_C2S, VILLAGE_S2C, crowdFor, type HumanGameMsg, type HumanMineMsg, type HumanTicket } from "@echo/shared";
import { signHuman } from "@echo/shared/standin";

const PACE = 0.07;
const CELL = ROOM_VILLAGES[0]!;
// The game's own key and no other, as on a server whose village is not open yet.
const secret = "human-room-test-only";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function until(pred: () => unknown, what: string, ms = 8000): Promise<void> {
  const t0 = Date.now();
  while (!pred()) {
    if (Date.now() - t0 > ms) throw new Error(`timeout waiting for ${what}`);
    await sleep(15);
  }
}
const port = await new Promise<number>((res) => {
  const s = createServer();
  s.listen(0, "127.0.0.1", () => {
    const { port } = s.address() as AddressInfo;
    s.close(() => res(port));
  });
});
const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
  cwd: process.cwd(),
  env: { ...process.env, ECHO_IDENTITY_SECRET: "", ECHO_IDENTITY_SECRET_OLD: "", ECHO_HUMAN_SECRET: secret, PORT: String(port), HOST: "127.0.0.1", ECHO_WEB_URL: "http://127.0.0.1:9", ECHO_HUMAN_PACE: String(PACE), ECHO_HUMAN_ROOMS: "3" },
  stdio: ["ignore", "pipe", "pipe"],
});
let log = "";
child.stdout.on("data", (c) => (log += c));
child.stderr.on("data", (c) => (log += c));

const url = `ws://127.0.0.1:${port}`;
let no = 0;
const ticket = (code: string, name: string, more: Partial<HumanTicket> = {}): HumanTicket => ({ code, cell: CELL, sub: `player-${String(++no).padStart(4, "0")}`, name, host: false, seats: HUMAN.free, pass: null, rooms: 1, exp: Date.now() + 600_000, ...more });

/** Somebody at a page: takes the place they are told, sends where they are ten times a second, and keeps what they hear. */
class Page {
  room!: Room;
  me = "";
  game: HumanGameMsg | null = null;
  mine: HumanMineMsg | null = null;
  pointed: { hit: boolean; name?: string }[] = [];
  caught: string[] = [];
  bodies: string[] = [];
  heard: string[] = [];
  over: string | null = null;
  at = { x: 0, y: 0, yaw: 0 };
  goal: { x: number; y: number } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  constructor(readonly t: HumanTicket) {}
  async in(): Promise<this> {
    const c = new Client(url), o = { cell: this.t.cell, code: this.t.code, ticket: signHuman(this.t, secret) };
    this.room = this.t.host ? await c.joinOrCreate(HUMAN_ROOM, o) : await c.join(HUMAN_ROOM, o);
    const r = this.room;
    r.onMessage(VILLAGE_S2C.YOU, (m: { id: string; at?: Page["at"] }) => {
      if (this.me !== m.id) this.bodies.push(m.id);
      this.me = m.id;
      if (m.at) this.at = { ...m.at };
    });
    r.onMessage(HUMAN_S2C.GAME, (m) => (this.game = m));
    r.onMessage(HUMAN_S2C.MINE, (m) => (this.mine = m));
    r.onMessage(HUMAN_S2C.POINTED, (m) => this.pointed.push(m));
    r.onMessage(HUMAN_S2C.CAUGHT, (m) => this.caught.push(m.by));
    r.onMessage(HUMAN_S2C.OVER, (m) => (this.over = m.reason));
    r.onMessage("*", (type) => this.heard.push(String(type)));
    r.onLeave(() => this.timer && clearInterval(this.timer));
    r.send(VILLAGE_C2S.WHO);
    this.timer = setInterval(() => {
      const g = this.goal, d = g ? Math.hypot(g.x - this.at.x, g.y - this.at.y) : 0, k = d > 0.7 ? 0.7 / d : d ? 1 : 0;
      if (g) (this.at.x += (g.x - this.at.x) * k), (this.at.y += (g.y - this.at.y) * k);
      r.send(VILLAGE_C2S.POSE, { ...this.at, speed: d > 0.05 ? 7 : 0, activity: d > 0.05 ? "walk" : "stand" });
    }, 100);
    await until(() => this.me && this.game && this.mine, `${this.t.name} to be told who they are`);
    return this;
  }
  get walkers(): Map<string, any> {
    return (this.room.state as any).walkers;
  }
  body(id = this.me): any {
    return this.walkers.get(id);
  }
  point(at: string) {
    this.room.send(HUMAN_C2S.POINT, { at });
  }
  /** Up to somebody, wherever they go meanwhile. */
  async to(id: string): Promise<void> {
    const t0 = Date.now();
    for (;;) {
      const w = this.body(id), me = this.body();
      if (!w) throw new Error("gone");
      this.goal = { x: w.x + 1, y: w.y };
      if (me?.here && Math.hypot(w.x - me.x, w.y - me.y) < 3) return;
      if (Date.now() - t0 > 9000) throw new Error("never got there");
      await sleep(30);
    }
  }
}
const refused = async (t: HumanTicket | null, o: Record<string, unknown> = {}): Promise<string> => {
  const c = new Client(url), opts = { cell: CELL, code: t?.code ?? "ABCDE", ticket: t ? signHuman(t, secret) : undefined, ...o };
  try {
    const r = await (t?.host === false ? c.join(HUMAN_ROOM, opts) : c.joinOrCreate(HUMAN_ROOM, opts));
    await r.leave();
  } catch (e) {
    return e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  }
  return "came in";
};

let done = 0;
const check = async (what: string, f: () => Promise<void>) => {
  await f();
  done++;
  console.log(`  ok  ${what}`);
};

try {
  await until(() => log.includes("listening on"), "the server", 30_000);
  let ayse!: Page, mert!: Page, can!: Page;

  await check("the door: only a ticket, and only a host's makes a game", async () => {
    assert.match(await refused(null), /human_none/);
    assert.match(await refused(ticket("ABCDE", "x", { host: true }), { ticket: "human1.e30.x" }), /human_none/);
    assert.match(await refused(ticket("ABCDE", "x", { host: true, exp: 5 })), /human_none/);
    assert.match(await refused(ticket("ABCDE", "early")), /no rooms found|human_none/i);
    ayse = await new Page(ticket("ABCDE", "Ayşe", { host: true, seats: 3, pass: "pass-0001", rooms: 1 })).in();
    mert = await new Page(ticket("ABCDE", "Mert")).in();
    can = await new Page(ticket("ABCDE", "Mert")).in();
    assert.match(await refused(ticket("ABCDE", "fourth")), /human_full/);
    assert.match(await refused(ticket("FGHJK", "Ayşe", { host: true, pass: "pass-0001", rooms: 1 })), /human_rooms/);
    await until(() => ayse.game!.mates.length === 3, "three in the lobby");
    assert.deepEqual(ayse.game!.mates.map((m) => m.name), ["Ayşe", "Mert", "Mert 2"]);
    assert.equal(ayse.game!.crowd, crowdFor(3));
    assert.equal(ayse.game!.phase, "lobby");
  });

  await check("nothing says who is who: the same fields, the same handles, and a page's gaps", async () => {
    await until(() => [ayse, mert, can].every((p) => ayse.body(p.me)?.here), "three bodies");
    const all = [...ayse.walkers.values()], keys = (w: any) => Object.keys(w.toJSON()).sort().join();
    assert.equal(all.length, crowdFor(3) + 3);
    assert.equal(new Set(all.map(keys)).size, 1, keys(all[0]));
    for (const w of all) assert.match(w.id, /^[\w-]{8}$/);
    const wire = JSON.stringify(all.map((w) => w.toJSON()));
    for (const p of [ayse, mert, can]) assert.ok(!wire.includes(p.t.sub) && !wire.includes(p.room.sessionId) && !wire.includes(p.t.name));
    assert.ok(!JSON.stringify(ayse.game).includes(mert.me));
    // how often each of them is seen to move, of those who walk
    const last = new Map<string, { at: number; x: number }>(), gaps = new Map<string, number[]>();
    const stop = Date.now() + 5000;
    while (Date.now() < stop) {
      const now = performance.now();
      for (const w of ayse.walkers.values()) {
        const was = last.get(w.id);
        if (!was) last.set(w.id, { at: now, x: w.x });
        else if (was.x !== w.x) {
          if (w.speed > 0.8) gaps.set(w.id, [...(gaps.get(w.id) ?? []), now - was.at]);
          last.set(w.id, { at: now, x: w.x });
        }
      }
      await sleep(5);
    }
    const walked = [...gaps.values()].filter((g) => g.length > 12).map((g) => g.sort((a, b) => a - b)[g.length >> 1]!);
    assert.ok(walked.length >= 5, `${walked.length} of them walked`);
    for (const g of walked) assert.ok(g > 80 && g < 160, `a body seen to move every ${g.toFixed(0)} ms`);
  });

  await check("only the host begins", async () => {
    mert.room.send(HUMAN_C2S.START);
    await sleep(200);
    assert.equal(ayse.game!.phase, "lobby");
    const were = [ayse, mert, can].map((p) => p.me), crowd = [...ayse.walkers.keys()];
    ayse.room.send(HUMAN_C2S.START);
    await until(() => [ayse, mert, can].every((p) => p.game!.phase === "ready" && !were.includes(p.me)), "the first morning");
    // nobody's body is seen later than the others' are
    assert.ok([...ayse.walkers.values()].every((w) => w.here), "all of them at once");
    await sleep(120);
    assert.ok(crowd.every((id) => !ayse.walkers.has(id)), "nobody is in the body they had");
    assert.equal(ayse.game!.round, 1);
    const hour = (((ayse.game!.until - ayse.game!.epochMs) / 720_000) % 1) * 24;
    assert.ok(Math.abs(hour - HUMAN.hour) < 0.01);
    await until(() => [ayse, mert, can].every((p) => p.game!.phase === "round" && ayse.body(p.me)?.here), "the round");
  });

  await check("a friend found, a body that is nobody, one too far off, and pointing too soon", async () => {
    const was = mert.me, nobody = [...ayse.walkers.keys()].filter((id) => ![ayse.me, mert.me, can.me].includes(id));
    const far = nobody.find((id) => Math.hypot(ayse.body(id).x - ayse.body().x, ayse.body(id).y - ayse.body().y) > 15)!;
    ayse.point(far);
    ayse.point("nobody-at-all");
    ayse.point(ayse.me);
    // they come towards each other: a village is a hundred metres across, and this round is seventeen seconds
    mert.goal = { x: ayse.at.x, y: ayse.at.y };
    await ayse.to(was);
    const before = new Set(ayse.walkers.keys());
    ayse.point(was);
    mert.goal = null;
    await until(() => ayse.pointed.length === 1 && mert.caught.length === 1 && mert.me !== was, "Mert to be found");
    assert.deepEqual(ayse.pointed[0], { hit: true, name: "Mert" });
    assert.deepEqual(mert.caught, ["Ayşe"]);
    await until(() => !ayse.walkers.has(was) && ayse.body(mert.me)?.here && ayse.mine!.points === HUMAN.found && mert.mine!.points === HUMAN.caught, "another body");
    assert.ok(Math.hypot(ayse.body(mert.me).x - ayse.body().x, ayse.body(mert.me).y - ayse.body().y) > 8, "and not beside whoever found them");
    const fresh = [...ayse.walkers.keys()].filter((id) => !before.has(id));
    assert.equal(ayse.walkers.size, before.size);
    assert.ok(fresh.includes(mert.me) && fresh.length > 1, `${fresh.length} came out of nowhere, so none of them is known by it`);
    const near = nobody.filter((id) => ayse.body(id)).sort((a, b) => Math.hypot(ayse.body(a).x - ayse.at.x, ayse.body(a).y - ayse.at.y) - Math.hypot(ayse.body(b).x - ayse.at.x, ayse.body(b).y - ayse.at.y))[0]!;
    await sleep(1000);
    await ayse.to(near);
    ayse.point(near);
    await until(() => ayse.pointed.length === 2, "a wrong one");
    ayse.point("villager");
    ayse.point(near);
    await sleep(120);
    assert.equal(ayse.pointed[1]!.hit, false);
    assert.equal(ayse.pointed.length, 2, "it waits");
    assert.equal(ayse.mine!.points, HUMAN.found + HUMAN.wrong);
    ayse.goal = null;
  });

  await check("the round ends on the table, which is where who was who is told", async () => {
    await until(() => can.game!.phase === "table", "the table", 25_000);
    const rows = Object.fromEntries(can.game!.table!.map((r) => [r.name, r]));
    assert.equal(rows["Ayşe"]!.found, 1);
    assert.equal(rows["Ayşe"]!.wrong, 1);
    assert.equal(rows["Mert"]!.caught, 1);
    assert.equal(rows["Mert"]!.looks.length, 2, "the body they had, and the one after");
    assert.equal(rows["Ayşe"]!.looks.length, 1);
    assert.deepEqual(can.game!.table!.map((r) => r.points), can.game!.table!.map((r) => r.points).sort((a, b) => b - a));
  });

  await check("an errand is run by standing there, and the bell counts whoever is at the well", async () => {
    await until(() => can.game!.phase === "round" && can.game!.round === 2, "the second round");
    await until(() => can.mine!.errand, "an errand", 5000);
    const before = can.mine!.points, e = can.mine!.errand!;
    assert.notEqual(e.kind, undefined);
    can.goal = { x: e.x, y: e.y };
    await until(() => can.mine!.points === before + HUMAN.errand, "it to be run", 12_000).catch((err) => {
      // the bell may have come first on a slow machine: then it is the bell that is tested
      if (!can.mine!.errand || can.mine!.errand.x === e.x) throw err;
    });
    const p = can.mine!.points;
    await until(() => can.mine!.errand?.kind === "well" && can.game!.until - Date.now() <= HUMAN.bellS * 1000 * PACE + 50, "the bell", 15_000);
    const well = can.mine!.errand!;
    for (let k = 0; k < 40 && can.game!.phase === "round"; k++) {
      // the crowd comes to the well as they do
      can.goal = { x: well.x, y: well.y };
      await sleep(60);
    }
    await until(() => can.game!.phase === "table", "the second table");
    const at = Math.hypot(can.at.x - well.x, can.at.y - well.y);
    assert.equal(can.game!.table!.find((r) => r.name === "Mert 2")!.points, p + (at <= HUMAN.bellM ? HUMAN.bell : 0));
  });

  await check("a page loaded again has the same body, and the page before it is let go", async () => {
    await until(() => can.game!.phase === "round" && can.game!.round === 3 && can.body()?.here, "the third round");
    const me = can.me, again = await new Page(can.t).in();
    assert.equal(again.me, me);
    await until(() => can.over === "replaced", "the other page to be told");
    assert.equal(again.game!.mates.filter((m) => m.here).length, 3);
    can = again;
  });

  await check("nobody is heard here", async () => {
    mert.room.send(VILLAGE_C2S.SAY, { text: "it is me" });
    mert.room.send(VILLAGE_C2S.TALK, { to: ayse.me, text: "it is me" });
    mert.room.send(VILLAGE_C2S.OFFER, { to: ayse.me, kind: "ask", item: null });
    await sleep(250);
    for (const p of [ayse, can]) assert.deepEqual(p.heard, []);
  });

  await check("the end waits for the host, who may be the next one by then; and it begins again from nothing", async () => {
    await until(() => ayse.game!.phase === "over", "the end", 20_000);
    assert.equal(ayse.game!.until, 0);
    await ayse.room.leave();
    await until(() => mert.game!.host === mert.game!.you && mert.game!.mates.filter((m) => m.here).length === 2, "Mert to have it");
    can.room.send(HUMAN_C2S.START);
    await sleep(150);
    assert.equal(can.game!.phase, "over");
    mert.room.send(HUMAN_C2S.START);
    await until(() => can.game!.phase === "ready" && can.game!.round === 1 && can.mine!.points === 0 && can.game!.mates.length === 2, "another game");
    // whoever opened it comes back, to a larger one
    ayse = await new Page({ ...ayse.t, seats: 12 }).in();
    assert.equal(ayse.game!.seats, 12);
    assert.equal(ayse.game!.host, ayse.game!.you);
    await Promise.all([ayse, mert, can].map((p) => p.room.leave()));
  });

  await check("so many games on one server and no more, and a pass is free again when its game is over", async () => {
    await sleep(300);
    const open: Page[] = [];
    for (const [k, code] of ["AAAAA", "BBBBB", "CCCCC"].entries()) open.push(await new Page(ticket(code, `h${k}`, { host: true, pass: "pass-0001", rooms: 3 })).in());
    assert.match(await refused(ticket("DDDDD", "h", { host: true })), /human_busy/);
    await Promise.all(open.map((p) => p.room.leave()));
    await sleep(300);
    // two in three of them for whoever has not paid, and the last one kept
    const free: Page[] = [];
    for (const [k, code] of ["AAAAA", "BBBBB"].entries()) free.push(await new Page(ticket(code, `f${k}`, { host: true })).in());
    assert.match(await refused(ticket("CCCCC", "f2", { host: true })), /human_busy/);
    free.push(await new Page(ticket("DDDDD", "h", { host: true, pass: "pass-0001" })).in());
    await Promise.all(free.map((p) => p.room.leave()));
  });

  await check("the log is told how many played, and nothing of who", async () => {
    const lines = log.split("\n").filter((l) => l.startsWith("[human]"));
    assert.deepEqual(lines.slice(0, 3), ["[human] began players=3 again=0 pass=yes", "[human] ended players=3 again=0 pass=yes", "[human] began players=2 again=1 pass=yes"]);
    for (const l of lines) assert.match(l, /^\[human\] (began|ended) players=\d+ again=\d+ pass=(none|yes)$/);
    for (const s of ["Ayşe", "Mert", "ABCDE"]) assert.ok(!log.includes(s), s);
  });

  console.log(`\nhuman: ${done} checks passed`);
} catch (e) {
  console.error(e);
  console.error(log.split("\n").slice(-20).join("\n"));
  process.exitCode = 1;
} finally {
  child.kill("SIGTERM");
  setTimeout(() => process.exit(), 1500).unref();
}
