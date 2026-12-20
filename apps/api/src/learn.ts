import { json, sql, type Tx } from '@forenod/db';
import { newId } from '@forenod/record';
import { redactText } from '@forenod/taxonomy';
import { REVIEW_RULES, forkOf, kindName, reviewRule, worthKeeping } from '@forenod/taxonomy/reviews.ts';
import { z } from 'zod';
import { Fail, iso, type Ctx } from './env.ts';
import { write } from './record.ts';
import type { User } from './account.ts';

/**
 * What somebody did before Forenod knew them. `forenod learn github` reads their own reviews on their own computer and sends choices: which
 * kind of remark, and which way they went. The words of a choice are written here and not there, from the same rules (packages/taxonomy,
 * reviews.ts), so nobody can send a sentence dressed up as a choice. It moves the one point that answers “which would they choose?”, and
 * never what is allowed without asking: a guess about a permission leans only on the game and on their own answers.
 */
export const LearnIn = z.object({
  source: z.literal('github'),
  /** which rules read it. Read by older ones, it would have to be read again. */ v: z
    .number()
    .int()
    .min(1)
    .max(1000),
  choices: z
    .array(
      z.object({
        /** a digest of what GitHub calls the remark, so that nothing is learnt twice and nobody can look it up */
        key: z.string().regex(/^[0-9a-f]{24}$/),
        kind: z.string().max(24),
        way: z.enum(['a', 'b']),
        at: z.iso.datetime(),
        project: z.string().max(140).optional(),
        on: z.string().max(400).optional(),
        because: z.string().max(240).optional(),
      }),
    )
    .min(1)
    .max(400),
});
export type LearnIn = z.infer<typeof LearnIn>;
/** Older than this says more about who they were. */
const YEARS = 5;
/** How many are kept for one person. Far more than the point uses: the newest ones of each kind. */
const ROWS = 2000;
const clean = (s: string | undefined, n: number): string | null =>
  s
    ? redactText(s)
        .replace(/[\u0000-\u001f\u007f<>]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, n) || null
    : null;

export interface Taken {
  /** new ones */ taken: number;
  /** were there already */ known: number;
  /** of a kind these rules do not have, too old, or from the future */ left: number;
  /** how many there are now, and how many of them the point leans on */ total: number;
  teaching: number;
}
export async function learn(c: Ctx, u: User, x: LearnIn, via: string): Promise<Taken> {
  if (u.settings.pilot)
    throw new Fail(409, 'pilot', 'While your sealed study runs, nothing from the past is added to it.');
  if (x.v > REVIEW_RULES)
    throw new Fail(409, 'rules', 'These were read by newer rules than this server has.');
  const now = c.now();
  const rows = new Map<string, object>();
  let left = 0;
  for (const r of x.choices) {
    const at = Date.parse(r.at);
    if (!reviewRule.has(r.kind) || at > now + 86_400_000 || at < now - YEARS * 365.25 * 86_400_000) left++;
    else
      rows.set(r.key, {
        id: newId('lrn'),
        key: r.key,
        kind: r.kind,
        way: r.way,
        data: { project: clean(r.project, 100), on: clean(r.on, 160) },
        because: clean(r.because, 160),
        at: iso(at),
      });
  }
  return c.db.as(u.id, async (t) => {
    const in_ = await t.all<{ kind: string; fresh: boolean; said: boolean }>(
      sql`insert into learnt (id, user_id, source, key, kind, way, data, because, at, taken_at)
        select x.id, ${u.id}, ${x.source}, x.key, x.kind, x.way, x.data, x.because, x.at, ${iso(now)} from jsonb_to_recordset(${json([...rows.values()])}) as x(id text, key text, kind text, way text, data jsonb, because text, at timestamptz)
        on conflict (user_id, source, key) do update set because = coalesce(excluded.because, learnt.because) returning kind, xmax = 0 as fresh, because is not null as said`,
    );
    await t.run(
      sql`delete from learnt where user_id = ${u.id} and id not in (select id from learnt where user_id = ${u.id} order by at desc limit ${ROWS})`,
    );
    const fresh = in_.filter((r) => r.fresh);
    const kinds: Record<string, number> = {};
    for (const r of fresh) kinds[r.kind] = (kinds[r.kind] ?? 0) + 1;
    const words = x.choices.some((r) => r.because) ? in_.filter((r) => r.said).length : 0;
    // counts only: the record can't forget, so nothing that may have to go is written into it
    if (fresh.length || words)
      await write(t, c, u.id, [
        {
          type: 'learn.taken',
          source: { agent: via },
          data: { from: x.source, n: fresh.length, kinds, ...(words ? { words } : {}), rules: x.v },
        },
      ]);
    const all = await rowsOf(t, u.id);
    return {
      taken: fresh.length,
      known: in_.length - fresh.length,
      left,
      total: all.length,
      teaching: worthKeeping(all).length,
    };
  });
}
interface Row {
  id: string;
  key: string;
  kind: string;
  way: 'a' | 'b';
  data: { project: string | null; on: string | null };
  because: string | null;
  at: string;
}
export const rowsOf = async (t: Tx, user: string): Promise<Row[]> =>
  (
    await t.all<Row>(
      sql`select id, key, kind, way, data, because, at from learnt where user_id = ${user} order by at desc, id`,
    )
  ).map((r) => ({ ...r, at: iso(new Date(r.at).getTime()) }));

export interface LearntRow {
  id: string;
  at: string;
  project: string | null;
  on: string | null;
  kind: string;
  /** what it was about, and which way they went, the way an agent would put it */ title: string;
  chose: string;
  because: string | null;
  /** the point leans on it: one of the newest of its kind */ used: boolean;
}
export interface LearntList {
  total: number;
  teaching: number;
  words: number;
  kinds: { kind: string; name: string; a: number; b: number }[];
  rows: LearntRow[];
}
export const learntOf = (c: Ctx, u: User, l: 'en' | 'tr'): Promise<LearntList> =>
  c.db.as(u.id, async (t) => {
    const all = await rowsOf(t, u.id);
    const used = new Set(worthKeeping(all).map((r) => r.id));
    const by = new Map<string, { a: number; b: number }>();
    for (const r of all) {
      const k = by.get(r.kind) ?? { a: 0, b: 0 };
      k[r.way]++;
      by.set(r.kind, k);
    }
    return {
      total: all.length,
      teaching: used.size,
      words: all.filter((r) => r.because).length,
      kinds: [...by]
        .map(([kind, x]) => ({ kind, name: kindName(kind, l), ...x }))
        .sort((x, y) => y.a + y.b - (x.a + x.b)),
      rows: all.slice(0, 400).map((r) => {
        const f = forkOf(r.kind, l);
        return {
          id: r.id,
          at: r.at,
          project: r.data.project ?? null,
          on: r.data.on ?? null,
          kind: r.kind,
          title: f?.title ?? r.kind,
          chose: f?.options[r.way === 'a' ? 0 : 1]!.label ?? r.way,
          because: r.because,
          used: used.has(r.id),
        };
      }),
    };
  });
/** Takes it back: one, all of them, or only the words. It is deleted and not hidden, and the point is worked out again without it. */
export const unlearn = (
  c: Ctx,
  u: User,
  o: { id?: string; words?: true },
  via: string,
): Promise<{ gone: number }> =>
  c.db.as(u.id, async (t) => {
    const gone = o.words
      ? await t.run(
          sql`update learnt set because = null where user_id = ${u.id} and because is not null and (${!o.id} or id = ${o.id ?? ''})`,
        )
      : await t.run(sql`delete from learnt where user_id = ${u.id} and (${!o.id} or id = ${o.id ?? ''})`);
    if (o.id && !gone) throw new Fail(404, 'not_learnt');
    if (gone)
      await write(t, c, u.id, [
        {
          type: 'learn.forgotten',
          source: { agent: via },
          data: { n: gone, ...(o.words ? { words: true } : {}) },
        },
      ]);
    return { gone };
  });
