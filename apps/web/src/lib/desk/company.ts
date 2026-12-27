import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { Back, Person } from './back';
import { amend, fileAt, lay, shut } from './order';
import { above, seen, type Again, type Company, type Line, type Mate, type Told, type Unit } from './people';

/** Where a company is kept (C152): one file for who runs it and its units, one for each person, so that two people telling at once never write over each other. */
const root = (id: string) => `sirket/${id}/kurum.json`, folder = (id: string) => `sirket/${id}/kisi`, page = (id: string, who: string) => `${folder(id)}/${who}.json`;
const code = (x: string) => `kod/${x}.json`, fresh = () => randomBytes(9).toString('base64url').replace(/[-_]/g, 'x').slice(0, 10);
export const MOST = 60;
type Root = Omit<Company, 'people'>;
const load = async <T>(db: Back, path: string): Promise<T | null> => { const s = await db.read(path); if (!s) return null; const { rev: _, ...x } = JSON.parse(s); return x as T; };
const save = (db: Back, path: string, x: object) => lay(db, fileAt(path), x);

async function whole(db: Back, id: string): Promise<Company | null> {
  const base = await load<Root>(db, root(id));
  if (!base) return null;
  const names = (await db.list(folder(id))).filter((n) => n.endsWith('.json')), people = (await Promise.all(names.map((n) => load<Mate>(db, `${folder(id)}/${n}`)))).filter((m): m is Mate => !!m);
  return { ...base, people: people.sort((a, b) => a.name.localeCompare(b.name, 'tr')) };
}
export async function companyOf(db: Back, p: Person): Promise<Company | null> { const c = p.company ? await whole(db, p.company) : null; return c && c.people.some((m) => m.id === p.id) ? c : null; }
/** Somebody's own page as it is at that moment, and not as it was when the asking began: the reading in between takes seconds, and something may have been told meanwhile. Whoever has left meanwhile has no page, and is not given one back (C169). */
const turned = (db: Back, c: Company, who: string, f: (told: Told[]) => Told[] | null) => amend<Mate>(db, fileAt(page(c.id, who)), (now) => { const told = f(now.told); return told && { ...now, told }; });
const mine = (p: Person, unit: string | null, role = ''): Mate => ({ id: p.id, name: p.name, unit, role, told: [] });
/** More units, each inside of the one it was named under; a name that is there already is not made twice. */
function grown(units: Unit[], more: { name: string; in?: string }[]): Unit[] {
  const out = [...units], same = (a: string, b: string) => a.toLocaleLowerCase('tr-TR') === b.toLocaleLowerCase('tr-TR');
  for (const u of more) {
    const up = u.in ? (out.find((x) => same(x.name, u.in!) && !x.in) ?? out.find((x) => same(x.name, u.in!)))?.id : undefined;
    if (out.length >= 80 || out.some((x) => same(x.name, u.name) && (x.in === up || !u.in)) || (up && above(out, up).length > 5)) continue;
    out.push({ id: fresh(), name: u.name, ...(up ? { in: up } : {}) });
  }
  return out;
}
export async function founded(db: Back, p: Person, name: string, units: { name: string; in?: string }[]): Promise<Company> {
  const made = grown([], units);
  const id = fresh(), base: Root = { id, name, owner: p.id, code: fresh(), units: made };
  await save(db, root(id), base);
  await save(db, code(base.code!), { id });
  await save(db, page(id, p.id), { ...mine(p, null), lead: true });
  await db.change(p.id, { company: id });
  return (await whole(db, id))!;
}
/** What an invitation opens onto: the name and the units, before anybody has joined. */
export async function invited(db: Back, x: string): Promise<{ id: string; name: string; units: Unit[] } | null> {
  if (!/^\w{6,20}$/.test(x)) return null;
  const at = await load<{ id: string }>(db, code(x)), base = at && (await load<Root>(db, root(at.id)));
  return base && base.code === x ? { id: base.id, name: base.name, units: base.units } : null;
}
export async function joined(db: Back, p: Person, x: string, unit: string | null, role: string): Promise<Company | 'dolu' | null> {
  const to = await invited(db, x);
  if (!to) return null;
  const there = await db.list(folder(to.id));
  // Pressed twice, or come back to: they are in it already, with everything they told.
  if (p.company === to.id && there.includes(p.id + '.json')) return whole(db, to.id);
  if (there.length >= MOST) return 'dolu';
  if (p.company && p.company !== to.id) await left(db, p.company, p.id);
  await save(db, page(to.id, p.id), mine(p, to.units.some((u) => u.id === unit) ? unit : null, role));
  await db.change(p.id, { company: to.id, ...(p.plan === 'free' ? { plan: 'company' as const } : {}) });
  return whole(db, to.id);
}
/** Whoever leaves takes what they told with them. The last one out closes it. */
export async function left(db: Back, id: string, who: string): Promise<void> {
  await shut(db, fileAt(page(id, who)));
  const base = await load<Root>(db, root(id)), rest = await db.list(folder(id));
  if (base && !rest.length) { await shut(db, fileAt(root(id))); if (base.code) await db.drop([code(base.code)]); }
  else if (base?.owner === who) await amend<Root>(db, fileAt(root(id)), (now) => (now.owner === who ? { ...now, owner: rest[0].replace(/\.json$/, '') } : null));
}
/** By their own press. A plan they had through it goes with it. */
export async function parted(db: Back, p: Person): Promise<Person | null> {
  if (p.company) await left(db, p.company, p.id);
  return db.change(p.id, { company: null, ...(p.plan === 'company' ? { plan: 'free' as const } : {}) });
}
/** The name of a saying where its teller's page gave it one: sent again after a line that dropped it is the same saying, and no page can give it somebody else's (C169). */
export const nameOf = (p: Pick<Person, 'id'>, key: string) => createHash('sha256').update(p.id + '\n' + key).digest('hex').slice(0, 12);
/** Nothing where they are not in it any more by the time it could be written. */
export async function told(db: Back, c: Company, p: Person, text: string, all: boolean, /** What was heard in it, where the company lets its words be read. */ work?: Line[], id = fresh()): Promise<Company | null> {
  const now = await amend<Mate>(db, fileAt(page(c.id, p.id)), (own) => (own.told.some((t) => t.id === id) ? null : { ...own, told: [{ id, text, at: Date.now(), unit: all || !own.unit ? null : own.unit, ...(work ? { work } : {}) }, ...own.told].slice(0, 400) }));
  return now && whole(db, c.id);
}
export async function untold(db: Back, c: Company, p: Person, id: string): Promise<Company> {
  await turned(db, c, p.id, (all) => (all.some((t) => t.id === id) ? all.filter((t) => t.id !== id) : null));
  return (await whole(db, c.id))!;
}
/** What came of listening to it a second time (C165), beside the words it was asked after. Where they were taken back meanwhile there is nothing to write it beside. */
export async function relistened(db: Back, c: Company, who: string, id: string, again: Again): Promise<Company> {
  await turned(db, c, who, (all) => (all.some((t) => t.id === id) ? all.map((t) => (t.id === id ? { ...t, again } : t)) : null));
  return (await whole(db, c.id))!;
}
/** Where they sit and what they do there: their own to say, or said by whoever runs the company. */
export async function placed(db: Back, c: Company, by: Person, who: string, unit: string | null, role: string): Promise<Company | null> {
  const m = c.people.find((x) => x.id === who);
  if (!m || (who !== by.id && by.id !== c.owner)) return null;
  await amend<Mate>(db, fileAt(page(c.id, who)), (now) => ({ ...now, ...(who === by.id ? { name: by.name } : {}), unit: c.units.some((u) => u.id === unit) ? unit : null, role }));
  return whole(db, c.id);
}
export async function arranged(db: Back, c: Company, by: Person, change: { add?: { name: string; in?: string }[]; drop?: string; code?: boolean; /** Whether what is told may be read. */ reads?: boolean }): Promise<Company | null> {
  if (by.id !== c.owner) return null;
  const renewed = change.code ? fresh() : undefined, up = change.drop ? c.units.find((u) => u.id === change.drop)?.in : undefined;
  if (renewed) await save(db, code(renewed), { id: c.id });
  await amend<Root>(db, fileAt(root(c.id)), (now) => {
    let units = change.add ? grown(now.units, change.add) : now.units;
    // What was inside of it is then inside of whatever it was in itself.
    if (change.drop) units = units.filter((u) => u.id !== change.drop).map((u) => (u.in === change.drop ? { id: u.id, name: u.name, ...(up ? { in: up } : {}) } : u));
    return { id: now.id, name: now.name, owner: now.owner, code: renewed ?? now.code, units, ...((change.reads ?? now.reads) ? { reads: true } : {}) } satisfies Root;
  });
  if (renewed && c.code) await db.drop([code(c.code)]);
  if (change.drop) await Promise.all(c.people.filter((m) => m.unit === change.drop).map((m) => amend<Mate>(db, fileAt(page(c.id, m.id)), (now) => (now.unit === change.drop ? { ...now, unit: up ?? null } : null))));
  return whole(db, c.id);
}
export async function sent(db: Back, c: Company, by: Person, who: string): Promise<Company | null> {
  if (by.id !== c.owner || who === c.owner || !c.people.some((m) => m.id === who)) return null;
  await left(db, c.id, who);
  const p = await db.person(who);
  if (p?.company === c.id) await db.change(who, { company: null, ...(p.plan === 'company' ? { plan: 'free' as const } : {}) });
  return whole(db, c.id);
}
export { seen };
