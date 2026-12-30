import { createHash } from 'node:crypto';
import { datesOf, dayAt, hourOf, lastTold, later, zoneOf, type Dated, type Desk } from './dates';

/**
 * THE LETTER OF THE MORNING (C190). The desk is silent while it is closed, and somebody who tells a day in two minutes has no reason to open it to see what the
 * next one holds. So whoever wants it is written to, at their own hour: on a day that has something in it, on the day after something nothing was heard of,
 * and once where they have been quiet for three days. Never otherwise, and never twice about the same.
 *
 * The letters of the next two weeks are written when the desk is, and wait at the post. Each is known by what it says: one that would say something else is
 * taken back and written anew (`tend.ts`).
 */
export type Letter = { day: string; at: number; subject: string; lines: string[]; mark: string };
export const AHEAD = 14, QUIET = 3;
const MOST = 6;
export function letters(p: Desk, hour: number, now: number): Letter[] {
  const zone = zoneOf(p.zone), en = p.lang === 'en', t = (a: string, b: string) => (en ? a : b), today = dayAt(now, zone), all = datesOf(p, now - 3 * 864e5, now + (AHEAD + 2) * 864e5);
  const clock = (d: Dated) => (d.at === undefined ? '' : new Date(d.at).toLocaleTimeString(en ? 'en-GB' : 'tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: zone }) + ' ');
  const told = lastTold(p), quiet = told ? later(dayAt(told, zone), QUIET) : '', out: Letter[] = [], hello = p.name.trim() && !p.name.includes('@') ? t('Good morning ', 'Günaydın ') + p.name.trim().split(/\s+/)[0] + '.' : t('Good morning.', 'Günaydın.');
  const reviews = p.items.flatMap((n) => n.decision && !n.decision.outcome && Number.isFinite(n.decision.review) ? [n.decision.review] : []);
  for (let i = 0; i < AHEAD; i++) {
    const day = later(today, i), at = hourOf(day, hour, zone); if (at <= now) continue;
    // What is over before the letter comes is not of the day any more. What was told and not heard of since is asked of once, the morning after.
    const review = reviews.some((r) => dayAt(r, zone) === day);
    const due = reviews.some((r) => dayAt(r, zone) === later(day, -1) || (r <= at && dayAt(r, zone) === day));
    const mine = all.filter((d) => d.day === day && !d.over && (d.at === undefined || d.at > at)), past = all.filter((d) => d.day === later(day, -1) && d.open), still = day === quiet; if (!mine.length && !past.length && !still && !review && !due) continue;
    const row = (d: Dated) => clock(d) + d.title, more = (n: number) => (n > 0 ? '\n' + t(`and ${n} more`, `ve ${n} iş daha`) : ''), first = mine.find((d) => d.at !== undefined) ?? mine[0] ?? past[0];
    const subject = mine.length ? t('Today: ', 'Bugün: ') + row(first) + (mine.length > 1 ? t(` and ${mine.length - 1} more`, ` ve ${mine.length - 1} iş daha`) : '') : past.length ? t('How did it go: ', 'Nasıl geçti: ') + first.title : due || review ? t('How did your plan work out?', 'Planın nasıl gitti?') : t('How are your days?', 'Günlerin nasıl geçiyor?');
    const lines = [hello, ...(mine.length ? [t('Today', 'Bugün') + '\n' + mine.slice(0, MOST).map(row).join('\n') + more(mine.length - MOST)] : []), ...(past.length ? [t('Yesterday', 'Dün') + '\n' + past.slice(0, MOST).map((d) => d.title).join('\n') + more(past.length - MOST), t('How did it go? Two sentences are enough, I write down the rest.', 'Nasıl geçti? İki cümle yeter, gerisini ben yazarım.')] : still && !review && !due ? [t('You have told me nothing for three days. Two minutes are enough. I will not write about this again.', 'Üç gündür bir şey anlatmadın. İki dakika yeter. Bunu bir daha yazmam.')] : [])];
    if (due) lines.push(t('Open This week to record what you chose and whether you finished on time.', 'Bu hafta bölümüne girip hangi yolu seçtiğini ve hedefine zamanında ulaşıp ulaşmadığını kaydet.'));
    else if (review) lines.push(t('Your weekly review opens today in This week.', 'Bugün Bu hafta bölümünde planının sonucunu soracağım.'));
    out.push({ day, at, subject: subject.slice(0, 160), lines, mark: createHash('sha256').update([at, subject, ...lines].join('\n')).digest('hex').slice(0, 24) });
  }
  return out;
}
