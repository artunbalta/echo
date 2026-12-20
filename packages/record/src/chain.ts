import { canonical } from './canonical.ts';
import type { ChainedEvent, EventBody } from './events.ts';
import { hexToBytes, shaHex, utf8ToBytes } from './hash.ts';

/** SHA-256("forenod-genesis" || user_id) */
export const genesis = (userId: string): string =>
  shaHex(utf8ToBytes('forenod-genesis'), utf8ToBytes(userId));

/** The event as it is hashed: everything except the two links themselves. */
export function body(e: EventBody): EventBody {
  return { id: e.id, user: e.user, type: e.type, ts: e.ts, source: e.source, data: e.data };
}
/** hash_i = SHA-256(hash_{i-1} || canonical(event_i)), with the previous hash as its 32 raw bytes. */
export const link = (prev: string, e: EventBody): string =>
  shaHex(hexToBytes(prev), utf8ToBytes(canonical(body(e))));

export function append(prev: string, e: EventBody): ChainedEvent {
  // what is hashed is what comes back from storage, so drop undefined and class instances now
  const clean = JSON.parse(JSON.stringify(body(e))) as EventBody;
  return { ...clean, prev, hash: link(prev, clean) };
}

export interface ChainFault {
  index: number;
  id?: string;
  reason: string;
}
export function checkChain(userId: string, events: ChainedEvent[]): { head: string; faults: ChainFault[] } {
  let prev = genesis(userId);
  const faults: ChainFault[] = [];
  events.forEach((e, index) => {
    if (e.user !== userId) faults.push({ index, id: e.id, reason: 'belongs to another record' });
    if (e.prev !== prev) faults.push({ index, id: e.id, reason: 'does not follow the event before it' });
    let h = '';
    try {
      h = link(e.prev, e);
    } catch {
      /* reported below */
    }
    if (h !== e.hash) faults.push({ index, id: e.id, reason: 'was changed after it was written' });
    prev = e.hash;
  });
  return { head: prev, faults };
}
