/** What is said of a delivery, in few words (C163). Everything here is read off the count in `deals.ts`; nothing is worked out in it. */
import { seen, type Company, type Word } from '@/lib/desk/people';
import { between, plus, works, type Day } from '@/lib/desk/teslim';
import { spell, upper } from './choice';
import { ledger, left, noon, SEP, type By, type Deal, type Gap, type Ledger, type View, type Way } from './deals';
import type { Doubt, Kind } from './doubt';
import { MORE } from './said';
import { either, locale, tongue } from './tongue';

export const date = (d: Day, long = false) => new Date(noon(d)).toLocaleDateString(locale(), { day: 'numeric', month: 'long', ...(long ? { weekday: 'long' } : {}) });
const last = (s: string) => [...s.toLocaleLowerCase('tr-TR')].filter((c) => 'aıoueiöü'.includes(c)).at(-1) ?? 'e', open = (s: string) => /[aıoueiöü]$/i.test(s), four = (s: string) => ({ a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' })[last(s)]!, back = (s: string) => 'aıou'.includes(last(s));
/** "Mert’in", "Ece’nin". */
export const of = (n: string) => either(`${n}’s`, `${n}’${open(n) ? 'n' : ''}${four(n)}n`);
/** "18 Ocak’a", "19 Ocak’ı": a day with its ending. */
export const toDay = (d: Day) => { const s = date(d); return s + '’' + (open(s) ? 'y' : '') + (back(s) ? 'a' : 'e'); }, theDay = (d: Day) => { const s = date(d); return s + '’' + (open(s) ? 'y' : '') + four(s); };
/** "veri bağlantısından", "kapsamdan": less of it. */
const less = (w: string) => w + (/[ıiuü]$/.test(w) && w.includes(' ') ? 'n' : '') + (/[fstkçşhp]$/.test(w) ? 't' : 'd') + (back(w) ? 'an' : 'en');
/** Whether a name shown is the reader’s own, and how it reads inside an English sentence. */ const your = (n: string) => n === either('You', 'Sen'), low = (n: string) => (tongue() === 'en' && your(n) ? 'you' : n); export function who(L: Ledger, c: Pick<Company, 'people' | 'units'>, id: string | null | undefined, me = ''): string {
  if (!id) return ''; if (id === me) return either('You', 'Sen'); if (id.startsWith('b.')) return c.units.find((u) => 'b.' + u.id === id)?.name ?? ''; if (id.startsWith('x.')) return L.outside[id] ?? ''; const m = c.people.find((x) => x.id === id); if (!m) return '';
  const first = m.name.split(' ')[0]; return c.people.filter((x) => x.name.split(' ')[0] === first).length > 1 ? m.name : first;
}
export const piece = (d: Deal, id: string | undefined) => d.pieces.find((p) => p.id === id);
/** Working days between the promised one and the one it is done on. */
export const lateBy = (v: View, w: Way): number => { const due = v.deal.due?.day, day = w.end.day; if (!due || !day || day <= due) return 0; return Math.max(1, between(v.plan, plus(due, 1), day)); };
export function stands(v: View, w: Way): string { if (!w.end.day) return either('Like this the work does not finish', 'Bu işler böyle bitmiyor'); const n = lateBy(v, w), t = v.deal.due ? either((n ? `${date(w.end.day)}, ${n} ${n === 1 ? 'day' : 'days'} late` : `${date(w.end.day)}, on time`), (n ? `${date(w.end.day)}, ${n} gün geç` : `${date(w.end.day)}, yetişiyor`)) : date(w.end.day); return either(w.end.n === 0 ? 'All the work is done' : t + (w.later ? ', the extra on ' + date(w.later) : ''), w.end.n === 0 ? 'Bütün işler bitti' : t + (w.later ? ', ek ' + date(w.later) : '')); }
export function wayName(v: View, w: Way, name: (id?: string | null) => string): string {
  const p = piece(v.deal, w.piece); switch (w.id) {
    case 'simdi': return either('The plan now', 'Şimdiki plan'); case 'ek': return either('Take the extra, in writing', 'Eki alın, yazışarak'); case 'konus': return either('Take the extra, talk today', 'Eki alın, bugün konuşarak'); case 'ayri': return either('Deliver the extra apart', 'Eki ayrı verin');
    case 'saat': return either(`If ${low(name(w.who))} ${your(name(w.who)) ? 'give' : 'gives'} ${spell(w.min!)} a day`, `${name(w.who)} günde ${spell(w.min!)} ayırırsa`); case 'kis': return either(`If ${spell(w.min!)} come off ${p?.what ?? 'the work'}`, `${upper(less(p?.what ?? 'iş'))} ${spell(w.min!)} çıkarsa`); case 'paylas': return either(`If ${low(name(w.who))} ${your(name(w.who)) ? 'take' : 'takes'} half`, `Yarısını ${name(w.who)} alırsa`); case 'yok': return either(`If ${low(name(w.who))} ${your(name(w.who)) ? 'are' : 'is'} away for a day`, `${name(w.who)} bir gün yoksa`); case 'dusunce': return either(`If ${low(name(w.who))} ${your(name(w.who)) ? 'are' : 'is'} right, ${spell(w.min!)}`, `${name(w.who)} haklıysa, ${spell(w.min!)}`);
  }
}
/** Each piece as it was heard, and how a word that sets it right would begin. What was heard wrong is seen here before it is believed. */
export function heard(L: Ledger, c: Company, d: Deal, me: string): { id: string; text: string; fix: string }[] {
  return d.pieces.filter((p) => !p.off).map((p) => { const n = who(L, c, p.who, me), rest = left(p), first = p.after.map((a) => piece(d, a)?.what).filter(Boolean).join(', '); return { id: p.id, fix: either(`You misheard ${p.what} for ${d.name}: `, `${of(d.name)} ${p.what} işini yanlış duydun: `), text: `${upper(p.what)}: ` + either((p.finished ? 'done' : p.wait ? `waiting ${p.wait} working ${p.wait === 1 ? 'day' : 'days'}` : p.out ? 'waiting' : [n || 'not clear whose', rest === null ? 'not clear how long' : spell(rest) + (p.done ? ' left' : '')].join(', ')) + (first && !p.finished ? `. After ${first}` : '') + (p.extra === 'acik' ? '. Asked for later' : ''), (p.finished ? 'bitti' : p.wait ? `${p.wait} iş günü bekleniyor` : p.out ? 'bekleniyor' : [n || 'kimde belli değil', rest === null ? 'süresi belli değil' : spell(rest) + (p.done ? ' kaldı' : '')].join(', ')) + (first && !p.finished ? `. Önce ${first}` : '') + (p.extra === 'acik' ? '. Sonradan istendi' : '')) }; });
}
/** What was heard and then not believed (C165): the sentence as it was heard, to be said by whoever knows that it is so, and the beginning of one that sets it right. */
export function unsure(L: Ledger, c: Company, d: Deal, me: string): { key: string; kind: Kind; piece?: string; text: string; fix: string }[] {
  const mine = L.doubts.filter((x) => !x.over && (x.deal ? x.deal === d.id : d.pieces.some((p) => !p.off && p.who === x.who)) || (x.kind === 'gunluk' && !x.deal && L.doubts.some((y) => y.kind === 'kim' && y.deal === d.id && y.who === x.who))), full = (id?: string) => (id === me ? either('I', 'Ben') : who(L, c, id)), D = of(d.name);
  const say = (x: Doubt): string => {
    const p = piece(d, x.piece), w = p?.what ?? '', n = full(x.who), self = x.who === me;
    switch (x.kind) {
      case 'gun': return either(`We promised ${d.name} for ${date(x.day!)}.`, `${d.name} için ${toDay(x.day!)} söz verdik.`); case 'kim': return either(self ? `I will do ${w} for ${d.name}.` : `${n} will do ${w} for ${d.name}.`, self ? `${D} ${w} işini ben yapacağım.` : `${D} ${w} işini ${n} yapacak.`); case 'sure': return either(`There ${x.n === 60 ? 'is' : 'are'} ${spell(x.n!)} left of ${w} for ${d.name}.`, `${D} ${w} işi için ${spell(x.n!)} kaldı.`); case 'bitti': return either(`${upper(w)} for ${d.name} is done.`, `${D} ${w} işi bitti.`); case 'bekle': return either(`We will wait ${x.n} working ${x.n === 1 ? 'day' : 'days'} for ${w} for ${d.name}.`, `${D} ${w} işi için ${x.n} iş günü bekleyeceğiz.`);
      case 'ek': return either(`${d.name} asked for ${w}: ${p?.extra === 'ayri' ? 'it will be delivered apart' : p?.extra === 'icinde' ? 'it is in the same delivery' : 'it came later, and we have not decided yet'}.`, `${D} ${w} isteği ${p?.extra === 'ayri' ? 'ayrı teslim edilecek' : p?.extra === 'icinde' ? 'aynı teslime alındı' : 'sonradan geldi, daha karar vermedik'}.`); case 'gunluk': return either(`${n} can give ${spell(x.n!)} a day${x.deal ? ' to ' + d.name : ''}.`, `${self ? '' : n + ' '}${x.deal ? d.name + ' için ' : ''}günde ${spell(x.n!)} ayırabiliyor${self ? 'um' : ''}.`.replace(/^g/, 'G')); case 'yok': return either(self ? `I am away on ${date(x.day!)}.` : `${n} is away on ${date(x.day!)}.`, self ? `${date(x.day!)} günü yokum.` : `${n} ${date(x.day!)} günü yok.`); case 'sira': return '';
    }
  };
  return mine.map((x) => { const text = say(x), w = piece(d, x.piece)?.what; return { key: [x.kind, x.piece, x.who, x.n, x.day].join(' '), kind: x.kind, piece: x.piece, text, fix: either(w ? `You misheard ${w} for ${d.name}: ` : `We did not say “${text.replace(/\.$/, '')}”. What is right: `, w ? `${D} ${w} işini yanlış duydun: ` : `${text.replace(/\.$/, '')} demedik. Doğrusu: `) }; });
}
/** Whether what is missing is missing because it was not believed: then that is asked, and not the open question. */
export const covered = (g: Gap, u: { kind: Kind; piece?: string }[]): boolean => u.some((x) => ('piece' in g ? x.piece === g.piece && { sure: ['sure', 'bitti'], kim: ['kim'], dis: ['bekle'], ek: ['ek'] }[g.kind].includes(x.kind) : x.kind === (g.kind === 'saat' ? 'gunluk' : 'gun')));
/** What is missing, asked of whoever can say it. */
export function asks(L: Ledger, c: Company, d: Deal, g: Gap, me: string): string {
  const n = who(L, c, 'who' in g ? g.who : null, me), p = 'piece' in g ? piece(d, g.piece)?.what : '', you = your(n);
  switch (g.kind) { case 'saat': return either(you ? 'How many hours a day can you give?' : `How many hours a day can ${n} give?`, you ? 'Günde kaç saat ayırabiliyorsun?' : `${n} günde kaç saat ayırabiliyor?`); case 'sure': return either(you ? `How many of your hours does ${p} take?` : `How many hours does ${p} take?`, you ? `${upper(p!)} kaç saatini alır?` : `${upper(p!)} kaç saat sürer?`); case 'kim': return either(`Who has ${p}?`, `${upper(p!)} kimde?`); case 'dis': return either(`How many days does ${p} take?`, `${upper(p!)} kaç gün sürer?`); case 'ek': return either(`Is ${p} in the same delivery?`, `${upper(p!)} aynı teslime giriyor mu?`); case 'tarih': return either('Which day was promised?', 'Hangi güne söz verildi?'); }
}
/** One line for the list. */
export function row(L: Ledger, c: Company, v: View, me: string): string {
  const g = v.gaps.find((x) => x.kind !== 'tarih') ?? v.gaps[0]; if (!v.ways.length) return g ? asks(L, c, v.deal, g, me) : either('What is to be done was not said', 'Ne yapılacağı söylenmedi'); const extra = v.deal.pieces.find((p) => p.extra === 'acik' && !p.off); return stands(v, v.ways[0]) + (extra ? either('. The client asked for something extra', '. Müşteri ek istedi') : '');
}
/** Which piece breaks the day first. */
export function tight(v: View): string {
  if (!v.tight || !v.deal.due) return ''; const p = piece(v.deal, v.tight.piece), all = v.deal.pieces.filter((x) => !x.off && !x.finished && !x.wait && x.extra !== 'acik' && x.extra !== 'ayri').length; if (!p) return '';
  return v.tight.min === 0 ? either(`If ${p.what} runs over by even half an hour, ${date(v.deal.due.day)} is missed.`, `${upper(p.what)} yarım saat bile uzarsa ${date(v.deal.due.day)} kaçar.`) : v.tight.min >= 1200 ? '' : either(`${upper(p.what)} can run over by ${spell(v.tight.min)}. More than that misses ${date(v.deal.due.day)}.${all > 1 ? ' The others have more room.' : ''}`, `${upper(p.what)} ${spell(v.tight.min)} uzayabilir, fazlası ${theDay(v.deal.due.day)} kaçırır.${all > 1 ? ' Ötekilerin payı daha geniş.' : ''}`);
}
/** What was taken for granted, said out loud. */
export function granted(L: Ledger, c: Company, v: View, w: Way, me: string, now: number): string[] {
  const out: string[] = [], n = (id?: string | null) => who(L, c, id, me), own = v.deal.pieces.filter((p) => !p.off && !p.finished && p.extra !== 'acik'), doer = piece(v.deal, w.piece)?.who;
  if (w.id === 'ek') out.push(either('I counted on the client answering the next working day.', 'Müşterinin yanıtı ertesi iş günü gelir saydım.'));
  if (w.id === 'konus') { out.push(either(`I counted on ${[n(w.who), n(doer)].map(low).join(' and ')} sitting down for an hour today, and on the extra being approved the same day.`, `${[n(w.who), n(doer)].join(' ve ')} bugün bir saat oturur, ek o gün onaylanır saydım.`)); for (const p of own) if (p.quick) out.push(either(`After talking, ${p.what} goes down to ${spell(p.quick.min)}: ${low(n(p.quick.by.who))} said so.`, `${upper(p.what)} konuşunca ${spell(p.quick.min).replace(/saat$/, 'saate').replace(/dakika$/, 'dakikaya')} iner: bunu ${n(p.quick.by.who)} söyledi${n(p.quick.by.who) === 'Sen' ? 'n' : ''}.`)); }
  if (w.id === 'ayri') out.push(either('I counted the extra as done after the main work is finished.', 'Ek, asıl iş bittikten sonra yapılır saydım.'));
  if (w.id === 'paylas') out.push(either(`Whether ${low(n(w.who))} can do this work was not said.`, `${n(w.who)} bu işi yapabilir mi, söylenmedi.`));
  if (v.guessed) out.push(either('Nobody said the order. I counted it like this: ', 'Sırayı kimse söylemedi. Böyle saydım: ') + [...own].sort((a, b) => (w.run.jobs[a.id]?.from ?? 99) - (w.run.jobs[b.id]?.from ?? 99)).map((p) => p.what).join(', ') + '.');
  for (const p of own) if (p.lent && p.who && p.min) out.push(either(`It was ${low(n(p.by.who))} who said ${spell(p.min)} for ${p.what}. ${n(p.who)} said nothing.`, `${upper(p.what)} için ${spell(p.min)} diyen ${n(p.by.who)}. ${n(p.who) === 'Sen' ? 'Sen bir şey demedin.' : of(n(p.who)) + ' sözü yok.'}`));
  const quiet = own.filter((p) => p.who && !p.wait && between(v.plan, new Date(p.by.at).toISOString().slice(0, 10), v.plan.start) > 2 && !own.some((q) => q.who === p.who && q.by.at > now - 2 * 864e5)); if (quiet.length) out.push(either(`Nothing from ${[...new Set(quiet.map((p) => low(n(p.who))))].join(', ')} for a few days. I counted it as no progress.`, `${[...new Set(quiet.map((p) => n(p.who)))].join(', ')} birkaç gündür bir şey söylemedi. Hiç ilerlemedi saydım.`));
  out.push(either('I counted weekends and 1 January as closed. I do not know the other public holidays.', 'Hafta sonu ve 1 Ocak kapalı saydım. Öbür resmî tatilleri bilmiyorum.')); return out;
}
/** A message they may send themselves. The desk sends nothing. */
export function draft(L: Ledger, c: Company, v: View, w: Way, me: string): { to: string; text: string } | null {
  const e = v.deal.pieces.find((p) => p.extra && !p.off), n = (id?: string | null) => who(L, c, id), to = w.id === 'konus' && e?.who === me ? w.who : e?.who, due = v.deal.due?.day; if (!e || !to || to === me || !w.end.day || !due || !['ek', 'konus', 'ayri'].includes(w.id)) return null; const day = w.end.day;
  const what = either(e.what === MORE ? 'something more' : e.what + ' as an extra', e.what === 'ek istek' ? 'bir şey daha' : 'ek olarak ' + e.what);
  if (w.id === 'konus') return { to: n(to), text: either(`${n(to)}, ${v.deal.name} wants ${what}. If we sit down for an hour today and make it clear, ${day <= due ? `we can keep ${date(due)}` : `the earliest we make it is ${date(day)}`}. Do you have an hour today? If not, I will suggest delivering the extra apart.`, `${n(to)}, ${v.deal.name} ${what} istiyor. Bugün bir saat oturup netleştirirsek ${day <= due ? `${theDay(due)} koruyabiliyoruz` : `en erken ${toDay(day)} yetişiyor`}. Bugün bir saatin var mı? Yoksa eki ayrı teslim etmeyi önereceğim.`) };
  if (w.id === 'ek') return { to: n(to), text: either(`${n(to)}, ${v.deal.name} wants ${what}. If we take it, the delivery ${day <= due ? 'still makes ' + date(due) : 'moves to ' + date(day)}. Do you think we should?`, `${n(to)}, ${v.deal.name} ${what} istiyor. Alırsak teslim ${day <= due ? 'yine ' + toDay(due) + ' yetişiyor' : toDay(day) + ' kalıyor'}. Sence alalım mı?`) };
  return { to: n(to), text: either(`${n(to)}, ${v.deal.name} wants ${what}. I suggest finishing the main work by ${date(day)} and leaving the extra for ${w.later ? date(w.later) : 'later'}. Does that work for you?`, `${n(to)}, ${v.deal.name} ${what} istiyor. Asıl işi ${toDay(day)} yetiştirip eki ${w.later ? toDay(w.later) : 'sonraya'} bırakmayı öneriyorum. Sana uyar mı?`) };
}
/** The way that was chosen, as they would say it to the company. It stands in the box and is said by their own press. */
export function decision(v: View, w: Way): { label: string; text: string } | null {
  const d = v.deal; if (w.id === 'ek' || w.id === 'konus') return { label: either('We take the extra', 'Eki alıyoruz'), text: either(`We accepted the extra for ${d.name}, it is in the same delivery.`, `${of(d.name)} ekini kabul ettik, aynı teslime giriyor.`) }; if (w.id === 'ayri') return { label: either('We deliver the extra apart', 'Eki ayrı veriyoruz'), text: either(`We will deliver the extra for ${d.name} apart.`, `${of(d.name)} ekini ayrı teslim edeceğiz.`) };
  if (w.id === 'simdi' && lateBy(v, w)) return { label: either(`Make the date ${date(w.end.day!)}`, `Tarihi ${date(w.end.day!)} yap`), text: either(`The ${d.name} delivery was moved to ${date(w.end.day!)}.`, `${d.name} teslimi ${toDay(w.end.day!)} alındı.`) }; return null;
}
/** Who does what of it on the nth working day; and where nobody does, why. */
export function onDay(L: Ledger, v: View, w: Way, n: number, name: (id?: string | null) => string): { hands: string[]; text: string } {
  const ours = (deal: string) => deal === v.deal.id || deal === v.deal.id + SEP + 'ek', used = w.run.used.filter((u) => u.n === n && ours(u.deal)), hands = [...new Set(used.map((u) => u.hand))], what = (id: string) => piece(v.deal, id.split(SEP)[0])?.what ?? '', done = Math.max(w.end.n ?? 0, ...w.run.used.filter((u) => ours(u.deal)).map((u) => u.n)); if (n > done) return { hands: [], text: either('Done', 'Bitti') };
  if (used.some((u) => u.job === 'konus') && hands.length > 1) return { hands, text: either(`${hands.map(name).join(' and ')}: talking`, `${hands.map(name).join(' ve ')}: konuşuyor`) };
  if (hands.length) return { hands, text: hands.map((h) => `${name(h)}: ${[...new Set(used.filter((u) => u.hand === h).map((u) => what(u.job)))].filter(Boolean).join(', ')}`).join('; ') };
  const jobs = w.plan.jobs.filter((j) => ours(j.deal) && !j.off), next = jobs.find((j) => (w.run.jobs[j.id]?.to ?? 1e9) >= n && (j.after ?? []).every((a) => (w.run.jobs[a]?.to ?? 1e9) < n)); if (next?.wait) return { hands: [], text: either(next.id === 'soru' ? 'Waiting for an answer' : 'Waiting for ' + what(next.id), next.id === 'soru' ? 'Yanıt bekleniyor' : upper(what(next.id)) + ' bekleniyor') };
  const h = next?.hands[0]; if (h) return { hands: [], text: w.run.used.some((u) => u.n === n && u.hand === h) ? either(`${name(h)}: on another delivery`, `${name(h)}: başka teslimde`) : either(`${name(h)}: away`, `${name(h)}: yok`) }; return { hands: [], text: either('Waiting', 'Bekliyor') };
}
/** The words it stands on, for the list of what was told. */
export const sources = (c: Company, d: Deal): Word[] => { const by = [...d.words, ...d.pieces.flatMap((p) => [p.by, ...p.others.map((o) => o.by)]), ...(d.due ? [d.due.by] : [])], seen = new Set<string>(); return by.filter((b: By) => !seen.has(b.told + b.quote) && seen.add(b.told + b.quote)).flatMap((b) => { const m = c.people.find((x) => x.id === b.who), t = m?.told.find((x) => x.id === b.told); return m && t ? [{ by: m, told: t, line: b.quote }] : []; }).sort((a, b) => b.told.at - a.told.at); };
/** How a delivery that is over went, against what was promised and against what was last thought. */
export function went(d: Deal, plan: { weekend?: number[]; holidays?: Day[] }, before?: Day): string { const at = d.delivered!.day, off = (a: Day, b: Day) => (a === b ? 0 : a < b ? between(plan, plus(a, 1), b) : -between(plan, plus(b, 1), a)), n = d.due ? off(d.due.day, at) : 0, k = before ? off(before, at) : 0; const days = (x: number) => x + (x === 1 ? ' day' : ' days'); return either(`Delivered on ${date(at)}.` + (d.due ? (n > 0 ? ` ${days(n)} later than promised.` : n < 0 ? ` ${days(-n)} earlier than promised.` : ' On the day.') : '') + (before ? (k ? ` The last count said ${date(before)}, off by ${days(Math.abs(k))}.` : ' The last count said the same.') : ''), `${date(at)} günü verildi.` + (d.due ? (n > 0 ? ` Sözden ${n} gün geç.` : n < 0 ? ` Sözden ${-n} gün önce.` : ' Tam gününde.') : '') + (before ? (k ? ` Son hesap ${date(before)} diyordu, ${Math.abs(k)} gün şaştı.` : ' Son hesap da bunu diyordu.') : '')); }
export { left, works };
/** What somebody speaking to the company is likely to name: who is in it, its parts, its deliveries and the work in them, of what they hear themselves. */
export const named = (c: Company, own: string, now: number) => { const deals = ledger(seen(c, own), now).deals.slice(-12); return [...new Set([...c.people.flatMap((m) => m.name.split(' ')[0]), ...deals.map((d) => d.name), ...c.units.map((u) => u.name), ...deals.flatMap((d) => d.pieces.filter((p) => !p.off).map((p) => p.what))])].filter((x) => x.length < 60).slice(0, 45); };
