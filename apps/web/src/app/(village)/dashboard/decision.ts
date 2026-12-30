/**
 * Two versions of the same week. Everything is in local civil time at the desk,
 * elapsed minutes inside a block, UTC instants once it is saved. No forecasts
 * are inferred from time spent playing. A plan becomes data only on confirmation.
 */
import { challenge, conditions, type Conditions, type SavedExperts } from './personalWeek';
import type { Entry } from './weekStudy';
import type { Item, Profile } from './memory';
import type { Hinge } from './hinges';
import type { Choice } from './choice';
import { minutesIn, flat } from './choice';
import { when } from './when';
import { either as t, locale } from './tongue';

export type Branch = 0 | 1;
export type Way = { name: string; start: number; minutes: number; meetings?: number; estimated?: boolean };
export type Draft = {
  goal: string;
  due: number;
  need: number;
  cap?: number;
  begin: number;
  end: number;
  weekends: boolean;
  ways: [Way, Way];
  trip: boolean;
  sources: string[];
  basis: string;
  work: string[];
  suggested: boolean;
  reserved?: number;
  // Retain the unadjusted estimate so applying previous overruns never compounds.
  estimate?: number;
};
export type Answer = {
  at: number;
  actual: Branch | 'other';
  finished: boolean;
  useful?: boolean;
  changed?: boolean;
  regret?: boolean;
  displaced?: boolean;
  original?: boolean;
  minutes?: number;
  meetings?: number;
  note?: string;
};
export type Decision = {
  created: number;
  contexts?: Conditions;
  experts?: SavedExperts;
  study?: Entry;
  draft: Draft;
  pick: Branch;
  available: [number, number];
  review: number;
  outcome?: Answer;
};
export type Idea = { key: string; question: string; draft: Draft; pick: Branch };
export type Window = { start: number; end: number };
const MIN = 60_000;
export const plusDay = (at: number, days: number, hour = 0) => {
  const d = new Date(at);
  return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour);
};
export const duration = (min: number) => {
  const h = Math.floor(min / 60),
    m = Math.round(min % 60);
  return [h ? h + t('h', ' sa') : '', m || !h ? m + t('m', ' dk') : ''].filter(Boolean).join(' ');
};
export const labelTime = (at: number) =>
  new Date(at).toLocaleString(locale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
export const clock = (at: number) => new Date(at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
export const stamp = (at: number) => {
  const d = new Date(at);
  return new Date(at - d.getTimezoneOffset() * MIN).toISOString().slice(0, 16);
};
const nextQuarter = (at: number) => Math.ceil(at / (15 * MIN)) * 15 * MIN;
function windowEnd(now: number, event: number) {
  const day = new Date(now).getDay();
  let sun = plusDay(now, (7 - day) % 7, 18);
  if (sun <= now + 2 * 3600000) sun = plusDay(sun, 7, 18);
  return Math.max(sun, plusDay(event, 0, 18));
}
export function blank(now: number): Draft {
  const tomorrow = plusDay(now, 1, 9);
  const start = plusDay(tomorrow, [1, 0, 0, 0, 0, 0, 2][new Date(tomorrow).getDay()], 9);
  return {
    goal: '',
    due: windowEnd(now, start),
    need: 120,
    begin: 9,
    end: 18,
    weekends: false,
    trip: false,
    work: [],
    sources: [],
    basis: '',
    suggested: true,
    ways: [
      { name: t('Go ahead', 'Planı yap'), start, minutes: 60, estimated: true },
      { name: t('Keep the time free', 'Vakti boş bırak'), start, minutes: 0 },
    ],
  };
}

export function fromHinge(h: Hinge, now: number, pick: Branch = 0): Idea {
  const draft = blank(now);
  const dated = h.when.length === 10 ? Date.parse(h.when + 'T09:00:00') : 0;
  if (dated > now && dated < plusDay(now, 14)) {
    draft.ways[0].start = dated;
    draft.due = windowEnd(now, dated);
  }
  draft.ways[0].name = h.a.name;
  draft.ways[1].name = h.b.name;
  draft.goal = h.first || h.ask;
  draft.basis = h.on
    .map((q) => q.quote)
    .join(' · ')
    .slice(0, 360);
  draft.sources = [...new Set(h.on.map((q) => q.page).filter(Boolean))];
  return { key: 'hinge.' + h.id, question: h.ask, draft, pick };
}
export function fromHours(c: Choice, now: number): Idea {
  const d = blank(now),
    start = Math.max(nextQuarter(now), plusDay(c.day ?? d.ways[0].start, 0, 9));
  const want = c.facts.find((f) => f.part === 'want');
  d.ways[0] = {
    name: want?.what || want?.quote || t('Go', 'Git'),
    start,
    minutes: (c.want ?? 60) + (c.now.travel ?? 0),
    estimated: c.want === undefined,
  };
  d.cap = c.now.capacity;
  d.goal = c.what || c.facts.find((f) => f.part === 'need')?.quote || '';
  // A promise to help is not time already spent.
  d.need = Math.max(1, c.now.need - (c.hangs.length ? 0 : c.now.taken));
  d.due = Math.max(start + 60 * MIN, plusDay(c.due ?? c.day ?? start, 0, 21));
  d.end = 21;
  d.weekends = true;
  d.sources = [...new Set(c.facts.map((f) => f.page))];
  d.basis = [...new Set(c.facts.map((f) => f.quote))].join(' · ').slice(0, 500);
  d.suggested = false;
  return { key: c.id, question: t('Can both fit?', 'İkisine de vakit var mı?'), draft: d, pick: 0 };
}
const travel =
  /\b(?:gitme(?:yi|m)?|gidece[gk]\w*|gitsem|ucmayi|ucaca\w*|seyahat\w*|travel(?:ling|ing)?|trip to|fly(?:ing)? to|go(?:ing)? to)\b/;
const intention =
  /\b(?:dusunuyorum|kararsizim|gitsem|gidersem|olabilir|gerek\w*|lazim|planliyorum|yetistir\w*|bitir\w*|mi|miyim|acaba|consider\w*|whether|should i|need|have to|thinking|might|planning|or should|deadline)\b/;
const quote = (s: string) =>
  s
    .trim()
    .replace(/[.!?]+$/u, '')
    .slice(0, 130);
const target = (s: string) => {
  const tr = /(?:^|\s)([\p{Lu}][\p{L}-]+(?:\s+[\p{Lu}][\p{L}-]+)?)['’](?:y?[ae])\s+(?:git|gid|uç|seyahat)/u.exec(s);
  const en =
    /(?:\bto|\bvisit)\s+([A-Z][\p{L}-]*(?:\s+(?!Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)[A-Z][\p{L}-]*)?)/u.exec(
      s,
    );
  const spoken = /(?:^|\s)([\p{L}-]+)['’](?:y?[ae])\s+(?:git|gid|uç|seyahat)/iu.exec(s);
  return (
    tr?.[1]
      .split(' ')
      .filter((w) => !/^(pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar)$/iu.test(w))
      .join(' ') ||
    spoken?.[1] ||
    en?.[1]
  );
};
export function fromText(text: string, now: number, home = '', source?: string, at = now): Idea | undefined {
  // Dictation often omits punctuation between a goal and a travel sentence.
  const spoken = text.replace(
    /(gerekiyor|lazım|istiyorum|görüşmeleri var|experiments|paper|deadline)\s+(?=(?:pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar|i might|i am considering|i'm considering)\s)/giu,
    '$1. ',
  );
  const parts = spoken
    .split(/(?:[.!?\n]+|,\s+|\s+(?:ama|fakat|but)\s+)(?=\s*\D|$)/iu)
    .map((x) => x.trim())
    .filter(Boolean);
  const trip = parts.find(
    (s) =>
      travel.test(flat(s)) &&
      !/\b(?:gitmeyece\w*|gitmiyorum|gitmekten vazgectim|not going|cancelled|iptal)\b/.test(flat(s)) &&
      (target(s) || /\b(?:seyahat\w*|trip|travel\w*|ucmayi)\b/.test(flat(s))),
  );
  const action =
    trip ||
    parts.find((s) => intention.test(flat(s)) && !/\b(?:gitmeyece\w*|gitmiyorum|not going|cancelled|iptal)\b/.test(flat(s)));
  if (!action || (!trip && !intention.test(flat(text)))) return;
  const d = blank(now),
    where = trip ? target(trip) : '',
    day = when(action, at);
  if (source && day?.day && day.at < plusDay(now, 0)) return;
  const start =
    day?.day && day.at >= plusDay(now, 0) && day.at < plusDay(now, 14)
      ? Math.max(nextQuarter(now), day.clock ? day.at : plusDay(day.at, 0, 9))
      : d.ways[0].start;
  const rest = parts.filter((s) => s !== action);

  const length = (s: string) =>
    /\b(?:saat\w*|dakika\w*|hours?|minutes?|hrs?|mins?)\b/.test(flat(s)) ? minutesIn(s)[0] : undefined;
  const cap = rest.find(
    (s) => length(s) !== undefined && /\b(?:bos\w*|vaktim|zamanim|free|available|spare)\b/.test(flat(s)),
  );
  const journey =
    trip &&
    rest.find((s) => s !== cap && /\b(?:seyahat\w*|yol\w*|ucus\w*|travel\w*|trip|flight)\b/.test(flat(s)) && length(s));
  const jobs = rest.filter(
    (s) =>
      s !== cap &&
      s !== journey &&
      !/\d+\s*(?:(?:musteri|yatirimci|client|investor|customer)\s+)?(?:gorusme|toplanti|meetings?|calls?)/.test(flat(s)),
  );
  const job =
    jobs.find((s) =>
      /(?:gerekiyor|bitir|yetistir|hazir|teslim|lazim|need|finish|due|submit|deadline|work on|complete)/.test(flat(s)),
    ) || jobs[0];
  const single = !trip && !job;
  const need = length(single ? action : (job ?? '')),
    away = single ? undefined : length(journey || action);
  const deadline = when(single ? action : (job ?? ''), at);
  if (source && deadline?.day && (deadline.clock ? deadline.at : plusDay(deadline.at, 0, 18)) <= now) return;
  d.trip = !!trip;
  d.work = jobs
    .filter((s) => s !== job)
    .map(quote)
    .slice(0, 6);
  d.goal = quote(job || (trip ? '' : action));
  if (cap) d.cap = length(cap);
  if (need) {
    d.need = need;
    d.suggested = false;
  }
  d.due =
    deadline && deadline.day && deadline.at > now && deadline.at < plusDay(now, 15)
      ? deadline.clock
        ? deadline.at
        : plusDay(deadline.at, 0, 18)
      : windowEnd(now, start);
  if (single) {
    d.sources = source ? [source] : [];
    d.basis = quote(action);
    d.ways[0].name = t('Keep another commitment', 'Diğer işi de yap');
    return {
      key: 'goal.' + (source ?? action),
      question: t('What else needs your time?', 'Başka hangi işe zaman ayıracaksın?'),
      draft: d,
      pick: 0,
    };
  }
  const counts: (number | undefined)[] = [];
  const loose: number[] = [];
  for (const part of parts) {
    const s = flat(part);
    const nums = [
      ...s.matchAll(
        /(\d{1,3})\s*(?:(?:musteri|yatirimci|client|investor|customer)\s+)?(?:gorusme|toplanti|meetings?|calls?)/g,
      ),
    ];
    const side = /\b(?:kalirsam|kalsam|stay\w*|remote\w*|online|cevrimici)\b/.test(s)
      ? 1
      : /\b(?:gidersem|gitsem|if i go|in person|yuz yuze)\b/.test(s)
        ? 0
        : undefined;
    if (nums.length === 1 && side !== undefined) counts[side] = +nums[0][1];
    else nums.forEach((x) => loose.push(+x[1]));
  }
  if (counts[0] === undefined) counts[0] = loose.shift();
  if (counts[1] === undefined) counts[1] = loose.shift();
  const stay =
    /([\p{Lu}][\p{L}-]+)['’](?:da|de|ta|te)\s+kal/u.exec(text)?.[1] ||
    /stay(?:ing)? in ([A-Z][\p{L}-]+)/u.exec(text)?.[1] ||
    home;
  d.ways = [
    {
      name: where ? t('Go to ', 'Git · ') + where : quote(action),
      start,
      minutes: away ?? (trip ? 9 * 60 : 60),
      estimated: away === undefined,
      meetings: counts[0],
    },
    {
      name: trip ? (stay ? t('Stay in ', 'Kal · ') + stay : t('Stay here', 'Burada kal')) : t('Postpone', 'Ertele'),
      start,
      minutes: 0,
      meetings: counts[1],
    },
  ];
  d.sources = source ? [source] : [];
  d.basis = quote(action);
  return {
    key: 'text.' + (source ?? action),
    question: t('What fits this week?', 'Bu hafta neye vakit var?'),
    draft: d,
    pick: 0,
  };
}
export function ideas(p: Profile, now: number, hours: Choice[], opens: Hinge[], focus?: string): Idea[] {
  const texts = p.items
    .filter(
      (n) =>
        !n.waits &&
        (n.kind === 'journal' || n.story) &&
        !n.derived &&
        (focus ? n.id === focus : Date.parse(n.at) > now - 7 * 864e5),
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 6)
    .flatMap((n) => fromText(n.text, now, p.hinges?.ground.city, n.id, Date.parse(n.at)) ?? []);
  const options = [
    ...texts.filter((x) => x.draft.trip),
    ...hours.filter((c) => !focus || c.facts.some((f) => f.page === focus)).map((c) => fromHours(c, now)),
    ...opens.filter((h) => h.by === 'ben' && (!focus || h.on.some((q) => q.page === focus))).map((h) => fromHinge(h, now)),
    ...texts.filter((x) => !x.draft.trip),
  ];
  return options.filter(
    (x) =>
      !x.key.startsWith('goal.') &&
      !p.items.some(
        (n) =>
          n.decision?.draft.sources.length &&
          x.draft.sources.length &&
          n.decision.draft.basis === x.draft.basis &&
          n.decision.draft.sources.some((id) => x.draft.sources.includes(id)),
      ),
  );
}

// Occupied periods are clipped and unioned. An imported occurrence, its
// duplicate, and an alternative on top of it never consume the hour twice.
export function occupied(p: Profile, from: number, to: number, except?: string) {
  const blocks: (Window & { title: string })[] = [];
  for (const n of p.items) {
    if (!['events', 'meetings'].includes(n.kind) || n.state === 'olmadi' || n.id === except || (n.filled && !n.day))
      continue;
    for (const start of n.times?.length ? n.times : [Date.parse(n.at)]) {
      const allDay = n.whole || (n.filled && !n.clock);
      const s = allDay ? plusDay(n.whole ? start + 12 * 3600000 : start, 0) : start;
      const end = allDay ? plusDay(s, Math.max(1, Math.ceil((n.long ?? 1440) / 1440))) : start + (n.long || 60) * MIN;
      if (s < to && end > from) blocks.push({ start: s, end, title: n.title });
    }
  }
  return blocks.sort((a, b) => a.start - b.start);
}
export function subtract(windows: Window[], blocks: Window[]): Window[] {
  const sorted = [...blocks].sort((a, b) => a.start - b.start);
  return windows.flatMap((w) => {
    const out: Window[] = [];
    let cursor = w.start;
    for (const b of sorted) {
      if (b.start >= w.end) break;
      if (b.end <= cursor) continue;
      if (b.start > cursor) out.push({ start: cursor, end: b.start });
      cursor = Math.max(cursor, b.end);
    }
    if (cursor < w.end) out.push({ start: cursor, end: w.end });
    return out;
  });
}
const total = (ws: Window[]) => ws.reduce((sum, w) => sum + Math.floor((w.end - w.start) / MIN), 0);
export const valid = (d: Draft, now: number) =>
  Number.isFinite(d.due) &&
  d.due > now &&
  d.due <= plusDay(now, 32) &&
  Number.isInteger(d.begin) &&
  Number.isInteger(d.end) &&
  d.begin >= 0 &&
  d.end <= 24 &&
  d.begin < d.end &&
  Number.isInteger(d.reserved ?? 0) &&
  (d.reserved ?? 0) >= 0 &&
  (d.reserved ?? 0) <= 31 * 1440 &&
  Number.isInteger(d.need) &&
  d.need > 0 &&
  d.need <= 31 * 1440 &&
  (d.cap === undefined || (d.cap >= 0 && d.cap <= 31 * 1440)) &&
  d.ways.every(
    (w) =>
      Number.isFinite(w.start) &&
      Number.isInteger(w.minutes) &&
      w.minutes >= 0 &&
      w.minutes <= 31 * 1440 &&
      (w.meetings === undefined || (Number.isInteger(w.meetings) && w.meetings >= 0 && w.meetings <= 999)),
  );

export function simulate(p: Profile, d: Draft, now: number, except?: string) {
  const work: Window[] = [];
  const from = nextQuarter(now);
  if (valid(d, now))
    for (let i = 0; i < 32 && plusDay(now, i) < d.due; i++) {
      const weekday = new Date(plusDay(now, i)).getDay();
      if (!d.weekends && (weekday === 0 || weekday === 6)) continue;
      const start = Math.max(from, plusDay(now, i, d.begin)),
        end = Math.min(d.due, plusDay(now, i, d.end));
      if (start < end) work.push({ start, end });
    }
  const calendar = occupied(p, from, d.due, except);
  const free = subtract(work, calendar);
  const before = total(free);
  const baseline = Math.max(0, Math.min(d.cap ?? Infinity, before) - (d.reserved ?? 0));
  const results = d.ways.map((w) => {
    const hold = { start: w.start, end: w.start + w.minutes * MIN };
    const slots = w.minutes ? subtract(free, [hold]) : free;
    const cost = before - total(slots);
    const available = Math.max(0, baseline - cost);
    const gap = Math.max(0, d.need - available);
    const conflicts = calendar.filter((n) => w.minutes && n.start < hold.end && n.end > hold.start);
    return { available, gap, cost, slots, conflicts, spare: Math.max(0, available - d.need) };
  });
  return { before, baseline, calendar, results };
}

export type Block = { start: number; minutes: number };
export function suggest(slots: Window[], minutes: number, before = Infinity): Block | undefined {
  const possible = slots
    .map((w) => ({
      start: nextQuarter(w.start),
      minutes: Math.min(minutes, Math.floor((Math.min(w.end, before) - nextQuarter(w.start)) / MIN)),
    }))
    .filter((x) => x.minutes >= Math.min(15, minutes) && x.minutes > 0);
  return possible.find((x) => x.minutes >= minutes) ?? possible.sort((a, b) => b.minutes - a.minutes)[0];
}
export const fits = (slots: Window[], b: Block) =>
  Number.isFinite(b.start) &&
  Number.isInteger(b.minutes) &&
  b.minutes > 0 &&
  slots.some((s) => s.start <= b.start && b.start + b.minutes * MIN <= s.end);

// Re-run each variant against the original time budget. The meeting count is
// only a scenario input, never an observation, and the assumption is visible.
export function alternative(d: Draft, remote: boolean): Draft {
  const [first, stay] = d.ways;
  const start = new Date(first.start);
  start.setDate(start.getDate() + 1);
  const option = remote
    ? { ...first, name: t('Meet online', 'Çevrimiçi görüş'), minutes: 45 * (first.meetings ?? 1), estimated: true }
    : { ...first, name: first.name + t(' · next day', ' · ertesi gün'), start: +start };
  return { ...d, ways: [option, stay], trip: !remote && d.trip };
}

export function records(p: Profile) {
  return p.items
    .filter((i): i is Item & { decision: Decision } => !!i.decision)
    .sort((a, b) => b.decision.created - a.decision.created);
}
export function duePlans(p: Profile, now: number) {
  return records(p)
    .filter((n) => n.decision.review <= now && !n.decision.outcome)
    .sort((a, b) => a.decision.review - b.decision.review);
}
export function history(p: Profile, trip: boolean) {
  const list = records(p).filter(
    ({ decision: d }) => d.outcome && d.outcome.actual !== 'other' && (d.draft.trip && d.outcome.actual === 0) === trip,
  );
  const done = list.filter((n) => n.decision.outcome!.finished);
  const ratios = done
    .flatMap(({ decision: d }) => (d.outcome?.minutes ? [d.outcome.minutes / (d.draft.estimate ?? d.draft.need)] : []))
    .sort((a, b) => a - b);
  const median =
    ratios.length >= 3
      ? (ratios[Math.floor(ratios.length / 2)] + ratios[Math.floor((ratios.length - 1) / 2)]) / 2
      : undefined;
  const misses = list.filter(
    ({ decision: d }) => d.available[d.pick] >= d.draft.need && d.outcome?.actual === d.pick && !d.outcome.finished,
  );
  return { n: list.length, done: done.length, misses: misses.length, median, measured: ratios.length, list };
}
// Only weeks in which the user explicitly said this changed a real plan.
export function impact(p: Profile) {
  const all = records(p);
  const finished = all.filter((n) => n.decision.outcome);
  const answered = finished.filter((n) => n.decision.outcome!.changed !== undefined);
  const changed = answered.filter((n) => n.decision.outcome!.changed);
  const weeks = new Set(
    changed.map((n) => {
      const at = n.decision.created;
      return plusDay(at, -((new Date(at).getDay() + 6) % 7));
    }),
  );
  const learned = finished.flatMap(({ decision: x }) => {
    const a = x.outcome!;
    if (!x.draft.estimate || a.actual !== x.pick || !a.finished || !a.minutes) return [];
    return [{ before: Math.abs(a.minutes - x.draft.estimate), after: Math.abs(a.minutes - x.draft.need) }];
  });
  const mean = (v: 'before' | 'after') =>
    Math.round(learned.reduce((sum, x) => sum + x[v], 0) / Math.max(1, learned.length));
  return {
    weeks: weeks.size,
    changed: changed.length,
    answered: answered.length,
    measured: learned.length,
    before: mean('before'),
    after: mean('after'),
  };
}

export const reviewTime = (draft: Draft) => {
  const at = draft.due;
  return Math.max(at, plusDay(at, (7 - new Date(at).getDay()) % 7, 18));
};
export function schedule(
  p: Profile,
  draft: Draft,
  pick: Branch,
  block: Block,
  now: number,
  id: string,
  review = reviewTime(draft),
): Profile | undefined {
  if (
    !valid(draft, now) ||
    !draft.goal.trim() ||
    !draft.ways.every((w) => w.name.trim()) ||
    !Number.isFinite(review) ||
    review < draft.due ||
    p.items.some((i) => i.id === id) ||
    draft.sources.some((s) => !p.items.some((i) => i.id === s))
  )
    return;
  if (pick !== 0 && pick !== 1) return;
  const { results } = simulate(p, draft, now);
  if (!fits(results[pick].slots, block) || block.minutes > results[pick].available) return;
  const decision: Decision = {
    created: now,
    contexts: conditions(draft, results, now),
    draft: structuredClone(draft),
    pick,
    review,
    available: [results[0].available, results[1].available],
  };
  const { p: probability, calendar, adaptive } = challenge(p, decision.contexts!, now, id).paths[pick];
  decision.experts = { p: probability, calendar, adaptive };
  const item: Item = {
    id,
    title: draft.goal.trim(),
    at: new Date(block.start).toISOString(),
    long: block.minutes,
    kind: 'events',
    links: ['me'],
    src: 'El ile',
    text: draft.ways[pick].name,
    decision,
  };
  return { ...p, items: [item, ...p.items] };
}
export function report(p: Profile, id: string, a: Answer): Profile {
  const item = p.items.find((i) => i.id === id);
  if (
    !item?.decision ||
    !Number.isFinite(a.at) ||
    ![0, 1, 'other'].includes(a.actual) ||
    typeof a.finished !== 'boolean' ||
    a.at < item.decision.review ||
    (a.minutes !== undefined && (!Number.isInteger(a.minutes) || a.minutes < 0 || a.minutes > 31 * 1440)) ||
    (a.meetings !== undefined && (!Number.isInteger(a.meetings) || a.meetings < 0 || a.meetings > 999))
  )
    return p;
  const d = item.decision,
    x = d.study;
  // Only the first explicit result on the original target enters the study.
  // Later corrections remain available for the user's planning history.
  const same = x && x.due === d.draft.due && x.goal === d.draft.goal.trim();
  const onTime = same ? a.finished : a.original;
  const study =
    x && !x.label && a.at >= x.due && a.at <= x.due + 14 * 86400000 && typeof onTime === 'boolean'
      ? { ...x, label: { at: a.at, onTime, changed: a.changed, useful: a.useful, regret: a.regret, displaced: a.displaced } }
      : x;
  const { regret, original, displaced, ...ordinary } = a;
  const updated = { ...d, ...(study ? { study } : {}), outcome: study ? a : ordinary };
  return { ...p, items: p.items.map((n) => (n === item ? { ...item, decision: updated } : n)) };
}
export function prunePlans(p: Profile): Profile {
  const ids = new Set(p.items.map((n) => n.id));
  const gone = new Set(p.items.filter((n) => n.decision?.draft.sources.some((s) => !ids.has(s))).map((n) => n.id));
  for (const n of p.items) if (n.extraFor && (!ids.has(n.extraFor) || gone.has(n.extraFor))) gone.add(n.id);
  if (!gone.size) return p;
  return {
    ...p,
    items: p.items.filter((n) => !gone.has(n.id)),
    saved: p.saved.filter((id) => !gone.has(id)),
    done: p.done.filter((id) => !gone.has(id)),
  };
}
