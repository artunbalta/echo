/** The made-up programme and the two made-up people of the outside-event trial (C156, the guide's 11.3). Nothing of it exists. */
import { readFileSync } from 'node:fs';
import type { Source } from '../../apps/web/src/app/(village)/dashboard/outside';
import type { Answer, Rows } from '../../apps/web/src/lib/disari/kaynak';

export const ROWS: Rows = { onsiteDays: 'Haftada yerinde', deadlineAt: 'Son başvuru', status: 'Durum', publishedAt: 'Yayım tarihi' };
export const page = (name: string): Answer => ({ ok: true, body: readFileSync(new URL(`./kaynak/${name}.html`, import.meta.url), 'utf8') });
export const source = (): Source => ({
  policy: { sourceId: 'kurgu.kuzey', publisher: 'Kuzey Araştırma Programı (kurgu)', origin: 'kuzey.example', url: 'https://kuzey.example/program', may: { fetch: 'allowed', extract: 'allowed', keep: 'allowed', show: 'allowed', digest: 'allowed', share: 'allowed', model: 'denied' }, terms: 'https://kuzey.example/kosullar', reviewed: '2026-12-01T00:00:00Z', next: '2027-06-01T00:00:00Z', every: 1, version: 1 },
  entity: { id: 'org.kuzey', name: 'Kuzey Araştırma Programı', names: ['Kuzey Araştırma', 'Kuzey programı'], topics: ['arastirma'], region: 'GB', what: 'araştırma programı' }, versions: [], checks: [],
});
const say = (id: string, text: string, at: string) => ({ id, title: 'Günlük', kind: 'journal' as const, text, at, src: 'El ile' as const, links: ['me'], analysis: 'done' as const });
/** Two days a week is all she can make; he can go every day. Both think of applying, and both have something they could do from home. */
export const ADA = [say('a1', 'Londra’da yaşıyorum. Kampüse haftada en fazla iki gün gidebilirim, kalan günler annemin yanındayım.', '2026-12-10T19:00:00Z'), say('a2', 'Kuzey Araştırma Programı’na başvurmayı düşünüyorum. Olmazsa Deren’le uzaktan bir projede çalışırım.', '2026-12-11T19:00:00Z')];
export const DENIZ = [say('d1', 'Londra’dayım. Okula her gün gidebilirim, evim yakın.', '2026-12-10T19:00:00Z'), say('d2', 'Kuzey Araştırma Programı’na başvurmayı düşünüyorum. Bir de evden yapabileceğim bir proje var.', '2026-12-11T19:00:00Z')];
export const at = (day: number, hour: number, min = 0) => Date.UTC(2026, 11, day, hour, min);
