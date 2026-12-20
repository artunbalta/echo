/**
 * A copy handed to the room, and the body played by it (DECISIONS C119), through the real server, real clients and real
 * signed briefs. Invented people.
 *
 *   1. THE PAGE AND THE ROOM AGREE — a page is told which networks there are; a brief of version 1 works as it did; a copy
 *      that is not the one vouched for, or is for another network, is said to its page and in the log, and the echo walks
 *      the old way.
 *   2. IT IS PLAYED — with a good one the body goes on where its person could have gone, under the same handle.
 *   3. NOBODY CAN TELL (C110) — somebody else's page cannot tell it from a person's: the same fields, the same kinds of
 *      numbers, moved as often and as unevenly, at the same speeds; and nothing of the copy or of what keeps it is sent.
 *   4. SPOKEN TO, it stops, turns and answers (C109).
 *   5. GIVEN BACK where it got to, with the short story of what it did, whose moments come to this page and to no other: the web
 *      app is sent them closed, and only this browser's key opens them. And the copy is gone: nothing of it is in the process
 *      any more. Gone too when the time is up, after a no, when the body goes with nobody keeping it, and with the room. No line
 *      of any log has any of it.
 *   6. ONE BODY EACH — a page loaded again takes its own body back while the room waits for the connection that dropped;
 *      a connection that drops for good leaves the body to the echo after a while that is never the same. And one taken back
 *      and left again within a second does not keep the room from going when the server does.
 *   7. A FEW AT ONCE — somebody who leaves a body in three rooms has it played in two of them and walked in the third, whose
 *      copy is gone at once; their own page is told, and nobody else can tell which is which. With one of them given back, the
 *      next is played again.
 *
 * Run: npm run test:keeps -w @echo/realtime   (cwd=apps/realtime so tsx honours the decorators)
 */
import "./env.js";
import { createServer, type IncomingMessage, type Server as HttpServer } from "node:http";
import { strict as assert } from "node:assert";
import { queryObjects } from "node:v8";
import { Server, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "colyseus.js";
import { Copy, readMoment } from "@echo/brain";
import { TILE_M, flip, invent, openVillage, type Body, type Wish } from "@echo/sim";
import { ROOM, ROOM_MESSAGE_MAX, STAND_IN, VILLAGE_C2S, VILLAGE_ROOM, VILLAGE_S2C, initialMover, parcelMovement, stepMover, yawToward, type AwayReport, type BriefMsg, type KeepsMsg, type Recap, type PoseMsg, type SaidMsg, type StandInBrief, type WalkerActivity, type WatchMsg, type YouMsg } from "@echo/shared";
import { identitySecretsFor, signIdentity } from "@echo/shared/identity";
import { signBrief } from "@echo/shared/standin";
import { newTick } from "@echo/brain";

import { VillageRoom } from "./VillageRoom.js";
import type { Walker } from "./villageState.js";
import { CELL, NET, briefAt, learned, sealOf, sleep, waitFor, type Learned } from "./helpers.test.mjs";

const secret = identitySecretsFor({ secret: process.env.ECHO_IDENTITY_SECRET, previous: process.env.ECHO_IDENTITY_SECRET_OLD, vercelEnv: process.env.VERCEL_ENV, nodeEnv: process.env.NODE_ENV })[0]!;
const signed = (subject: string) => ({ userId: subject, token: signIdentity(subject, secret, Math.floor(Date.now() / 1000)) });

// every line the server writes while these tests run
const logged: string[] = [];
for (const k of ["log", "warn", "error", "info", "debug"] as const) {
  const say = console[k].bind(console);
  console[k] = (...a: unknown[]) => {
    logged.push(a.map(String).join(" "));
    if (!/colyseus\.js|Room connection was closed/.test(String(a[0]))) say(...a);
  };
}

type Seen = { x: number; y: number; yaw: number; speed: number; activity: string; here: boolean } & Record<string, unknown>;
const bodies = (room: Room): Map<string, Seen> => {
  const out = new Map<string, Seen>();
  (room.state as any).walkers?.forEach((w: any, id: string) => out.set(id, { ...w.toJSON() }));
  return out;
};

/**
 * A page with an invented person at the keys: sixty frames a second, the body moved at each by the page's own mover,
 * its pose sent at the first frame after a tenth of a second (`othersLayer`).
 */
class Page {
  readonly village = openVillage({ cell: CELL, day: 12490, hour: 9, seed: this.seed });
  readonly b: Body = this.village.body({ ref: "body:me", seed: `${this.seed}`, ...this.village.somewhere(`page ${this.seed}`, 25) });
  private who = invent(this.seed).in(this.b, 0);
  private row = newTick();
  private wish: Wish = { x: 0, y: 0 };
  private m = { ...initialMover(this.b.x / TILE_M, this.b.y / TILE_M, this.b.heading) };
  private timer: NodeJS.Timeout | null = null;
  private clock = 0;
  private ticked = 0;
  constructor(readonly room: Room, readonly seed: number) {
    const want = this.b.want.bind(this.b);
    this.b.want = (w) => void ((this.wish = { ...w }), want(w));
  }
  start(): this {
    let last = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.frame(dt);
    }, 16);
    return this;
  }
  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
  private frame(dt: number): void {
    const { village: v, b, wish } = this, g = v.ground, limbs = parcelMovement(TILE_M);
    if ((this.ticked += dt) >= 0.1) {
      this.ticked -= 0.1;
      v.tick();
      b.sense(this.row);
      this.who.tick(this.row);
    }
    const still = !!b.acting || !!b.talk;
    if (b.acting?.arrived && b.acting.seat) this.m = { ...this.m, x: b.x / TILE_M, y: b.y / TILE_M, vx: 0, vy: 0, heading: b.heading };
    this.m = stepMover(this.m, { dx: still ? 0 : wish.x, dy: still ? 0 : wish.y, run: !!wish.run, jump: false, activity: null }, dt, (x, y) => g.walkable(x * TILE_M, y * TILE_M), (x, y) => g.solid(x * TILE_M, y * TILE_M, 0.35), limbs);
    if ((this.clock += dt) < 1 / ROOM.poseHz) return;
    this.clock = 0;
    this.room.send(VILLAGE_C2S.POSE, this.pose());
  }
  pose(): PoseMsg {
    const { m, b } = this, speed = Math.hypot(m.vx, m.vy) * TILE_M;
    const activity: WalkerActivity = b.acting?.arrived && b.acting.seat ? "sit" : b.acting ? "work" : speed > 0.1 ? "walk" : "stand";
    return { x: m.x * TILE_M, y: flip(m.y * TILE_M), yaw: Math.PI / 2 - m.heading, speed, activity };
  }
}

/** A record's moments, opened as the page opens them (`apps/web` lib/recap.ts). */
async function open(r: Recap, key: string): Promise<unknown> {
  const b = (t: string) => Uint8Array.from(Buffer.from(t, "base64")), shut = b(r.sealed!), k = await crypto.subtle.importKey("raw", b(key), "AES-GCM", false, ["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: shut.subarray(0, 12) }, k, shut.subarray(12))));
}

/** What one page sees of somebody else's body, patch by patch. */
interface Watched {
  at: number;
  fields: string[];
  now: Seen;
}
function watchWire(room: Room): { of(id: string): Watched[]; stop(): void } {
  const was = new Map<string, Seen>(), out = new Map<string, Watched[]>();
  let on = true;
  room.onStateChange(() => {
    if (!on) return;
    const at = performance.now();
    for (const [id, now] of bodies(room)) {
      const old = was.get(id), fields = old ? Object.keys(now).filter((k) => now[k] !== old[k]) : [];
      was.set(id, now);
      if (fields.length) out.set(id, [...(out.get(id) ?? []), { at, fields, now }]);
    }
  });
  return { of: (id) => out.get(id) ?? [], stop: () => void (on = false) };
}

async function main() {
  const reports: AwayReport[] = [];
  let spoke = 0;
  const web = createServer((req: IncomingMessage, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (req.url === "/api/echo/keeping") reports.push(JSON.parse(body));
      if (req.url === "/api/echo/speak") spoke++;
      res.writeHead(200, { "content-type": "application/json" }).end(req.url === "/api/echo/speak" ? JSON.stringify({ say: "I think so, yes.", sure: 0.9 }) : "{}");
    });
  });
  await new Promise<void>((r) => web.listen(0, "127.0.0.1", () => r()));
  process.env.ECHO_WEB_URL = `http://127.0.0.1:${(web.address() as { port: number }).port}`;
  process.env.ECHO_TALK_PACE = "0.2";

  const http: HttpServer = createServer();
  const gameServer = new Server({ transport: new WebSocketTransport({ server: http, maxPayload: ROOM_MESSAGE_MAX }) });
  gameServer.define(VILLAGE_ROOM, VillageRoom).filterBy(["cell", "code"]);
  await new Promise<void>((r) => http.listen(0, "127.0.0.1", () => r()));
  const url = `ws://127.0.0.1:${(http.address() as { port: number }).port}`;

  /** Come in as somebody, and hear what the room says to this page alone. */
  const come = async (code: string, subject: string, more: object = {}) => {
    const room = await new Client(url).joinOrCreate(VILLAGE_ROOM, { cell: CELL, code, ...signed(subject), ...more });
    const got = { keeps: [] as KeepsMsg[], you: null as YouMsg | null, all: [] as string[] };
    room.onMessage("*", (type, m) => void got.all.push(JSON.stringify([type, m])));
    room.onMessage(VILLAGE_S2C.KEEPS, (m: KeepsMsg) => void (got.keeps.push(m), got.all.push(JSON.stringify(["keeps", m]))));
    room.onMessage(VILLAGE_S2C.YOU, (m: YouMsg) => void ((got.you = m), got.all.push(JSON.stringify(["you", m]))));
    room.send(VILLAGE_C2S.WHO);
    await waitFor(() => got.you !== null || "watch" in more, "the room says which body is whose");
    return { room, got, id: got.you?.id ?? "" };
  };
  const roomOf = (r: Room): VillageRoom => matchMaker.getLocalRoomById(r.roomId) as unknown as VillageRoom;
  const brief = (sub: string, p: Learned | null, more: Partial<StandInBrief> = {}) => signBrief(briefAt("act", sub, undefined, { talk: "act", ...(p ? { copy: p.seal } : {}), ...more }), secret);
  const hand = async (c: Awaited<ReturnType<typeof come>>, msg: BriefMsg): Promise<KeepsMsg> => {
    const n = c.got.keeps.length;
    c.room.send(VILLAGE_C2S.BRIEF, msg);
    await waitFor(() => c.got.keeps.length > n, "the room says how the echo would keep the body");
    return c.got.keeps.at(-1)!;
  };

  const walks = learned(5, 4), stays = learned(9, 4);
  // the network brings a copy of somebody's point of its own, to compare with (`Net.weights.other`): the two who learned hold one each
  const TESTS = queryObjects(Copy);
  // none of these is in the process by itself from here on: what is counted below is what the server holds
  const slices = [walks, stays].flatMap((p) => [p.copy.left.slice(40, 64), p.copy.right.slice(40, 64), p.copy.every.slice(40, 64)]);
  const clean = (what: string, text: string) => slices.forEach((s) => assert.ok(!text.includes(s), `nothing of a copy in ${what}`));

  try {
    // ── 1. the page and the room agree ──
    const a = await come("KEEPS", "subject-ada"), o = await come("KEEPS", "subject-onur");
    assert.ok(a.got.you!.nets?.includes(NET), `a page is told the networks there are (${a.got.you!.nets})`);
    const room = roomOf(a.room), walker = (id: string) => room.state.walkers.get(id) as Walker;
    assert.deepEqual(await hand(a, { token: brief("subject-ada", null) }), { how: "walks", why: "none" }, "version 1");
    const refused = async (msg: { token: string; copy?: string }) => {
      walker(a.id).copyAt = 0;
      const k = await hand(a, msg);
      assert.equal(walker(a.id).mind, null);
      return k;
    };
    assert.deepEqual(await refused({ token: brief("subject-ada", walks), copy: stays.text }), { how: "walks", why: "unreadable" }, "somebody else's copy");
    assert.deepEqual(await refused({ token: brief("subject-ada", walks) }), { how: "walks", why: "none" }, "vouched for, and not there");
    const other = JSON.stringify({ ...walks.copy, net: "v999" });
    const k = await refused({ token: brief("subject-ada", null, { copy: sealOf(other, "v999") }), copy: other });
    assert.ok(k.how === "walks" && k.why === "network" && k.nets?.includes(NET), "for a network that is not here: which are");
    assert.ok(logged.some((l) => l.includes('for the network "v999"') && l.includes(`"${NET}"`)), "and the log says which was asked for and which there are");
    assert.ok(logged.filter((l) => l.includes("a copy was not taken")).length >= 3);
    const big = JSON.stringify({ ...walks.copy, more: "x".repeat(70_000) });
    assert.deepEqual(await refused({ token: brief("subject-ada", null, { copy: sealOf(big, NET) }), copy: big }), { how: "walks", why: "unreadable" }, "larger than one can be, and the connection stays");
    console.log("✓ the page is told the networks there are; version 1 works; a copy that is not the one, or for another network, is said to its page and in the log");

    // ── 2. it is played ──
    const pageA = new Page(a.room, 5).start(), pageO = new Page(o.room, 9).start();
    await sleep(6000);
    walker(a.id).copyAt = 0;
    const key = Buffer.from(Array.from({ length: 32 }, (_, i) => i * 7)).toString("base64");
    assert.deepEqual(await hand(a, { token: brief("subject-ada", walks), copy: walks.text, key }), { how: "plays" });
    // its numbers, and not itself: what is counted at the end is what the server holds on to
    const numbers = (w: Walker): ArrayLike<number>[] => {
      const c = w.mind!.copy as any;
      return [c.left, c.right, c.every, ...(c.place ? [c.place.c] : [])];
    };
    const played = numbers(walker(a.id));
    assert.ok(played.every((l) => Array.from(l).some((v) => v !== 0)));
    // a refresh of the brief alone, as the page does every twenty minutes, leaves the copy where it is
    assert.deepEqual(await hand(a, { token: brief("subject-ada", null) }), { how: "plays" });
    const c = await come("KEEPS", "subject-can");
    new Page(c.room, 3);
    c.room.send(VILLAGE_C2S.POSE, { x: 0, y: 0, yaw: 0, speed: 0, activity: "stand" });
    const wire = watchWire(c.room);
    const before = { ...bodies(c.room).get(a.id)! }, looked = performance.now();
    pageA.stop();
    await a.room.leave(true);
    const from = performance.now();
    await sleep(22_000);
    const kept = wire.of(a.id).filter((w) => w.at > from), person = wire.of(o.id).filter((w) => w.at > from);
    const w = walker(a.id);
    assert.ok(w.echo?.play, "its echo plays it");
    const metres = kept.reduce((m, q, i) => (i ? m + Math.hypot(q.now.x - kept[i - 1]!.now.x, q.now.y - kept[i - 1]!.now.y) : 0), 0);
    assert.ok(metres > 10, `and it goes about (${metres.toFixed(0)} m in 22 s)`);
    const g = w.echo.play.body.ground;
    assert.ok(kept.every((q) => g.walkable(q.now.x, flip(q.now.y))), "on floor");
    // it may have been running when they left, and goes on as it was: no further between two looks than a run comes in that time
    const whole = [{ at: looked, now: before }, ...wire.of(a.id).filter((q) => q.at > looked)];
    assert.ok(whole.every((q, i) => !i || Math.hypot(q.now.x - whole[i - 1]!.now.x, q.now.y - whole[i - 1]!.now.y) < 0.6 + (4.3 * (q.at - whole[i - 1]!.at)) / 1000), "from where its person left it, with no jump");
    console.log(`✓ with the copy of its person's point the body goes on as they would: ${metres.toFixed(0)} m in 22 s, on floor, from where they left it`);

    // ── 3. nobody can tell ──
    const moving = (l: Watched[]) => l.flatMap((q, i) => (i && q.now.activity === "walk" && l[i - 1]!.now.activity === "walk" ? [q.at - l[i - 1]!.at] : []));
    const gk = moving(kept), gp = moving(person), mean = (l: number[]) => l.reduce((s, v) => s + v, 0) / l.length, long = (l: number[]) => l.filter((v) => v > 125).length / l.length;
    assert.ok(gk.length > 40 && gp.length > 25, `${gk.length} ${gp.length}`);
    assert.ok(Math.abs(mean(gk) / mean(gp) - 1) < 0.08, `moved as often (${mean(gk).toFixed(1)} ms and ${mean(gp).toFixed(1)} ms)`);
    assert.ok(Math.abs(long(gk) - long(gp)) < 0.17, `and as unevenly (${(100 * long(gk)).toFixed(0)}% and ${(100 * long(gp)).toFixed(0)}% of the gaps are a patch longer)`);
    const MOVES = ["x", "y", "yaw", "speed", "activity"];
    for (const l of [kept, person]) assert.ok(l.every((q) => q.fields.every((f) => MOVES.includes(f))), "only what moves changes");
    const all = [...bodies(c.room).values()], kinds = (s: Seen) => Object.entries(s).map(([n, v]) => `${n}:${typeof v}`).sort().join(",");
    assert.ok(all.every((s) => kinds(s) === kinds(all[0]!)), "the same fields, of the same kinds");
    // how fast: whatever speed comes back again and again is the page's own walk or run, to the last digit it is sent with
    const cruise = (l: Watched[]) => {
      const n = new Map<number, number>();
      for (const q of l) if (q.now.activity === "walk") n.set(q.now.speed, (n.get(q.now.speed) ?? 0) + 1);
      return [...n].flatMap(([v, k]) => (k >= 6 ? [Math.round(v * 1e5) / 1e5] : [])).sort();
    };
    const limbs = parcelMovement(TILE_M), PACES = [limbs.walk * TILE_M, limbs.run * TILE_M].map((v) => Math.round(v * 1e5) / 1e5);
    for (const l of [kept, person]) assert.ok(cruise(l).length >= 1 && cruise(l).every((v) => PACES.includes(v)), `at a walk or at a run: ${cruise(l)}`);
    const text = JSON.stringify((c.room.state as any).toJSON()) + c.got.all.join("");
    for (const s of ["subject-ada", "standin", "echo.copy", "plays", "walks", NET.length > 3 ? NET : "echo.copy"]) assert.ok(!text.includes(s), `nothing sent to anybody else says "${s}"`);
    clean("what anybody else is sent", text);
    console.log(`✓ nobody can tell: kept and person moved every ${mean(gk).toFixed(0)} and ${mean(gp).toFixed(0)} ms, a patch late in ${(100 * long(gk)).toFixed(0)}% and ${(100 * long(gp)).toFixed(0)}% of them, the same fields and kinds, at ${cruise(kept).join(" and ")} and ${cruise(person).join(" and ")} m/s`);

    // ── 4. spoken to ──
    const told: SaidMsg[] = [];
    c.room.onMessage(VILLAGE_S2C.TOLD, (m: SaidMsg) => void told.push(m));
    // whoever sits or has their hands full is spoken to all the same, and stays as they are (played.test.mts): here it is up
    await waitFor(() => !w.echo!.play!.body.acting, "its hands are free", 60_000);
    const here = bodies(c.room).get(a.id)!, beside = { x: here.x + 1.5, y: here.y + 1.5 };
    walker(c.id).poseAt = 0; // as if just come in: a place to come in at, not a walk across the village
    c.room.send(VILLAGE_C2S.POSE, { ...beside, yaw: 0, speed: 0, activity: "stand" });
    await waitFor(() => Math.hypot(bodies(c.room).get(c.id)!.x - beside.x, bodies(c.room).get(c.id)!.y - beside.y) < 0.01, "Can stands by it");
    c.room.send(VILLAGE_C2S.TALK, { to: a.id, text: "Are you coming to the well?" });
    let facing = false;
    const look = setInterval(() => {
      const s = bodies(c.room).get(a.id)!, me = bodies(c.room).get(c.id)!, d = yawToward(s, me) - s.yaw;
      if (s.speed === 0 && (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.05 || s.activity === "sit" || s.activity === "work")) facing = true;
    }, 25);
    await waitFor(() => told.length === 1, "it answers", 30_000);
    clearInterval(look);
    assert.equal(told[0]!.text, "I think so, yes.");
    assert.ok(facing, "standing turned to whoever spoke");
    assert.equal(spoke, 1);
    assert.equal(walker(a.id).echo!.log.filter((e) => e.kind === "talk").length, 1, "and it is kept for its person to read");
    console.log("✓ spoken to, it stops, turns to them and answers");

    // whoever watches it, and that may only be its person, hears the story so far: where, and with whom, and not what it saw when it chose
    const eye = await come("KEEPS", "subject-ada", { watch: true });
    const sees = new Promise<WatchMsg>((ok) => void eye.room.onMessage(VILLAGE_S2C.WATCH, ok));
    eye.room.send(VILLAGE_C2S.WHO);
    const soFar = (await sees).recap!;
    assert.ok(soFar.metres > 10 && soFar.lines.some((l) => l.what === "with" && l.spoke === "both"), "whom it spoke with, while it is still out");
    assert.ok(!soFar.sealed && soFar.lines.every((l) => l.m === undefined && l.chose === undefined), "and none of the moments");
    await eye.room.leave(true);

    // ── 5. given back, and the copy is gone ──
    const last = bodies(c.room).get(a.id)!;
    const a2 = await come("KEEPS", "subject-ada");
    assert.equal(a2.id, a.id, "the same body");
    const at = a2.got.you!.at!;
    assert.ok(Math.hypot(at.x - last.x, at.y - last.y) < 2.5 && g.walkable(at.x, flip(at.y)), "where it got to");
    const { log, recap } = a2.got.you!.away!, lines = recap!.lines, canIs = lines.find((l) => l.what === "with" && l.spoke === "both");
    assert.ok(log.length >= 1 && recap!.metres > 10, "and what it did is told");
    assert.ok(canIs && /^\S+ \S+$/.test(canIs.who!), `whom it spoke with, by the name they go by here (${canIs?.who})`);
    assert.ok(lines.some((l) => l.what === "did" && l.e?.said === "I think so, yes."), "and what it said for them");
    const moments = lines.flatMap((l) => (l.m ? [l.m] : []));
    assert.ok(moments.length >= 1 && moments.every((m) => readMoment(m)), "with the moments its choices were made at");
    // the record of it, as the web app is sent it: the same lines, and the moments closed
    await waitFor(() => reports.some((r) => r.sub === "subject-ada"), "the report");
    const record = reports.find((r) => r.sub === "subject-ada")!, bytes = JSON.stringify(record);
    assert.deepEqual(record.recap!.lines, lines.map(({ m: _m, chose: _c, ...l }) => l));
    assert.ok(moments.every((m) => !bytes.includes(m)) && !bytes.includes(key), "whoever keeps it cannot read them");
    assert.deepEqual(await open(record.recap!, key), lines.flatMap((l, i) => (l.m ? [[i, l.m, l.chose]] : [])), "and their own browser can");
    await assert.rejects(open(record.recap!, Buffer.alloc(32, 1).toString("base64")), "and no other");
    const others = c.got.all.join("") + o.got.all.join("");
    assert.ok(!others.includes("recap") && moments.every((m) => !others.includes(m)), "nobody else is sent any of it");
    assert.ok(moments.every((m) => logged.every((l) => !l.includes(m))), "and no log has any of it");
    console.log(`✓ given back, it is told in ${lines.length} lines (${(JSON.stringify(recap).length / 1024).toFixed(0)} KB, ${moments.length} with their moment), to its person alone; the record has them closed (${(bytes.length / 1024).toFixed(0)} KB)`);
    const gone = (l: ArrayLike<number>[]) => l.every((p) => Array.from(p).every((v) => v === 0));
    assert.ok(walker(a.id).mind === null && walker(a.id).echo === null && gone(played), "nothing of the copy is left");
    assert.equal((room as any).home, null, "nor of the village it played in");
    pageO.stop();

    /** Somebody comes in, hands in a copy, and something happens: what they were played by must be wiped. */
    const wiped = async (what: string, code: string, then: (c: Awaited<ReturnType<typeof come>>, w: Walker) => Promise<void>) => {
      const s = `subject-${code.toLowerCase()}`, e = await come(code, s), r = roomOf(e.room), at = r.state.walkers.get(e.id) as Walker;
      e.room.send(VILLAGE_C2S.POSE, { x: last.x, y: last.y, yaw: 0, speed: 0, activity: "stand" });
      await waitFor(() => at.here, "in the village");
      assert.deepEqual(await hand(e, { token: brief(s, stays), copy: stays.text }), { how: "plays" });
      const theirs = numbers(at);
      assert.ok(!gone(theirs));
      await then(e, at);
      assert.ok(gone(theirs), `the copy is gone ${what}`);
    };
    await wiped("after a no", "TAKEN", async (e, at) => {
      e.room.send(VILLAGE_C2S.BRIEF, { token: null });
      await waitFor(() => at.mind === null, "a no");
      await e.room.leave(true);
    });
    await wiped("when the body goes with nobody to keep it", "WATER", async (e, at) => {
      await sleep(60);
      e.room.send(VILLAGE_C2S.POSE, { x: at.x, y: at.y, yaw: 0, speed: 1, activity: "row" });
      await waitFor(() => at.activity === "row", "on the water");
      await e.room.leave(true);
      await waitFor(() => at.mind === null, "the body goes");
    });
    process.env.ECHO_STANDIN_MAX_S = "1.5";
    await wiped("when its time is up", "TENSE", async (e, at) => {
      await e.room.leave(true);
      await waitFor(() => !!at.echo?.play, "kept");
      await waitFor(() => at.echo === null, "over", 4000);
    });
    delete process.env.ECHO_STANDIN_MAX_S;
    await wiped("after a no from outside", "CAGED", async (e, at) => {
      await e.room.leave(true);
      await waitFor(() => !!at.echo?.play, "kept");
      const seeing = await come("CAGED", "subject-caged", { watch: true });
      seeing.room.send(VILLAGE_C2S.BRIEF, { token: null });
      await waitFor(() => at.echo === null, "let go");
      await seeing.room.leave(true).catch(() => {});
    });
    await wiped("with the room", "CRASH", async (e, at) => {
      await e.room.leave(true);
      await waitFor(() => !!at.echo?.play, "kept");
      await roomOf(e.room).onBeforeShutdown();
      await waitFor(() => at.mind === null, "the room goes");
    });
    assert.equal(queryObjects(Copy, { format: "count" }), TESTS, "not one copy of anybody is left in the process");
    clean("any line of any log", logged.join("\n"));
    clean("what is sent to the web app", JSON.stringify(reports));
    console.log("✓ given back where it got to; and the copy is gone then, when the time is up, after a no from inside and from outside, when the body goes and with the room; no log has any of it");

    // ── 6. one body each ──
    const e = await come("READY", "subject-ece");
    const pageE = new Page(e.room, 9).start();
    await sleep(900);
    pageE.stop();
    const er = roomOf(e.room), ew = er.state.walkers.get(e.id) as Walker, stood = { x: ew.x, y: ew.y };
    /** As a tab that is closed: the socket goes, and nothing is said. */
    const drop = (r: Room) => (r.connection as any).transport.ws.close();
    drop(e.room);
    await waitFor(() => er.clients.length === 0, "the connection drops");
    const e2 = await come("READY", "subject-ece");
    assert.equal(e2.id, e.id, "a page loaded again has its own body back");
    assert.equal(er.state.walkers.size, 1, "one body, not two");
    assert.ok(Math.hypot(e2.got.you!.at!.x - stood.x, e2.got.you!.at!.y - stood.y) < 1e-3 && e2.got.you!.away === undefined, "where it stood, with nothing to tell");
    await hand(e2, { token: brief("subject-ece", stays), copy: stays.text });
    drop(e2.room);
    const dropped = performance.now();
    await waitFor(() => !!ew.echo, "its echo has it", 12_000);
    const after = (performance.now() - dropped) / 1000;
    assert.ok(after > 1.8 && after < 9.6, `${after}`);
    console.log(`✓ one body each: a page loaded again takes its own back; a connection gone for good leaves it to the echo, this time after ${after.toFixed(1)} s`);
    // with somebody else there, taken back and left again at once: the room goes all the same when the server does. In a room of
    // its own: one that still waits for a connection that dropped goes by itself
    const stranger = await come("DEPTH", "subject-can"), dr = roomOf(stranger.room);
    let letGo = false;
    stranger.room.onLeave(() => void (letGo = true));
    for (let i = 0; i < 2; i++) {
      const n = await come("DEPTH", "subject-naz"), nw = dr.state.walkers.get(n.id) as Walker;
      if (!i) n.room.send(VILLAGE_C2S.POSE, { x: last.x, y: last.y, yaw: 0, speed: 0, activity: "stand" });
      await waitFor(() => nw.here, "in the village");
      await hand(n, { token: brief("subject-naz", stays), copy: stays.text });
      await n.room.leave(true);
      await waitFor(() => !!nw.echo, "its echo has it");
    }
    assert.equal(await Promise.race([dr.onBeforeShutdown().then(() => "gone"), sleep(5000).then(() => "still there")]), "gone");
    await waitFor(() => letGo, "and whoever was in it is let go");
    console.log("✓ a body taken back and left again within a second does not keep its room, and so the server, from going");

    // ── 7. a few at once ──
    const who = "subject-deniz", held = queryObjects(Copy, { format: "count" });
    const leaves = async (code: string) => {
      const d = await come(code, who), w = roomOf(d.room).state.walkers.get(d.id) as Walker, eye = await come(code, "subject-can"), wire = watchWire(eye.room);
      const page = new Page(d.room, 9).start();
      await waitFor(() => w.trail.crumbs.length >= 2 * STAND_IN.minCrumbs, "they have walked a little", 60_000);
      page.stop();
      const how = await hand(d, { token: brief(who, stays), copy: stays.text }), theirs = numbers(w);
      await d.room.leave(true);
      await waitFor(() => !!w.echo, "its echo has it");
      return { w, how, theirs, eye, wire, room: roomOf(eye.room), from: performance.now() };
    };
    const one = await leaves("SPARE"), two = await leaves("SHADE"), third = await leaves("DANCE"), three = [one, two, third];
    const since = (l: typeof one) => l.wire.of(l.w.id).filter((q) => q.at > l.from);
    assert.deepEqual(three.map((l) => l.how), [{ how: "plays" }, { how: "plays" }, { how: "walks", why: "rooms" }], "their own page is told");
    assert.deepEqual(three.map((l) => !!l.w.echo!.play), [true, true, false], "played in two rooms, walked in the third");
    assert.ok(third.w.mind === null && gone(third.theirs) && !gone(one.theirs), "whose copy is gone at once");
    assert.ok(logged.some((l) => l.includes("plays in 2 rooms already")) && !logged.some((l) => l.includes(who)), "the log says so, and not whose it is");
    // what is played may stand for a while, as its person would: one of the two, and the one that is walked, are seen to go about
    await waitFor(() => since(third).length > 25 && Math.max(since(one).length, since(two).length) > 25, "they go about", 60_000);
    for (const l of three) {
      const sent = JSON.stringify((l.eye.room.state as any).toJSON()) + l.eye.got.all.join("");
      assert.ok(since(l).every((q) => q.fields.every((f) => MOVES.includes(f)) && kinds(q.now) === kinds(all[0]!)), "to anybody else the three are alike");
      for (const s of [who, "plays", "walks", "rooms"]) assert.ok(!sent.includes(s), `nothing sent to anybody else says "${s}"`);
    }
    const watching = await come("DANCE", who, { watch: true });
    assert.deepEqual(await hand(watching, { token: brief(who, stays), copy: stays.text }), { how: "walks", why: "none" });
    assert.equal(third.w.mind, null, "a copy that comes for a body that is walked already is not kept");
    await watching.room.leave(true);
    // one of them is given back, and there is room for the next
    const back = await come("SPARE", who);
    assert.ok(one.w.echo === null && gone(one.theirs));
    await back.room.leave(true);
    const again = await come("DANCE", who);
    assert.ok(again.got.you!.away, "given back as well");
    assert.deepEqual(await hand(again, { token: brief(who, stays), copy: stays.text }), { how: "plays" });
    await again.room.leave(true);
    await waitFor(() => !!third.w.echo?.play, "and played now");
    for (const l of three) await l.room.onBeforeShutdown();
    await waitFor(() => three.every((l) => l.w.mind === null), "the rooms go");
    assert.equal(queryObjects(Copy, { format: "count" }), held, "no copy of theirs is left");
    console.log("✓ a few at once: left in three rooms, a body is played in two and walked in the third, which nobody else can tell; with one given back the next is played");
  } finally {
    await Promise.race([gameServer.gracefullyShutdown(false).catch(() => {}), sleep(1500)]);
    http.close();
    web.close();
  }
  console.log("a copy handed to the room: all good");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
