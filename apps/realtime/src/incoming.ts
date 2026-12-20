/**
 * What comes in by a room's socket, before any of the room's own handlers sees it. Every room of this process has it.
 *
 * WHAT CANNOT BE HANDLED COSTS ITS SENDER THE CONNECTION, AND NOBODY ELSE ANYTHING. Colyseus calls a handler from the socket's own
 * event, where a throw ends the process: for everybody in every room, and for every body an echo keeps, whose record is then never
 * sent. A handler that reads a message with nothing in it is enough, and so is a message called "constructor", which is looked up
 * in a plain object and found.
 *
 * HOW LARGE. The socket takes 128 KB for one message's sake, a brief with a copy beside it (C119). Nothing else anybody sends here
 * comes near the 4 KB that were the limit until then, and what is kept, passed on or put to a model was written with that limit under
 * it. So it stays for all the others: whoever sends more is let go, as the transport did.
 */
import { Protocol, type Room } from "@colyseus/core";
import { decode } from "@colyseus/schema";

/** The transport's own limit, unless it is told another, bytes. */
export const MESSAGE_MAX = 4 * 1024;
/** Closed for a message that is too large (RFC 6455). */
const TOO_LARGE = 1009;

type Incoming = { _onMessage(client: { leave(code: number): void }, buffer: Buffer): void };

/** `large`: the messages of this room that may be as large as the socket takes. */
export function guard(room: Room, large: readonly string[] = []): void {
  const r = room as unknown as Incoming, next = r._onMessage.bind(room);
  r._onMessage = (client, buffer) => {
    if (buffer.byteLength > MESSAGE_MAX) {
      const it = { offset: 1 };
      if (!decode.stringCheck(buffer, it) || !large.includes(decode.string(buffer, it))) return client.leave(TOO_LARGE);
    }
    try {
      next(client, buffer);
    } catch (e) {
      console.warn(`[${room.roomName}] a message that cannot be handled, and its sender let go: ${e instanceof Error ? e.message : String(e)}`);
      client.leave(Protocol.WS_CLOSE_WITH_ERROR);
    }
  };
}
