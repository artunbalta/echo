import { describe, expect, it } from 'vitest';
import { connect, sql } from '../src/index.ts';
import { made } from './fresh.ts';

/**
 * A Postgres that is somebody else's too, as Supabase is the village's: it has tables with our names in it already. It needs a real one:
 * TEST_POSTGRES=postgres://... npm test
 */
const at = process.env.TEST_POSTGRES;
describe.skipIf(!at)('a database that is shared', () => {
  it('keeps to its own schema, takes turns, and leaves the other tables as they were', async () => {
    const { url, drop } = await made(at!);
    const pg = (await import('pg')).default;
    const theirs = new pg.Client({ connectionString: url });
    await theirs.connect();
    await theirs.query(
      "create table public.users (id int primary key, nick text); insert into public.users values (1, 'ada'); create table public.waitlist (mail text)",
    );
    // three servers that start in the same second
    const ours = await Promise.all([1, 2, 3].map(() => connect({ url })));
    const did = await Promise.all(ours.map((d) => d.migrate()));
    expect(did.filter((x) => x.length)).toHaveLength(1);
    await ours[0]!.run(sql`insert into users (id, pub, email) values ('usr_a', 'p_a', 'a@example.com')`);
    for (const d of ours) {
      expect((await d.all(sql`select id from users`)).map((r) => r.id)).toEqual(['usr_a']);
      expect((await d.as('usr_a', (t) => t.all(sql`select id from users`))).map((r) => r.id)).toEqual([
        'usr_a',
      ]);
    }
    const schemas = await theirs.query(
      "select schemaname, count(*)::int as n from pg_tables where schemaname in ('public', 'forenod') group by 1 order by 1",
    );
    expect(schemas.rows[0].schemaname).toBe('forenod');
    expect(schemas.rows[0].n).toBeGreaterThan(30);
    expect(schemas.rows[1]).toEqual({ schemaname: 'public', n: 2 });
    expect((await theirs.query('select * from public.users')).rows).toEqual([{ id: 1, nick: 'ada' }]);
    for (const d of ours) await d.close();
    await theirs.end();
    await drop();
  }, 30_000);
});
