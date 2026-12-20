/**
 * What somebody could read off the wire with a ruler and a clock (DECISIONS C110, C119), through the real server. One body is moved by
 * a page at sixty frames a second, another by its echo, and somebody else's page only counts. Invented people.
 *
 *   1. IN WHAT ORDER — in a patch that moves both, neither body comes after the other every time.
 *   2. HOW FAR — between two poses a body has come as far as it goes between two frames of a page, however long the patch took.
 *   3. HOW FAST — and however close together its page's poses came, its echo goes no faster than the clock.
 *
 * Run:  npm run test:tells -w @echo/realtime   (cwd=apps/realtime so tsx honours the decorators)
 */
import "./env.js";
import { createServer, type Server as HttpServer } from "node:http";
import { strict as assert } from "node:assert";
import { Server, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, getStateCallbacks, type Room } from "colyseus.js";
import { ROOM_MESSAGE_MAX, VILLAGE_C2S, VILLAGE_ROOM } from "@echo/shared";
import { identitySecretsFor, signIdentity } from "@echo/shared/identity";
import { signBrief } from "@echo/shared/standin";

import { Trail, advanceKept, keepBody, type KeptBody } from "./echoBody.js";
import { VillageRoom } from "./VillageRoom.js";
import type { Walker } from "./villageState.js";
import { CELL, briefAt, learned, sleep, waitFor } from "./helpers.test.mjs";

const secret = identitySecretsFor({ secret: process.env.ECHO_IDENTITY_SECRET, previous: process.env.ECHO_IDENTITY_SECRET_OLD, vercelEnv: process.env.VERCEL_ENV, nodeEnv: process.env.NODE_ENV })[0]!;
const signed = (subject: string) => ({ userId: subject, token: signIdentity(subject, secret, Math.floor(Date.now() / 1000)) });
const FRAME = 1000 / 60, WALK = 1.65;

/** A page at sixty frames a second whose person walks round in a ring: a pose at the first frame after a tenth of a second. */
function walks(room: Room, at: { x: number; y: number }, r = 12): () => void {
  let frame = performance.now(), since = 0, a = 0;
  const t = setInterval(() => {
    while (performance.now() >= frame + FRAME) {
      // a screen's frames come sixty times a second, give or take a little: so a pose is six of them or seven after the last
      const dt = FRAME + (Math.random() - 0.5) * 0.4;
      frame += dt;
      a += ((WALK / r) * dt) / 1000;
      if ((since += dt) < 100) continue;
      since = 0;
      room.send(VILLAGE_C2S.POSE, { x: at.x + r * Math.cos(a), y: at.y + r * Math.sin(a), yaw: Math.PI / 2 + a + Math.PI / 2, speed: WALK, activity: "walk" });
    }
  }, 2);
  return () => clearInterval(t);
}

/** How far an echo that walks its person's own ring goes in two minutes, when their poses came so many ms apart, m. */
function goes(gap: number): number {
  const ring = (a: number) => ({ x: 12 * Math.cos(a), y: 12 * Math.sin(a), yaw: Math.PI + a, speed: WALK, activity: "walk" as const }), trail = new Trail();
  for (let a = 0; a < 3 * Math.PI; a += (WALK / 12) * 0.1) trail.take(ring(a), 100);
  const t0 = Date.now(), body = { id: "me", here: true, ...ring(0), echo: keepBody(ring(0), trail, briefAt("watch", "s"), "echo|unit", t0) } as KeptBody;
  body.echo!.gaps = [gap];
  let m = 0;
  for (let t = 10; t <= 120_000; t += 10) {
    const { x, y } = body;
    advanceKept([body], t0 + t, 10, () => 0.5);
    m += Math.hypot(body.x - x, body.y - y);
  }
  return m;
}

async function main() {
  const [often, asSent] = [goes(40), goes(108)];
  console.log(`  in two minutes an echo goes ${asSent!.toFixed(0)} m where a page sent its poses as pages do, and ${often!.toFixed(0)} m where they came every 40 ms`);
  assert.ok(asSent! > 20 && often! < 1.15 * asSent!, `${often} m and ${asSent} m`);
  const http: HttpServer = createServer();
  const gameServer = new Server({ transport: new WebSocketTransport({ server: http, maxPayload: ROOM_MESSAGE_MAX }) });
  gameServer.define(VILLAGE_ROOM, VillageRoom).filterBy(["cell", "code"]);
  await new Promise<void>((r) => http.listen(0, "127.0.0.1", () => r()));
  const url = `ws://127.0.0.1:${(http.address() as { port: number }).port}`;
  const come = async (subject: string) => {
    const room = await new Client(url).joinOrCreate(VILLAGE_ROOM, { cell: CELL, code: "TAPES", ...signed(subject) });
    room.onMessage("*", () => {});
    return room;
  };
  try {
    const who = learned(5, 4);
    const person = await come("subject-person"), gone = await come("subject-gone"), looks = await come("subject-looks");
    const room = matchMaker.getLocalRoomById(gone.roomId) as unknown as VillageRoom, kept = room.state.walkers.get(gone.sessionId) as Walker;
    const stop = walks(person, { x: 0, y: -660 }), stopGone = walks(gone, { x: 17, y: -672 }, 3);
    await sleep(5000);
    gone.send(VILLAGE_C2S.BRIEF, { token: signBrief(briefAt("watch", "subject-gone", undefined, { copy: who.seal }), secret), copy: who.text });
    await waitFor(() => !!kept.mind, "the copy is taken");
    stopGone();
    await gone.leave(true);
    await waitFor(() => !!kept.echo?.play, "its echo plays it");

    // what a page that only counts can read: in what order the bodies of a patch come, and how far each has come since the last
    const last = new Map<string, { x: number; y: number; speed: number }>(), far = new Map<string, number[]>(), order: string[][] = [[]];
    const $ = getStateCallbacks(looks) as any;
    $(looks.state).walkers.onAdd((w: any, id: string) => {
      $(w).onChange(() => {
        order.at(-1)!.push(id);
        const was = last.get(id), d = was ? Math.hypot(w.x - was.x, w.y - was.y) : 0;
        if (was && was.speed === w.speed && w.speed > 1 && d) far.set(id, [...(far.get(id) ?? []), (1000 * d) / w.speed]);
        last.set(id, { x: w.x, y: w.y, speed: w.speed });
      });
    });
    looks.onStateChange(() => void order.push([]));
    const t0 = Date.now();
    while (Date.now() - t0 < 60_000 && (far.get(gone.sessionId)?.length ?? 0) < 150) await sleep(100);
    stop();

    const both = order.filter((o) => o.includes(person.sessionId) && o.includes(gone.sessionId)), after = both.filter((o) => o.indexOf(gone.sessionId) > o.indexOf(person.sessionId)).length / both.length;
    const late = (id: string) => far.get(id)!.filter((ms) => ms > 125).length / far.get(id)!.length, said = (id: string) => [...far.get(id)!].sort((a, b) => a - b).filter((_, i, l) => i % Math.ceil(l.length / 12) === 0).map((v) => v.toFixed(0)).join(" ");
    console.log(`  in ${both.length} patches that moved both, the kept body came last in ${(100 * after).toFixed(0)}%`);
    console.log(`  as far as a body goes in so many ms: the person's ${said(person.sessionId)}; the kept one's ${said(gone.sessionId)}`);
    assert.ok(both.length > 30, `${both.length}`);
    assert.ok(after > 0.2 && after < 0.8, `the order of a patch says nothing (${(100 * after).toFixed(0)}%)`);
    assert.ok(Math.abs(late(person.sessionId) - late(gone.sessionId)) < 0.1, `nor does how far it has come (${(100 * late(person.sessionId)).toFixed(0)}% and ${(100 * late(gone.sessionId)).toFixed(0)}% further than a page's two poses lie apart)`);
    console.log("✓ neither the order of a patch nor the length of a step says whose echo it is");
  } finally {
    await Promise.race([gameServer.gracefullyShutdown(false).catch(() => {}), sleep(1500)]);
    http.close();
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
