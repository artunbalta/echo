/**
 * Real official pages, watched (C160): whether they may be looked at, what kind of change it was, that one thing said in five places is said once, and
 * that what we could not see can be seen. The pages are GOV.UK's own, saved on the 27th of December 2026; the people are made up; nothing goes out to a network.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { caught, caughtLine, cover, gaps, happenings, headline, holds, matters, mind, rows, same, stand, summary, type Happening } from '../src/app/(village)/dashboard/official';
import { review, type Source } from '../src/app/(village)/dashboard/outside';
import { AGENT, door, isPublic, MOST, refused, robots, type Net } from '../src/lib/disari/getir';
import { fresh, LIST, stands, under } from '../src/lib/disari/izin';
import { due, take, type Answer } from '../src/lib/disari/kaynak';
import { lean, look, none, waiting, type Kept, type Store } from '../src/lib/disari/nobet';
import { blocks, dayOf } from '../src/lib/disari/resmi';
import { add, at, body, desk, IDS, list, page, PEOPLE, read, seen } from '../../../research/kapsam/kurgu';

const need = createRequire(import.meta.url), only = need.resolve('server-only'); need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as NodeJS.Module; process.env.FORENOD_DESKS = 'memory';
const { mode } = need('../src/lib/disari/depo.ts') as typeof import('../src/lib/disari/depo');
const HOUR = 36e5, DAY = 24 * HOUR, of = (all: Source[], id: string) => all.find((s) => s.policy.sourceId === id)!, facts = (s: Source) => s.versions.at(-1)!.fields.facts!, say = (all: Source[], t: number, p = PEOPLE.lale) => matters(p, all, t).flatMap((n) => n.lines.map((h) => headline(h, t))), UK = LIST.filter((w) => w.policy.origin === 'www.gov.uk'), UKIDS = UK.map((w) => w.policy.sourceId), VISA = ['mezun', 'ogrenci', 'calisan', 'yetenek', 'kurucu'], visas = (l: Happening[]) => l.filter((h) => h.topics.some((x) => VISA.includes(x))), rulesOf = (l: Happening[]) => visas(l).filter((h) => !h.fact.startsWith('duyuru.'));
const first = seen(at(12, 27)), SHORT: [RegExp, string] = [/<p>A Graduate visa lasts for:<\/p>[\s\S]*?<\/ul>/g, '<p>A Graduate visa lasts for 18 months.</p>'.replace(/"/g, '\\"')];

test('the real pages: every line that is looked for is there, and all 181 papers have their day', () => {
  const one = Object.assign({}, ...['govuk.mezun', 'govuk.ogrenci', 'govuk.calisan', 'govuk.yetenek', 'govuk.kurucu'].map((id) => facts(of(first, id))));
  assert.deepEqual(one, { 'mezun.sure': '24:..2026-12-31|18:2027-01-01..', 'mezun.doktora': '36', 'mezun.ucret': '937', 'saglik.yil': '1035', 'mezun.sart': 'bildirim', 'ogrenci.ucret.disari': '558', 'ogrenci.ucret.iceri': '558', 'ogrenci.ay.londra': '1570', 'ogrenci.ay.disi': '1203', 'calisan.maas': '41700', 'calisan.ucret': '819-1865', 'yetenek.ucret': '766', 'kurucu.sure': '36', 'kurucu.ucret.disari': '1357', 'kurucu.ucret.iceri': '1693' });
  const d = of(first, 'govuk.duyuru'); assert.equal(Object.keys(facts(d)).length, 181); assert.equal(d.checks[0].lost, undefined); assert.equal(d.log!.length, 60); assert.ok(first.every((s) => !s.checks[0]?.lost));
  assert.deepEqual([dayOf('HC 791, 10 December 2026'), dayOf('CM7074, April 2007'), dayOf('nothing')], ['2026-12-10', '2007-04', undefined], 'where no day is given none is made up');
  assert.deepEqual(blocks('<p>You can also <a href="/x">switch to a Graduate visa</a>. £1,035&nbsp;now</p><ul><li>one<ul><li>two</li></ul></li></ul><script>three</script>'), ['You can also switch to a Graduate visa. £1,035 now', 'one', 'two']);
});
test('one page, five people: whoever it changes nothing for hears nothing', () => {
  const t = at(12, 27, 10), l = matters(PEOPLE.lale, first, t); assert.equal(l.length, 1); assert.equal(l[0].title, 'İngiltere mezun vizesi'); assert.equal(headline(l[0].lines[0], t), 'Süre 1 Ocak’ta kısalıyor: 2 yıl yerine 18 ay.'); assert.deepEqual(rows(l[0].lines[0], t), [['31 Aralık’a kadar başvurana', '2 yıl · 4 gün kaldı'], ['Sonra başvurana', '18 ay']]); assert.equal(l[0].url, 'https://www.gov.uk/graduate-visa'); assert.ok(l[0].needs && !l[0].unsure);
  for (const k of ['mira', 'tuna', 'kaya', 'ozan'] as const) assert.deepEqual(matters(PEOPLE[k], first, t), [], k); assert.equal(mind(PEOPLE.mira, t).level, 'doktora');
  assert.equal(matters(desk('Londra’dayım, öğrenci vizem var. Mezun olunca burada kalmak istiyorum.'), first, t)[0].unsure, true, 'where what they finish is not known, that is said'); assert.deepEqual(first.map((s) => review(PEOPLE.lale, s, t)).filter(Boolean), [], 'the older kind of card does not take these for its own');
});
test('a visa, an examination, somebody else’s and another country’s', () => {
  const t = at(12, 27), is = (s: string) => { const m = mind(desk('Londra’da yaşıyorum.', s), t); return [m.topics.map((x) => x.topic + (x.has ? '+' : '')).join(), m.elsewhere.join()].join('/'); };
  assert.deepEqual(['Graduate visa başvurusu yapacağım.', 'Mezuniyet vizesine başvurmayı düşünüyorum.', 'Graduate vizem çıktı!', 'Skilled worker için sponsor arıyorum.', 'Global talent vizesi alabilir miyim acaba?', 'Vizelerim başladı.', 'Vizem kötü geçti.', 'Vizeye çalıştım bütün gece.', 'Deren’in öğrenci vizesi çıktı.', 'Kardeşimin vizesi reddedildi.', 'Kanada vizesine başvurdum.', 'Schengen vizem bitiyor.', 'Mezun vizesinden vazgeçtim.', 'Bugün hava güzeldi.'].map(is), ['mezun/', 'mezun/', 'mezun+/', 'calisan/', 'yetenek/', '/', '/', '/', '/', '/', '/Kanada vizesi', 'schengen/', '/', '/']);
  assert.deepEqual(mind(desk('Mezun olunca burada kalmak istiyorum.', 'Öğrenci vizem var.'), t).topics, [], 'not said to be there: no country is taken for them'); assert.deepEqual(mind(desk('Londra’da yaşıyorum.', 'Mezun olunca burada kalıp çalışmak istiyorum.'), t).topics, [], 'who never spoke of a visa may not need one');
  assert.deepEqual(matters(desk('Londra’dayım.', 'Graduate vizem çıktı!'), first, t), [], 'who has it already is not told what it takes to get it');
});
test('the day comes, and the page is written anew: told once as begun, never as changed again', () => {
  assert.equal(same('sure', '24:..2026-12-31|18:2027-01-01..', '18', '2027-01-02'), true); assert.equal(same('sure', '24:..2026-12-31|18:2027-01-01..', '18', '2026-12-30'), false); assert.deepEqual(['2026-12-31', '2027-01-01'].map((d) => holds('24:..2026-12-31|18:2027-01-01..', d)), ['24', '18']);
  let s = seen(at(12, 31, 23), first); assert.deepEqual(rows(matters(PEOPLE.lale, s, at(12, 31, 23))[0].lines[0], at(12, 31, 23))[0][1], '2 yıl · bugün'); s = seen(at(1, 2), s); assert.deepEqual(say(s, at(1, 2, 10)), ['Süre 1 Ocak’ta 18 ay oldu. Önce 2 yıldı.']);
  s = seen(at(1, 4), s, { 'govuk.mezun': page('govuk.mezun', SHORT) }); assert.equal(facts(of(s, 'govuk.mezun'))['mezun.sure'], '18'); const l = rulesOf(happenings(s, at(1, 4, 10))); assert.deepEqual(l.map((h) => h.kind), ['basladi']); assert.equal(l[0].evidence.length, 2, 'the page that still has both halves says the same'); assert.deepEqual(say(s, at(1, 20)), [], 'two weeks on it is how things are');
  const before = matters({ ...PEOPLE.lale, deaf: { ['resmi.' + matters(PEOPLE.lale, first, at(12, 28))[0].lines[0].id]: 1 } }, first, at(12, 28)); assert.deepEqual(before, []);
});
test('one price on four pages is one piece of news, and one voice', () => {
  const up: Record<string, Answer> = Object.fromEntries(['govuk.mezun', 'govuk.calisan', 'govuk.yetenek'].map((id) => [id, page(id, ['£1,035', '£1,100'])])); const s = seen(at(2, 3), seen(at(2, 2), seen(at(2, 1), first), up), up), l = rulesOf(happenings(s, at(2, 3, 10))); assert.equal(l.length, 1); assert.deepEqual([l[0].fact, l[0].kind, l[0].was, l[0].now, l[0].evidence.length, l[0].voices], ['saglik.yil', 'degisti', '1035', '1100', 3, 1]); assert.equal(l[0].publishedAt, null, 'the page does not say when'); assert.equal(l[0].seenBefore, new Date(at(2, 1)).toISOString());
  assert.deepEqual(say(s, at(2, 3, 10)), ['Yılda sağlık ücreti £1.100 oldu. Önce £1.035 idi.']);
});
test('two pages that go on saying different things are not chosen between', () => {
  const up = { 'govuk.mezun': page('govuk.mezun', ['£1,035', '£1,100']) }; let s = seen(at(2, 2), seen(at(2, 1), first), up); s = seen(at(2, 3), s, up); assert.equal(rulesOf(happenings(s, at(2, 3, 10)))[0].kind, 'degisti', 'a day later the others may only be slower');
  s = seen(at(2, 4, 10), s, up); const h = rulesOf(happenings(s, at(2, 4, 11))); assert.deepEqual(h.map((x) => x.kind), ['celiski']); assert.equal(headline(h[0], at(2, 4, 11)), 'Yılda sağlık ücreti: iki resmî sayfa farklı söylüyor, £1.100 ve £1.035.');
});
test('a price seen once is waited on; what much hangs on is not; there and back again is nothing', () => {
  const up = { 'govuk.mezun': page('govuk.mezun', ['£937', '£980']) }, once = seen(at(2, 2), seen(at(2, 1), first), up); assert.deepEqual(rulesOf(happenings(once, at(2, 2, 10))), []); assert.deepEqual(rulesOf(happenings(seen(at(2, 3), once), at(2, 3, 10))), [], 'an hour’s mistake of theirs is never told');
  assert.deepEqual(say(seen(at(2, 3), once, up), at(2, 3, 10)), ['Başvuru ücreti £980 oldu. Önce £937 idi.']); assert.deepEqual(rulesOf(happenings(seen(at(2, 3), once, up), at(3, 20))), [], 'after a month it is no longer news');
  const pay = seen(at(2, 2), seen(at(2, 1), first), { 'govuk.calisan': page('govuk.calisan', ['£41,700', '£43,000']) }); assert.deepEqual(say(pay, at(2, 2, 10), desk('Londra’dayım.', 'Skilled worker vizesi için sponsor arıyorum.')), ['Yılda en az maaş £43.000 oldu. Önce £41.700 idi.']);
});
test('papers: a new one, the same one again, two of one day, an old one put up again, one taken back', () => {
  const P = 'Statement of changes to the Immigration Rules: ', base = seen(at(1, 9), first), t = at(1, 10, 12), news = (f: Parameters<typeof list>[0], was = base, when = t) => { const s = seen(when, was, { 'govuk.duyuru': list(f) }); return [happenings(s, when + HOUR).filter((h) => h.fact.startsWith('duyuru.')).map((h) => headline(h, when)), s] as const; };
  assert.deepEqual(happenings(first, at(12, 27, 10)).filter((h) => h.fact.startsWith('duyuru.')), [], 'what was there at the first look is not news');
  const [one, s1] = news((l) => add(l, P + 'HC 900, 10 January 2027', 'aaaa-0001', at(1, 10, 11))); assert.deepEqual(one, ['10 Ocak tarihli HC 900 değişikliği yayımlandı.']); assert.equal(happenings(s1, t + HOUR).find((h) => h.kind === 'duyuru')!.publishedAt, new Date(at(1, 10, 11)).toISOString());
  assert.deepEqual(news((l) => { add(l, P + 'HC 900, 10 January 2027', 'aaaa-0001', at(1, 10, 11)); add(l, P + 'HC 900, 10 January 2027', 'aaaa-0002', null, 'again'); })[0].length, 1, 'the same paper under two names'); assert.equal(news((l) => { add(l, P + 'HC 900, 10 January 2027', 'aaaa-0001', at(1, 10, 11)); add(l, P + 'HC 901, 10 January 2027', 'aaaa-0003', at(1, 10, 11)); })[0].length, 2, 'two papers of one day are two');
  assert.deepEqual(news((l) => add(l, P + 'HC 535, 29 October 2015', 'aaaa-0004', at(1, 10, 11)))[0], [], 'years old, put up today'); assert.deepEqual(news((l) => { l.links.documents[0].title = l.links.documents[0].title.replace('HC 791', 'HC 792'); })[0], [], 'a number put right is not a new paper');
  assert.deepEqual(news((l) => { l.links.documents[0].withdrawn = true; })[0], ['10 Aralık tarihli HC 791 değişikliği geri çekildi.']); assert.deepEqual(say(s1, t + HOUR, PEOPLE.ozan), one); assert.deepEqual(say(s1, t + HOUR, PEOPLE.kaya), []);
  const again = seen(at(1, 11), s1, { 'govuk.duyuru': list((l) => add(l, P + 'HC 900, 10 January 2027', 'aaaa-0001', at(1, 10, 11))) }); assert.equal(of(again, 'govuk.duyuru').versions.length, 2, 'looked at again it is the same one');
});
test('a sentence that is gone is said to be gone, and never read as nothing', () => {
  const gone = { 'govuk.mezun': page('govuk.mezun', [/pay the £937 application fee/g, 'pay what you are told']) }, s = seen(at(1, 2), first, gone), g = of(s, 'govuk.mezun'); assert.equal(facts(g)['mezun.ucret'], '937', 'what it said stands'); assert.deepEqual(g.checks.at(-1)!.lost, ['mezun.ucret']); assert.equal(stand(g, s, at(1, 2, 10)), 'okunamadi');
  assert.equal(take(g, { ok: 'same' }, read('govuk.mezun'), at(1, 3)).checks.at(-1)!.lost?.length, 1, 'unchanged, and still gone'); assert.match(summary(cover(PEOPLE.lale, s, at(1, 2, 10))!, false), /3 resmî sayfanın 2 tanesini okuyabildim.*1 sayfada aradığım bir satırı bulamadım/);
  const odd = take(of(first, 'govuk.mezun'), { ok: true, body: '{"details":{"parts":[]}}' }, read('govuk.mezun'), at(1, 2)); assert.equal(odd.checks.at(-1)!.result, 'parser'); assert.equal(odd.versions.length, 1); for (const b of ['<html>', '[]', 'null', '{"withdrawn_notice":{"explanation":"x"},"details":{"parts":[]}}']) assert.equal(typeof read('govuk.mezun')(b), 'string');
});
test('where the words changed and we read nothing, that it changed is still written down', () => {
  const s = seen(at(1, 2), first, { 'govuk.mezun': page('govuk.mezun', ['within 8 weeks', 'within 12 weeks']) }), g = of(s, 'govuk.mezun'); assert.equal(g.versions.length, 1); assert.deepEqual(g.checks.at(-1)!.touched, ['overview']); assert.equal(caught(s, at(1, 3)).blind, 1);
  assert.equal(of(seen(at(1, 2), first, { 'govuk.ogrenci': page('govuk.ogrenci', ['£1,570', '£1,600']) }), 'govuk.ogrenci').checks.at(-1)!.touched, undefined, 'what we did read is not a blind spot');
});
test('read another way by us, it has not changed out there', () => {
  const w = LIST.find((x) => x.policy.sourceId === 'govuk.mezun')!, s = { ...of(first, 'govuk.mezun'), policy: { ...w.policy, version: 2 } }, up = page('govuk.mezun', ['£937', '£980']), next = take(take(s, up, w.read!, at(1, 2)), up, w.read!, at(1, 3)); assert.equal(next.versions.at(-1)!.base, true); assert.deepEqual(rulesOf(happenings([next], at(1, 3, 10))).filter((h) => h.kind === 'degisti'), []);
});
test('asked as of a moment, it knows nothing that came later', () => {
  const s = seen(at(1, 10, 12), first, { 'govuk.duyuru': list((l) => add(l, 'Statement of changes to the Immigration Rules: HC 900, 10 January 2027', 'aaaa-0001', at(1, 10, 11))) }); assert.deepEqual(happenings(s, at(1, 10, 11, 59)).filter((h) => h.fact.startsWith('duyuru.')), []); assert.deepEqual(happenings(s, at(12, 27, 8)), [], 'before the first look there is nothing');
});
test('leave: what does not say yes is not looked at, and a yes that is gone stops the rest', () => {
  const now = at(1, 20); assert.deepEqual(LIST.filter((w) => !w.read && !w.leaves).map((w) => [w.policy.sourceId, due(fresh(w), now)]), ['tr.osym', 'tr.tcmb', 'de.goc', 'ukri.cagri', 'oxford.denison'].map((id) => [id, 'denied'])); assert.ok(UK.filter((w) => !w.policy.sourceId.startsWith('izin')).every((w) => w.policy.rests!.length === 2 && w.policy.paths!.length === 1 && w.policy.may.model === 'denied'));
  assert.deepEqual(waiting(UK.map(fresh), now).map((s) => s.policy.sourceId), ['izin.kazima', 'izin.kullanma'], 'before leave is read nothing else is');
  const no = seen(at(1, 5), first, { 'izin.kazima': page('izin.kazima', ['You can scrape GOV.UK', 'You may not scrape GOV.UK']) }); assert.equal(of(no, 'izin.kazima').checks.at(-1)!.result, 'parser'); assert.deepEqual(waiting(no.filter((s) => UKIDS.includes(s.policy.sourceId)), now).map((s) => s.policy.sourceId), ['izin.kazima', 'izin.kullanma']); assert.equal(stand(of(no, 'govuk.mezun'), no, now), 'izin'); assert.match(summary(cover(PEOPLE.lale, no, now)!, false), /3 sayfaya iznim olmadığı için bakmıyorum/);
  const down = seen(at(1, 5), first, { 'izin.kazima': { ok: false, why: '503' } }); assert.ok(stands(of(down, 'govuk.mezun'), down, now), 'out of reach for a while is not a no'); assert.ok(!stands(of(down, 'govuk.mezun'), down, at(2, 20)));
  assert.deepEqual(waiting(first, Date.UTC(2027, 6, 1)), [], 'past the day it was to be read again'); assert.deepEqual(under(first, LIST.filter((w) => w.policy.sourceId !== 'govuk.kurucu')).some((s) => s.policy.sourceId === 'govuk.kurucu'), false, 'taken off the list it leaves with all it had');
  let s = of(first, 'govuk.mezun'), t = at(1, 2); for (let i = 0; i < 3; i++) { s = take(s, { ok: false, why: '403' }, read('govuk.mezun'), t); t = Date.parse(s.wait!) + 1; } assert.equal(due(s, t), 'denied', 'turned away three times, somebody has to look');
});
test('the door opens to what is on the list and to nothing else', () => {
  const p = LIST.find((w) => w.policy.sourceId === 'govuk.mezun')!.policy, ok = 'https://www.gov.uk/api/content/graduate-visa'; assert.equal(refused(ok, p), null);
  for (const u of ['http://www.gov.uk/api/content/graduate-visa', 'https://a:b@www.gov.uk/api/content/graduate-visa', 'https://www.gov.uk:8443/api/content/graduate-visa', 'https://127.0.0.1/api/content/graduate-visa', 'https://[::1]/api/content/graduate-visa', 'https://www.gov.uk.example.com/api/content/graduate-visa', 'https://gov.uk/api/content/graduate-visa', ok + '?to=x', ok + '/', 'https://www.gov.uk/api/content/../../search/all', 'file:///etc/passwd', 'gopher://www.gov.uk/', '//', '']) assert.ok(refused(u, p), u);
  for (const ip of ['151.101.0.144', '2a04:4e42::144']) assert.ok(isPublic(ip), ip); for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '::ffff:151.101.0.144', '64:ff9b::a00:1', '2002:a00:1::', '2001:db8::1', 'fe80::1%en0', 'x', '']) assert.ok(!isPublic(ip), ip);
  const txt = 'User-agent: *\nDisallow: /*/print$\nDisallow: /search/all*\n\nUser-agent: other\nDisallow: /'; assert.deepEqual([robots(txt, '/api/content/graduate-visa'), robots(txt, '/a/print'), robots(txt, '/a/print/b'), robots(txt, '/search/all?x'), robots(`User-agent: x\nUser-agent: ${AGENT}\nDisallow: /api/\nAllow: /api/content/`, '/api/content/a'), robots(`User-agent: ${AGENT}\nDisallow: /`, '/a'), robots('', '/a')], [true, false, true, false, true, false, true]);
});
const ROBOTS = 'User-agent: *\nDisallow: /search/all*';
type Ask = { url: string; init: RequestInit };
const net = (f: (a: Ask) => Response, more: Partial<Net> = {}): Net & { asked: Ask[] } => { const asked: Ask[] = []; return { asked, resolve: async () => ['151.101.0.144'], fetch: async (url, init) => { asked.push({ url, init }); return url.endsWith('/robots.txt') ? new Response(ROBOTS) : f({ url, init }); }, ...more }; };
const reply = (b: string, h: Record<string, string> = {}, status = 200) => new Response(status === 304 ? null : b, { status, headers: { 'content-type': 'application/json; charset=utf-8', ...h } }), grad = () => of(first, 'govuk.mezun'), spent = () => ({ day: '', asked: 0, bytes: 0 });
test('what it asks and what it takes back', async () => {
  const n = net(() => reply(body('govuk.mezun'), { etag: 'W/"1"' })), used = spent(), a = await door(n, used, () => at(1, 2))(fresh(LIST.find((w) => w.policy.sourceId === 'govuk.mezun')!)); assert.ok(a.ok === true && a.etag === 'W/"1"'); assert.deepEqual(n.asked.map((x) => x.url), ['https://www.gov.uk/robots.txt', 'https://www.gov.uk/api/content/graduate-visa']); assert.equal(used.asked, 2);
  assert.deepEqual(Object.keys(n.asked[1].init.headers!).sort(), ['Accept', 'User-Agent']); assert.equal((n.asked[1].init.headers as Record<string, string>)['User-Agent'], 'public-page-watcher/1.0'); assert.deepEqual([n.asked[1].init.redirect, n.asked[1].init.credentials, n.asked[1].init.body], ['manual', 'omit', undefined]);
  const s = { ...grad(), etag: 'W/"1"' }, m = net(() => reply('', {}, 304)); assert.deepEqual(await door(m, spent(), () => at(1, 2))(s), { ok: 'same' }); assert.equal((m.asked[1].init.headers as Record<string, string>)['If-None-Match'], 'W/"1"');
  const whole = net(() => reply(body('govuk.mezun'))); await door(whole, spent(), () => at(1, 2))({ ...s, checks: [{ at: '2027-01-01T00:00:00Z', result: 'same', lost: ['mezun.ucret'] }] }); assert.equal((whole.asked[1].init.headers as Record<string, string>)['If-None-Match'], undefined, 'where a line was missing the page is asked for whole');
});
test('what it turns back from', async () => {
  const why = async (n: Net, used = spent()) => { const a = await door(n, used, () => at(1, 2))(grad()).catch((e) => ({ ok: false as const, why: 'atıldı ' + e.message })); return a.ok === false ? a.why : 'geçti'; };
  assert.equal(await why(net(() => reply('{}', { location: 'https://elsewhere.example/' }, 302))), '302 başka adrese yolluyor'); assert.equal(await why(net(() => reply('{}'), { resolve: async () => ['151.101.0.144', '10.0.0.5'] })), 'iç ağ adresi'); assert.equal(await why(net(() => reply('{}'), { resolve: async () => [] })), 'ad çözülemedi'); assert.equal(await why(net(() => new Response('<p>', { headers: { 'content-type': 'text/html' } }))), 'beklenen biçim değil');
  assert.equal(await why(net(() => reply('x'.repeat(MOST.bytes + 1)))), 'sayfa çok büyük'); assert.equal(await why(net(() => reply('{}', { 'content-length': String(MOST.bytes + 1) }))), 'sayfa çok büyük'); assert.equal(await why(net(() => reply('{}')), { day: '2027-01-02', asked: MOST.day, bytes: 0 }), 'kapı kuralları okunamadı');
  const shut = net(() => reply('{}')), f = shut.fetch; assert.match(await why({ ...shut, fetch: async (u, i) => (u.endsWith('robots.txt') ? new Response('User-agent: *\nDisallow: /api/') : f(u, i)) }), /^403/); assert.equal(await why({ ...shut, fetch: async () => new Response('', { status: 503 }) }), 'kapı kuralları okunamadı');
  const busy = await door(net(() => reply('', { 'retry-after': '7200' }, 429)), spent(), () => at(1, 2))(grad()); assert.deepEqual(busy, { ok: false, why: '429', wait: 7200 }); assert.equal(Date.parse(take(grad(), busy, read('govuk.mezun'), at(1, 2)).wait!) - at(1, 2), 7200_000);
});
type Shelf = Store & { kept: Kept | null; wrote: number };
const store = (k: Kept | null = null, more: Partial<Store> = {}): Shelf => { const s: Shelf = { kept: k, wrote: 0, read: async () => s.kept, write: async (x: Kept) => { s.kept = x; s.wrote++; }, turn: async () => true, ...more }; return s; };
const all = ({ url }: Ask) => { const w = LIST.find((x) => x.read && url.endsWith(x.policy.paths![0])); return w ? reply(body(w.policy.sourceId), { etag: 'W/"' + w.policy.sourceId + '"', ...(w.policy.takes === 'html' ? { 'content-type': 'text/html; charset=utf-8' } : {}) }) : reply('', {}, 404); };
test('the watch: leave first, then the rest; once for everybody; after days away one look and a gap that shows', async () => {
  const s = store(), n = net(all); await look(s, n, () => at(12, 27), UK); assert.equal(n.asked.length, 1 + UKIDS.length); assert.ok(/reuse-govuk-content$/.test(n.asked[1].url) && /terms-conditions$/.test(n.asked[2].url)); assert.equal(s.kept!.sources.filter((x) => x.versions.length).length, UKIDS.length); assert.equal(s.kept!.spent.asked, 1 + UKIDS.length);
  const m = net(all); await look(s, m, () => at(12, 27, 10), UK); assert.equal(m.asked.length, 0, 'nothing is due'); await look(s, m, () => at(12, 27, 16), UK); assert.deepEqual(m.asked.map((x) => x.url.split('/').at(-1)), ['robots.txt', 'immigration-rules-statement-of-changes']);
  const late = net(all); await look(s, late, () => at(1, 12), UK); assert.equal(late.asked.length, 1 + UKIDS.length, 'one look, not the sixteen that were missed'); const g = gaps(of(s.kept!.sources, 'govuk.mezun'), at(1, 12)); assert.deepEqual(g.map((x) => [x.hours, x.to]), [[16 * 24, new Date(at(1, 12)).toISOString()]]);
  const other = net(all); assert.equal(await look(store(s.kept, { turn: async () => false }), other, () => at(2, 1)), null); assert.equal(other.asked.length, 0);
  const broken = store(null, { read: async () => { throw Error('desk not read'); } }), x = net(all); await assert.rejects(look(broken, x, () => at(2, 1))); assert.deepEqual([x.asked.length, broken.wrote], [0, 0], 'what was seen before is not written over');
});
test('out of reach is not without news, and what was missed can be counted', () => {
  let s = seen(at(1, 2), first), t = at(1, 3); for (let i = 0; i < 9; i++, t += DAY) s = seen(t, s, Object.fromEntries(IDS.map((id) => [id, { ok: false, why: '503' }]))); const c = cover(PEOPLE.lale, s, t)!; assert.ok(c.rows.every((r) => r.stand === 'ulasilamadi' && r.gap && r.gap.to === null)); assert.equal(summary(c, false), '3 resmî sayfanın 0 tanesini okuyabildim. 3 sayfaya ulaşamadım.');
  const P = 'Statement of changes to the Immigration Rules: ', back = seen(t, s, { 'govuk.duyuru': list((l) => { add(l, P + 'HC 900, 4 January 2027', 'aaaa-0001', at(1, 4, 9)); l.details.change_history.unshift({ note: 'Added the statement of changes to the Immigration Rules: HC 901, 6 January 2027.', public_timestamp: new Date(at(1, 6)).toISOString() }); }) }), k = caught(back, t); assert.deepEqual([k.published, k.seen, k.missed.map((m) => m.no), k.late.map(Math.round)], [2, 1, ['HC 901'], [8 * 24]]); assert.equal(caughtLine(k), 'Baktığımdan beri 2 duyuru yayımlandı, 1 tanesini kaçırdım. En geç 8 günde gördüm.'); assert.equal(caughtLine(caught(first, at(12, 28))), '', 'nothing published yet, nothing claimed');
});
test('open on the live site, closed everywhere else, and closed for what it does not understand', async () => {
  const is = (e: Record<string, string>) => mode(e as NodeJS.ProcessEnv).kind; assert.deepEqual([{}, { FORENOD_DISARI: 'evet' }, { FORENOD_DISARI: '' }, { VERCEL: '1', VERCEL_ENV: 'preview', FORENOD_DISARI: 'acik' }, { VERCEL: '1', VERCEL_ENV: 'production', FORENOD_DISARI: 'kapali' }, { VERCEL: '1', VERCEL_ENV: 'production', FORENOD_DISARI: '/a.json' }, { FORENOD_DISARI: '/a.json' }, { FORENOD_DISARI: 'acik' }, { VERCEL: '1', VERCEL_ENV: 'production' }].map((e) => is(e as Record<string, string>)), ['kapali', 'kapali', 'kapali', 'kapali', 'kapali', 'kapali', 'ornek', 'acik', 'acik']);
  const m = mode({ VERCEL: '1', VERCEL_ENV: 'production' } as unknown as NodeJS.ProcessEnv); assert.ok(m.kind === 'acik'); if (m.kind !== 'acik') return; const n = net(all), [a, b] = await Promise.all([look(m.store, n, () => at(12, 27)), look(m.store, n, () => at(12, 27))]); assert.equal([a, b].filter(Boolean).length, 1, 'two desks opened at once are one look'); const doors = new Set(LIST.filter((w) => w.read || w.leaves).map((w) => w.policy.origin)).size; assert.equal(n.asked.length, doors + IDS.length + 14 * 2 + 1, 'every door’s rules once, every page once, and of the gazette fourteen days with a look for an extra issue, and today'); assert.equal((await m.store.read())!.sources.length, LIST.length);
});
test('a card is as fresh as its oldest line', () => {
  const up = Object.fromEntries(['govuk.mezun', 'govuk.calisan', 'govuk.yetenek'].map((id) => [id, page(id, ['£1,035', '£1,100'])])), down = { 'govuk.mezun': { ok: false as const, why: '503' }, 'govuk.ogrenci': { ok: false as const, why: '503' } }; let s = seen(at(12, 28), seen(at(12, 27), first), up); s = seen(at(12, 30), seen(at(12, 29), s, { ...up, ...down }), { ...up, ...down });
  const n = matters(PEOPLE.lale, s, at(12, 30, 10))[0]; assert.deepEqual(n.lines.map((h) => h.fact), ['mezun.sure', 'saglik.yil']); assert.equal(n.seen, at(12, 28), 'the health charge was seen today on another page, the length was not'); assert.equal(n.missed, true);
});
test('what goes to a desk is small and has nobody in it', () => {
  const l = lean(first, at(12, 27)), text = JSON.stringify(l); assert.ok(text.length < 40_000, String(text.length)); assert.ok(l.every((s) => !('marks' in s) && !('etag' in s))); assert.deepEqual(matters(PEOPLE.lale, l, at(12, 27, 10)).map((n) => n.lines[0].id), matters(PEOPLE.lale, first, at(12, 27, 10)).map((n) => n.lines[0].id)); assert.deepEqual(none().sources, []);
  const src = ['getir', 'nobet', 'depo', 'resmi', 'izin', 'kaynak'].map((f) => readFileSync(new URL(`../src/lib/disari/${f}.ts`, import.meta.url), 'utf8')).join('\n'); assert.doesNotMatch(src, /dashboard\/(memory|hear|official)|whoIs|cookie/, 'whoever goes out knows nobody');
});
