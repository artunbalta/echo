/**
 * Something changes out there, and it matters to one person and not to another (C156). A programme asks for three days a week on the spot; whoever
 * can only make two is out of it, until it asks for two. What was published, when we saw it and what it changes are kept apart, and nothing
 * out there ever writes in anybody's diary. Who it matters to is worked out here, in the browser: the page is the same for everybody, and what
 * somebody can or cannot do never leaves their desk.
 */
import { bits, clean } from './hear';
import type { Profile } from './memory';
import { either, locale } from './tongue';

// ─── What is watched ─────────────────────────────────────────────────────────────────────────
export type May = 'allowed' | 'denied' | 'unknown';
/** Each thing that may be done with a source is allowed on its own. What is not known is not done. */
export type Policy = { sourceId: string; publisher: string; origin: string; url: string; may: Record<'fetch' | 'extract' | 'keep' | 'show' | 'digest' | 'share' | 'model', May>; terms: string; notice?: string; reviewed: string; next: string; /** Hours between two looks. */ every: number; version: number; /** The only addresses there that are ever asked for. */ paths?: string[]; format?: 'govuk.vize' | 'govuk.duyuru' | 'govuk.izin' | 'izin' | 'sayfa' | 'gazete'; /** What comes back; data where it is not said. */ takes?: 'json' | 'html'; /** The language its words are in. */ lang?: 'en' | 'tr' | 'de'; /** It comes out under its own date every day; `{y}`, `{m}` and `{leaf}` stand in the address for the day. */ daily?: true; /** Where the licence is, for `notice`. */ licence?: string; /** The pages that say this may be done. When the words are gone from there, this is not looked at either. */ rests?: string[]; /** Why it is not looked at. */ why?: string };
/** Who or what it is about: every name it goes by, and what it is concerned with. */
export type Entity = { id: string; name: string; names: string[]; topics: string[]; region: string; what: string };
export type Fields = { onsiteDays?: number; /** A day, or a day and an hour where one is given: no midnight is made up. */ deadlineAt?: string; status: 'open' | 'withdrawn'; /** What an official page says, line by line, each by its own name (`official.ts`). */ facts?: Record<string, string> };
export type Field = Exclude<keyof Fields, 'facts'>;
export type Version = { n: number; publishedAt: string | null; observedAt: string; knownAt: string; /** The look before this one: where no time is given it changed somewhere between the two. */ seenBefore: string | null; fields: Fields; /** The words each was read from. */ said: Record<string, string>; originId: string; /** We began to read it another way: what differs from before is ours and not theirs. */ base?: true };
export type Check = { at: string; result: 'new' | 'same' | 'failed' | 'parser' | 'denied'; why?: string; /** Lines that could not be found this time; what they said before still stands. */ lost?: string[]; /** Parts whose words changed where nothing of ours is read. */ touched?: string[] };
export type Source = { policy: Policy; entity: Entity; versions: Version[]; checks: Check[]; etag?: string; modified?: string; /** Not before this: the publisher asked for it, or it has failed too often. */ wait?: string; /** What each part of the page looked like, as a number: the words are not kept. */ marks?: Record<string, string>; /** The way of reading it was last read with. */ readBy?: number; /** What the publisher itself says it published, and when: what we saw is held against it. */ log?: Told[]; /** Of what comes out every day: the last day that was read to its end. */ upTo?: string };
export type Told = { at: string; no?: string; day?: string };
export type Change = { field: string; unit?: string; oldValue: string | null; newValue: string | null };
export type WorldEvent = {
  eventId: string; version: number; eventType: 'conditionChanged' | 'deadlineMoved' | 'withdrawn' | 'reopened' | 'ruleChanged'; entityIds: string[]; topics: string[]; region: string; sourceId: string; sourceUrl: string; publishedAt: string | null; observedAt: string; knownAt: string; validFrom: string | null; validTo: string | null; expiresAt: string; asOf: string; status: 'verified' | 'stale'; changes: Change[];
  evidence: { evidenceId: string; sourceId: string; sourceUrl: string; sourceVersion: number; previousSourceVersion: number; locator: string; originId: string; observedAt: string; knownAt: string }[]; supersedesVersion: number | null; policyVersion: number;
};
const ms = (s: string) => Date.parse(s), DAY = 864e5;
/** What was known of it at a moment, and never what was learned later. */
export const known = (s: Source, at: number): Version[] => s.versions.filter((v) => ms(v.knownAt) <= at);
const say = (v: Fields, f: Field): string | null => (v[f] === undefined ? null : String(v[f]));
export function changes(was: Fields, now: Fields): Change[] {
  const a = was.facts ?? {}, b = now.facts ?? {}, rules = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => a[f] !== b[f]).map((field) => ({ field, oldValue: a[field] ?? null, newValue: b[field] ?? null }));
  return [...(['onsiteDays', 'deadlineAt', 'status'] as const).filter((f) => say(was, f) !== say(now, f)).map((field) => ({ field, ...(field === 'onsiteDays' ? { unit: 'dayPerWeek' } : {}), oldValue: say(was, field), newValue: say(now, field) })), ...rules];
}
/** Everything that happened to it, as it was known at `at`. One change is one event, however often it is looked at. */
export function events(s: Source, at: number): WorldEvent[] {
  const all = known(s, at), look = s.checks.filter((c) => ms(c.at) <= at && (c.result === 'same' || c.result === 'new')).at(-1), fresh = look ? ms(look.at) + 3 * DAY : 0;
  return all.slice(1).map((v, i) => {
    const was = all[i], c = changes(was.fields, v.fields), of = (f: Field) => c.some((x) => x.field === f), type = of('status') ? (v.fields.status === 'withdrawn' ? 'withdrawn' : 'reopened') : of('onsiteDays') ? 'conditionChanged' : of('deadlineAt') ? 'deadlineMoved' : 'ruleChanged';
    return { eventId: `${s.policy.sourceId}.${v.n}`, version: 1, eventType: type, entityIds: [s.entity.id], topics: s.entity.topics, region: s.entity.region, sourceId: s.policy.sourceId, sourceUrl: s.policy.url, publishedAt: v.publishedAt, observedAt: v.observedAt, knownAt: v.knownAt, validFrom: null, validTo: null, expiresAt: new Date(fresh).toISOString(), asOf: new Date(at).toISOString(), status: fresh > at ? 'verified' : 'stale', changes: c, evidence: c.map((x) => ({ evidenceId: `${s.policy.sourceId}.${v.n}.${x.field}`, sourceId: s.policy.sourceId, sourceUrl: s.policy.url, sourceVersion: v.n, previousSourceVersion: was.n, locator: x.field, originId: v.originId, observedAt: v.observedAt, knownAt: v.knownAt })), supersedesVersion: null, policyVersion: s.policy.version };
  });
}

// ─── What somebody has said of themselves ────────────────────────────────────────────────────
export type Quote = { quote: string; page: string; at: number };
const NUM: Record<string, number> = { hic: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7 }, N = `(?:[0-7]|${Object.keys(NUM).join('|')})`, num = (s: string) => NUM[s] ?? Number(s);
const ABLE = '(?:gid|gel|katil|ugra|cik|ayir|yetis|in|calis)\\w*(?:abil|ebil)\\w*', CAN = `(?:${ABLE}|\\w*(?:amam|emem|amiyorum|emiyorum|amiyoruz)|musait\\w*)`, THERE = '(?:kampus|okul|ofis|is|yerinde|yuz yuze|laboratuvar|lab|sehir|sehr|yol|gid|gel)\\w*';
const DAYS: [RegExp, (m: RegExpExecArray) => number][] = [
  [new RegExp(`haftada (?:en fazla |en cok |ancak |sadece |yalniz(?:ca)? |anca |tas catlasa )?(${N})(?: gun(?:den)?)?(?: fazla\\w*)? .*?\\b${CAN}`), (m) => num(m[1])], [new RegExp(`(?:en fazla|en cok) haftada (${N}) gun\\w* .*?\\b${CAN}`), (m) => num(m[1])],
  [new RegExp(`\\bher gun .*?\\b${ABLE}`), () => 5], [/\b(?:hic|asla) .*?\b(?:gidemem|gelemem|gidemiyorum)|\b(?:sadece|yalniz(?:ca)?|ancak) uzaktan .*?\w*(?:abilir|ebilir)\w*/, () => 0],
];
export const own = (p: Profile, at: number) => p.items.filter((n) => (n.kind === 'journal' || n.story) && n.src !== 'Oyun' && !n.derived && (Date.parse(n.at) || 0) <= at).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
/** How many days a week they can be somewhere. The last they said of it holds; a day's plan or a habit is not a limit. */
export function limit(p: Profile, at: number): (Quote & { days: number }) | undefined {
  let out: (Quote & { days: number }) | undefined; for (const g of own(p, at)) for (const b of bits(g.text)) for (const [r, of] of DAYS) { const m = r.exec(b.t); if (!m || (!/uzaktan/.test(m[0]) && !new RegExp(`\\b${THERE}`).test(b.t))) continue; out = { days: of(m), quote: b.raw, page: g.id, at: Date.parse(g.at) }; break; } return out;
}
const LEFT = /\bvazgec\w*|\bistemiyorum\b|\bbasvurmayacagim\b|\bgitmeyecegim\b|\bbasvurmam\b/, SENT = /\bbasvurdum\b|\bbasvuru\w* (\w+ )?(yaptim|gonderdim|tamamladim)\b/, IN = /\bkabul (aldim|edildim)\b|\bkabul edildi\w*/, MINE = /\w(yorum|acagim|ecegim|isterim|dim|dum|tim|tum|sam|sem|mam lazim|mem lazim|meliyim|maliyim)\b/;
export type Road = Quote & { state: 'dusunuyor' | 'basvurdu' | 'girdi' | 'birakti' };
/** Whether it is on their mind, in their own words and by its own name. A wish is a wish: nobody is shown as having got in who only thinks of applying. */
export function road(p: Profile, e: Entity, at: number): Road | undefined {
  let out: Road | undefined; const names = e.names.map(clean); for (const g of own(p, at)) for (const b of bits(g.text)) { if (!names.some((n) => new RegExp(`(?<![a-z])${n}`).test(b.t)) || !MINE.test(b.t)) continue; out = { state: LEFT.test(b.t) ? 'birakti' : IN.test(b.t) ? 'girdi' : SENT.test(b.t) ? 'basvurdu' : 'dusunuyor', quote: b.raw, page: g.id, at: Date.parse(g.at) }; } return out;
}
/** What they would do otherwise, where they have said it can be done from home. */
export function instead(p: Profile, e: Entity, at: number): Quote | undefined { const names = e.names.map(clean); let out: Quote | undefined; for (const g of own(p, at)) for (const b of bits(g.text)) if (/\b(uzaktan|evden)\b/.test(b.t) && /\b(proje|is|calis|staj)\w*/.test(b.t) && !names.some((n) => b.t.includes(n))) out = { quote: b.raw, page: g.id, at: Date.parse(g.at) }; return out; }

// ─── The two held against each other ─────────────────────────────────────────────────────────
/** Whether it can be done at all. Not whether they would be taken: nobody here knows that, and it is not said. */
export const fits = (v: Fields, days: number | undefined): boolean | undefined => (v.status === 'withdrawn' ? false : v.onsiteDays === undefined || days === undefined ? undefined : v.onsiteDays <= days);
export type Review = { source: Source; event: WorldEvent | null; what: 'acildi' | 'kapandi' | 'cekildi' | 'tarih' | 'sigmiyor'; now: Version; was?: Version; days?: number; road: Road; limit?: Quote & { days: number }; instead?: Quote; score: number; /** When it was last seen for certain, and whether the last look failed. */ seen: number; missed: boolean };
/** What it means for this one person, or nothing. Whoever it changes nothing for hears nothing of it. */
export function review(p: Profile, s: Source, at: number): Review | null {
  if (s.policy.may.show !== 'allowed' || s.policy.format) return null; const all = known(s, at), now = all.at(-1), r = road(p, s.entity, at); if (!now || !r || r.state === 'birakti' || (p.deaf?.['olay.' + s.policy.sourceId + '.' + now.n] ?? 0) > 0) return null;
  const l = limit(p, at), was = all.at(-2), event = events(s, at).at(-1) ?? null, can = fits(now.fields, l?.days), could = was && fits(was.fields, l?.days), moved = !!was && was.fields.deadlineAt !== now.fields.deadlineAt;
  const what = now.fields.status === 'withdrawn' ? 'cekildi' : can === false ? (could === true ? 'kapandi' : 'sigmiyor') : can === true && could === false ? 'acildi' : moved ? 'tarih' : null; if (!what) return null;
  const looks = s.checks.filter((c) => ms(c.at) <= at), good = looks.filter((c) => c.result === 'same' || c.result === 'new').at(-1), due = now.fields.deadlineAt ? ms(now.fields.deadlineAt) - at : NaN, told = Number(l !== undefined) + Number(Number.isFinite(due));
  return { source: s, event, what, now, ...(was ? { was } : {}), ...(l ? { days: l.days, limit: l } : {}), road: r, ...((q) => (q ? { instead: q } : {}))(instead(p, s.entity, at)), seen: good ? ms(good.at) : ms(now.observedAt), missed: !!looks.length && looks.at(-1)!.result !== 'same' && looks.at(-1)!.result !== 'new', score: score({ E: 1, T: 1, C: told / 2, Q: 1, age: Math.max(0, at - ms(now.publishedAt ?? now.observedAt)) / DAY, half: 7, I: 0.9, U: Number.isFinite(due) ? (due < 0 ? 0 : due <= 3 * DAY ? 1 : due <= 14 * DAY ? 0.7 : 0.3) : 0 }) };
}
/** Which of several comes first: an ordering, not a likelihood, and never shown. `age` and `half` are days. */
export const score = (x: { E: number; T: number; C: number; Q: number; age: number; half: number; I: number; U: number }): number => Math.round(100 * (0.45 * x.E + 0.35 * x.T + 0.2 * x.C) * x.Q * (0.5 * x.I + 0.3 * 2 ** (-x.age / x.half) + 0.2 * x.U));

// ─── Said ────────────────────────────────────────────────────────────────────────────────────
const words = ['hiç', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi'], numbers = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'], up = (s: string) => s[0].toLocaleUpperCase(locale()) + s.slice(1), clock = (t: number) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }).replace(':', either(':', '.'));
/** "10.00’da", "11.05’te": the ending follows the last number said. */
const END: Record<number, string> = { 0: 'da', 1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da', 7: 'de', 8: 'de', 9: 'da', 10: 'da', 20: 'de', 30: 'da', 40: 'ta', 50: 'de' }, at = (t: number) => { const d = new Date(t), n = d.getMinutes() || d.getHours(); return either('at ' + clock(t), `${clock(t)}’${END[n % 10 || n]}`); }, some = (n: number) => numbers[n] + (n === 1 ? ' day' : ' days');
const day = (t: number, now: number) => (new Date(t).toDateString() === new Date(now).toDateString() ? either('today', 'bugün') : now - t < 6 * DAY ? either('on ', '') + new Date(t).toLocaleDateString(locale(), { weekday: 'long' }) : either('on ', '') + new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }));
export const dated = (s: string) => new Date(ms(s)).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }) + (/T/.test(s) ? ' ' + clock(ms(s)) : '');
/** What became of it, in a line. */
export function heading(r: Review): string { const n = r.now.fields.onsiteDays; return r.what === 'acildi' ? either('This road is open again.', 'Bu yol yeniden açıldı.') : r.what === 'kapandi' ? either('This road no longer suits you.', 'Bu yol artık sana uymuyor.') : r.what === 'cekildi' ? either('The advert was withdrawn.', 'İlan geri çekildi.') : r.what === 'tarih' ? either(`The last day to apply is now ${dated(r.now.fields.deadlineAt!)}.`, `Son başvuru artık ${dated(r.now.fields.deadlineAt!)}.`) : either(`It asks for ${some(n ?? 0)} a week, your limit is ${numbers[r.days ?? 0]}.`, `Haftada ${words[n ?? 0]} gün istiyor, senin sınırın ${words[r.days ?? 0]}.`); }
/** The whole way from the page out there to their own words. */
export function chain(r: Review, now: number): string[] {
  const v = r.now, p = v.publishedAt ? ms(v.publishedAt) : NaN, k = ms(v.knownAt), out: string[] = [], same = Number.isFinite(p) && day(p, now) === day(k, now);
  out.push(Number.isFinite(p) ? either(`It was published ${day(p, now)} ${at(p)}. I learned of it ${same ? '' : day(k, now) + ' '}${at(k)}.`, `${up(day(p, now))} ${at(p)} yayımlandı. ${same ? '' : up(day(k, now)) + ' '}${at(k)} öğrendim.`) : either(`It does not say when it changed. ${v.seenBefore ? up(day(ms(v.seenBefore), now)) + ' ' + at(ms(v.seenBefore)) + ' the old one still stood, ' : ''}${day(k, now)} ${at(k)} I saw the new one.`, `Ne zaman değiştiği yazmıyor. ${v.seenBefore ? up(day(ms(v.seenBefore), now)) + ' ' + at(ms(v.seenBefore)) + ' eskisi duruyordu, ' : ''}${day(k, now)} ${at(k)} yenisini gördüm.`));
  if (r.days !== undefined) out.push(either(`Your weekly limit was ${words[r.days]} days.`, either(`Your weekly limit was ${some(r.days)}.`, `Haftalık sınırın ${words[r.days]} gündü.`))); const n = v.fields.onsiteDays;
  if (r.what === 'acildi') out.push(either(`The new advert accepts ${words[n!]} days. Only this road is open again.`, either(`The new advert accepts ${some(n!)}. Only this road is open again.`, `Yeni ilan ${words[n!]} günü kabul ediyor. Yalnızca bu yolun yeniden açıldı.`))); else if (r.what === 'kapandi') out.push(either(`The new advert asks for ${words[n!]} days. Only this road is closed.`, either(`The new advert asks for ${some(n!)}. Only this road is closed.`, `Yeni ilan ${words[n!]} gün istiyor. Yalnızca bu yolun kapandı.`))); else if (r.what === 'sigmiyor') out.push(either(`The advert asks for ${words[n!]} days.`, either(`The advert asks for ${some(n!)}.`, `İlan ${words[n!]} gün istiyor.`))); else if (r.what === 'cekildi') out.push(either('Only this road is closed.', 'Yalnızca bu yolun kapandı.')); else out.push(either(`Before, it was ${r.was?.fields.deadlineAt ? dated(r.was.fields.deadlineAt) : 'not clear'}. Whether it suits you has not changed.`, `Önce ${r.was?.fields.deadlineAt ? dated(r.was.fields.deadlineAt) : 'belirsizdi'}${r.was?.fields.deadlineAt ? ' idi' : ''}. Uyup uymadığı değişmedi.`));
  return out;
}
/** Where the last look came back with nothing, what stands here may be old, and that is said. */
export const doubt = (r: { seen: number; missed: boolean }, now: number): string => (r.missed ? either(`I cannot reach the source right now. Last seen ${day(r.seen, now)} ${at(r.seen)}.`, `Kaynağa şu an ulaşamıyorum. Son gördüğüm: ${day(r.seen, now)} ${clock(r.seen)}.`) : either(`Last look ${day(r.seen, now)} ${at(r.seen)}.`, `Son bakış: ${day(r.seen, now)} ${clock(r.seen)}.`));
