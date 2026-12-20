import { randomUUID } from 'node:crypto';
import { newId } from '@forenod/record';
import { at, folder, join, readdirSync, writeText, existsSync } from './store.ts';

export interface Event {
  id: string;
  type: string;
  at: string;
  agent?: string;
  agent_version?: string;
  session?: string;
  data: Record<string, unknown>;
}
export const event = (
  type: string,
  data: Record<string, unknown>,
  o: { id?: string; agent?: string; session?: string; at?: number } = {},
): Event => ({
  id: o.id ?? newId('evt'),
  type,
  at: new Date(o.at ?? Date.now()).toISOString(),
  ...(o.agent ? { agent: o.agent } : {}),
  ...(o.session ? { session: o.session } : {}),
  data,
});
/** One file per batch, named so that sorting the names gives the order in which things happened. */
export function enqueue(events: Event[]): void {
  if (!events.length) return;
  const n = process.hrtime.bigint().toString().padStart(20, '0').slice(-9);
  writeText(
    join(folder(at.queue()), `${Date.now()}-${n}-${randomUUID().slice(0, 6)}.json`),
    JSON.stringify(events),
  );
}
export const waitingFiles = (): string[] =>
  existsSync(at.queue())
    ? readdirSync(at.queue())
        .filter((f) => /^\d+-\d+-[0-9a-f]+\.json$/.test(f))
        .sort()
    : [];
