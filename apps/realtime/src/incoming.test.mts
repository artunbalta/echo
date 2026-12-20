/**
 * What anybody in a room can send that is no message of it, through the real server: nobody else may feel any of it.
 *
 *   1. WHAT NO HANDLER IS READY FOR — a message with nothing in it, or one called like something every object has ("constructor"), ends
 *      nothing, in either room: it costs whoever sends it the connection at most.
 *   2. TOO LARGE — past 4 KB whoever sends it is let go, in either room; a brief with the largest copy there may be comes through.
 *   3. NO, YES, NO, YES — one person's copies are not read more often than they may be, and a first yes after a no is read at once.
 *
 * Run:  npm run test:incoming -w @echo/realtime   (cwd=apps/realtime so tsx honours the decorators)
 */
import "./env.js";
import { createServer, type Server as HttpServer } from "node:http";
import { strict as assert } from "node:assert";
import { Server, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "colyseus.js";
import { C2S, ROOM_MESSAGE_MAX, STAND_IN, VILLAGE_C2S, VILLAGE_ROOM } from "@echo/shared";
import { identitySecretsFor, signIdentity } from "@echo/shared/identity";
import { signBrief } from "@echo/shared/standin";

import { VillageRoom } from "./VillageRoom.js";
import { WorldRoom } from "./WorldRoom.js";
import type { Walker } from "./villageState.js";
import { CELL, NET, briefAt, learned, sealOf, sleep, waitFor } from "./helpers.test.mjs";

const secret = identitySecretsFor({ secret: process.env.ECHO_IDENTITY_SECRET, previous: process.env.ECHO_IDENTITY_SECRET_OLD, vercelEnv: process.env.VERCEL_ENV, nodeEnv: process.env.NODE_ENV })[0]!;
const signed = (subject: string) => ({ userId: subject, token: signIdentity(subject, secret, Math.floor(Date.now() / 1000)) });

async function main() {
  const http: HttpServer = createServer();
  const gameServer = new Server({ gracefullyShutdown: false, transport: new WebSocketTransport({ server: http, maxPayload: ROOM_MESSAGE_MAX }) });
  gameServer.define(VILLAGE_ROOM, VillageRoom).filterBy(["cell", "code"]);
  gameServer.define("world", WorldRoom);
  await new Promise<void>((r) => http.listen(0, "127.0.0.1", () => r()));
  const url = `ws://127.0.0.1:${(http.address() as { port: number }).port}`;
  const closed = new Map<Room, number>();
  const come = async (name: string, options: object) => {
    const room = await new Client(url).joinOrCreate(name, options);
    room.onMessage("*", () => {});
    room.onLeave((code) => void closed.set(room, code));
    return room;
  };
  const village = (subject: string) => come(VILLAGE_ROOM, { cell: CELL, code: "TAPES", ...signed(subject) });
  const world = (subject: string) => come("world", { worldId: "incoming", ...signed(subject) });
  // what is thrown in a socket's own event ends the process, as the room server has no handler for it: here it is counted
  const ended: unknown[] = [];
  process.on("uncaughtException", (e) => void ended.push(e));
  process.on("unhandledRejection", (e) => void ended.push(e));
  try {
    const rooms = [["village", village, VILLAGE_C2S], ["world", world, C2S]] as const;
    for (const [what, join, names] of rooms) {
      const b = await join(`subject-${what}-b`);
      const odd: [string, unknown?][] = [...["constructor", "toString", "hasOwnProperty", "__proto__", "no-such-message"].map((n): [string, unknown] => [n, { any: 1 }]), ...Object.values(names).map((n): [string] => [n]), ["telemetry", { events: 5 }]];
      for (const [n, [name, m]] of odd.entries()) {
        const a = await join(`subject-${what}-${n}`);
        a.send(name, m as object);
        await sleep(30);
        assert.deepEqual(ended.map(String), [], `${what}: "${name}" with ${JSON.stringify(m)} ends nothing`);
        await Promise.race([a.leave(true), sleep(200)]);
      }
      const c = await join(`subject-${what}-c`), d = await join(`subject-${what}-d`);
      c.send("chat", { text: "x".repeat(3900) });
      c.send(VILLAGE_C2S.SAY, { text: "x".repeat(3900) });
      d.send(what === "world" ? "chat" : VILLAGE_C2S.SAY, { text: "x".repeat(5000) });
      await waitFor(() => closed.has(d), `${what}: whoever sends 5 KB is let go`);
      assert.equal(closed.get(d), 1009);
      assert.ok(!closed.has(b), "and nobody else is");
    }
    console.log("✓ 1. whatever a message is called and whatever is in it, both rooms stand, and everybody else in them");

    // as large as a copy may be, with nothing after its end
    const who = learned(5, 1), text = who.text.padEnd(STAND_IN.copyMaxBytes), seal = sealOf(text, NET), sub = "subject-copies", page = await village(sub);
    const room = matchMaker.getLocalRoomById(page.roomId) as unknown as VillageRoom, w = room.state.walkers.get(page.sessionId) as Walker;
    const yes = () => page.send(VILLAGE_C2S.BRIEF, { token: signBrief(briefAt("watch", sub, undefined, { copy: seal }), secret), copy: text });
    const no = () => page.send(VILLAGE_C2S.BRIEF, { token: null });
    yes();
    await waitFor(() => !!w.mind, "a brief with a copy comes through");
    console.log(`✓ 2. past 4 KB only a brief comes in (here with ${(text.length / 1024).toFixed(0)} KB of copy)`);

    no();
    await waitFor(() => !w.mind, "a no takes it away");
    yes();
    await waitFor(() => !!w.mind, "and a yes right after it is read at once");
    let read = 0;
    for (let n = 0; n < 20; n++) {
      no();
      yes();
      await sleep(20);
      if (w.mind) read++;
    }
    assert.equal(read, 0, `but not time after time: no more often than every ${STAND_IN.copyEveryMs / 1000} s`);
    assert.ok(!closed.has(page));
    console.log("✓ 3. no, yes, no, yes: a person's copy is read again at once only the first time");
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
