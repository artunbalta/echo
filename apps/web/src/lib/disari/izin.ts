/**
 * WHAT IS WATCHED, AND BY WHOSE LEAVE (C160). Every source has its own record: whose it is, the only addresses there that are asked for, where its terms
 * are, when they were read and when they are to be read again, and what may be done, each thing by itself. What is not known is not done. A source that
 * says no stays in the list, so that whoever asks why nothing comes from there can see it.
 *
 * This list is the whole of it. No address ever comes from a page, from a model or from anybody's diary.
 *
 * It is nobody's country in particular (C161): people are from Turkey, from America, from anywhere, and live there as well as wanting to go elsewhere. Leave
 * is given in one of two ways. Either the publisher says so on a page of its own, and then that page is watched too, and all that rests on it stops when the
 * words are gone; or the law of that country says that official texts are free for everybody, and then the law stands under `terms`. A place that turns machines
 * away, or keeps trade out, is not gone round.
 */
import type { Entity, May, Policy, Source } from '@/app/(village)/dashboard/outside';
import type { Leaves, Reader } from './kaynak';
import { leave, notices, visa } from './resmi';
import { allows, enrol, gazette, h1b, ind, irs, opt, schengen, taxGB, wageDE, wageGB, wageNL, wageTR } from './ulkeler';

const GOV = 'www.gov.uk', API = '/api/content/', READ_ON = '2026-12-27T00:00:00Z', AGAIN = '2027-06-27T00:00:00Z';
/** What the licence asks to be said, and where the licence is. */
export const OGL = { text: 'Contains public sector information licensed under the Open Government Licence v3.0.', url: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/' };
const all = (m: May, model: May = 'denied'): Policy['may'] => ({ fetch: m, extract: m, keep: m, show: m, digest: m, share: m, model });
const gov = (id: string, path: string, format: Policy['format'], every: number, rests: string[]): Policy => ({ sourceId: id, publisher: 'GOV.UK', origin: GOV, url: `https://${GOV}/${path}`, paths: [API + path], format, may: all('allowed'), terms: `https://${GOV}/help/reuse-govuk-content`, notice: OGL.text, licence: OGL.url, lang: 'en', reviewed: READ_ON, next: AGAIN, every, version: 1, rests });
const about = (id: string, name: string, topics: string[], region = 'GB'): Entity => ({ id, name, names: [], topics, region, what: 'resmî sayfa' });
export type Watched = { policy: Policy; entity: Entity; read?: Reader; leaves?: Leaves };

const LEAVE = ['izin.kazima', 'izin.kullanma'], page = (id: string, path: string, name: string, topics: string[]): Watched => ({ policy: gov(id, path, 'govuk.vize', 24, LEAVE), entity: about(id, name, topics), read: visa(path) });
/** Whose pages they are, what they ask to be said of them, and what their leave rests on. */
type House = Pick<Policy, 'publisher' | 'origin' | 'terms' | 'notice' | 'licence' | 'lang' | 'takes'> & { region: string; rests: string[] };
const HOUSE = {
  uscis: { publisher: 'USCIS', origin: 'www.uscis.gov', terms: 'https://www.uscis.gov/website-policies', notice: 'Source: USCIS.gov.', licence: 'https://www.uscis.gov/website-policies', lang: 'en', takes: 'html', region: 'US', rests: ['izin.uscis'] },
  // Works of the United States Government have no copyright there (17 U.S.C. § 105); the site itself says nothing against it.
  irs: { publisher: 'IRS', origin: 'www.irs.gov', terms: 'https://www.copyright.gov/title17/92chap1.html#105', notice: 'Source: IRS.gov, a work of the U.S. Government.', licence: 'https://www.copyright.gov/title17/92chap1.html#105', lang: 'en', takes: 'html', region: 'US', rests: [] },
  health: { publisher: 'HealthCare.gov', origin: 'www.healthcare.gov', terms: 'https://www.healthcare.gov/developers/', notice: 'Source: HealthCare.gov content API.', licence: 'https://www.healthcare.gov/developers/', lang: 'en', takes: 'json', region: 'US', rests: ['izin.saglik'] },
  eu: { publisher: 'Avrupa Komisyonu', origin: 'home-affairs.ec.europa.eu', terms: 'https://commission.europa.eu/legal-notice_en', notice: '© European Union, CC BY 4.0. Kısaltıldı.', licence: 'https://creativecommons.org/licenses/by/4.0/', lang: 'en', takes: 'html', region: 'EU', rests: ['izin.ab'] },
  ind: { publisher: 'IND', origin: 'ind.nl', terms: 'https://ind.nl/en/proclaimer', notice: 'Source: IND, ind.nl.', licence: 'https://ind.nl/en/proclaimer', lang: 'en', takes: 'html', region: 'NL', rests: ['izin.ind'] },
  nl: { publisher: 'Hollanda hükümeti', origin: 'www.government.nl', terms: 'https://www.government.nl/service/copyright', notice: 'Source: government.nl, CC0 1.0.', licence: 'https://www.government.nl/service/copyright', lang: 'en', takes: 'html', region: 'NL', rests: ['izin.hollanda'] },
  // Official works are free there where the source is named (§ 5 Abs. 2 UrhG).
  de: { publisher: 'Almanya Çalışma Bakanlığı', origin: 'www.bmas.de', terms: 'https://www.gesetze-im-internet.de/urhg/__5.html', notice: 'Quelle: Bundesministerium für Arbeit und Soziales, bmas.de.', licence: 'https://www.gesetze-im-internet.de/urhg/__5.html', lang: 'de', takes: 'html', region: 'DE', rests: [] },
  // "Resmen yayımlanan … faydalanma serbesttir" (5846, madde 31). The gazette's own notice of use is named at its foot and stands nowhere that we could find.
  rg: { publisher: 'Resmî Gazete', origin: 'www.resmigazete.gov.tr', terms: 'https://www.mevzuat.gov.tr/mevzuatmetin/1.3.5846.pdf', notice: 'Kaynak: T.C. Resmî Gazete.', licence: 'https://www.mevzuat.gov.tr/mevzuatmetin/1.3.5846.pdf', lang: 'tr', takes: 'html', region: 'TR', rests: [] },
  // The wage is the commission's decision, which stands in the gazette; from the ministry's page only the amount is taken.
  csgb: { publisher: 'Çalışma ve Sosyal Güvenlik Bakanlığı', origin: 'www.csgb.gov.tr', terms: 'https://www.mevzuat.gov.tr/mevzuatmetin/1.3.5846.pdf', notice: 'Kaynak: T.C. Çalışma ve Sosyal Güvenlik Bakanlığı.', licence: 'https://www.mevzuat.gov.tr/mevzuatmetin/1.3.5846.pdf', lang: 'tr', takes: 'html', region: 'TR', rests: [] },
} satisfies Record<string, House>;
const from = (h: House, id: string, path: string, name: string, topics: string[], read: Reader | undefined, more: Partial<Policy> = {}): Watched => {
  const { region, ...house } = h; return { policy: { sourceId: id, url: `https://${h.origin}${path}`, paths: [path], format: 'sayfa', may: all('allowed'), reviewed: READ_ON, next: AGAIN, every: 24, version: 1, ...house, ...more }, entity: about(id, name, topics, region), ...(read ? { read } : {}) };
};
const leaveOf = (h: House, id: string, origin: string, path: string, words: RegExp, data = false) => from({ ...h, origin, rests: [], takes: data ? 'json' : 'html' }, id, path, h.publisher + ', izin', [], allows(id, words, data), { format: 'izin', every: 168 });
/** Known, and not looked at: why stands beside it, for whoever asks. */
const shut = (id: string, publisher: string, origin: string, name: string, topics: string[], region: string, may: May, why: string, terms = ''): Watched => ({ policy: { sourceId: id, publisher, origin, url: `https://${origin}/`, paths: [], format: 'sayfa', may: all(may, may), terms, reviewed: READ_ON, next: AGAIN, every: 24, version: 1, why }, entity: about(id, name, topics, region) });
const EVERY = ['mezun', 'ogrenci', 'calisan', 'yetenek', 'kurucu'];
export const LIST: Watched[] = [
  // The leave first: the rest is looked at while it stands. Its own terms are the page it is on.
  { policy: gov('izin.kazima', 'help/reuse-govuk-content', 'govuk.izin', 168, []), entity: about('izin.kazima', 'GOV.UK, okuma izni', []), read: leave('izin.kazima', /You can scrape GOV\.UK as long as you respect our robots\.txt/i) },
  { policy: gov('izin.kullanma', 'help/terms-conditions', 'govuk.izin', 168, []), entity: about('izin.kullanma', 'GOV.UK, kullanma izni', []), read: leave('izin.kullanma', /You can reproduce content published on GOV\.UK under the OGL/i) },
  page('govuk.mezun', 'graduate-visa', 'Mezun vizesi', ['mezun']),
  page('govuk.ogrenci', 'student-visa', 'Öğrenci vizesi', ['ogrenci', 'mezun']),
  page('govuk.calisan', 'skilled-worker-visa', 'Çalışma vizesi', ['calisan']),
  page('govuk.yetenek', 'global-talent', 'Yetenek vizesi', ['yetenek']),
  page('govuk.kurucu', 'innovator-founder-visa', 'Kurucu vizesi', ['kurucu']),
  { policy: gov('govuk.duyuru', 'government/collections/immigration-rules-statement-of-changes', 'govuk.duyuru', 6, LEAVE), entity: about('govuk.duyuru', 'Göç kuralı duyuruları', EVERY), read: notices },
  { ...page('govuk.asgari', 'national-minimum-wage-rates', 'Asgari ücret', ['gb.asgari']), read: wageGB }, { ...page('govuk.vergi', 'self-assessment-tax-returns', 'Vergi beyanı', ['gb.vergi']), read: taxGB },

  leaveOf(HOUSE.uscis, 'izin.uscis', 'www.uscis.gov', '/website-policies', /considered public information and may be distributed or copied/i),
  from(HOUSE.uscis, 'uscis.h1b', '/working-in-the-united-states/temporary-workers/h-1b-specialty-occupations/h-1b-electronic-registration-process', 'H-1B kaydı', ['us.h1b'], h1b),
  from(HOUSE.uscis, 'uscis.opt', '/working-in-the-united-states/students-and-exchange-visitors/optional-practical-training-opt-for-f-1-students', 'Okul sonrası çalışma (OPT)', ['us.opt'], opt),
  from(HOUSE.irs, 'irs.vergi', '/filing/individuals/when-to-file', 'Vergi beyanı', ['us.vergi'], irs),
  leaveOf(HOUSE.health, 'izin.saglik', 'www.healthcare.gov', '/developers.json', /Everyone can use the API to embed content from HealthCare\.gov/i, true),
  from(HOUSE.health, 'health.kayit', '/quick-guide/dates-and-deadlines.json', 'Sağlık sigortası kaydı', ['us.saglik'], enrol, { url: 'https://www.healthcare.gov/quick-guide/dates-and-deadlines/' }),

  leaveOf(HOUSE.eu, 'izin.ab', 'commission.europa.eu', '/legal-notice_en', /licensed under the Creative Commons Attribution 4\.0 International/i),
  from(HOUSE.eu, 'ab.schengen', '/policies/schengen/schengen-visas/applying-schengen-visa_en', 'Schengen vizesi', ['schengen'], schengen),
  leaveOf(HOUSE.ind, 'izin.ind', 'ind.nl', '/en/proclaimer', /Reuse of content is allowed, if you mention the source/i),
  from(HOUSE.ind, 'ind.maas', '/en/required-amounts-income-requirements', 'Çalışma izni için maaş', ['nl.calisan'], ind),
  leaveOf(HOUSE.nl, 'izin.hollanda', 'www.government.nl', '/service/copyright', /Creative Commons Zero \(CC0 1\.0\) declaration applies/i),
  from(HOUSE.nl, 'nl.asgari', '/themes/work/minimum-wage/minimum-wage-amounts', 'Asgari ücret', ['nl.asgari'], wageNL),
  from(HOUSE.de, 'de.asgari', '/DE/Arbeit/Arbeitsrecht/Mindestlohn/mindestlohn.html', 'Asgari ücret', ['de.asgari'], wageDE),

  from(HOUSE.csgb, 'tr.asgari', '/poco-pages/asgari-ucret/', 'Asgari ücret', ['tr.asgari'], wageTR),
  { ...from(HOUSE.rg, 'tr.gazete', '/eskiler/{y}/{m}/{leaf}.htm', 'Resmî Gazete', ['tr.asgari', 'tr.asker', 'tr.yurt', 'tr.vergi', 'tr.kart', 'tr.konut', 'tr.dogum', 'tr.pasaport'], undefined, { url: 'https://www.resmigazete.gov.tr/', format: 'gazete', daily: true, every: 6 }), leaves: { zone: 'Europe/Istanbul', find: gazette } },

  shut('tr.osym', 'ÖSYM', 'www.osym.gov.tr', 'ÖSYM sınav takvimi', ['tr.sinav'], 'TR', 'unknown', 'Kullanım koşullarını bulamadım.'),
  shut('tr.tcmb', 'Merkez Bankası', 'www.tcmb.gov.tr', 'Döviz kurları', ['tr.kur'], 'TR', 'denied', 'Ticari kullanım için yazılı izin istiyor.', 'https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Bottom+Menu/Diger/Kullanim+Sartlari'),
  shut('de.goc', 'Make it in Germany', 'www.make-it-in-germany.com', 'Almanya çalışma izni', ['de.calisan'], 'DE', 'denied', 'Site makineleri geri çeviriyor.'),
  {
    policy: { sourceId: 'ukri.cagri', publisher: 'UKRI', origin: 'www.ukri.org', url: 'https://www.ukri.org/opportunity/', paths: [], may: all('denied', 'denied'), terms: 'https://www.ukri.org/who-we-are/terms-of-use/', reviewed: READ_ON, next: AGAIN, every: 24, version: 1, why: 'İçeriğini yalnız ticari olmayan kullanıma açıyor.' },
    entity: about('ukri.cagri', 'UKRI araştırma fonları', ['fon']),
  },
  {
    policy: { sourceId: 'oxford.denison', publisher: 'Oxford, Denison Group', origin: 'www.bndu.ox.ac.uk', url: 'https://www.bndu.ox.ac.uk/groups/denison-group', paths: [], may: all('unknown', 'unknown'), terms: '', reviewed: READ_ON, next: AGAIN, every: 168, version: 1, why: 'Kullanım koşulları daha okunmadı.' },
    entity: about('oxford.denison', 'Oxford Denison Group', ['arastirma']),
  },
];
export const fresh = (w: Watched): Source => ({ policy: w.policy, entity: w.entity, versions: [], checks: [] });
/** What was seen, under what may be done today: leave always comes from this list and never from what was kept. What has left the list leaves with all it had. */
export function under(kept: Source[], list = LIST): Source[] { const by = new Map(kept.map((s) => [s.policy.sourceId, s])); return list.map((w) => { const s = by.get(w.policy.sourceId); return s ? { ...s, policy: w.policy, entity: w.entity } : fresh(w); }); }
/** Whether the page that gives leave still gives it, when it was last seen. Not reaching it for a while is not a no; not reaching it for a month is. */
export function stands(s: Source, all: Source[], now: number): boolean {
  return (s.policy.rests ?? []).every((id) => { const l = all.find((x) => x.policy.sourceId === id), good = l?.checks.findLast((c) => c.result === 'same' || c.result === 'new'), last = l?.checks.findLast((c) => c.result !== 'failed'); return !!good && last?.result !== 'parser' && now - Date.parse(good.at) < 30 * 864e5; });
}
