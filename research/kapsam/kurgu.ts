/** The saved pages of GOV.UK, what they would look like changed, and the made-up people they are held against (C160). Nobody here exists. */
import { readFileSync } from 'node:fs';
import { empty, type Item, type Profile } from '../../apps/web/src/app/(village)/dashboard/memory';
import type { Source } from '../../apps/web/src/app/(village)/dashboard/outside';
import { fresh, LIST } from '../../apps/web/src/lib/disari/izin';
import { take, type Answer } from '../../apps/web/src/lib/disari/kaynak';

export const body = (id: string): string => readFileSync(new URL(`./kaynak/${id}.json`, import.meta.url), 'utf8');
export const IDS = LIST.filter((w) => w.read).map((w) => w.policy.sourceId);
export const at = (month: number, day: number, hour = 9, min = 0) => Date.UTC(month > 6 ? 2026 : 2027, month - 1, day, hour, min);
/** A page as it is, with some words of it changed. */
export const page = (id: string, ...swap: [string | RegExp, string][]): Answer => ({ ok: true, body: swap.reduce((s, [a, b]) => { const n = s.replaceAll(a as string, b); if (n === s) throw Error('not on the page: ' + a); return n; }, body(id)) });
/** The list with something done to it. */
type List = { links: { documents: { content_id: string; title: string; base_path: string; withdrawn: boolean }[] }; details: { change_history: { note: string; public_timestamp: string }[] } };
export const list = (f: (l: List) => void = () => {}): Answer => { const l = JSON.parse(body('govuk.duyuru')) as List; f(l); return { ok: true, body: JSON.stringify(l) }; };
export const add = (l: List, title: string, id: string, put: number | null, path = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')) => { l.links.documents.unshift({ content_id: id, title, base_path: '/government/publications/' + path, withdrawn: false }); if (put !== null) l.details.change_history.unshift({ note: `Added the ${title}.`, public_timestamp: new Date(put).toISOString() }); };
export const read = (id: string) => LIST.find((w) => w.policy.sourceId === id)!.read!;
/** Everything looked at once, on one day. `other` is what came back for some of them. */
export const seen = (when: number, was: Source[] = LIST.map(fresh), other: Record<string, Answer> = {}): Source[] => was.map((s) => (IDS.includes(s.policy.sourceId) ? take(s, other[s.policy.sourceId] ?? page(s.policy.sourceId), read(s.policy.sourceId), when) : s));

const say = (id: string, text: string, when: string): Item => ({ id, title: 'Günlük', kind: 'journal', text, at: when, src: 'El ile', links: ['me'], analysis: 'done' }) as Item;
export const desk = (...texts: string[]): Profile => ({ ...empty('Kurgu'), items: texts.map((t, i) => say('k' + i, t, `2026-12-${10 + i}T19:00:00Z`)).reverse() });
export const PEOPLE = {
  /** Finishes a master's in London and wants to stay. */
  lale: desk('Londra’da yüksek lisans yapıyorum, öğrenci vizem var.', 'Mezun olunca burada kalıp çalışmak istiyorum.'),
  /** The same, with a doctorate: the visa stays three years for her. */
  mira: desk('Londra’da doktora yapıyorum, öğrenci vizem var.', 'Mezun olunca burada kalıp çalışmak istiyorum.'),
  /** An examination is not a visa. */
  tuna: desk('Londra’da üniversite okuyorum. Vizelerim çok kötü geçti.', 'Vize haftası bitti, mezun olunca burada kalıp çalışmak istiyorum.'),
  /** Somewhere we look at nothing. */
  kaya: desk('Almanya vizesine başvuracağım, Berlin’e taşınıyorum.'),
  /** Has a company in mind. */
  ozan: desk('Londra’da şirket kurmak için kurucu vizesine başvurmayı düşünüyorum.'),
};
