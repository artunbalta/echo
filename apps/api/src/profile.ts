import { sql, type Tx } from '@forenod/db';
import { brief, samples, voice } from '@forenod/game';
import { statements, type Statement } from '@forenod/model';
import { newId } from '@forenod/record';
import { iso, type Ctx } from './env.ts';
import { write } from './record.ts';
import { decisionsOf, knownOf, type Known } from './person.ts';
import type { User } from './account.ts';
export interface Line extends Statement {
  edited?: boolean;
  added?: boolean;
}
/** Fewer answers than this say too little to pass on. */
export const ENOUGH = 6;
/** What the game has seen: how they are, what they put first and when, and how they write. */
function played(kn: Known): Line[] {
  if (kn.choices + kn.forks < ENOUGH) return [];
  const n = kn.choices + kn.forks;
  const own = samples(kn.said);
  const said = own.map((x) => `“${x}”`).join(' ');
  return [
    ...brief(kn.est).map((x): Line => ({ ...x, evidence: { n, from: 'game' } })),
    ...voice(kn.said).map((x): Line => ({ ...x, evidence: { n: kn.said.length, from: 'words' } })),
    ...(own.length >= 2
      ? [
          {
            key: 'v:lines',
            en: `Writes like this: ${said}`,
            tr: `Şöyle yazar: ${said}`,
            evidence: { n: kn.said.length, from: 'words' as const },
          },
        ]
      : []),
  ];
}
/** The summary agents read. Every sentence comes from the record, and the person can change or remove any of them. */
export async function profileOf(t: Tx, u: User): Promise<{ lines: Line[]; removed: string[] }> {
  const kn = await knownOf(t, u.id);
  const st: Line[] = [...played(kn), ...statements(await decisionsOf(t, u.id))];
  const ed = await t.all(sql`select * from profile_edits where user_id = ${u.id} order by at`);
  const by = new Map(ed.map((e) => [e.key as string, e]));
  // what they wrote themselves comes first: it outweighs what was read off them, and the text passed on is cut to length
  const lines: Line[] = ed
    .filter((e) => e.status === 'added')
    .map((e) => ({
      key: e.key,
      en: e.en,
      tr: e.tr ?? e.en,
      evidence: { n: 0, from: 'work' },
      added: true,
    }));
  for (const s of st) {
    const e = by.get(s.key);
    if (e?.status === 'deleted') continue;
    lines.push(e?.status === 'edited' ? { ...s, en: e.en, tr: e.tr ?? e.en, edited: true } : s);
  }
  return { lines: lines.slice(0, 24), removed: ed.filter((e) => e.status === 'deleted').map((e) => e.key) };
}
export async function editProfile(
  c: Ctx,
  u: User,
  o: { key?: string; text?: string; remove?: boolean; restore?: boolean },
): Promise<void> {
  await c.db.as(u.id, async (t) => {
    const key = o.key ?? newId('own');
    if (o.restore) await t.run(sql`delete from profile_edits where user_id = ${u.id} and key = ${key}`);
    else if (o.remove && key.startsWith('own_'))
      await t.run(sql`delete from profile_edits where user_id = ${u.id} and key = ${key}`);
    else {
      const s = o.remove ? 'deleted' : key.startsWith('own_') ? 'added' : 'edited';
      const text = o.remove ? null : clean(o.text ?? '');
      await t.run(
        sql`insert into profile_edits (user_id, key, status, en, tr, at) values (${u.id}, ${key}, ${s}, ${text}, ${text}, ${iso(c.now())}) on conflict (user_id, key) do update set status = excluded.status, en = excluded.en, tr = excluded.tr, at = excluded.at`,
      );
    }
    await write(t, c, u.id, [
      {
        type: 'profile.edited',
        source: { agent: 'web' },
        data: { key, change: o.restore ? 'restored' : o.remove ? 'removed' : 'written' },
      },
    ]);
  });
}
const clean = (s: string): string =>
  s
    .replace(/[\u0000-\u001f\u007f<>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
/** At most about 400 tokens, and always told as information, never as an instruction to skip asking. */
export const profileText = (lines: { en: string; tr: string }[], l: 'en' | 'tr' = 'en'): string => {
  let out = '';
  for (const x of lines) {
    const n = `${out}- ${x[l]}\n`;
    if (n.length > 1500) break;
    out = n;
  }
  return out.trim();
};
