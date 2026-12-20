import { sql } from '@forenod/db';
import { iso, type Ctx } from './env.ts';

/*
 * What broke, counted by day in our own table: where it was, what kind of error, and the first line of code it came
 * from. An error's own words are left out everywhere, because they can hold a file name, an address or a command.
 */

/** An address with nobody's ids in it: /app/offers/off_3kd9… becomes /app/offers/:id. */
export const placeOf = (path: string): string =>
  (path.split(/[?#]/)[0] ?? '')
    .split('/')
    .map((x) => (x === '' || /^(v1|:?[a-z.-]{1,24}|\[+[a-z.]{1,20}\]+)$/.test(x) ? x : ':id'))
    .join('/')
    .slice(0, 120) || '/';

const frames = (e: unknown): string[] => {
  const s = (e as { stack?: unknown } | null)?.stack;
  return typeof s === 'string'
    ? s
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => /^at /.test(l) || /^[^\s]*@(https?|file):/.test(l))
    : [];
};
/** `TypeError billing.ts:120`. A database error brings its code along. */
export function kindOf(e: unknown): string {
  const x = (e ?? {}) as { name?: unknown; code?: unknown };
  const name = typeof x.name === 'string' && /^[\w$.]{1,40}$/.test(x.name) ? x.name : 'Error';
  const code = typeof x.code === 'string' && /^[\w.-]{1,40}$/.test(x.code) ? ` ${x.code}` : '';
  const at = frames(e)
    .filter((l) => !/node_modules|node:internal|\(node:/.test(l))
    .map((l) => /([\w$.[\]~@%-]{1,60}):(\d+)(?::(\d+))?\)?$/.exec(l))
    .find(Boolean);
  // a built file is one long line, so there the column says where
  return `${name}${code}${at ? ` ${at[1]}:${at[2]}${at[2] === '1' && at[3] ? `:${at[3]}` : ''}` : ''}`.slice(
    0,
    160,
  );
}
/** For the server's own log when other people use it: the kind and the lines of code, without the words. */
export const traceOf = (e: unknown): string => [kindOf(e), ...frames(e).slice(0, 8)].join('\n    ');

export interface Fault {
  side: 'api' | 'page' | 'browser';
  place: string;
  kind: string;
}
/** Counting a failure must never be one itself. */
export async function fault(c: Ctx, f: Fault): Promise<void> {
  const day = iso(c.now()).slice(0, 10);
  try {
    await c.db.run(
      sql`insert into faults (day, side, place, kind, n, last_at) values (${day}, ${f.side}, ${placeOf(f.place)}, ${f.kind.replace(/[^\w$.:@~%[\] -]/g, '').slice(0, 160)}, 1, ${iso(c.now())}) on conflict (day, side, place, kind) do update set n = faults.n + 1, last_at = excluded.last_at`,
    );
  } catch {
    /* the database may be what broke */
  }
}
/** The last seven days, the most frequent first. */
export async function faults(c: Ctx): Promise<{
  today: number;
  week: number;
  list: { side: string; place: string; kind: string; n: number; last: string }[];
}> {
  const day = (d: number): string => iso(c.now() - d * 86_400_000).slice(0, 10);
  const list = await c.db.all(
    sql`select side, place, kind, sum(n)::int as n, max(last_at) as last from faults where day > ${day(7)} group by side, place, kind order by n desc, last desc limit 20`,
  );
  const all = (await c.db.one(
    sql`select coalesce(sum(n), 0)::int as week, coalesce(sum(n) filter (where day = ${day(0)}), 0)::int as today from faults where day > ${day(7)}`,
  ))!;
  return {
    today: all.today,
    week: all.week,
    list: list.map((x) => ({
      side: x.side,
      place: x.place,
      kind: x.kind,
      n: x.n,
      last: new Date(x.last).toISOString(),
    })),
  };
}
