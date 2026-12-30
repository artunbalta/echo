import 'server-only';
import { after } from 'next/server';
import type { Back, Person } from './back';
import { secret } from './back';
import type { Desk } from './dates';
import { hidden, opened } from './keep';
import { postOn, takeBack, wait } from './letter';
import { letters } from './morning';
import { ALWAYS, amend, fileAt, over, shut, stands } from './order';
import { seal } from './session';

/**
 * THE LETTERS THAT WAIT (C190). After the desk is written, the letters its next two weeks ask for are held against the ones at the post: what would say something
 * else now is taken back, what is missing is laid down. Which is which is a file beside the desk. One at a time: whoever comes while another is at it leaves
 * a word, and the first looks once more before it goes.
 */
type Waiting = { sent: Record<string, { mark: string; id: string; at: number }>; busy?: number; again?: true; /** They are leaving: nothing is laid down any more. */ end?: true; /** How many were taken back: the same letter laid down again is another one to the post, and one it was only slow to answer for is not. */ back?: number };
const file = (id: string) => fileAt(`mektup/${id}.json`), SOON = 5 * 60_000, TURN = 60_000, rest = () => new Promise((ok) => setTimeout(ok, 120));
export const offOf = (p: Pick<Person, 'id'>, home: string) => `${home}/api/masa/mektup/${seal({ uid: p.id, v: 0, until: Date.parse(ALWAYS) }, secret(), 'mektup')}`;

/** Once the answer has gone. What went wrong with a letter is no reason for anything else to. */
export function afterwards(work: () => Promise<void>): void {
  const run = () => work().catch((e) => console.error('[masa] the letters', (e as Error).message));
  try { after(run); } catch { void run(); }
}
/** True where it is this one's turn; otherwise whoever has it was told to look again. */
async function begin(db: Back, id: string): Promise<boolean> {
  for (let i = 0; i < 12; i++) {
    const { data, rev } = await stands<Waiting>(db, file(id)), taken = !!data?.busy && Date.now() - data.busy < TURN;
    if (data?.end || (taken && data.again)) return false;
    if (await over(db, file(id), taken ? { ...data, again: true } : { sent: data?.sent ?? {}, back: data?.back ?? 0, busy: Date.now() }, rev)) return !taken;
  }
  return false;
}
/** `home` is the address of ours the letters lead to. */
export async function tend(db: Back, id: string, home: string): Promise<void> {
  if (!postOn() || !(await begin(db, id))) return;
  for (let round = 0; round < 5; round++) {
    const p = await db.person(id), desk = p && ((await opened(db, id)).profile as Desk | null), now = Date.now(), on = !!p && p.morning > 0 && p.yes > 0 && !!desk && Array.isArray(desk.items);
    const want = new Map((on ? letters({ ...desk, name: p.name }, p.morning, now) : []).filter((l) => l.at > now + SOON).map((l) => [l.day, l])), was = (await stands<Waiting>(db, file(id))).data, had = was?.sent ?? {}; let back = was?.back ?? 0;
    // What has gone, or goes this minute, is not touched any more; it is remembered a few days, so that its day is not written to twice.
    const sent: Waiting['sent'] = {}, note = async () => { const x = await amend<Waiting>(db, file(id), (x) => (x.end ? null : { ...x, sent: { ...sent }, back, busy: Date.now() })); return !!x && !x.end; };
    for (const [day, x] of Object.entries(had)) {
      if (x.at <= now + SOON) { if (x.at > now - 3 * 864e5) sent[day] = x; want.delete(day); continue; }
      if (want.get(day)?.mark === x.mark) { sent[day] = x; want.delete(day); continue; }
      if (await takeBack(x.id)) back++; else { sent[day] = x; want.delete(day); }
      await rest();
    }
    if (!(await note())) return;
    const en = desk?.lang === 'en';
    for (const l of want.values()) {
      const at = await wait(p!.mail, { subject: l.subject, lines: l.lines, at: l.at, open: [en ? 'Open my desk' : 'Masamı aç', home + '/dashboard'], off: [en ? 'Stop these letters' : 'Bu mektupları kapat', offOf(p!, home)], key: hidden([id, l.day, l.mark, back].join('\n')) });
      if (!at) break;
      sent[l.day] = { mark: l.mark, id: at, at: l.at };
      // They are leaving. What was written down is taken back over there, this one here.
      if (!(await note())) { await takeBack(at); return; }
      await rest();
    }
    const left = await amend<Waiting>(db, file(id), (x) => (x.end ? null : x.again ? { sent: x.sent, back: x.back, busy: Date.now() } : { sent: x.sent, back: x.back }));
    if (!left?.busy || left.end) return;
  }
}
/** All of them taken back, and what was known of them forgotten: they are leaving. */
export async function still(db: Back, id: string): Promise<void> {
  const data = await amend<Waiting>(db, file(id), (x) => ({ ...x, end: true })); if (!data) return;
  for (const x of Object.values(data.sent)) if (x.at > Date.now()) { await takeBack(x.id); await rest(); }
  await shut(db, file(id));
}
