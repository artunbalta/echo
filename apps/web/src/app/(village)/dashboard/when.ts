/**
 * "Haftaya salı üç buçukta" is a day and an hour (C149). The words are found by whoever reads the page; which day they are is counted
 * here, by rule, because a language model counts days badly and a calendar that is one day off is worse than none.
 */
import { lower } from './memory';

export type When = { at: number; /** An hour was said. */ clock: boolean; /** A day was said, and not only a week, a month or a season. */ day: boolean };
const ONES: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50 };
const DAYS = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi'], MONTHS = ['oca[kg]', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'arali[kg]'];
/** A number in figures or in words, with whatever ending speech put on it. */
const WORD = '(?:bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz)', NUM = `(?:\\d{1,2}|(?:on|yirmi|otuz|kirk|elli)(?: ?${WORD})?|${WORD})`, END = '(?:y?[iu]|s[iu]|n?[iu]n?|(?:s?[iu])?n?[dt][ae]|(?:s?[iu])?n?[dt][ae]n|y?[ae]|s?[iu]n[ae])?';
const value = (s: string): number => { const t = s.trim(); if (/^\d+$/.test(t)) return +t; const m = new RegExp(`^(on|yirmi|otuz|kirk|elli)? ?(${WORD})?$`).exec(t); return m ? (ONES[m[1]] ?? 0) + (ONES[m[2]] ?? 0) : NaN; };
const flat = (s: string) => ' ' + lower(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/(\d)[.:](?=\d\d(?!\d))/g, '$1:').replace(/[^\p{L}\d: ]+/gu, ' ').replace(/\s+/g, ' ').trim() + ' ';
const has = (t: string, r: string) => new RegExp(`(?<![\\p{L}\\d:])(?:${r})(?![\\p{L}\\d:])`, 'u').exec(t);

/** `back` is for what has already been: "cuma" is then the last one and not the next. */
export function when(said: string, from: number, back = false): When | undefined {
  const t = flat(said), now = new Date(from), d = new Date(now.getFullYear(), now.getMonth(), now.getDate()), week = (d.getDay() + 6) % 7; let day: Date | undefined, sure = true;
  const plus = (n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), on = (m: number, n: number, y = d.getFullYear()) => new Date(y, m, n), /** That day of that month, and the last of it where the month is shorter: a month after the 31st of January is the 28th of February. */ least = (m: number, n: number, y = d.getFullYear()) => new Date(y, m, Math.min(n, new Date(y, m + 1, 0).getDate())), reach = (m: number, n: number, y = d.getFullYear()) => new Date(y, m + 1, 0).getDate() >= n, month = MONTHS.map((m, i) => [has(t, `${m}(?:in|i|ta|da|a|taki|daki|tan|dan|ayi\\w*)?`), i] as const).find(([m]) => m), full = MONTHS.map((m, i) => [has(t, `${NUM}${END} ${m}\\w*|${m}(?:in|ayinin)? ${NUM}${END}`), i] as const).find(([m]) => m);
  let m: RegExpExecArray | null; const next = has(t, 'haftaya|(?:gelecek|onumuzdeki|oteki) hafta(?:nin|ya)?'), end = '(?:ye|ya|yi|si|leri|den|dan|nin|yla|yle|ki|gunu|gunune|gunleri)?', name = DAYS.map((x, i) => [has(t, x + end), i] as const).find(([x]) => x), ago = back || !!has(t, 'gecen(?: hafta)?|gectigimiz');
  if ((m = has(t, `(${NUM}) (gun|hafta|ay) (sonra\\w*|icinde|once\\w*|oncesi)`))) { const n = value(m[1]) * (/^once/.test(m[3]) ? -1 : 1); day = m[2] === 'gun' ? plus(n) : m[2] === 'hafta' ? plus(7 * n) : least(d.getMonth() + n, d.getDate()); }
  else if (full && (m = has(t, `(${NUM})${END} ${MONTHS[full[1]]}\\w*`) ?? has(t, `${MONTHS[full[1]]}(?:in|ayinin)? (${NUM})${END}`)) && value(m[1]) > 0 && value(m[1]) < 32) { const y = has(t, '(20\\d\\d)\\w*'), n = value(m[1]); let of = y ? +y[1] : d.getFullYear(); const gap = (+on(full[1], n, of) - +d) / 864e5; if (!y) of += !ago && gap < -45 ? 1 : ago && gap > 45 ? -1 : 0;
    // The 29th of February is in the next year that has one; the 31st of April is in none, and then only the month was said.
    if (!y && full[1] === 1 && n === 29) while (!reach(1, 29, of)) of += ago ? -1 : 1; if (reach(full[1], n, of)) day = on(full[1], n, of); else { day = on(full[1], 1, of); sure = false; } }
  else if ((m = has(t, `ayin (${NUM})${END}`)) && value(m[1]) > 0 && value(m[1]) < 32) { const n = value(m[1]), to = ago ? -1 : 1; let k = d.getMonth(); while (!reach(k, n) || (ago ? on(k, n) > d : on(k, n) < d)) k += to; day = on(k, n); }
  else if (has(t, 'ay(?:in)? sonu\\w*')) day = on(d.getMonth() + (has(t, '(?:gelecek|onumuzdeki) ay(?:in)?') ? 2 : 1), 0);
  else if (has(t, 'yil ?sonu\\w*|yilbasi\\w*')) day = on(11, 31);
  else if (has(t, 'yarindan sonra|obur ?gun\\w*|yarin degil obur\\w*')) day = plus(2);
  else if (name) { const i = (name[1] + 6) % 7; if (has(t, 'gecen hafta(?:ki)?')) day = plus(i - week - 7); else if (ago) day = plus(((i - week - 7) % 7) || (has(t, 'gecen|gectigimiz') ? -7 : 0)); else if (next) day = plus(7 - week + i); else day = plus((i - week + 7) % 7 || 7); }
  else if (has(t, 'hafta ?sonu\\w*')) day = ago ? plus(-2 - ((week + 0) % 7)) : has(t, '(?:gelecek|onumuzdeki|bu) hafta ?sonu\\w*') || !next ? plus(week > 4 ? (week === 5 ? 0 : 6) : 5 - week) : plus(12 - week);
  else if (has(t, 'haftaya bugun')) day = plus(7);
  else if (has(t, 'bugun\\w*|bu (?:aksam|gece|sabah|ogle\\w*)|birazdan')) day = d;
  else if (has(t, 'yarin\\w*')) day = plus(1);
  else if (has(t, 'evvelsi gun|evvelki gun|onceki gun')) day = plus(-2);
  else if (has(t, 'dun|dunku')) day = plus(-1);
  else if (has(t, 'gecen hafta\\w*')) { day = plus(-7); sure = false; }
  else if (next) { day = plus(7); sure = false; }
  else if (has(t, 'bu hafta\\w*')) { day = plus(Math.max(1, 4 - week)); sure = false; }
  else if (has(t, '(?:gelecek|onumuzdeki) ay\\w*')) { day = on(d.getMonth() + 1, 1); sure = false; }
  else if (has(t, 'seneye|gelecek (?:sene|yil)\\w*')) { day = least(d.getMonth(), d.getDate(), d.getFullYear() + 1); sure = false; }
  else if (month) { day = on(month[1], 1); if (!ago && day < on(d.getMonth(), 1)) day = on(month[1], 1, d.getFullYear() + 1); sure = false; }
  const hour = clock(t);
  if (!day) { if (!hour) return undefined; day = d; }
  if (!hour) return { at: +new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12), clock: false, day: sure };
  return { at: +new Date(day.getFullYear(), day.getMonth(), day.getDate() + (hour[0] >= 24 ? 1 : 0), hour[0] % 24, hour[1]), clock: true, day: sure };
}
/** The words for the time, held against the sentence they come from: the date may stand there beside the weekday, and the hour after it. `alone` is that nothing else in the sentence has a time. */
export function whenIn(said: string, sentence: string, from: number, back = false, alone = true): When | undefined {
  const w = when(said, from, back), s = alone ? when(sentence, from, back) : undefined; if (!w || !s) return w; const a = new Date(w.at), b = new Date(s.at), dated = has(flat(sentence), `${NUM}${END} (?:${MONTHS.join('|')})\\w*`), far = dated && !has(flat(said), MONTHS.map((m) => m + '\\w*').join('|')) && s.day && a.getDay() === b.getDay(), day = far ? b : a, hour = w.clock ? a : s.clock ? b : undefined;
  if (!far && (w.clock || !hour)) return w; return { at: +new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour?.getHours() ?? 12, hour?.getMinutes() ?? 0), clock: !!hour, day: w.day || !!far };
}
/** The hour in it. Nobody says "in the afternoon" of three o'clock. */
function clock(t: string): [number, number] | undefined {
  const part = '(sabah|aksam|gece|ogle(?:n|den sonra)?|aksamustu|ikindi)(?:i|si|a|ya|e|ki|leri|lari|leyin)?', side = has(t, part)?.[1] ?? '', at = '(?:t[ae]|d[ae]|t[ae]n|d[ae]n|t[ae]ki|d[ae]ki)'; let m: RegExpExecArray | null, h = NaN, min = 0;
  if ((m = has(t, `(\\d{1,2}):(\\d\\d)${END}`))) { h = +m[1]; min = +m[2]; if (h > 12 || min > 59) return h < 24 && min < 60 ? [h, min] : undefined; }
  else if ((m = has(t, `(${NUM})(?:y?[iu]|y?[ae]|n?[ae])? (?:(ceyrek|yirmi|on|bes|\\d{1,2}) )(kala|var|gece|geciyor)`)) && (m[3] !== 'gece' || has(t, 'saat') || m[2] === 'ceyrek')) { h = value(m[1]); const x = m[2] === 'ceyrek' ? 15 : value(m[2]); if (/kala|var/.test(m[3])) { h--; min = 60 - x; } else min = x; }
  else if ((m = has(t, `(${NUM}) bucu[kg]\\w*`)) && !has(t, `(?:${NUM}) bucuk (?:saat|yil|ay|hafta|gun|bin|milyon|lira|kilo)\\w*`)) { h = value(m[1]); min = 30; }
  else if ((m = has(t, `saat (${NUM})${END}(?: (?:gibi|civari|sularinda))?`)) && !has(t, `saat (?:${NUM}) (?:saat|gun)`)) h = value(m[1]);
  else if ((m = has(t, `${part} (?:saat )?(${NUM})(?:${at}|y?[ae])?(?: (?:gibi|civari|sularinda))?`))) h = value(m[2]);
  else if ((m = has(t, `(${NUM})${at}(?! bir)`)) || (m = has(t, `(\\d{1,2})(?:${at}|${END}) (?:gibi|civari|sularinda)|(${NUM}) (?:gibi|civari|sularinda)`))) { h = value(m[1] ?? m[2]); if (new RegExp(` (?:ayin|${MONTHS.join('|')})\\w* ${m[0].trim()}`).test(t)) return undefined; }
  if (!(h >= 0 && h <= 24)) return undefined; if (h > 12) return [h % 24, min];
  if (/^(aksam|ogleden|aksamustu|ikindi)/.test(side)) return [h < 12 ? h + 12 : side === 'aksam' ? 24 : 12, min]; if (side === 'gece') return [h < 6 || h === 12 ? (h % 12) + 24 : h + 12, min]; if (side === 'sabah') return [h, min];
  return [h < 8 ? h + 12 : h, min];
}
const NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
/** How a day is said to somebody today: "Bugün 15.00", "Yarın", "Salı 09.30", "12 Ocak". */
export function saidDay(at: number, now: number, hour = false): string {
  const d = new Date(at), n = new Date(now), gap = Math.round((+new Date(d.getFullYear(), d.getMonth(), d.getDate()) - +new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5), time = hour ? ' ' + String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0') : '';
  return (gap === 0 ? 'Bugün' : gap === 1 ? 'Yarın' : gap === -1 ? 'Dün' : gap > 1 && gap < 7 ? NAMES[d.getDay()] : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(d.getFullYear() === n.getFullYear() ? {} : { year: 'numeric' }) })) + time;
}
