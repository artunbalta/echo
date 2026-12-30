/** What the desk does while it is closed (C190): the calendar in the phone and the letter of the morning. Invented people, and nothing goes out of this process. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
const { datesOf, dayAt, hourOf, zoneOf } = await import('../src/lib/desk/dates.ts');
const { feed } = await import('../src/lib/desk/feed.ts');
const { letters } = await import('../src/lib/desk/morning.ts');

const Z = 'Europe/Istanbul', at = (s: string) => Date.parse(s + '+03:00'), iso = (s: string) => new Date(at(s)).toISOString();
const page = (id: string, s: string) => ({ id, kind: 'journal', title: '', text: '', src: 'El ile', at: iso(s), links: [] });
const plan = (id: string, title: string, s: string, x: object = {}) => ({ id, title, kind: 'meetings', text: title, src: 'El ile', at: iso(s), links: [], filled: true, day: true, state: 'olacak', from: ['g'], who: [], ...x });
const desk = (items: object[], x: object = {}) => ({ name: 'Defne', zone: Z, items: [page('g', '2026-12-29T20:00:00'), ...items], ...x }) as never;
const NOW = at('2026-12-29T20:05:00');

test('a day is the day where they are, also on the night the clocks change', () => {
  assert.equal(dayAt(Date.parse('2026-12-29T21:30:00Z'), Z), '2026-12-30');
  assert.equal(dayAt(Date.parse('2026-12-29T21:30:00Z'), 'America/New_York'), '2026-12-29');
  assert.equal(new Date(hourOf('2026-12-30', 8, Z)).toISOString(), '2026-12-30T05:00:00.000Z');
  assert.equal(new Date(hourOf('2027-03-28', 8, 'Europe/London')).toISOString(), '2027-03-28T07:00:00.000Z');
  assert.equal(new Date(hourOf('2027-03-14', 8, 'America/New_York')).toISOString(), '2027-03-14T12:00:00.000Z');
  assert.equal(zoneOf('Mars/Base'), 'UTC');
  assert.equal(zoneOf(undefined), 'UTC');
});

test('the calendar holds what was told beforehand: a clock is a moment, a day is a day, and what was called off or is already in theirs is not there', () => {
  const p = desk([plan('a', "Pelin'le logo; çizim, kahve", '2026-12-30T14:00:00', { clock: true }), plan('b', 'Balıkesir’e gidiş', '2027-01-03T12:00:00'), plan('c', 'Dişçi', '2027-01-04T10:00:00', { clock: true, state: 'olmadi' }), plan('d', 'Onur’la konuşma', '2026-12-29T12:00:00', { state: 'oldu' }), plan('e', 'Belki', '2026-12-29T12:00:00', { day: undefined, loose: 'bir ara' }), { id: 'f', kind: 'events', title: 'Toplantı', text: '', src: 'Takvim', external: 'x1', at: iso('2026-12-31T11:00:00'), links: [] }]);
  const s = feed(p, 'kisi', NOW), rows = s.split('\r\n');
  assert.equal(rows.filter((r) => r === 'BEGIN:VEVENT').length, 2);
  assert.ok(rows.includes("SUMMARY:Pelin'le logo\\; çizim\\, kahve"));
  assert.ok(rows.includes('DTSTART:20261230T110000Z') && rows.includes('DTEND:20261230T120000Z') && rows.includes('TRIGGER:-PT30M'));
  assert.ok(rows.includes('DTSTART;VALUE=DATE:20270103') && rows.includes('DTEND;VALUE=DATE:20270104'));
  assert.ok(!/Dişçi|Onur|Belki|Toplantı/.test(s));
  assert.equal(s, feed(p, 'kisi', NOW), 'the same desk gives the same calendar');
  assert.notEqual(/UID:(\S+)/.exec(s)![1], /UID:(\S+)/.exec(feed(p, 'baska', NOW))![1]);
});

test('no line of it is longer than the rule allows, and nothing in a title can open a line of its own', () => {
  const s = feed(desk([plan('a', 'Şükrü’nün çok uzun başlıklı görüşmesi '.repeat(3) + '\r\nEND:VEVENT', '2026-12-30T14:00:00', { clock: true })]), 'k', NOW);
  for (const l of s.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.equal(s.split('\r\n').filter((l) => l === 'END:VEVENT').length, 1);
  assert.match(s.replace(/\r\n /g, ''), /Şükrü’nün çok uzun başlıklı/);
});

test('a desk that speaks English says its days in English', () => {
  const p = desk([plan('a', 'Dükkân görüşmesi', '2026-12-30T14:00:00', { clock: true })], { lang: 'en', words: { 'Dükkân görüşmesi': 'Meeting about the shop' } });
  assert.match(feed(p, 'k', NOW), /SUMMARY:Meeting about the shop/);
  const [l] = letters(p, 8, NOW);
  assert.equal(l.subject, 'Today: 14:00 Meeting about the shop'); assert.equal(l.lines[0], 'Good morning Defne.');
});

test('a letter comes on a day that has something, the morning after what was not heard of, and once after three quiet days', () => {
  const p = desk([plan('a', "Pelin'le logo", '2026-12-30T14:00:00', { clock: true }), plan('b', 'Dükkâna bakmak', '2027-01-08T11:30:00', { clock: true }), plan('c', 'Kira sözleşmesi', '2027-01-08T12:00:00')]);
  const l = letters(p, 8, NOW);
  assert.deepEqual(l.map((x) => x.day), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-08', '2027-01-09']);
  assert.equal(new Date(l[0].at).toISOString(), '2026-12-30T05:00:00.000Z');
  assert.equal(l[0].subject, "Bugün: 14:00 Pelin'le logo");
  assert.equal(l[1].subject, "Nasıl geçti: Pelin'le logo");
  assert.match(l[2].lines.join('\n'), /Üç gündür/);
  assert.equal(l[3].subject, 'Bugün: 11:30 Dükkâna bakmak ve 1 iş daha');
  assert.match(l[4].lines.join('\n'), /Dün\nKira sözleşmesi\nDükkâna bakmak/);
});

test('nothing to say, nothing is written; what is over before the hour, or was already heard of, is not brought up', () => {
  assert.deepEqual(letters({ name: 'Defne', zone: Z, items: [] }, 8, NOW), []);
  const early = desk([plan('a', 'Uçuş', '2026-12-30T06:30:00', { clock: true }), plan('b', 'Sunum', '2026-12-30T10:00:00', { clock: true, state: 'oldu' })]);
  assert.deepEqual(letters(early, 8, NOW).map((x) => x.day), ['2026-12-31', '2027-01-01'], 'a flight at half past six is asked of the day after, not told of at eight');
  assert.equal(letters(early, 6, NOW)[0].subject, 'Bugün: 06:30 Uçuş');
  assert.deepEqual(letters(desk([plan('a', 'Sergi', '2026-12-30T10:00:00', { clock: true })]), 8, at('2026-12-30T08:01:00')).map((x) => x.day)[0], '2026-12-31', 'its hour went by this morning');
});

test('what the letter says is what it is known by', () => {
  const a = letters(desk([plan('a', 'Sergi', '2026-12-30T10:00:00', { clock: true })]), 8, NOW)[0], b = letters(desk([plan('a', 'Sergi', '2026-12-30T11:00:00', { clock: true })]), 8, NOW)[0], c = letters(desk([plan('a', 'Sergi', '2026-12-30T10:00:00', { clock: true })]), 8, NOW + 36e5)[0];
  assert.notEqual(a.mark, b.mark); assert.equal(a.mark, c.mark);
});
