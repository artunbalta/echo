/**
 * Whose life, in which country (C161): the official pages of America, Turkey, Europe, the Netherlands and Germany as they stood on the 27th of December 2026,
 * and people from six countries who are made up. Nothing goes out to a network.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { cover, happenings, headline, matters, rows, summary } from '../src/app/(village)/dashboard/official';
import type { Source } from '../src/app/(village)/dashboard/outside';
import { FACT, mind, TOPIC, zoneOf } from '../src/app/(village)/dashboard/topics';
import { door, pace, refused, robots, type Net } from '../src/lib/disari/getir';
import { fresh, LIST } from '../src/lib/disari/izin';
import { leaf, take, type Answer } from '../src/lib/disari/kaynak';
import { lean, look, waiting, type Kept, type Store } from '../src/lib/disari/nobet';
import { gazette, num } from '../src/lib/disari/ulkeler';
import { at, body, desk, GAZETTE, gazetted, IDS, issue, page, PEOPLE, read, seen } from '../../../research/kapsam/kurgu';

const DAY = 864e5, t = at(12, 27, 10), of = (all: Source[], id: string) => all.find((s) => s.policy.sourceId === id)!, first = await gazetted(at(12, 27), seen(at(12, 27)));
const facts = (id: string) => of(first, id).versions.at(-1)!.fields.facts!, say = (all: Source[], when: number, p: Parameters<typeof matters>[0]) => matters(p, all, when).flatMap((n) => n.lines.map((h) => headline(h, when)));

test('the real pages of six publishers: every line that is looked for is there', () => {
  const ids = IDS.filter((id) => !id.startsWith('izin') && !id.startsWith('govuk')); assert.deepEqual(Object.assign({}, ...[...ids, 'govuk.asgari', 'govuk.vergi'].map(facts)), {
    'us.h1b.kayit': '2026-03-04..2026-03-19', 'us.h1b.ucret': '215', 'us.opt.sonra': '60', 'us.opt.once': '90', 'us.vergi.son': '..2026-04-15', 'us.saglik.kayit': '2026-11-01..2027-01-15', 'us.saglik.bas': '..2027-01-31', 'schengen.ucret': '90', 'nl.calisan.maas': '5942:2026-01-01..2026-12-31', 'nl.calisan.genc': '4357:2026-01-01..2026-12-31',
    'nl.asgari.saat': '14.71:2026-01-01..|14.99:2026-07-01..', 'de.asgari.saat': '13.9:2026-01-01..', 'tr.asgari.net': '36521.1:2027-01-01..2027-12-31', 'tr.asgari.brut': '42966:2027-01-01..2027-12-31', 'gb.asgari.saat': '12.71:2026-04-01..|13.21:2027-04-01..', 'gb.vergi.son': '..2027-01-31',
  }); assert.ok(first.every((s) => !s.checks[0]?.lost)); assert.deepEqual([num('36.521,10', true), num('1,035', false), num('14.99', false)], ['36521.1', '1035', '14.99']);
});
test('every fact has a topic, every topic a country and somewhere we look or say why not', () => {
  for (const [k, f] of Object.entries(FACT)) { assert.ok(f.topics.every((x) => TOPIC[x]), k); if (f.of) assert.ok(FACT[f.of], k); } for (const id of Object.keys(TOPIC)) assert.ok(LIST.some((w) => w.entity.topics.includes(id) && (w.read || w.leaves || w.policy.why)), id); for (const w of LIST) assert.ok(w.entity.topics.every((x) => TOPIC[x] || ['fon', 'arastirma'].includes(x)), w.policy.sourceId);
  assert.deepEqual(['tr.asgari', 'us.vergi', 'gb.vergi'].map(zoneOf), ['Europe/Istanbul', 'America/New_York', 'Europe/London']);
});
test('people from everywhere: each hears what is theirs, and nobody what is another’s', () => {
  assert.deepEqual(say(first, t, PEOPLE.defne), ['Aylık net asgari ücret 1 Ocak’ta ₺36.521,10 oluyor.', 'Aylık brüt asgari ücret 1 Ocak’ta ₺42.966 oluyor.', '25 Aralık’ta yayımlandı: Asgari Ücret Tespit Komisyonu Kararı']);
  const n = matters(PEOPLE.noah, first, t); assert.deepEqual(n.map((x) => [x.title, x.house, x.lang]), [['Amerika sağlık sigortası', 'HealthCare.gov', 'en']]); assert.equal(headline(n[0].lines[0], t), 'Kayıt için son gün 15 Ocak, 19 gün kaldı.'); assert.equal(n[0].lines[0].odd, '2027-01-31', 'the page gives another day at its head, and that is kept');
  assert.deepEqual(say(first, t, PEOPLE.owen), ['21 yaş ve üstüne saatlik asgari ücret 1 Nisan’da artıyor: £12,71 yerine £13,21.', 'İnternetten beyan için son gün 31 Ocak, 35 gün kaldı.']); for (const k of ['aras', 'selin', 'bora', 'emine'] as const) assert.deepEqual(matters(PEOPLE[k], first, t), [], k);
  assert.match(summary(cover(PEOPLE.aras, first, t)!, false), /^2 resmî sayfaya baktım, sana dokunan yeni bir şey yok\.$/); assert.deepEqual(cover(PEOPLE.bora, first, t)!.credit, [{ text: '© European Union, CC BY 4.0. Kısaltıldı.', url: 'https://creativecommons.org/licenses/by/4.0/' }]);
});
test('where somebody lives is heard, and only then taken', () => {
  const is = (...s: string[]) => { const m = mind(desk(...s), t); return [m.home ?? '-', m.topics.map((x) => x.topic + (x.by ? '~' : '') + (x.has ? '+' : '')).join(), m.elsewhere.join()].join(' '); };
  const L: [string[], string][] = [
    [['Asgari ücret ne kadar olacak acaba?'], '- tr.asgari~ '], [['Berlin’de çalışıyorum.', 'Asgari ücret yetmiyor.'], 'DE de.asgari '], [['Texas’ta yaşıyorum.', 'Asgari ücret burada düşük.'], 'US  Amerika asgari ücreti'], [['Lizbon’da yaşıyorum.', 'Asgari ücret burada da az.'], '-  Portekiz asgari ücreti'], [['Lizbon’da yaşıyorum.', 'Vergi beyanımı vereceğim.'], '-  '],
    [['H-1B için şirketim başvuracak.'], '- us.h1b '], [['H1B vizem çıktı!'], '- us.h1b+ '], [['Boston’da yüksek lisans okuyorum.', 'OPT başvurumu yapacağım.'], 'US us.opt '], [['Chicago’da master yapıyorum, öğrenci vizem var.', 'Mezun olunca burada kalıp çalışmak istiyorum.'], 'US us.opt~ '], [['Almanya’da yaşıyorum.', 'Amerika çalışma vizesine başvuracağım.'], 'DE us.h1b '],
    [['İstanbul’da yaşıyorum.', 'Öğrenci vizesine başvuracağım, Londra’da okumak istiyorum.'], 'TR ogrenci '], [['İstanbul’da yaşıyorum.', 'Öğrenci vizesine başvuracağım.'], 'TR  '], [['Turist vizesiyle İtalya’ya gideceğiz.'], '- schengen '], [['Avustralya vizesine başvurdum.'], '-  Avustralya vizesi'], [['Amsterdam’da iş buldum, çalışma izni gerekiyor.'], '- nl.calisan '],
    [['Bedelli askerlik yapacağım.'], '- tr.asker '], [['KYK yurdunda kalıyorum.'], '- tr.yurt '], [['Kredi kartı borcum çok birikti.'], '- tr.kart '], [['Kardeşim askere gitti.'], '-  '], [['Yurt dışına çıkmak istiyorum.'], '-  '], [['Roman okuyorum bu aralar.'], '-  '], [['Abdullah ile çalışıyorum.'], '-  '], [['Bursa başvurdum, cevap bekliyorum.'], '-  '], [['Ukrayna’da savaş var.'], '-  '],
  ]; for (const [s, want] of L) assert.equal(is(...s), want, s.join(' '));
  assert.deepEqual(mind(desk('Bedelli askerlik yapacağım.'), t + 500 * DAY).topics, [], 'what was on somebody’s mind long ago is not asked about for ever');
});
test('where we may not look it is said, by name', () => {
  assert.equal(summary(cover(desk('KPSS çalışıyorum.'), first, t)!, false), 'ÖSYM sınav takvimi için resmî sayfaya iznim olmadığı için bakmıyorum.'); const c = cover(desk('Almanya çalışma vizesine başvuracağım.'), first, t)!; assert.deepEqual(c.rows.map((r) => [r.stand, r.why]), [['izin', 'Site makineleri geri çeviriyor.']]); assert.deepEqual(c.credit, []);
});
test('a wage turns with the year, there where it is paid', () => {
  assert.deepEqual(say(first, at(12, 31, 20), PEOPLE.defne)[0], 'Aylık net asgari ücret 1 Ocak’ta ₺36.521,10 oluyor.'); assert.deepEqual(say(first, at(12, 31, 22), PEOPLE.defne)[0], 'Aylık net asgari ücret 1 Ocak’ta ₺36.521,10 oldu.', 'at ten in the evening in Greenwich it is the new year in Ankara'); assert.deepEqual(say(first, at(1, 20), PEOPLE.defne), [], 'three weeks into the year it is no news to anybody');
  const de = seen(at(1, 3), first, { 'de.asgari': page('de.asgari', [/Seit 1\. Januar 2026 gilt ein( gesetzlicher)? Mindestlohn von 13,90 Euro/g, 'Seit 1. Januar 2027 gilt ein Mindestlohn von 14,60 Euro']) }); assert.deepEqual(say(de, at(1, 3, 10), PEOPLE.emine), ['Saatlik asgari ücret 1 Ocak’ta €14,60 oldu. Önce €13,90 idi.'], 'what it was is known from the page as it stood before');
  const nl = seen(at(1, 3), first, { 'ind.maas': page('ind.maas', ['for 2026', 'for 2027'], ['5.942,00', '6.100,00']) }); assert.equal(say(nl, at(1, 3, 10), PEOPLE.selin)[0], '30 yaş ve üstüne ayda en az maaş 1 Ocak’ta €6.100 oldu. Önce €5.942 idi.');
});
test('a stretch that is coming, one that is closing, one that is over', () => {
  const h1b = (m: string) => page('uscis.h1b', [/registration period for the FY 2027.*?March&nbsp;19/g, 'registration period for the FY 2028 H-1B cap will open at noon Eastern ' + m]), up = { 'uscis.h1b': h1b('on March 8 and run through 5:00 p.m. Eastern on March 24') }, s = seen(at(1, 28), first, up);
  const line = (d: number, m = 1) => say(seen(at(m, d), s, up), at(m, d, 18), PEOPLE.aras); assert.deepEqual(line(29), ['İşverenin kaydı 8 Mart’ta açılıyor, 24 Mart’ta kapanıyor.']); assert.deepEqual(rows(matters(PEOPLE.aras, s, at(1, 28, 18))[0].lines[0], at(1, 28, 18)), [['Açılıyor', '8 Mart · 39 gün kaldı'], ['Son gün', '24 Mart']]);
  assert.deepEqual(line(10, 3), ['İşverenin kaydı için son gün 24 Mart, 14 gün kaldı.']); assert.deepEqual(line(24, 3), ['İşverenin kaydı için son gün bugün.']); assert.deepEqual(line(26, 3), []);
  const tax = seen(at(1, 28), first, { 'irs.vergi': page('irs.vergi', [/April(&nbsp;| )15, 2026/g, 'April 15, 2027']) }); assert.ok(say(tax, at(1, 28, 18), PEOPLE.noah).includes('Beyan için yeni tarih: 15 Nisan 2027.')); assert.ok(say(seen(at(3, 5), tax, { 'irs.vergi': page('irs.vergi', [/April(&nbsp;| )15, 2026/g, 'April 15, 2027']) }), at(3, 5, 18), PEOPLE.noah).includes('Beyan için son gün 15 Nisan, 41 gün kaldı.'));
  const one = happenings(s, at(1, 28, 18)).find((h) => h.fact === 'us.h1b.kayit')!, two = happenings(seen(at(3, 10), s, up), at(3, 10, 18)).find((h) => h.fact === 'us.h1b.kayit')!; assert.notEqual(one.id, two.id, 'whoever put away that it opens is still told that it closes');
});
test('the gazette: what touches an ordinary life, whose it is, and nothing else', async () => {
  const g = of(first, 'tr.gazete'); assert.deepEqual(Object.values(g.versions.at(-1)!.fields.facts!).map((v) => v.split('|').filter(Boolean)), [
    ['2026-12-18', '/eskiler/2026/12/20261218-7.htm', 'tr.vergi'], ['2026-12-18', '/eskiler/2026/12/20261218-8.htm', 'tr.kart'], ['2026-12-24', '/eskiler/2026/12/20261224-15.pdf', 'tr.dogum'], ['2026-12-25', '/eskiler/2026/12/20261225-6-1.pdf', 'tr.asgari'],
  ]); assert.equal(g.upTo, '2026-12-26'); assert.equal(g.checks.length, 1);
  assert.deepEqual(gazette(body('tr.gazete.20261029'), '2026-10-29'), [], 'on a holiday nothing comes out, and that is not a page we do not understand'); assert.equal(typeof gazette('<p>Bakım</p>', '2026-12-25'), 'string'); assert.equal(typeof gazette(body('tr.gazete.20261225'), '2026-12-24'), 'string', 'another day’s list is not this day’s');
  assert.deepEqual(gazette('<a href="20261225-1.pdf">–– Mersin İli, Yenişehir İlçesinde Sosyal Konut Alanı Hakkında Karar</a><a href="https://elsewhere.example/20261225-2.htm">Asgari Ücret Tespit Komisyonu Kararı</a>', '2026-12-25'), [], 'one plot of land is nobody’s news, and an address that is not the gazette’s is not taken');
  const card = matters(desk('Kredi kartı borcum çok birikti.'), first, t)[0]; assert.equal(card.url, 'https://www.resmigazete.gov.tr/eskiler/2026/12/20261218-8.htm'); assert.match(headline(card.lines[0], t), /^18 Aralık’ta yayımlandı: Kredi Kartı İşlemlerinde Uygulanacak Azami Faiz/);
});
test('nobody came for three weeks: every day of them is read, extra issues too, and a cut way goes on from where it was cut', async () => {
  const g = of(first, 'tr.gazete'), asked: string[] = [], get = (extra: Record<string, Answer> = {}) => async (s: Source, d = '') => { asked.push(d); return issue(extra)(s, d); }, hit = '<a href="20270105M1-3.htm">–– Bedelli Askerlik Hizmetine İlişkin Karar</a>';
  const late = await leaf(g, get({ '20270105': { ok: false, why: '404' }, '20270105M1': { ok: true, body: hit } }), GAZETTE.leaves!, () => at(1, 17)); assert.equal(late.upTo, '2027-01-16'); assert.equal(asked[0], '20261227'); assert.equal(asked.at(-1), '20270117'); assert.ok(asked.includes('20270105M2')); assert.equal(asked.length, 21 * 2 + 1 + 1); assert.deepEqual(say([late], at(1, 17, 10), desk('Bedelli askerlik yapacağım.')), ['5 Ocak’ta yayımlandı: Bedelli Askerlik Hizmetine İlişkin Karar']);
  const cut = await leaf(g, get({ '20270103': { ok: false, why: '503' } }), GAZETTE.leaves!, () => at(1, 17)); assert.equal(cut.upTo, '2027-01-02'); assert.ok(cut.wait); asked.length = 0; const on = await leaf(cut, get(), GAZETTE.leaves!, () => at(1, 18)); assert.equal(asked[0], '20270103'); assert.equal(on.upTo, '2027-01-17'); assert.equal(on.versions.length, g.versions.length, 'a stretch without news makes no version');
  const down = await leaf(g, async () => ({ ok: false, why: '503' }), GAZETTE.leaves!, () => at(1, 17)); assert.deepEqual([down.upTo, down.checks.at(-1)!.result, down.versions.length], ['2026-12-26', 'failed', 1]); let n = 0; const short = await leaf(g, get(), GAZETTE.leaves!, () => at(1, 17) + 1000 * n++, at(1, 17) + 12_000); assert.ok(short.upTo! > '2026-12-26' && short.upTo! < '2027-01-16', 'what does not fit into one round is left for the next'); assert.ok(short.wait);
});
const net = (f: (url: string) => Response, rules: Record<string, Response | string> = {}): Net & { asked: string[]; waited: number[] } => { const asked: string[] = [], waited: number[] = []; return { asked, waited, resolve: async () => ['151.101.0.144'], pause: async (ms) => { waited.push(ms); }, fetch: async (url) => { asked.push(url); const h = new URL(url).hostname; if (url.endsWith('/robots.txt')) { const r = rules[url] ?? rules[h] ?? ''; return typeof r === 'string' ? new Response(r) : r; } return f(url); } }; };
const html = (b: string | Uint8Array, type = 'text/html; charset=utf-8') => new Response(b as BodyInit, { headers: { 'content-type': type } }), spent = () => ({ day: '', asked: 0, bytes: 0 }), src = (id: string) => fresh(LIST.find((w) => w.policy.sourceId === id)!);
test('the door: a page is read in its own letters, by the rules of its own house', async () => {
  const get = (n: Net, s: Source, leaf?: string) => door(n, spent(), () => t)(s, leaf), old = Uint8Array.from([...Buffer.from('<meta http-equiv="Content-Type" content="text/html; charset=windows-1254"><p>Asgari '), 0xdc, ...Buffer.from('cret, '), 0xdd, 0xfe, ...Buffer.from('</p>')]), a = await get(net(() => html(old, 'text/html')), src('tr.gazete'), '20261225'); assert.ok(a.ok === true && /Asgari Ücret, İş/.test(a.body), 'the gazette is written in letters of its own');
  const g = src('tr.gazete').policy; assert.equal(refused('https://www.resmigazete.gov.tr/eskiler/2026/12/20261225.htm', g, '20261225'), null); for (const l of [undefined, '20261226', '../../x', '20261225M9', '20261225/../..']) assert.ok(refused('https://www.resmigazete.gov.tr/eskiler/2026/12/20261225.htm', g, l), String(l)); assert.ok(refused('https://www.resmigazete.gov.tr/eskiler/{y}/{m}/{leaf}.htm', g));
  assert.deepEqual(await get(net(() => new Response('{}', { headers: { 'content-type': 'application/json' } })), src('irs.vergi')), { ok: false, why: 'beklenen biçim değil' });
  const moved = (to: string) => ({ 'https://www.uscis.gov/robots.txt': new Response('', { status: 302, headers: { location: to } }) }), n = net(() => html('<p>a</p>'), { ...moved('/files/robots.txt'), 'https://www.uscis.gov/files/robots.txt': 'User-agent: *\nDisallow: /working' }); assert.match(((await get(n, src('uscis.opt'))) as { why: string }).why, /^403/, 'the rules are read where they are kept'); assert.equal(((await get(net(() => html('x'), moved('https://elsewhere.example/robots.txt')), src('uscis.opt'))) as { why: string }).why, 'kapı kuralları okunamadı');
});
test('who asks for time between two pages gets it', async () => {
  const txt = 'User-agent: slow\nCrawl-delay: 15\n\nUser-agent: *\nDisallow: /x\nCrawl-delay: 10'; assert.deepEqual([pace(txt), pace(txt, 'slow'), pace(''), robots(txt, '/x'), robots(txt, '/x', 'slow'), robots('User-agent: a\nCrawl-delay: 5\nUser-agent: *\nDisallow: /', '/y', 'a')], [10, 15, 0, false, true, true]);
  let now = t; const n = net(() => html('<p>a</p>'), { 'www.uscis.gov': txt, 'www.bmas.de': 'User-agent: *\nCrawl-delay: 180' }), get = door(n, spent(), () => now); await get(src('uscis.opt')); now += 3000; await get(src('uscis.h1b')); assert.ok(n.waited.includes(7000)); await get(src('de.asgari')); now += 5000; const count = n.asked.length, later = await get(src('de.asgari')); assert.deepEqual(later, { ok: 'later' }); assert.equal(n.asked.length, count); const s = of(first, 'de.asgari'); assert.equal(take(s, later, read('de.asgari'), now), s, 'to be asked to wait is not to have failed');
});
test('the watch of all of them: spread over the houses, each on its own leave', async () => {
  const all = (u: string) => { const w = LIST.find((x) => x.read && u === `https://${x.policy.origin}${x.policy.paths![0]}`); return w ? (w.policy.takes === 'html' ? html(body(w.policy.sourceId)) : new Response(body(w.policy.sourceId), { headers: { 'content-type': 'application/json' } })) : new Response('', { status: 404 }); }, store: Store & { kept: Kept | null } = { kept: null, read: async () => store.kept, write: async (k) => { store.kept = k; }, turn: async () => true }, n = net(all);
  await look(store, n, () => at(12, 27)); const s = store.kept!.sources; assert.ok(s.filter((x) => IDS.includes(x.policy.sourceId)).every((x) => x.versions.length === 1)); const order = n.asked.filter((u) => !u.endsWith('robots.txt')).map((u) => new URL(u).hostname), us = order.flatMap((h, i) => (h === 'www.uscis.gov' ? [i] : [])); assert.ok(us.every((x, i) => !i || x - us[i - 1] > 1), 'nobody is asked twice running'); assert.ok(order.slice(-29).every((h) => h === 'www.resmigazete.gov.tr'), 'what takes long comes last');
  const gone = seen(at(1, 8), s, { 'izin.ab': page('izin.ab', [/Creative Commons Attribution 4\.0 International/g, 'some other']) }); assert.ok(!waiting(gone, at(1, 20)).some((x) => x.policy.sourceId === 'ab.schengen'), 'without leave the page is not looked at'); assert.ok(waiting(gone, at(1, 20)).some((x) => x.policy.sourceId === 'ind.maas'), 'and nobody else pays for it'); assert.match(summary(cover(PEOPLE.bora, gone, at(1, 20))!, false), /iznim olmadığı için bakmıyorum/);
  assert.ok(JSON.stringify(lean(s, t)).length < 90_000);
});
