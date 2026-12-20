import { MIGRATIONS } from './migrations.gen.ts';

export interface Frag {
  text: string;
  values: unknown[];
  [FRAG]: true;
}
const FRAG = Symbol.for('forenod.sql');
const isFrag = (v: unknown): v is Frag => typeof v === 'object' && v !== null && FRAG in v;
/** A query with its values kept apart: sql`select * from users where id = ${id}`. Fragments nest; nothing is ever pasted in. */
export function sql(parts: TemplateStringsArray, ...vals: unknown[]): Frag {
  let text = '';
  const values: unknown[] = [];
  parts.forEach((p, i) => {
    text += p;
    if (i >= vals.length) return;
    const v = vals[i];
    if (isFrag(v)) {
      text += v.text.replace(/\$(\d+)/g, (_, n) => `$${Number(n) + values.length}`);
      values.push(...v.values);
    } else {
      values.push(v instanceof Date ? v.toISOString() : v);
      text += `$${values.length}`;
    }
  });
  return { text, values, [FRAG]: true };
}
/** a value for a jsonb column */
export const json = (v: unknown): Frag => sql`${JSON.stringify(v ?? null)}::jsonb`;
export const raw = (text: string, values: unknown[] = []): Frag => ({ text, values, [FRAG]: true });
export const join = (xs: Frag[], by = ', '): Frag =>
  xs.reduce((a, x, i) => (i ? sql`${a}${raw(by)}${x}` : x), raw(''));

export type Row = Record<string, any>;
export interface Tx {
  all<T = Row>(q: Frag): Promise<T[]>;
  one<T = Row>(q: Frag): Promise<T | undefined>;
  run(q: Frag): Promise<number>;
}
export interface Db extends Tx {
  tx<T>(fn: (t: Tx) => Promise<T>): Promise<T>;
  /** work as this person: the database shows nothing that belongs to anyone else */ as<T>(
    user: string,
    fn: (t: Tx) => Promise<T>,
  ): Promise<T>;
  migrate(): Promise<string[]>;
  close(): Promise<void>;
  kind: 'pglite' | 'postgres';
}
type Run = (text: string, values: unknown[]) => Promise<{ rows: Row[]; count: number }>;
/** several statements at once, none of them with a value in it */
type Exec = (text: string) => Promise<unknown>;
interface Inner extends Tx {
  exec: Exec;
}
const on = (run: Run, exec: Exec): Inner => ({
  all: async (q) => (await run(q.text, q.values)).rows as any,
  one: async (q) => (await run(q.text, q.values)).rows[0] as any,
  run: async (q) => (await run(q.text, q.values)).count,
  exec,
});
/**
 * On a Postgres, Forenod keeps its tables in a schema of its own. The database may be shared, as it is with the village, which has a
 * `users` and a `waitlist` too; and on Supabase whatever is in `public` can be asked for from a browser.
 */
export const SCHEMA = 'forenod';

export interface Options {
  url?: string;
  dir?: string;
}
/** Postgres when there is an address for one; otherwise the same Postgres compiled to run inside this process, in a folder or in memory. */
export async function connect(o: Options = {}): Promise<Db> {
  if (o.url) {
    const pg = (await import('pg')).default;
    pg.types.setTypeParser(20, Number);
    const there = `set search_path to ${SCHEMA}`;
    // Supabase's transaction pooler hands every transaction to another connection, so the schema is said again in each of them
    const hops = new URL(o.url).port === '6543';
    const pool = new pg.Pool({
      connectionString: o.url,
      max: 10,
      ...(hops
        ? {}
        : { onConnect: async (c: { query(q: string): Promise<unknown> }) => void (await c.query(there)) }),
    } as ConstructorParameters<typeof pg.Pool>[0]);
    pool.on('error', () => {});
    const tx = async <T>(fn: (t: Inner) => Promise<T>, first: Frag[] = []): Promise<T> => {
      const c = await pool.connect();
      try {
        await c.query(hops ? `begin; ${there.replace('set', 'set local')}` : 'begin');
        const t = on(
          async (q, v) => {
            const r = await c.query(q, v as any[]);
            return { rows: r.rows ?? [], count: r.rowCount ?? 0 };
          },
          (text) => c.query(text),
        );
        for (const f of first) await t.run(f);
        const out = await fn(t);
        await c.query('commit');
        return out;
      } catch (e) {
        await c.query('rollback').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    };
    const main = on(
      async (q, v) => {
        if (hops) return tx(async (t) => ({ rows: await t.all(raw(q, v)), count: 0 }));
        const r = await pool.query(q, v as any[]);
        return { rows: r.rows ?? [], count: r.rowCount ?? 0 };
      },
      (text) => pool.query(text),
    );
    if (hops) main.run = (q) => tx((t) => t.run(q));
    return wrap('postgres', main, tx, () => pool.end());
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = await PGlite.create(o.dir ? { dataDir: o.dir } : {});
  const ran = (r: any) => ({ rows: r.rows as Row[], count: (r.affectedRows || r.rows.length) as number });
  const main = on(
    async (t, v) => ran(await lite.query(t, v as any[])),
    (text) => lite.exec(text),
  );
  const tx = <T>(fn: (t: Inner) => Promise<T>, first: Frag[] = []): Promise<T> =>
    lite.transaction(async (c) => {
      const t = on(
        async (q, v) => ran(await c.query(q, v as any[])),
        (text) => c.exec(text),
      );
      for (const f of first) await t.run(f);
      return fn(t);
    }) as Promise<T>;
  return wrap('pglite', main, tx, () => lite.close());
}
function wrap(
  kind: Db['kind'],
  main: Inner,
  tx: <T>(fn: (t: Inner) => Promise<T>, first?: Frag[]) => Promise<T>,
  close: () => Promise<void>,
): Db {
  return {
    all: main.all,
    one: main.one,
    run: main.run,
    kind,
    close,
    tx: (fn) => tx(fn),
    as: (user, fn) =>
      tx(fn, [sql`select set_config('app.user_id', ${user}, true)`, raw('set local role forenod_app')]),
    async migrate() {
      const did = await tx(async (t) => {
        // servers that start together take turns here, and the second finds nothing left to do
        if (kind === 'postgres')
          await t.exec(
            `select pg_advisory_xact_lock(4747); create schema if not exists ${SCHEMA}; set local search_path to ${SCHEMA}`,
          );
        await t.exec(
          'create table if not exists forenod_migrations (id text primary key, at timestamptz not null default now())',
        );
        const done = new Set((await t.all(raw('select id from forenod_migrations'))).map((r) => r.id));
        const out: string[] = [];
        for (const m of MIGRATIONS)
          if (!done.has(m.id)) {
            await t.exec(m.sql);
            await t.run(sql`insert into forenod_migrations (id) values (${m.id})`);
            out.push(m.id);
          }
        if (out.length && kind === 'postgres') await t.exec(`grant usage on schema ${SCHEMA} to forenod_app`);
        return out;
      });
      if (did.length) await main.exec('grant forenod_app to current_user').catch(() => {});
      return did;
    },
  };
}
