/**
 * A night's room (DECISIONS C131), headless: the real entry point as its own process, as a host runs it; real
 * `colyseus.js` clients; and a stand-in for the web app that checks every signature and keeps what it is sent.
 *
 *   1. THE DOOR — no ticket, a forged one, one signed with another key, one past its time, one for another
 *      night, one before the door opens, one for a guest taken out, or coming in to watch: refused.
 *   2. NOTHING OF ANYONE ON THE WIRE — the synced state holds handles, looks and poses: no subject, no ticket,
 *      no key, no contact, no night.
 *   3. NO ECHO — a guest who hands in a brief and leaves leaves no body, on purpose or dropped.
 *   4. ONE BODY A GUEST — coming in again from somewhere else takes the same body, told where it stands; the
 *      other connection is told and let go; the number of people never grows; an older ticket cannot take it back.
 *   5. STOPPING SEEING SOMEONE (the room's part) — neither is sent the other's body, lines or offers; a third
 *      sees both; the web app has it at once. Not the host, and not the host anyone.
 *   6. WHO MET WHOM — a line with T, or time close; the host is not counted.
 *   7. THE WALK, ONLY FOR A YES (the room's part) — stretches of walk reach the web app only for guests who
 *      said yes; a line in one is when, to whom and how many letters, never the line.
 *   8. THE CLOCK IS THE ROOM'S — "five minutes left"; the end for everyone at once; nobody in after.
 *   9. THE HOST — a tell reaches the host's page and the web app as numbers; a guest taken out is let go and
 *      kept out; a night put off lets everyone go.
 *  10. A RESTART — the server goes mid-night and comes up: guests come back to the same body, and whom they
 *      met stays.
 *
 * Run:  npm run test:night -w @echo/realtime   (cwd=apps/realtime so tsx honours the decorators)
 */
import "./env.js";
import { spawn } from "node:child_process";
import { createServer, type AddressInfo } from "node:net";
import { createServer as createHttp, type IncomingMessage } from "node:http";
import { strict as assert } from "node:assert";
import { Client, type Room } from "colyseus.js";
import { ITEMS } from "@echo/planet";
import {
  NIGHT_C2S,
  NIGHT_ROOM,
  NIGHT_S2C,
  ROOM_VILLAGES,
  VILLAGE_C2S,
  VILLAGE_S2C,
  pairKey,
  readSamples,
  type NightPair,
  type NightRoomAnswer,
  type NightSync,
  type NightTicket,
  type NightTrackPart,
  type StandInBrief,
} from "@echo/shared";
import { identitySecretsFor, signIdentity } from "@echo/shared/identity";
import { signBrief, signNight, verifyNightRoom } from "@echo/shared/standin";
import { MOMENT_KINDS, verbsOf } from "@echo/planet";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
function waitFor(pred: () => boolean, label: string, timeoutMs = 8000): Promise<void> {
  return new Promise((res, rej) => {
    const t0 = Date.now();
    (function loop() {
      if (pred()) return res();
      if (Date.now() - t0 > timeoutMs) return rej(new Error(`timeout waiting for ${label}`));
      setTimeout(loop, 20);
    })();
  });
}
const freePort = () =>
  new Promise<number>((res) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as AddressInfo).port;
      s.close(() => res(port));
    });
  });

const CELL = ROOM_VILLAGES[0]!;
const secrets = identitySecretsFor({
  secret: process.env.ECHO_IDENTITY_SECRET,
  previous: process.env.ECHO_IDENTITY_SECRET_OLD,
  vercelEnv: process.env.VERCEL_ENV,
  nodeEnv: process.env.NODE_ENV,
});
const secret = secrets[0]!;
const MIN = 60_000;

/** The real entry point, as its own process, on `port`; the web app it tells is `webUrl`. */
function serve(port: number, webUrl: string) {
  const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", ECHO_WEB_URL: webUrl, ECHO_NIGHT_SYNC_MS: "300" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let out = "";
  child.stdout.on("data", (c) => (out += c));
  child.stderr.on("data", (c) => (out += c));
  const exited = new Promise<number | null>((res) => child.on("exit", (code) => res(code)));
  const ready = waitFor(() => out.includes("listening on"), "the server to listen", 30000);
  return { child, ready, exited, log: () => out };
}

/** A night as the web app keeps it, and what the room has told it. */
interface Kept {
  hours: { start: number; end: number; reveal: number };
  pairs: Map<string, NightPair>;
  seen: Map<number, { n: number; in: number; out: number | null }>;
  blocks: Set<string>;
  removed: Set<number>;
  syncs: NightSync[];
  tracks: NightTrackPart[];
  tells: { from: number; about: number }[];
}

interface Night {
  id: string;
  code: string;
  start: number;
  end: number;
}

type Got = { type: string | number; msg: any };

async function main() {
  // ── the web app, as the room meets it ──
  const nights = new Map<string, Kept>();
  let unsigned = 0;
  const web = createHttp((req: IncomingMessage, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (req.method !== "POST" || req.url !== "/api/night/room" || !verifyNightRoom(body, req.headers["x-echo-room"] as string | undefined, secrets)) {
        unsigned++;
        res.writeHead(401).end();
        return;
      }
      const m = JSON.parse(body) as NightSync | NightTrackPart;
      const k = nights.get(m.night);
      if (!k) {
        res.writeHead(404).end();
        return;
      }
      if (m.kind === "track") k.tracks.push(m);
      else {
        k.syncs.push(m);
        for (const p of m.pairs ?? []) {
          const was = k.pairs.get(pairKey(p.a, p.b));
          const firsts = [was?.first, p.first].filter((x): x is number => typeof x === "number");
          k.pairs.set(pairKey(p.a, p.b), { a: p.a, b: p.b, first: firsts.length ? Math.min(...firsts) : null, s: Math.max(was?.s ?? 0, p.s), talked: !!was?.talked || p.talked });
        }
        for (const s of m.seen ?? []) k.seen.set(s.n, { n: s.n, in: Math.min(k.seen.get(s.n)?.in ?? s.in, s.in), out: s.out });
        for (const [a, b] of m.blocks ?? []) k.blocks.add(`${a}>${b}`);
        for (const t of m.tells ?? []) k.tells.push({ from: t.from, about: t.about });
      }
      const answer: NightRoomAnswer = {
        ...k.hours,
        removed: [...k.removed],
        blocks: [...k.blocks].map((x) => x.split(">").map(Number) as [number, number]),
        ...(m.kind === "hello" ? { pairs: [...k.pairs.values()], seen: [...k.seen.values()] } : {}),
      };
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(answer));
    });
  });
  await new Promise<void>((r) => web.listen(0, "127.0.0.1", () => r()));
  const webUrl = `http://127.0.0.1:${(web.address() as AddressInfo).port}`;

  const now = Date.now();
  const make = (id: string, code: string, start: number, end: number): Night => {
    nights.set(id, { hours: { start, end, reveal: end + 12 * 60 * MIN }, pairs: new Map(), seen: new Map(), blocks: new Set(), removed: new Set(), syncs: [], tracks: [], tells: [] });
    return { id, code, start, end };
  };
  const A = make("night-a-7f3c91", "NGHTA", now - MIN, now + 30 * MIN);
  const ticket = (night: Night, n: number, over: Partial<NightTicket> = {}) =>
    signNight({ night: night.id, n, code: night.code, cell: CELL, start: night.start, end: night.end, exp: night.end, track: false, iat: Date.now(), ...over }, secret);

  const port = await freePort();
  const url = `ws://127.0.0.1:${port}`;
  const got = new Map<Room, Got[]>();
  const left = new Map<Room, number>();
  const enter = async (code: string, options: Record<string, unknown>): Promise<Room> => {
    const r = await new Client(url).joinOrCreate(NIGHT_ROOM, { cell: CELL, code, ...options });
    const list: Got[] = [];
    got.set(r, list);
    r.onMessage("*", (type, msg) => list.push({ type, msg }));
    r.onLeave((code_) => left.set(r, code_));
    return r;
  };
  const guest = (night: Night, n: number, over: Partial<NightTicket> = {}, extra: Record<string, unknown> = {}) => enter(night.code, { ticket: ticket(night, n, over), ...extra });
  const bodies = (r: Room): Map<string, any> => {
    const out = new Map<string, any>();
    (r.state as any)?.walkers?.forEach((w: any, id: string) => out.set(id, w.toJSON()));
    return out;
  };
  const pose = (r: Room, x: number, y: number) => r.send(VILLAGE_C2S.POSE, { x, y, yaw: 0, speed: 0, activity: "stand" });
  const heard = (r: Room, type: string) => (got.get(r) ?? []).filter((g) => g.type === type);

  let server = serve(port, webUrl);
  let second: ReturnType<typeof serve> | null = null;
  try {
    await server.ready;

    // ── 1. the door ──
    await assert.rejects(enter(A.code, {}), /night_refused/, "no ticket makes no room");
    const good = ticket(A, 1);
    const [v, payload, sig] = good.split(".");
    const forged = JSON.parse(Buffer.from(payload!, "base64url").toString("utf8")) as NightTicket;
    const forgedTicket = `${v}.${Buffer.from(JSON.stringify({ ...forged, n: 2 })).toString("base64url")}.${sig}`;
    await assert.rejects(enter(A.code, { ticket: forgedTicket }), /night_refused/, "a ticket written over is refused");
    await assert.rejects(enter(A.code, { ticket: signNight({ ...forged }, "another-key-entirely") }), /night_refused/, "one signed with another key is refused");
    await assert.rejects(guest(A, 1, { exp: Date.now() - 1 }), /night_refused/, "one past its time is refused");
    await assert.rejects(enter(A.code, { ticket: ticket(A, 1), code: "NGHTB" }), /night_refused/, "one for another code is refused");

    const g1 = await guest(A, 1, { track: true }, { userId: "subject-guest-one", token: signIdentity("subject-guest-one", secret, Math.floor(Date.now() / 1000)) });
    pose(g1, 0, 0);
    await assert.rejects(guest({ ...A, id: "night-other-1" }, 2), /night_other/, "a ticket for another night opens nothing in this one");
    await assert.rejects(guest(A, 2, {}, { watch: true }), /night_no_watch/, "there is nobody's echo to watch");
    const C = make("night-c-later", "NGHTC", now + 20 * MIN, now + 60 * MIN);
    await assert.rejects(guest(C, 1), /night_not_yet/, "before the door opens, nobody comes in");
    nights.get(A.id)!.removed.add(9);
    await sleep(900);
    await assert.rejects(guest(A, 9), /night_removed/, "a guest the host took out stays out");
    console.log("✓ the door: no ticket, a forged one, another key, past its time, another code, another night, before the door, watching, taken out: all refused");

    // ── 2. nothing of anyone on the wire ──
    const g2 = await guest(A, 2);
    pose(g2, 3, 0);
    await waitFor(() => bodies(g1).get("g2")?.here === true && bodies(g2).get("g1")?.here === true, "g1 and g2 see each other");
    const clock = heard(g2, NIGHT_S2C.CLOCK)[0]?.msg;
    assert.ok(clock && clock.start === A.start && clock.end === A.end && Math.abs(clock.now - Date.now()) < 5000, "the room's clock comes on coming in");
    const wire = JSON.stringify((g2.state as any).toJSON());
    for (const s of ["subject-guest-one", A.id, "night:", good, "refId", "brief", "contact", "key", "ticket"]) assert.ok(!wire.includes(s), `"${s}" is not on the wire`);
    assert.deepEqual([...bodies(g2).keys()].sort(), ["g1", "g2"], "a body is a guest's number");
    console.log("✓ nothing of anyone on the wire: handles, looks and poses only");

    // ── 3. no echo ──
    const briefFor = (sub: string): StandInBrief => {
      const calls: StandInBrief["calls"] = {};
      for (const k of MOMENT_KINDS) calls[k] = { call: verbsOf(k)[0]?.id ?? "on", p: 0.8, may: "act" };
      return { sub, exp: Date.now() + 3_600_000, calls };
    };
    const g4 = await guest(A, 4);
    pose(g4, 50, 0);
    const g5 = await guest(A, 5);
    pose(g5, 60, 0);
    await waitFor(() => bodies(g1).get("g4")?.here === true && bodies(g1).get("g5")?.here === true, "g4 and g5 in");
    for (const [r, n] of [[g4, 4], [g5, 5]] as const) {
      for (let i = 0; i < 12; i++) {
        r.send(VILLAGE_C2S.POSE, { x: 50 + n * 2 + i * 0.3, y: 0, yaw: 0, speed: 3, activity: "walk" });
        await sleep(60);
      }
      r.send(VILLAGE_C2S.BRIEF, { token: signBrief(briefFor(`night:${A.id}:${n}`), secret) });
    }
    await sleep(200);
    await g4.leave(true);
    await waitFor(() => !bodies(g1).has("g4"), "a guest who leaves on purpose takes their body");
    const droppedAt = Date.now();
    await g5.leave(false); // dropped, not left: the room waits for them, then lets the body go
    console.log("✓ no echo: a guest who hands in a brief and leaves takes their body with them");

    // ── 4. one body a guest ──
    const t0 = Date.now();
    const g3a = await guest(A, 3, { iat: t0 });
    pose(g3a, 20, 0);
    await waitFor(() => bodies(g1).get("g3")?.here === true, "g3 in");
    const look3 = bodies(g1).get("g3").lookSeed;
    let most = 0;
    const count = () => (most = Math.max(most, bodies(g1).size));
    g1.onStateChange(count);
    const before = bodies(g1).size;
    const g3b = await guest(A, 3, { iat: t0 + 1000 });
    g3b.send(VILLAGE_C2S.WHO);
    await waitFor(() => heard(g3a, NIGHT_S2C.REPLACED).length === 1, "the other connection is told");
    await waitFor(() => left.get(g3a) !== undefined, "and let go");
    await waitFor(() => heard(g3b, VILLAGE_S2C.YOU).length > 0, "the new one told which body");
    const you = heard(g3b, VILLAGE_S2C.YOU)[0]!.msg;
    assert.equal(you.id, "g3");
    assert.ok(you.at && Math.abs(you.at.x - 20) < 0.01, "and where it stands");
    await sleep(400);
    count();
    assert.equal(bodies(g1).size, before, "the same number of people");
    assert.equal(most, before, "at no moment one more");
    assert.equal(bodies(g1).get("g3").lookSeed, look3, "the same body");
    await assert.rejects(guest(A, 3, { iat: t0 }), /night_replaced/, "the older ticket cannot take it back");
    await sleep(300);
    assert.ok(!left.has(g3b), "and the newer connection stays");
    console.log("✓ one body a guest: taken over, the other told and let go, never one more person, the older ticket refused");

    // ── 5. stopping seeing someone ──
    const g6 = await guest(A, 6);
    const g7 = await guest(A, 7);
    pose(g6, 0, 6);
    pose(g7, 2, 6);
    await waitFor(() => bodies(g6).get("g7")?.here === true && bodies(g7).get("g6")?.here === true, "g6 and g7 see each other");
    const toG7Before = (got.get(g7) ?? []).length;
    g6.send(NIGHT_C2S.BLOCK, { who: "g7" });
    await waitFor(() => !bodies(g6).has("g7") && !bodies(g7).has("g6"), "neither sees the other's body");
    assert.ok(bodies(g1).has("g6") && bodies(g1).has("g7"), "a third sees both");
    await waitFor(() => nights.get(A.id)!.blocks.has("6>7"), "the web app has it at once", 3000);
    await sleep(200);
    g7.send(VILLAGE_C2S.SAY, { text: "hello everyone" });
    g7.send(VILLAGE_C2S.TALK, { to: "g6", text: "hello you" });
    const item = Object.keys(ITEMS)[0]!;
    g7.send(VILLAGE_C2S.OFFER, { to: "g6", kind: "give", item });
    await sleep(800);
    g6.send(VILLAGE_C2S.SAY, { text: "anyone here" });
    g6.send(VILLAGE_C2S.TALK, { to: "g7", text: "and you" });
    await waitFor(() => heard(g1, VILLAGE_S2C.SAID).length >= 2, "the third hears both", 3000);
    await sleep(800);
    assert.ok(!(got.get(g6) ?? []).some((g) => g.msg?.from === "g7"), "nothing of g7's reaches g6");
    assert.ok(!(got.get(g7) ?? []).some((g) => g.msg?.from === "g6"), "nothing of g6's reaches g7");
    const toG7 = (got.get(g7) ?? []).slice(toG7Before).map((g) => String(g.type));
    assert.ok(toG7.every((t) => t === VILLAGE_S2C.SAID), `g7 is told nothing of it (${toG7.join(",")})`);
    // Not the host, and not the host anyone.
    const host = await guest(A, 0);
    pose(host, 1, 1);
    await waitFor(() => bodies(g1).get("g0")?.here === true, "the host is in");
    g1.send(NIGHT_C2S.BLOCK, { who: "g0" });
    host.send(NIGHT_C2S.BLOCK, { who: "g1" });
    await sleep(800);
    assert.ok(bodies(g1).has("g0") && bodies(host).has("g1"), "nobody stops seeing the host, nor the host anyone");
    assert.ok(!nights.get(A.id)!.blocks.has("1>0") && !nights.get(A.id)!.blocks.has("0>1"));
    console.log("✓ stopping seeing someone: no body, no line, no offer either way; a third sees both; the web app has it; never the host");

    // ── 6. who met whom ──
    g1.send(VILLAGE_C2S.TALK, { to: "g2", text: "nice to meet you" });
    await waitFor(() => (got.get(g2) ?? []).some((g) => g.msg?.from === "g1" && g.msg?.text === "nice to meet you"), "g2 is told");
    await waitFor(() => nights.get(A.id)!.pairs.get("1:2")?.talked === true, "the web app has that they talked", 3000);
    await waitFor(() => (nights.get(A.id)!.pairs.get("1:2")?.s ?? 0) > 1, "and the time they stood close", 5000);
    assert.ok(![...nights.get(A.id)!.pairs.keys()].some((k) => k.startsWith("0:")), "the host is not counted");
    assert.ok(!nights.get(A.id)!.pairs.get("1:3"), "nor two who were never close");
    console.log("✓ who met whom: a line with T, time close; the host not counted");

    // ── 9. the host ──
    g1.send(NIGHT_C2S.TELL, { about: "g2" });
    g1.send(NIGHT_C2S.TELL, { about: "g2" });
    await waitFor(() => heard(host, NIGHT_S2C.TOLD).length >= 1, "the host's page is told");
    const told = heard(host, NIGHT_S2C.TOLD)[0]!.msg;
    assert.deepEqual(Object.keys(told).sort(), ["about", "at", "from"], "numbers only");
    assert.equal(told.from, 1);
    assert.equal(told.about, 2);
    await waitFor(() => nights.get(A.id)!.tells.length >= 1, "the web app is told", 3000);
    await sleep(700);
    assert.equal(nights.get(A.id)!.tells.length, 1, "one a minute about the same guest");
    assert.ok(!(got.get(g2) ?? []).some((g) => g.type === NIGHT_S2C.TOLD), "the one it is about is told nothing");
    const g8 = await guest(A, 8);
    pose(g8, -20, 0);
    await waitFor(() => bodies(g1).get("g8")?.here === true, "g8 in");
    nights.get(A.id)!.removed.add(8);
    await waitFor(() => heard(g8, NIGHT_S2C.END).some((g) => g.msg?.reason === "removed"), "a guest taken out is told");
    await waitFor(() => left.has(g8) && !bodies(g1).has("g8"), "and let go");
    await assert.rejects(guest(A, 8), /night_removed/, "and kept out");
    const F = make("night-f-put-off", "NGHTF", Date.now() - 10_000, Date.now() + 30 * MIN);
    const f1 = await guest(F, 1);
    nights.get(F.id)!.hours = { start: Date.now() + 120 * MIN, end: Date.now() + 160 * MIN, reveal: Date.now() + 900 * MIN };
    await waitFor(() => heard(f1, NIGHT_S2C.END).some((g) => g.msg?.reason === "postponed"), "a night put off lets everyone go");
    await waitFor(() => left.has(f1), "let go");
    console.log("✓ the host: a tell as numbers, to the host's page and the web app; a guest taken out let go and kept out; a night put off ends");

    // ── 8. the clock is the room's ──
    const D = make("night-d-warn", "NGHTD", Date.now() - 10_000, Date.now() + 5 * MIN + 2500);
    const d1 = await guest(D, 1);
    await waitFor(() => heard(d1, NIGHT_S2C.WARN).length === 1, "five minutes left", 6000);
    await d1.leave(true);
    const E = make("night-e-ends", "NGHTE", Date.now() - 10_000, Date.now() + 3500);
    const e1 = await guest(E, 1);
    const e2 = await guest(E, 2);
    pose(e1, 0, 0);
    pose(e2, 1, 0);
    await waitFor(() => heard(e1, NIGHT_S2C.END).length === 1 && heard(e2, NIGHT_S2C.END).length === 1, "the end, for everyone", 8000);
    assert.equal(heard(e1, NIGHT_S2C.END)[0]!.msg.reason, "over");
    await waitFor(() => left.has(e1) && left.has(e2), "everyone let go at once");
    await waitFor(() => nights.get(E.id)!.syncs.some((s) => s.kind === "end"), "what the room knew goes to the web app as it closes");
    const end = nights.get(E.id)!.syncs.find((s) => s.kind === "end")!;
    assert.deepEqual([...(end.stayed ?? [])].sort(), [1, 2], "with who stayed to the end");
    await assert.rejects(guest(E, 3), /night_refused/, "nobody in after the end");
    await assert.rejects(guest(E, 3, { exp: Date.now() + MIN }), /night_refused/, "not even with a ticket that says it is still good");
    console.log("✓ the clock is the room's: five minutes left, then the end for everyone at once; nobody in after");

    // ── 3b. the dropped guest's body went, as a person's does ──
    await waitFor(() => !bodies(g1).has("g5"), "a dropped guest's body goes when the wait is over", 30_000);
    assert.ok(Date.now() - droppedAt >= 15_000, "after the room waited for them");
    console.log("✓ no echo: a dropped guest's body goes too, once the room has waited for them");

    // ── 10. a restart ──
    const kept = nights.get(A.id)!;
    const lookOf = { g1: bodies(g2).get("g1").lookSeed, g2: bodies(g1).get("g2").lookSeed };
    const firstIn1 = kept.seen.get(1)!.in;
    const met = { ...kept.pairs.get("1:2")! };
    assert.equal(met.talked, true);
    const syncsBefore = kept.syncs.length;
    server.child.kill("SIGTERM");
    const code = await Promise.race([server.exited, sleep(20000).then(() => "hung" as const)]);
    assert.equal(code, 0, `the server goes cleanly\n${server.log()}`);
    assert.ok(kept.syncs.slice(syncsBefore).some((s) => s.kind === "shutdown"), "telling the web app what it knew as it went");
    await waitFor(() => left.has(g1) && left.has(g2), "the guests are let go");

    // 7. the walk, only for a yes: what the room sent before it went.
    const ns = new Set(kept.tracks.map((t) => t.n));
    assert.deepEqual([...ns], [1], `only the guest who said yes has a walk kept (got ${[...ns].join(",")})`);
    const samples = kept.tracks.flatMap((t) => readSamples(new Uint8Array(Buffer.from(t.bytes, "base64"))));
    const poses = samples.filter((s) => s.kind === "pose");
    assert.ok(poses.length > 20 && poses.every((p) => p.kind === "pose" && Math.abs(p.x) < 0.01 && Math.abs(p.y) < 0.01), "where g1 stood");
    // Ten a second by the clock, and not at every step of the room (a hundred a second): sixteen bytes each, so a night stays under 5 MB.
    const gaps = poses.slice(1).map((p, i) => p.t - poses[i]!.t).sort((a, b) => a - b);
    const median = gaps[Math.floor(gaps.length / 2)]!;
    assert.ok(median >= 90 && median <= 110, `ten times a second (the middle gap is ${median} ms)`);
    const said = samples.filter((s) => s.kind === "said");
    assert.ok(said.some((s) => s.kind === "said" && s.other === 2 && s.letters === "nice to meet you".length), "a line: to whom, how many letters");
    const raw = Buffer.concat(kept.tracks.map((t) => Buffer.from(t.bytes, "base64")));
    for (const line of ["nice to meet you", "hello everyone", "anyone here"]) assert.ok(!raw.includes(Buffer.from(line)), `"${line}" is written nowhere`);
    console.log("✓ the walk, only for a yes: one guest's of the ten, and of a line only to whom and how long");

    second = serve(port, webUrl);
    await second.ready;
    server = second;
    const back1 = await guest(A, 1, { track: true });
    const back2 = await guest(A, 2);
    pose(back1, 0, 0);
    pose(back2, 3, 0);
    await waitFor(() => bodies(back1).get("g2")?.here === true && bodies(back2).get("g1")?.here === true, "the two are back");
    assert.equal(bodies(back2).get("g1").lookSeed, lookOf.g1, "the same body");
    assert.equal(bodies(back1).get("g2").lookSeed, lookOf.g2, "the same body");
    const after = kept.syncs.length;
    await waitFor(() => kept.syncs.slice(after).some((s) => s.kind === "sync"), "the new room tells the web app", 3000);
    const next = kept.syncs.slice(after).find((s) => s.kind === "sync")!;
    const p12 = next.pairs?.find((p) => p.a === 1 && p.b === 2);
    assert.ok(p12 && p12.talked && p12.s >= met.s - 0.05, `whom they met stays (${JSON.stringify(p12)})`);
    assert.equal(next.seen?.find((s) => s.n === 1)?.in, firstIn1, "and when they first came in");
    assert.ok(next.blocks?.some(([a, b]) => a === 6 && b === 7), "and who stopped seeing whom");
    console.log("✓ a restart: the guests come back to the same bodies, and whom they met stays");

    assert.equal(unsigned, 0, "everything the room sent was signed");
    // Those still in leave; a room already gone has nothing to leave.
    for (const r of [back1, back2]) await Promise.race([r.leave(true).catch(() => {}), sleep(2000)]);
  } finally {
    server.child.kill("SIGTERM");
    await Promise.race([server.exited, sleep(10000)]);
    web.close();
  }
  console.log("night rooms: all good");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
