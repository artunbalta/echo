import { sql } from '@forenod/db';
import * as decide from '../src/decide.ts';
import * as person from '../src/person.ts';
import { userById, type User } from '../src/account.ts';
import type { World } from './help.ts';
export * as checks from '../src/checks.ts';
export namespace forks {
  export type ForkIn = decide.ForkIn;
}
export const forks = { ...decide, knownFor: person.knownOf };
export async function loadUser(w: World, email: string): Promise<User> {
  const r = (await w.c.db.one(sql`select id from users where email = ${email}`))!;
  return (await userById(w.c, r.id))!;
}
