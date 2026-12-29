/**
 * What is said to a company in English, turned into the sentence the rules of `said.ts` know (C186). Two kinds stand here: what the desk itself
 * writes for somebody to say with one press, so that it is always heard as it was meant, and the plain English for having a piece of work, for the
 * hours it takes and for the hours of a day. Whatever has none of these forms is left as it is. What is quoted afterwards stays in the words it was said in.
 */
import { STOP } from './stops';

const DAY: Record<string, string> = { monday: 'pazartesi', tuesday: 'salı', wednesday: 'çarşamba', thursday: 'perşembe', friday: 'cuma', saturday: 'cumartesi', sunday: 'pazar' };
const MONTH: Record<string, string> = { january: 'Ocak', february: 'Şubat', march: 'Mart', april: 'Nisan', may: 'Mayıs', june: 'Haziran', july: 'Temmuz', august: 'Ağustos', september: 'Eylül', october: 'Ekim', november: 'Kasım', december: 'Aralık' };
const NUM: Record<string, string> = { a: '1', an: '1', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12', half: 'yarım' };
const N = `(?:\\d+(?:[.,]\\d+)?|${Object.keys(NUM).join('|')})`, LONG = `(?:half an hour|${N} hours?(?: and a half| (?:and )?\\d+ minutes)?|${N} minutes)`, ON = `(?:(?:${Object.keys(DAY).join('|')}),? )?(?:\\d{1,2} (?:${Object.keys(MONTH).join('|')})|(?:${Object.keys(MONTH).join('|')}) \\d{1,2})|(?:next )?(?:${Object.keys(DAY).join('|')})|today|tomorrow`;
const num = (s: string) => NUM[s.toLowerCase()] ?? s;
const long = (s: string): string => { const t = s.toLowerCase(); if (t === 'half an hour') return 'yarım saat'; const m = new RegExp(`^(${N}) (hours?|minutes)(?:( and a half)| (?:and )?(\\d+) minutes)?$`).exec(t); return m ? num(m[1]) + (m[3] ? ' buçuk' : '') + (m[2] === 'minutes' ? ' dakika' : ' saat') + (m[4] ? ` ${m[4]} dakika` : '') : s; };
const on = (s: string): string => { const t = s.toLowerCase(), m = /(\d{1,2}) ([a-z]+)$/.exec(t) ?? (/([a-z]+) (\d{1,2})$/.exec(t) as RegExpExecArray | null); if (m && /\d/.test(t)) { const [d, w] = /^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]]; return `${d} ${MONTH[w]}`; } return t === 'today' ? 'bugün' : t === 'tomorrow' ? 'yarın' : t.startsWith('next ') ? 'haftaya ' + DAY[t.slice(5)] : DAY[t] ?? s; };
const small = (s: string) => s.replace(/^(?:the|a|an|my|our) /i, ''), W = '(.+?)', D = '(.+?)';
type Way = [RegExp, (m: string[]) => string];
const way = (from: string, to: (m: string[]) => string): Way => [new RegExp(`^${from}[.!]?$`, 'i'), (m) => to(m)];
const doer = (s: string) => (/^i$/i.test(s) ? 'ben' : s), TAKES = `(?:[,;]| and) (?:it|this|that) (?:takes|will take|needs) (?:me )?(${LONG})`;
/** First the ones that say more. */
const WAYS: Way[] = [
  way(`we promised ${D} for (${ON})`, (m) => `${m[1]} teslimi ${on(m[2])}, söz verdik.`),
  way(`the ${D} delivery was moved to (${ON})`, (m) => `${m[1]} teslimi ${on(m[2])} oldu, tarihi bu.`),
  way(`i am not free on (${ON}) between (\\d\\d\\.\\d\\d) and (\\d\\d\\.\\d\\d)`, (m) => `${on(m[1])} ${m[2]}-${m[3]} arasında uygun değilim.`),
  way(`i am (?:away|off|not in|not there) (?:on )?(${ON})`, (m) => `${on(m[1])} günü yokum.`), way(`${D} is (?:away|off|not in|not there) (?:on )?(${ON})`, (m) => `${m[1]} ${on(m[2])} günü yok.`),
  way(`(?:i can give|i have) (${LONG}) (?:a|per) day(?: (?:to|for) ${D})?`, (m) => `${m[2] ? m[2] + ' için g' : 'G'}ünde ${long(m[1])} ayırabiliyorum.`), way(`${D} can give (${LONG}) (?:a|per) day(?: (?:to|for) ${D})?`, (m) => `${m[1]} ${m[3] ? m[3] + ' için ' : ''}günde ${long(m[2])} ayırabiliyor.`),
  way(`i (?:have|am doing|am writing|am making|am building|do) ${W} for ${D}${TAKES}`, (m) => `${m[2]} için ${small(m[1])} işi bende, ${long(m[3])} sürer.`),
  way(`(i|${D}) will (?:do|make|write|build) ${W} for ${D}${TAKES}`, (m) => `${m[4]} için ${small(m[3])} işini ${doer(m[1])} ${doer(m[1]) === 'ben' ? 'yaparım' : 'yapacak'}, ${long(m[5])} sürer.`),
  way(`(i|${D}) will do ${W} for ${D}`, (m) => `${m[4]} için ${small(m[3])} işini ${doer(m[1])} ${doer(m[1]) === 'ben' ? 'yapacağım' : 'yapacak'}.`),
  way(`there (?:is|are) (${LONG}) left of ${W} for ${D}`, (m) => `${m[3]} için ${small(m[2])} işine ${long(m[1])} kaldı.`),
  way(`${W} for ${D} is (?:done|finished|ready)`, (m) => `${m[2]} için ${small(m[1])} işi bitti.`), way(`i (?:finished|have finished) ${W} for ${D}`, (m) => `${m[2]} için ${small(m[1])} işini bitirdim.`),
  way(`we will wait (\\d+) working days? for ${W} for ${D}`, (m) => `${m[3]} için ${small(m[2])} işi için ${m[1]} iş günü bekleyeceğiz.`),
  way(`${D} asked for ${W}: it will be delivered apart`, (m) => `${m[1]} ek ${small(m[2])} istedi, ayrı teslim edilecek.`), way(`${D} asked for ${W}: it is in the same delivery`, (m) => `${m[1]} ek ${small(m[2])} istedi, kabul ettik.`), way(`${D} asked for ${W}(?:: it came later, and we have not decided yet| as well| too| on top)`, (m) => `${m[1]} bir ${small(m[2])} daha istedi.`),
  way(`we accepted the extra for ${D}, it is in the same delivery`, (m) => `${m[1]} ekini kabul ettik, aynı teslime giriyor.`), way(`we will deliver the extra for ${D} apart`, (m) => `${m[1]} ekini ayrı teslim edeceğiz.`),
  way(`if i sit down with ${D}, ${W} (?:is done|takes|goes down to) (?:in )?(${LONG})`, (m) => `${m[1]} ile birlikte oturursak ${small(m[2])} ${long(m[3]).replace(/saat$/, 'saate').replace(/dakika$/, 'dakikaya')} iner.`),
];
/** One sentence; the same where it has none of the forms. */
export const ours = (s: string): string => { const t = s.trim(); for (const [from, to] of WAYS) { const m = from.exec(t); if (m) return to([...m]); } return s; };
/** The whole of what was said, and the way back from a piece of it to the words it was said in. */
export function heardAs(text: string): { text: string; back: (quote: string) => string } | null {
  if (!/[a-z]/i.test(text)) return null; const pairs = text.split(STOP).filter((s) => s.trim()).map((s) => [ours(s), s] as const); if (pairs.every(([a, b]) => a === b)) return null;
  return { text: pairs.map(([a]) => a.trim()).join(' '), back: (quote) => pairs.find(([a]) => a.includes(quote.slice(0, 300)))?.[1].trim() ?? quote };
}
