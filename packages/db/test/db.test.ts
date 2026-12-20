import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { json, sql, type Db } from '../src/index.ts';
import { fresh } from './fresh.ts';
let db: Db;
beforeAll(async () => {
  db = await fresh();
  await db.migrate();
  for (const u of ['a', 'b'])
    await db.run(
      sql`insert into users (id, pub, email) values (${'usr_' + u}, ${'p_' + u}, ${u + '@example.com'})`,
    );
}, 30_000);
afterAll(() => db.close());
describe('the database', () => {
  it('runs its migrations once', async () => {
    expect(await db.migrate()).toEqual([]);
  });
  it('keeps values out of the text', () => {
    const q = sql`select ${1} where ${sql`x = ${'a'} and y = ${json({ z: 2 })}`} and ${3}`;
    expect(q.text).toBe('select $1 where x = $2 and y = $3::jsonb and $4');
    expect(q.values).toEqual([1, 'a', '{"z":2}', 3]);
  });
  it('shows one person nothing of another', async () => {
    for (const u of ['usr_a', 'usr_b'])
      await db.as(u, (t) =>
        t.run(
          sql`insert into decisions (id, user_id, agent, type) values (${'evt_' + u}, ${u}, 'claude_code', 'shell.test')`,
        ),
      );
    expect((await db.as('usr_a', (t) => t.all(sql`select id from decisions`))).map((r) => r.id)).toEqual([
      'evt_usr_a',
    ]);
    expect((await db.as('usr_a', (t) => t.all(sql`select id from users`))).length).toBe(1);
    await expect(
      db.as('usr_a', (t) =>
        t.run(sql`insert into decisions (id, user_id, agent, type) values ('evt_x', 'usr_b', 'x', 'y')`),
      ),
    ).rejects.toThrow(/row-level/);
    expect(
      await db.as('usr_a', (t) => t.run(sql`update decisions set shape = 'x' where id = 'evt_usr_b'`)),
    ).toBe(0);
    await expect(db.as('usr_a', (t) => t.all(sql`select * from oauth_tokens`))).rejects.toThrow(/denied/);
    expect(await db.as('', (t) => t.all(sql`select id from decisions`))).toEqual([]);
  });
  it('lets the app add to the record and never change it', async () => {
    await db.as('usr_a', (t) =>
      t.run(
        sql`insert into events (user_id, n, id, type, ts, source, data, prev, hash) values ('usr_a', 1, 'evt_1', 'x', 'now', '{}', ${json({ p: 0.1, e: 1e-7, u: 'ü“' })}, 'p', 'h')`,
      ),
    );
    await expect(db.as('usr_a', (t) => t.run(sql`update events set data = '{}'`))).rejects.toThrow(/denied/);
    await expect(db.as('usr_a', (t) => t.run(sql`delete from events`))).rejects.toThrow(/denied/);
    expect((await db.one(sql`select data from events`))!.data).toEqual({ p: 0.1, e: 1e-7, u: 'ü“' });
  });
  it('undoes everything when one step fails, and the next person starts clean', async () => {
    await expect(
      db.as('usr_a', async (t) => {
        await t.run(sql`insert into rollbacks (id, user_id, type, why) values ('r1', 'usr_a', 't', 'w')`);
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    expect(await db.all(sql`select * from rollbacks`)).toEqual([]);
    expect((await db.all(sql`select id from users order by id`)).length).toBe(2);
  });
});
