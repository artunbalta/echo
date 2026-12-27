/**
 * WHAT IS WATCHED, AND BY WHOSE LEAVE (C160). Every source has its own record: whose it is, the only addresses there that are asked for, where its terms
 * are, when they were read and when they are to be read again, and what may be done, each thing by itself. What is not known is not done. A source that
 * says no stays in the list, so that whoever asks why nothing comes from there can see it.
 *
 * This list is the whole of it. No address ever comes from a page, from a model or from anybody's diary.
 */
import type { Entity, May, Policy, Source } from '@/app/(village)/dashboard/outside';
import type { Reader } from './kaynak';
import { leave, notices, visa } from './resmi';

const GOV = 'www.gov.uk', API = '/api/content/', READ_ON = '2026-12-27T00:00:00Z', AGAIN = '2027-06-27T00:00:00Z';
/** What the licence asks to be said, and where the licence is. */
export const OGL = { text: 'Contains public sector information licensed under the Open Government Licence v3.0.', url: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/' };
const all = (m: May, model: May = 'denied'): Policy['may'] => ({ fetch: m, extract: m, keep: m, show: m, digest: m, share: m, model });
const gov = (id: string, path: string, format: Policy['format'], every: number, rests: string[]): Policy => ({ sourceId: id, publisher: 'GOV.UK', origin: GOV, url: `https://${GOV}/${path}`, paths: [API + path], format, may: all('allowed'), terms: `https://${GOV}/help/reuse-govuk-content`, notice: OGL.text, reviewed: READ_ON, next: AGAIN, every, version: 1, rests });
const about = (id: string, name: string, topics: string[]): Entity => ({ id, name, names: [], topics, region: 'GB', what: 'resmî sayfa' });
export type Watched = { policy: Policy; entity: Entity; read?: Reader };

const LEAVE = ['izin.kazima', 'izin.kullanma'], page = (id: string, path: string, name: string, topics: string[]): Watched => ({ policy: gov(id, path, 'govuk.vize', 24, LEAVE), entity: about(id, name, topics), read: visa(path) });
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
  {
    policy: { sourceId: 'ukri.cagri', publisher: 'UKRI', origin: 'www.ukri.org', url: 'https://www.ukri.org/opportunity/', paths: [], may: all('denied'), terms: 'https://www.ukri.org/who-we-are/terms-of-use/', reviewed: READ_ON, next: AGAIN, every: 24, version: 1, why: 'İçeriğini yalnız ticari olmayan kullanıma açıyor.' },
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
