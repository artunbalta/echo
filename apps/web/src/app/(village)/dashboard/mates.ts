import { feed, meant, named, place, type Company, type Mate } from '@/lib/desk/people';
import { nth } from '@/lib/desk/teslim';
import type { Ask } from './asks';
import { begins, HOLIDAYS, noon } from './deals';
import { clean } from './hear';
import { empty, me, type Item, type Profile } from './memory';
import { either, locale } from './tongue';

/**
 * The company one is in, seen from one's own desk (C152). Nothing of the company is written into the desk and nothing of the desk into the
 * company: who a name is there is worked out each time, and only what the person said themselves about that ("not her") is kept.
 */
export const NOT = '-';
const parts = (text: string) => text.split(/(?<=[.!?…])\s+|\n+/u).filter((s) => s.trim());
const first = (name: string) => clean(name).split(' ')[0];
/** Every sentence of theirs somebody is in. */
export function sentences(p: Profile, n: Item): string {
  const keys = [n.title, ...(n.aka ?? [])].map(clean).filter((x) => x.length > 1);
  return p.items.filter((x) => !x.filled && (x.story || x.kind === 'journal')).flatMap((x) => parts(x.text)).filter((s) => { const t = ' ' + clean(s); return keys.some((k) => t.includes(' ' + k)); }).slice(-12).join(' ');
}
/** Known from somewhere of their own: family, a school, an old friend. The same name in the company is then somebody else, unless they say so. */
const OLD = /(anne|baba|abla|abi|ağabey|kardeş|kuzen|(?<!\p{L})eş|karı|koca|sevgili|nişanlı|dayı|amca|teyze|hala|dede|nine|çocukluk|lise|üniversite|okul|mahalle|komşu|yakın arkadaş|(?<!\p{L})(?:mother|mum|mom|father|dad|sister|brother|cousin|wife|husband|girlfriend|boyfriend|fiancé|aunt|uncle|grand\p{L}+|childhood|school|university|neighbou?r|close friend)(?!\p{L}))/iu;
/** Said on a cleaned text: "is" by itself is too short a word to go by. */
const WORK = /\b(toplanti|musteri|butce|sunum|rapor|surum|teslim|sozlesme|ofis|ekip|ekib|departman|mudur|fatura|siparis|satis|proje|mesai|is yeri|is arkadas|denet|tasarim|lansman|yatirim|sirket|muhasebe|kampanya|teklif|stajyer|meeting|client|customer|budget|presentation|report|release|deliver|contract|office|team|department|manager|invoice|order|sales|project|shift|colleague|coworker|audit|design|launch|invest|company|accounting|campaign|quote|intern)/;
/** Whether what was said of somebody speaks of where they sit or what they do there. */
const placed = (c: Company, m: Mate, said: string) => (c.name + ' ' + place(c, m)).split(/[\s,]+/).some((w) => clean(w).length > 3 && said.includes(' ' + clean(w).slice(0, Math.max(4, clean(w).length - 1))));
export type Colleague = { one: Mate } | { /** Only the name says so. */ maybe: Mate } | { some: Mate[] } | null;
/** Who a person on their map is in the company, if anybody. */
export function colleague(p: Profile, c: Company | null | undefined, teller: string, n: Item): Colleague {
  if (!c || n.kind !== 'people' || n.id === me) return null;
  const told = p.team?.[n.id];
  if (told === NOT) return null;
  const chosen = told && c.people.find((m) => m.id === told);
  if (chosen) return { one: chosen };
  const text = sentences(p, n), said = ' ' + clean(text), who = meant(c, teller, n.title, text);
  if (!who || ('one' in who && clean(who.one.name) === clean(n.title) && n.title.trim().includes(' '))) return who;
  const near = 'one' in who ? [who.one] : who.some, here = near.filter((m) => placed(c, m, said));
  if (here.length === 1) return { one: here[0] };
  // With only a first name to go by, somebody they know from elsewhere stays who they are.
  const school = new Set(p.items.filter((x) => x.kind === 'education').map((x) => x.id));
  if (OLD.test(n.text) || p.items.some((x) => x.ties?.some((t) => (t.a === n.id && (school.has(t.b) || (t.b === me && OLD.test(t.as ?? '')))) || (t.b === n.id && (school.has(t.a) || (t.a === me && OLD.test(t.as ?? ''))))))) return null;
  if ('some' in who) return WORK.test(said) ? who : null;
  return WORK.test(said) ? who : { maybe: who.one };
}
/** What the desk cannot tell by itself: several in the company have that name, and nothing said which. */
export function whose(p: Profile, c: Company | null | undefined, teller: string): (Ask & { item: string })[] {
  if (!c) return [];
  return p.items.filter((n) => n.kind === 'people').flatMap((n) => {
    const w = colleague(p, c, teller, n), id = 'kim.' + n.id;
    if (!w || !('some' in w) || p.deaf?.['soru.' + id]) return [];
    const pick = w.some.map((m): [string, string] => [m.id, m.name + (place(c, m) ? ' · ' + place(c, m) : '')]);
    return [{ id, at: 0, item: n.id, text: either(`Which ${n.title} do you mean?`, `${n.title} derken hangisi?`), why: either(`${w.some.length} people in the company have this name.`, `Şirkette bu adla ${w.some.length} kişi var.`), pick: [...pick, [NOT, either('Nobody in the company', 'Şirketten değil')] as [string, string]] }];
  }).slice(0, 2);
}
/** An answer said instead of pressed: "finanstaki", "Selin Acar olan", "ikisi de değil". */
export function which(c: Company, teller: string, name: string, said: string): string | null {
  const s = clean(said), full = c.people.find((m) => m.id !== teller && m.name.includes(' ') && s.includes(clean(m.name)));
  if (full) return full.id;
  if (/\b(degil|hicbiri|baska|disaridan|not|nobody|neither|none|somebody else|someone else|outside)\b/.test(s)) return NOT;
  const who = meant(c, teller, name, said);
  return who && 'one' in who ? who.one.id : null;
}
/** The people of the company a page speaks of, for the reader to know them by: "Ece Demir (iş arkadaşın, Finans, bütçe)". */
export function around(c: Company | null | undefined, teller: string, text: string): { name: string; who: string }[] {
  if (!c) return [];
  const t = ' ' + clean(text);
  return c.people.filter((m) => m.id !== teller && first(m.name).length > 1 && t.includes(' ' + first(m.name))).slice(0, 20).map((m) => ({ name: m.name, who: ['iş arkadaşın', place(c, m)].filter(Boolean).join(', ') }));
}
/** Somebody in it has the teller's own first name. */
export const twin = (c: Company | null | undefined, teller: string, name: string) => !!c && first(name).length > 1 && c.people.some((m) => m.id !== teller && first(m.name) === first(name));
/**
 * Where several there have one name, or the teller's own, each is given their whole name before the page is read: "bütçeyi Ece gönderdi" is
 * read as "bütçeyi Ece Demir gönderdi". What is quoted of it afterwards is put back into their own words. `heard` is whom the reader has
 * already taken a sentence to be about, which it may know from its sense where no word of it says so.
 */
export function spelled(p: Profile, c: Company | null | undefined, teller: string, text: string, heard: { quote: string; who: string[] }[] = []): { text: string; back: (s: string) => string } {
  const undo: [string, string][] = []; if (!c) return { text, back: (s) => s };
  const known = (n: string) => p.items.some((x) => x.kind === 'people' && clean(x.title) === n && colleague(p, c, teller, x) === null && (p.team?.[x.id] === NOT || OLD.test(x.text)));
  const out = text.split(/((?<=[.!?…])\s+|\n+)/u).map((line) => {
    const said = ' ' + clean(line) + ' ', by = named(c, teller, line).map((x) => x.mate), more = heard.filter((h) => clean(h.quote).length > 8 && said.includes(clean(h.quote))).flatMap((h) => h.who).flatMap((w) => c.people.filter((x) => x.id !== teller && clean(x.name) === clean(w) && !by.some((b) => first(b.name) === first(x.name))));
    for (const mate of [...by, ...more]) {
      const n = first(mate.name); if (!mate.name.includes(' ') || clean(line).includes(clean(mate.name)) || c.people.filter((m) => first(m.name) === n).length < 2 || known(n)) continue;
      line = line.replace(new RegExp(`(?<![\\p{L}])${mate.name.split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=['’]|(?![\\p{L}]))`, 'u'), (w) => { undo.push([mate.name, w]); return mate.name; });
    }
    return line;
  }).join('');
  return { text: out, back: (s) => (text.includes(s) ? s : undo.reduce((t, [whole, was]) => t.replaceAll(whole, was), s)) };
}
/** What of a day the company might want to hear: only what speaks of somebody there, of a unit, or of work. It is shown first, and told only by a press. */
export function forWork(c: Company | null | undefined, teller: string, text: string): string {
  if (!c) return '';
  const all = parts(text), own = new Set(named(c, teller, text).map((x) => x.line.trim()));
  return all.filter((s) => own.has(s.trim()) || WORK.test(' ' + clean(s)) || c.units.some((u) => clean(u.name).length > 3 && (' ' + clean(s)).includes(' ' + clean(u.name)))).map((s) => s.trim()).join(' ');
}

/** The company drawn as a map: units in their places, everybody in theirs, and a line between those who speak of one another. */
export function firmMap(c: Company): Profile {
  const base = { text: '', at: new Date(0).toISOString(), src: 'El ile' as const }, ties = new Map<string, { a: string; b: string }>(), there = new Set(c.units.map((u) => u.id));
  for (const w of feed(c)) for (const x of named(c, w.by.id, w.told.text)) { const [a, b] = [w.by.id, x.mate.id].sort(); ties.set(a + ' ' + b, { a, b }); }
  const units = c.units.map((u): Item => ({ ...base, id: 'b.' + u.id, title: u.name, kind: 'groups', links: [u.in && there.has(u.in) ? 'b.' + u.in : me] }));
  const people = c.people.map((m): Item => ({ ...base, id: m.id, title: m.name, kind: 'people', text: m.role, links: [m.unit && there.has(m.unit) ? 'b.' + m.unit : me, ...[...ties.values()].filter((t) => t.a === m.id).map((t) => t.b)] }));
  return { ...empty(c.name), items: [...units, ...people] };
}

/** The company of the made-up life, with two of one name in it and somebody who has the teller's own. */
export function exampleFirm(now: number): Company {
  const start = begins(now), due = new Date(noon(nth({ start, holidays: HOLIDAYS(start) }, 6))).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }), HOUR = 36e5, u = (id: string, name: string, up?: string) => ({ id, name, ...(up ? { in: up } : {}) }), m = (id: string, name: string, unit: string, role: string, ...told: [number, string, boolean?][]): Mate => ({ id, name, unit, role, told: told.map(([h, text, all], i) => ({ id: id + i, text, at: now - h * HOUR, unit: all ? null : unit })) });
  return {
    id: 'ornek', name: 'Forenod Lab', owner: 'o-deniz', units: [u('o-fin', either('Finance', 'Finans')), u('o-sat', either('Sales', 'Satış')), u('o-uru', either('Product', 'Ürün')), u('o-muh', either('Engineering', 'Mühendislik'), 'o-uru'), u('o-tas', either('Design', 'Tasarım'), 'o-uru')],
    people: [
      m('o-ben', 'Efe Demir', 'o-muh', either('scenes', 'sahneler'), [5, either('I finished the scene flow, Arda is trying it.', 'Sahne akışını bitirdim, Arda deniyor.')]),
      m('o-efe', 'Efe Tunç', 'o-fin', either('budget', 'bütçe'), [3, either('I closed the budget of the year. The share of Design stayed the same.', 'Yılın bütçesini kapattım. Tasarımın payı aynı kaldı.'), true], [50, either('The auditors come on Tuesday.', 'Salı günü denetçiler geliyor.'), true]),
      m('o-ece', 'Ece Kaya', 'o-tas', either('presentations', 'sunum'), [2, either('I have the first part of tomorrow’s presentation. I showed it to Deniz, who approved it.', 'Yarınki sunumun ilk bölümü bende. Deniz’e gösterdim, onayladı.')], [28, either('I drew the opening screen again.', 'Açılış ekranını yeniden çizdim.')]),
      m('o-ece2', 'Ece Aydın', 'o-sat', either('large clients', 'büyük müşteriler'), [4, either('Liman Otel asked for a room map as well.', 'Liman Otel bir oda haritası daha istedi.'), true], [60, either(`Liman Otel signed the contract. We promised Liman Otel for ${due}.`, `Liman Otel sözleşmeyi imzaladı. Liman Otel teslimi ${due}, söz verdik.`), true]),
      m('o-arda', 'Arda Tan', 'o-muh', either('testing', 'test'), [1, either('I found two faults in Efe Demir’s scene flow, they will be fixed by the evening.', 'Efe Demir’in sahne akışında iki hata buldum, akşama düzelir.')], [55, either('I have the acceptance test for Liman Otel, it takes four hours. I can give two hours a day.', 'Liman Otel’in kabul testi bende, dört saat sürer. Günde iki saat ayırabilirim.'), true]),
      m('o-mert', 'Mert Ceylan', 'o-muh', either('data', 'veri'), [3, either('I will do the room map for Liman Otel, it takes five hours.', 'Liman Otel’in oda haritasını ben yaparım, beş saat sürer.'), true], [26, either('The new recordings came, I passed them on to Arda.', 'Yeni kayıtlar geldi, Arda’ya aktardım.')], [56, either('I am doing the data link for Liman Otel, it takes ten hours. I can give five hours a day.', 'Liman Otel’in veri bağlantısını ben yapıyorum, on saat sürer. Günde beş saatim var.'), true]),
      { ...m('o-deniz', 'Deniz Yalçın', 'o-uru', either('head of product', 'ürün başı'), [20, either('We moved the February release to the ninth.', 'Şubat sürümünü ayın dokuzuna aldık.'), true], [57, either('I am writing the scope for Liman Otel, it takes four hours. I can give two hours a day. If I sit down with Mert, the scope is done in two hours.', 'Liman Otel’in kapsamını ben yazıyorum, dört saat sürer. Günde iki saat ayırabilirim. Mert’le birlikte oturursak kapsam iki saatte biter.'), true]), lead: true },
    ],
  };
}
