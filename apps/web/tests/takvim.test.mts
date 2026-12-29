import assert from 'node:assert/strict';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { ahead, crossed, uncrossed } from '../src/app/(village)/dashboard/agenda';
import { booked, calendarLines, entries, rhythm, rows, shown, shy, withoutCalendar } from '../src/app/(village)/dashboard/almanac';
import { toldOf, type Held, type Hinge } from '../src/app/(village)/dashboard/hinges';
import { parseFile, records } from '../src/app/(village)/dashboard/imports';
import { Nights, moment, placeFrom, sleepFrom, slept, weekOf } from '../src/app/(village)/dashboard/measured';
import { addBatch, empty, nextOf, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { plan } from '../src/app/(village)/dashboard/worlds';

const DAY = 864e5, HOUR = 36e5, NOW = new Date(2027, 1, 10, 9).getTime(), two = (n: number) => String(n).padStart(2, '0');
const z = (t: number) => { const d = new Date(t); return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}T${two(d.getUTCHours())}${two(d.getUTCMinutes())}00Z`; };
const ev = (id: string, title: string, at: number, hours = 1, more: string[] = []) => ['BEGIN:VEVENT', 'UID:' + id, 'SUMMARY:' + title, 'DTSTART:' + z(at), 'DTEND:' + z(at + hours * HOUR), ...more, 'END:VEVENT'], book = (...x: string[][]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...x.flat(), 'END:VCALENDAR'].join('\r\n');

test('of an entry its name and its times are kept, and nobody and nothing else that stands in it', async () => {
  const body = book(ev('a', 'Sunum https://meet.example/x-y', NOW + 3 * DAY, 2, ['LOCATION:Karanfil Sokak 5', 'DESCRIPTION:Parola 1234', 'ATTENDEE;CN=Selin Ak:mailto:selin@example.com', 'ORGANIZER;CN=Can:mailto:can@example.com']), ev('eski', 'Çok eski', NOW - 120 * DAY), ev('uzak', 'Çok uzak', NOW + 200 * DAY), ev('iptal', 'Gezi', NOW + 5 * DAY, 1, ['STATUS:CANCELLED']));
  const all = await entries(body, NOW); assert.deepEqual(all.map((e) => [e.title, e.off, e.long / HOUR]), [['Sunum', false, 2], ['Gezi', true, 1]]);
  const items = records('Takvim', shown(all, NOW), []); assert.equal(items.length, 2); assert.doesNotMatch(JSON.stringify(items), /example|Selin|Can\b|Karanfil|1234/);
});
test('what comes again stands on each of its days, less the one that was called off', async () => {
  const start = NOW - 400 * DAY, off = NOW + 6 * DAY; assert.equal((off - start) % (7 * DAY), 0);
  const body = book(ev('ders', 'İspanyolca', start, 1.5, ['RRULE:FREQ=WEEKLY']), ev('ders', 'İspanyolca', off, 1.5, ['RECURRENCE-ID:' + z(off), 'STATUS:CANCELLED']));
  const [e] = await entries(body, NOW); assert.equal(e.times.length, 37); assert.ok(e.times.every((t) => t >= NOW - 90 * DAY && t < NOW + 180 * DAY && t !== off)); assert.equal(rhythm(e.times), 'her hafta');
  const [n] = records('Takvim', shown([e], NOW), []); assert.equal(nextOf(n, NOW), off + 7 * DAY); assert.equal(nextOf(n, off + 8 * DAY), off + 14 * DAY);
  assert.deepEqual(ahead({ ...empty('D'), items: [n] }, NOW).map((x) => x.id), [n.id], 'it is one line, on its next day'); assert.equal(n.text, 'Her hafta');
});
test('a whole day stands on its own day in any zone, and another zone on its own hour', async () => {
  const body = book(['BEGIN:VEVENT', 'UID:t', 'SUMMARY:Tatil', 'DTSTART;VALUE=DATE:20270220', 'DTEND;VALUE=DATE:20270223', 'END:VEVENT'], ['BEGIN:VTIMEZONE', 'TZID:Tokyo', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0900', 'TZOFFSETTO:+0900', 'END:STANDARD', 'END:VTIMEZONE'], ['BEGIN:VEVENT', 'UID:j', 'SUMMARY:Arama', 'DTSTART;TZID=Tokyo:20270221T090000', 'DTEND;TZID=Tokyo:20270221T100000', 'END:VEVENT']);
  const all = await entries(body, NOW); assert.equal(all[0].whole, true); assert.equal(all[0].times[0], +new Date(2027, 1, 20)); assert.equal(all[1].times[0], Date.UTC(2027, 1, 21));
});
test('health, faith, politics and the law are left to them to tick', () => {
  for (const x of ['Dr. Kaya', 'Diş hekimi', 'Terapi', 'MR çekimi', 'Cuma namazı', 'Sendika toplantısı', 'Avukatla görüşme', 'Duruşma', 'GP appointment', 'Therapy', 'Sunday Mass', 'Union meeting', 'Court hearing', 'Zahnarzt', 'Misa']) assert.equal(shy(x), true, x);
  for (const x of ['Tez toplantısı', 'Drama kursu', 'Dişli çark dersi', 'Massage chair delivery', 'Kahve', 'Courtney ile yemek', 'Davalı film', 'Reunion', 'Camilla', 'Seminer', 'Aşık Veysel gecesi']) assert.equal(shy(x), false, x);
});
test('all calendars in one archive are read, and a second time it is the same entries', async () => {
  const now = Date.now(), zip = zipSync({ 'a@example.com.ics': strToU8(book(ev('1', 'Koro', now + DAY))), 'b.ics': strToU8(book(ev('2', 'Maç', now + 2 * DAY))), 'readme.txt': strToU8('x') }), file = () => new File([zip as BlobPart], 'takvim.zip');
  let p = empty('Derya'); for (let i = 0; i < 2; i++) p = addBatch(p, records('Takvim', await parseFile('Takvim', file()), p.items)); assert.deepEqual(p.items.map((n) => n.title).sort(), ['Koro', 'Maç']);
  await assert.rejects(parseFile('Takvim', new File([zipSync({ 'x.txt': strToU8('x') }) as BlobPart], 'y.zip')), /takvim dosyası/);
});
test('Google is asked for no more than that, and its repeats are one', () => {
  const at = (d: number, h = 1) => ({ start: { dateTime: new Date(NOW + d * DAY).toISOString() }, end: { dateTime: new Date(NOW + d * DAY + h * HOUR).toISOString() } });
  const all = rows([{ id: 'k_1', recurringEventId: 'k', summary: 'Koşu', ...at(1) }, { id: 'k_2', recurringEventId: 'k', summary: 'Koşu', ...at(8) }, { id: 'k_3', recurringEventId: 'k', summary: 'Koşu', status: 'cancelled', ...at(15) }, { id: 'e', summary: 'Ev', eventType: 'workingLocation', ...at(2) }, { id: 'i', summary: 'Yemek', status: 'cancelled', ...at(3) }], NOW);
  assert.deepEqual(all.map((e) => [e.title, e.times.length, e.off]), [['Koşu', 2, false], ['Yemek', 1, true]]);
});

const item = (id: string, title: string, at: number, more: Partial<Item> = {}): Item => ({ id, title, kind: 'events', text: 'Takvim kaydı', at: new Date(at).toISOString(), src: 'Takvim', external: id, links: ['me'], ...more });
const uc = (id: string, page: string): Hinge => ({ id, ask: id + '?', by: 'ben', when: '2027-04', p: 0.6, shifts: [], with: [], on: [{ page, quote: 'x' }], why: '', a: { name: 'Olur', text: '', days: undefined }, b: { name: 'Olmaz', text: '' }, weight: 2, bold: 0, work: 0 }) as unknown as Hinge;
const desk = (more: Partial<Profile> = {}): Profile => ({ ...empty('Derya'), items: [{ id: 'g', title: 'Günlük', kind: 'journal', text: 'Bugün sınava çalıştım. Taşınmayı düşünüyorum.', at: new Date(NOW).toISOString(), src: 'El ile', links: ['me'] }], hinges: { at: NOW, of: 'x', pages: ['g'], ground: { days: 'is', city: 'Izmir', pair: false, kids: 0, near: [], works: true, studies: false }, list: [uc('ev', 'g')], shut: [] } as unknown as Held, ...more });

test('the reader is told what stands in the calendar as plans, and a new morning is no new reading', () => {
  const now = Date.now(), p = { ...desk(), items: [...desk().items, item('s', 'Yeterlik sınavı', now + 9 * DAY), item('i', 'Gezi', now + 4 * DAY, { state: 'olmadi' }), item('k', 'Koro', now + DAY, { times: [now + DAY, now + 8 * DAY] })] }, t = toldOf(p)!;
  assert.match(t.text, /Takvimi: planlananlar/); assert.match(t.text, /Gezi, iptal edildi/); assert.match(t.text, /Koro, her hafta/); assert.equal(t.at.find((x) => x.quote.includes('Yeterlik'))!.page, 's');
  const was = Date.now; try { Date.now = () => now + 30 * DAY; assert.equal(toldOf(p)!.of, t.of); } finally { Date.now = was; } assert.notEqual(toldOf(desk())!.of, t.of); assert.doesNotMatch(toldOf(p, undefined, false)!.text, /Takvimi/);
  assert.equal(toldOf({ ...empty('D'), items: [item('s', 'Sınav', now)] }), null, 'a calendar alone is no telling'); assert.equal(calendarLines(p, now).length, 3);
});
test('a week fuller than their own usual has fewer free hours, an empty one no more of them', () => {
  const past = Array.from({ length: 12 }, (_, i) => item('g' + i, 'İş', NOW - (3 + 7 * i) * DAY, { long: 600 })), p = desk(), full = { ...p, items: [...p.items, ...past, item('x', 'Kamp', NOW + 15 * DAY, { long: 700 }), item('y', 'Kamp', NOW + 16 * DAY, { long: 700 })] };
  const b = booked(full, NOW)!; assert.ok(Math.abs(b[2] - (1400 / 60 - 10)) < 1e-9); assert.equal(b.filter((h) => h > 0).length, 1); assert.equal(booked({ ...p, items: [...p.items, past[0]] }, NOW), undefined); assert.deepEqual(plan(full, NOW)!.busy, b); assert.equal(plan(p, NOW)!.busy, undefined);
});
test('taking the calendar back takes with it what was worked out from it alone', () => {
  const p = desk({ items: [...desk().items, item('s', 'Sınav', NOW + 9 * DAY)] }); p.hinges!.list.push(uc('sinav', 's')); const q = withoutCalendar(p, NOW);
  assert.deepEqual(q.items.map((n) => n.id), ['g']); assert.deepEqual(q.hinges!.list.map((h) => h.id), ['ev']); assert.equal(q.hinges!.of, ''); assert.ok(q.deaf!['uc.sinav']); assert.equal(withoutCalendar(q, NOW), q);
});

const rec = (from: string, to: string, value: string, src = 'Saat') => ` <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="${src}" creationDate="${to}" startDate="${from}" endDate="${to}" value="HKCategoryValueSleepAnalysis${value}"/>\n`;
test('a night runs from noon to noon, two devices are one sleep, and lying awake is not sleeping', () => {
  assert.deepEqual(moment('2027-02-01 23:30:00 +0300')!.t, Date.UTC(2027, 1, 1, 20, 30)); assert.equal(moment('2027-02-01 23:30:00 +0300')!.night, moment('2027-02-02 08:00:00 +0300')!.night); assert.notEqual(moment('2027-02-02 13:00:00 +0300')!.night, moment('2027-02-02 08:00:00 +0300')!.night);
  const n = new Nights(NOW), xml = rec('2027-02-01 23:00:00 +0300', '2027-02-02 08:00:00 +0300', 'InBed', 'Telefon') + rec('2027-02-01 23:30:00 +0300', '2027-02-02 03:00:00 +0300', 'AsleepCore') + rec('2027-02-02 02:00:00 +0300', '2027-02-02 06:30:00 +0300', 'AsleepUnspecified', 'Yatak') + rec('2027-02-02 03:00:00 +0300', '2027-02-02 03:20:00 +0300', 'Awake') + rec('2027-02-02 23:30:00 +0300', '2027-02-03 00:30:00 +0300', 'AsleepREM');
  for (let i = 0; i < xml.length; i += 37) n.push(xml.slice(i, i + 37)); const s = n.done()!; assert.equal(s.nights.at(-2), 7); assert.equal(s.nights.filter((h) => h !== null).length, 1, 'an hour is a watch taken off');
});
test('the archive of the phone is read as it runs, under any name, and tells their usual and the last week', async () => {
  let xml = '<?xml version="1.0"?>\n<HealthData>\n'; const d = (t: number, h: string) => new Date(t).toISOString().slice(0, 10) + ' ' + h + ' +0000';
  for (let i = 60; i > 0; i--) xml += rec(d(NOW - i * DAY, '00:00:00'), d(NOW - i * DAY, i <= 7 ? '05:30:00' : '07:00:00'), 'AsleepCore') + ' <Record type="HKQuantityTypeIdentifierStepCount" value="9000"/>\n'.repeat(400);
  const s = (await sleepFrom(new File([zipSync({ 'apple_health_export/dışa aktarılan.xml': strToU8(xml + '</HealthData>') }) as BlobPart], 'dışa aktar.zip'), NOW))!, x = slept({ sleep: s }, NOW)!; assert.deepEqual(x, { usual: 6.6, lately: 5.5, nights: 28 });
  assert.equal(slept({ sleep: s }, NOW + 130 * DAY), null); assert.equal(slept({ sleep: s }, NOW + 20 * DAY)!.lately, undefined); await assert.rejects(sleepFrom(new File([zipSync({ 'a.txt': strToU8('x') }) as BlobPart], 'a.zip'), NOW), /sağlık kaydı/);
  const p = desk(), w = plan(p, NOW, '', { sleep: s })!; assert.equal(w.slept!.usual, 6.6); assert.deepEqual(w.hinges.map((h) => h.odds), plan(p, NOW)!.hinges.map((h) => h.odds)); assert.equal(w.ground.sleep, undefined, 'it is no word of theirs');
});
test('of where they were four numbers are left, from any shape of the file', () => {
  const stay = (a: number, b: number, k: string) => ({ startTime: new Date(a).toISOString(), endTime: new Date(b).toISOString(), visit: { hierarchyLevel: 0, topCandidate: { semanticType: k, placeLocation: { latLng: '38.42°, 27.14°' } } } }), days: ReturnType<typeof stay>[] = [], old: object[] = [];
  for (let i = 28; i > 0; i--) { const m = new Date(2027, 1, 10 - i).getTime(), work = [1, 2, 3].includes(new Date(m).getDay()); if (work) days.push(stay(m - 5 * HOUR, m + 8 * HOUR, 'INFERRED_HOME'), stay(m + 8.7 * HOUR, m + 17.7 * HOUR, 'WORK')); else days.push(stay(m - 5 * HOUR, m + 18 * HOUR, i === 5 ? 'UNKNOWN' : 'HOME')); }
  for (const x of days) old.push({ placeVisit: { location: { semanticType: 'TYPE_' + x.visit.topCandidate.semanticType.replace('INFERRED_', '') }, duration: { startTimestamp: x.startTime, endTimestamp: x.endTime } } });
  const p = placeFrom({ semanticSegments: days })!; assert.equal(p.days, 3); assert.equal(p.hours, 27); assert.equal(p.road, 42); assert.ok(p.away <= 1); assert.doesNotMatch(JSON.stringify(p), /38\.42|27\.14/); assert.deepEqual(placeFrom({ timelineObjects: old }), p); assert.deepEqual(placeFrom(days), p); assert.equal(placeFrom({}), null);
  assert.deepEqual(weekOf({ place: p }, p.at), { hours: 27, road: 42 }); const q = desk(); assert.equal(plan(q, NOW, '', { place: { ...p, at: NOW } })!.ground.road, 42); q.hinges!.ground.road = 15; assert.equal(plan(q, NOW, '', { place: { ...p, at: NOW } })!.ground.road, 15, 'what they told stands');
});
test('told as coming and called off in the calendar: it is asked once, and whichever was wrong goes', () => {
  const at = new Date(NOW + 4 * DAY).toISOString(), told: Item = { id: 'u-p.g.takvim.gezi', title: 'Kapadokya gezisi', kind: 'events', text: 'Pazar Kapadokya gezisi var.', at, src: 'El ile', links: ['me'], derived: true, filled: true, who: [], from: ['g'], state: 'olacak', day: true }, p = { ...empty('D'), items: [told, item('t', 'Kapadokya gezisi', NOW + 4 * DAY, { state: 'olmadi' })] };
  const a = crossed(p, NOW)!; assert.match(a.text, /iptal görünüyor/); assert.deepEqual(uncrossed(p, a.id, true).items.map((n) => n.id), ['t']); assert.deepEqual(uncrossed(p, a.id, false).items.map((n) => n.id), [told.id]);
  for (const off of [true, false]) assert.equal(crossed(uncrossed(p, a.id, off), NOW), undefined); assert.equal(crossed({ ...p, items: [told] }, NOW), undefined);
});
