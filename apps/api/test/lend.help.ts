import { createHash } from 'node:crypto';
import { sql } from '@forenod/db';
import * as loans from '../src/lend.ts';
import type { User } from '../src/account.ts';
import { forks, loadUser } from './forks.help.ts';
import { DAY, type World } from './help.ts';

// Everybody here is invented: a senior whose reviews asked for tests and for a way back, the one who runs the team, and two more.

export { loans };
export const claude = { id: 'cl_claude', name: 'Claude Code' };
export const codex = { id: 'cl_codex', name: 'Codex' };
const key = (s: string): string => createHash('sha256').update(`github:${s}`).digest('hex').slice(0, 24);
export const reviews = (w: World, of: [kind: string, way: 'a' | 'b', n: number][], from = 'x') =>
  of
    .flatMap(([kind, way, n]) => Array.from({ length: n }, () => ({ kind, way })))
    .map((x, i) => ({
      key: key(`${from}:${i}`),
      ...x,
      at: new Date(w.clock.t - (3 + i * 4) * DAY).toISOString(),
      project: 'acme/shop',
      on: 'Refunds for half an order',
    }));
export const TESTER: [string, 'a' | 'b', number][] = [
  ['tests', 'a', 16],
  ['edges', 'a', 14],
  ['way_back', 'a', 10],
  ['names', 'b', 6],
  ['later', 'a', 9],
  ['verdict', 'a', 10],
  ['explain', 'a', 8],
];
export interface Person {
  cookie: string;
  u: User;
}
export const signIn = async (w: World, email: string, name?: string): Promise<Person> => {
  const cookie = await w.signIn(email);
  if (name) await w.c.db.run(sql`update users set name = ${name} where email = ${email}`);
  return { cookie, u: await loadUser(w, email) };
};
export const join = async (w: World, org: string, p: Person, role = 'member'): Promise<void> => {
  await w.c.db.run(
    sql`insert into org_members (org_id, user_id, role, joined_at) values (${org}, ${p.u.id}, ${role}, ${new Date(w.clock.t).toISOString()})`,
  );
};
export interface Team {
  org: string;
  boss: Person;
  bora: Person;
  ece: Person;
  can: Person;
}
/** A team with a plan: its admin, a senior whose echo knows something, and two whose agents may want to ask. */
export async function team(w: World, o: { plan?: boolean; learnt?: boolean } = {}): Promise<Team> {
  const boss = await signIn(w, 'deniz@acme.test', 'Deniz Kaya');
  const org = (await w.req('/team', { cookie: boss.cookie, body: { name: 'Acme' } })).json.id as string;
  if (o.plan !== false)
    await w.c.db.run(
      sql`insert into plans (owner, plan, status, cycle, seats) values (${org}, 'team', 'active', 'month', 10)`,
    );
  const bora = await signIn(w, 'bora@acme.test', 'Bora Şen');
  const ece = await signIn(w, 'ece@acme.test', 'Ece');
  const can = await signIn(w, 'can@acme.test');
  for (const p of [bora, ece, can]) await join(w, org, p);
  if (o.learnt !== false) {
    const { token } = await w.device(bora.cookie);
    await w.req('/learn', { token, body: { source: 'github', v: 1, choices: reviews(w, TESTER) } });
  }
  return { org, boss, bora, ece, can };
}
/** It answers from the first day here, unless a test says otherwise: the two weeks in which it only keeps score are in quiet.test.ts. */
export const yes = (o: object = {}) => ({
  yes: true,
  terms: loans.LENDING,
  handle: 'bora',
  quiet: false,
  ...o,
});
export const lend = (w: World, p: Person, o: object) => w.req('/echo', { cookie: p.cookie, body: yes(o) });
/** What this echo is sure of, and what it is not. */
export const TEST_NOW: forks.ForkIn = {
  title: 'Cover the refund with a test now?',
  situation: 'The refund code is written and works when tried by hand.',
  options: [
    { label: 'Write the test first', for: ['proof', 'safety'], against: ['speed'] },
    { label: 'Ship it and test later', for: ['speed', 'today'], against: ['proof'] },
  ],
  at_once: 'nothing',
  stakes: 'medium',
  yours: 'Ship it and test later',
  project: 'shop',
  as: 'bora',
};
export const LAYOUT: forks.ForkIn = {
  title: 'Tabs or one list on the settings page?',
  situation: 'Both fit the design, and the page has nine settings.',
  options: [
    { label: 'Tabs', for: ['order'] },
    { label: 'One long list', for: ['simple'] },
  ],
  at_once: 'nothing',
  stakes: 'medium',
  yours: 'Tabs',
  project: 'shop',
  as: 'bora',
};
export const ask = (w: World, p: Person, x: Partial<forks.ForkIn> = {}, cl = claude, l: 'en' | 'tr' = 'en') =>
  forks.decide(w.c, p.u, cl, { ...TEST_NOW, ...x }, l);
export const refused = async (f: Promise<unknown>): Promise<string> =>
  f.then(
    () => 'nothing',
    (e) => e.code ?? String(e),
  );
