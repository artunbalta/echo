import { createHash } from 'node:crypto';
import { datesOf, type Desk } from './dates';

/**
 * THE CALENDAR IN THEIR PHONE (C190): what they told that has a day, in the shape every calendar reads (RFC 5545), at an address of their own. Only the name,
 * the day and the hour are in it: not what they said, nor who said it. What came out of a calendar of theirs is not sent back to it.
 */
const DAY = 864e5, stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '');
const plain = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/([\\;,])/g, '\\$1');
/** No line is longer than seventy-five bytes, and no letter is cut in two. */
const folded = (line: string): string => { const out: string[] = []; let now = '', size = 0; for (const c of line) { const n = Buffer.byteLength(c); if (size + n > 74) { out.push(now); now = ' '; size = 1; } now += c; size += n; } return [...out, now].join('\r\n'); };
export function feed(p: Desk, id: string, now: number): string {
  const en = p.lang === 'en', since = stamp(p.updated || now), out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forenod//Desk//' + (en ? 'EN' : 'TR'), 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'NAME:Forenod', 'X-WR-CALNAME:Forenod', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const d of datesOf(p, now - 90 * DAY, now + 400 * DAY)) {
    if (d.theirs || !d.planned) continue;
    const day = d.day.replaceAll('-', ''), next = new Date(Date.parse(d.day + 'T12:00:00Z') + DAY).toISOString().slice(0, 10).replaceAll('-', '');
    out.push('BEGIN:VEVENT', 'UID:' + createHash('sha256').update(id + '\n' + d.id).digest('hex').slice(0, 32) + '@forenod.com', 'DTSTAMP:' + since, ...(d.at !== undefined ? ['DTSTART:' + stamp(d.at), 'DTEND:' + stamp(d.at + (d.long ?? 60) * 6e4)] : ['DTSTART;VALUE=DATE:' + day, 'DTEND;VALUE=DATE:' + next, 'TRANSP:TRANSPARENT']), 'SUMMARY:' + plain(d.title), ...(d.at !== undefined ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + plain(d.title), 'TRIGGER:-PT30M', 'END:VALARM'] : []), 'END:VEVENT');
  }
  return [...out, 'END:VCALENDAR'].map(folded).join('\r\n') + '\r\n';
}
