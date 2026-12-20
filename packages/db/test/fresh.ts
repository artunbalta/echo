import { connect, type Db } from '../src/index.ts';

let n = 0;
/** A database with nothing in it, on the server that TEST_POSTGRES names. */
export async function made(at: string): Promise<{ url: string; drop(): Promise<void> }> {
  const name = `t_${process.pid}_${process.env.VITEST_POOL_ID ?? 0}_${++n}_${Date.now().toString(36)}`;
  const pg = (await import('pg')).default;
  const ask = async (...qs: string[]): Promise<void> => {
    const c = new pg.Client({ connectionString: at });
    await c.connect();
    for (const q of qs) await c.query(q);
    await c.end();
  };
  // roles belong to the whole server, and here many databases are made on it at the same moment
  await ask(
    `do $$ begin create role forenod_app nologin; exception when duplicate_object or unique_violation then null; end $$`,
    `create database ${name}`,
  );
  const url = new URL(at);
  url.pathname = `/${name}`;
  return { url: url.href, drop: () => ask(`drop database if exists ${name} with (force)`) };
}
/** A database of its own for a test: in memory, or in a real Postgres when TEST_POSTGRES says where one is. */
export async function fresh(): Promise<Db> {
  const at = process.env.TEST_POSTGRES;
  return at ? connect({ url: (await made(at)).url }) : connect();
}
