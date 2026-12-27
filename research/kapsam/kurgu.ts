/** The saved official pages, what they would look like changed, and the made-up people they are held against (C160, C161). Nobody here exists. */
import { existsSync, readFileSync } from 'node:fs';
import { empty, type Item, type Profile } from '../../apps/web/src/app/(village)/dashboard/memory';
import type { Source } from '../../apps/web/src/app/(village)/dashboard/outside';
import { fresh, LIST } from '../../apps/web/src/lib/disari/izin';
import { leaf, take, type Answer } from '../../apps/web/src/lib/disari/kaynak';

const at_ = (name: string) => new URL('./kaynak/' + name, import.meta.url);
export const body = (id: string): string => readFileSync(existsSync(at_(id + '.json')) ? at_(id + '.json') : at_(id + '.html'), 'utf8');
export const IDS = LIST.filter((w) => w.read).map((w) => w.policy.sourceId);
/** The gazette of a day, as saved; a day that is not saved had nothing out. `extra` puts more issues or other words in. */
export const issue = (extra: Record<string, Answer> = {}) => async (_: Source, day = ''): Promise<Answer> => extra[day] ?? (existsSync(at_(`tr.gazete.${day}.html`)) ? { ok: true, body: readFileSync(at_(`tr.gazete.${day}.html`), 'utf8') } : { ok: false, why: '404' });
export const GAZETTE = LIST.find((w) => w.leaves)!;
/** The gazette read up to a moment. */
export const gazetted = (when: number, was: Source[], extra: Record<string, Answer> = {}) => Promise.all(was.map((s) => (s.policy.daily ? leaf(s, issue(extra), GAZETTE.leaves!, () => when) : s)));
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
  /** Lives in Ankara on the minimum wage, and wants to go nowhere. */
  defne: desk('Ankara’da yaşıyorum, bir kafede asgari ücretle çalışıyorum.'),
  /** Works in New York: a tax return and health insurance, like everybody there. */
  noah: desk('New York’ta yaşıyorum.', 'Vergi beyanımı bu yıl kendim yapacağım.', 'Sağlık sigortamı yenilemem lazım.'),
  /** Is about to finish in Boston and wants to stay for a job. */
  aras: desk('Boston’da yüksek lisans yapıyorum, öğrenci vizem var.', 'Şirket H-1B için başvurabilirmiş, düşünüyorum.', 'Mezun olunca burada kalıp çalışmak istiyorum.'),
  /** Has a job offer in Amsterdam. */
  selin: desk('İzmir’de yaşıyorum.', 'Amsterdam’daki şirket çalışma izni için başvuracak.'),
  /** A few days in Paris. */
  bora: desk('Bursa’da oturuyorum.', 'Schengen vizesi alacağım, baharda Paris’e gideceğiz.'),
  /** Has lived in Cologne for years. */
  emine: desk('Köln’de yaşıyorum, bir markette çalışıyorum.', 'Asgari ücretle geçinmek zor.'),
  /** Works for himself in Leeds. */
  owen: desk('Leeds’te yaşıyorum.', 'Self assessment beyanımı daha vermedim.', 'Yanımdaki çocuk asgari ücret alıyor.'),
};
