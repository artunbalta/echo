import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Decide } from '../src/app/(village)/dashboard/Decide';
import { empty, example, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { ahead, fill, ruled } from '../src/app/(village)/dashboard/agenda';
import { joined, seen } from '../src/app/(village)/dashboard/joined';
import { withoutItem } from '../src/app/(village)/dashboard/journal';
import { letters } from '../src/lib/desk/morning';
import { feed } from '../src/lib/desk/feed';
import { DAY, tally, told, type Note } from '../src/app/(village)/dashboard/sealed';
import { plan } from '../src/app/(village)/dashboard/worlds';
import { lived } from '../src/app/(village)/dashboard/lived';
import { Walk } from '../src/app/(village)/dashboard/stepin';
import {
  alternative,
  impact,
  blank,
  duePlans,
  fits,
  fromHinge,
  fromText,
  history,
  ideas,
  plusDay,
  prunePlans,
  records,
  report,
  reviewTime,
  schedule,
  simulate,
  stamp,
  subtract,
  suggest,
  valid,
} from '../src/app/(village)/dashboard/decision';
import { joinStudy, stopStudy, savePlan, enrollment, measured, offerEvent } from '../src/app/(village)/dashboard/weekStudy';
import { extract } from '../src/app/(village)/dashboard/weekScores';
import { hinge } from './yasanan.fixture.mts';

const now = +new Date(2027, 0, 4, 8),
  hour = 3600000;
const day = (n: number, h = 9) => plusDay(now, n, h);
const trip =
  'Kampüs deneylerini bitirmek için 15 saat gerekiyor. Bu hafta 23 saat boşum. ÖrnekProje yatırım görüşmeleri var. Konferans paper’ını yetiştirmek istiyorum. Perşembe Doha’ya gitmeyi düşünüyorum. Seyahat 29 saat sürer. Londra’da kalırsam 2 görüşme, gidersem 5 müşteri görüşmesi var.';
const date = (at: number) => new Date(at).toISOString();
const page: Item = { id: 'j', title: 'Günlük', kind: 'journal', text: trip, src: 'Ses', at: date(now), links: ['me'] };
const desk = (): Profile =>
  fill({
    ...empty('A'),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    items: [{ ...page, plans: ruled(page, []) }],
  });
const draft = () => ideas(desk(), now, [], [])[0].draft;
const block = { start: day(2), minutes: 240 };
function saved() {
  const p = schedule(desk(), draft(), 0, block, now, 'trial');
  assert.ok(p);
  return p;
}
const render = (profile: Profile, at: number, focus?: string) =>
  renderToStaticMarkup(
    createElement(Decide, {
      profile,
      now: at,
      sample: false,
      options: ideas(profile, at, [], []),
      focus,
      change: () => false,
      calendar: () => {},
    }),
  );

test('voice note to two alternatives, with reversed meeting order and the other work retained', () => {
  const d = draft();
  assert.equal(d.goal, 'Kampüs deneylerini bitirmek için 15 saat gerekiyor');
  assert.equal(d.need, 900);
  assert.equal(d.cap, 1380);
  assert.equal(d.ways[0].minutes, 1740);
  assert.equal(d.ways[0].start, day(3));
  assert.deepEqual(
    d.ways.map((w) => w.meetings),
    [5, 2],
  );
  assert.match(d.ways[0].name, /Doha/);
  assert.match(d.ways[1].name, /Londra/);
  assert.equal(d.work.length, 2);
  assert.equal(d.trip, true);
  assert.deepEqual(d.sources, ['j']);
  assert.equal(ideas({ ...desk(), items: [{ ...page, waits: true }] }, now, [], []).length, 0);
});
test('unknown hours stay labelled, missing meetings are unknown, travel and target are understood in English', () => {
  const tr = fromText(
    "Bu hafta Kampüs'da deneyleri bitirmem gerekiyor. ÖrnekProje'nın yatırım görüşmeleri var. Bir de Konferans paper'ını yetiştirmek istiyorum. Perşembe Doha'ya gitmeyi düşünüyorum.",
    now,
  )!;
  assert.ok(tr.draft.suggested && tr.draft.ways[0].estimated);
  assert.equal(tr.draft.ways[0].meetings, undefined);
  const d = fromText(
    'I need 15 hours to finish my experiments. I am considering flying to Doha on Thursday for 29 hours. I have 23 hours free.',
    now,
    'London',
  )!.draft;
  assert.equal(d.need, 900);
  assert.equal(d.cap, 1380);
  assert.equal(d.ways[0].start, day(3));
  assert.equal(d.ways[0].minutes, 1740);
  assert.equal(fromText('Nothing changed. Good morning.', now), undefined);
  assert.equal(fromText('I am not going to Doha.', now), undefined);
});
test('15 hour goal with 23 free hours, 14 work hours away, leaving one day later or meeting online', () => {
  const d = draft(),
    p = desk();
  const model = simulate(p, d, now);
  assert.deepEqual(
    model.results.map((x) => [x.available, x.gap]),
    [
      [540, 360],
      [1380, 0],
    ],
  );
  assert.equal(model.results[1].spare, 480);
  const later = alternative(d, false);
  const remote = alternative(d, true);
  assert.equal(later.ways[0].start, day(4));
  assert.equal(simulate(p, later, now).results[0].gap, 60);
  assert.equal(remote.ways[0].minutes, 225);
  assert.equal(remote.trip, false);
  assert.equal(simulate(p, remote, now).results[0].gap, 0);
  remote.reserved = 300;
  assert.equal(simulate(p, remote, now).results[0].gap, 45);
  assert.equal(d.ways[0].start, day(3));
  assert.equal(records(p).length, 0);
});
test('calendar union respects repeats, all days, cancellations and nested blocks', () => {
  const d = blank(now);
  d.due = day(2, 18);
  const n: Item = { ...page, kind: 'meetings', at: date(day(0, 10)), long: 120, times: [day(0, 10), day(1, 10)] };
  const p = {
    ...empty('A'),
    items: [
      n,
      { ...n, id: 'copy' },
      { ...n, id: 'all', whole: true as const, times: undefined, long: 1440, at: '2027-01-06T00:00:00Z' },
      { ...n, id: 'cancel', state: 'olmadi' as const, long: 500 },
    ],
  };
  d.ways[0] = { name: 'A', start: day(0, 11), minutes: 120 };
  const x = simulate(p, d, now);
  assert.equal(x.before, 840);
  assert.equal(x.results[0].cost, 60);
  assert.equal(x.results[0].available, 780);
  assert.ok(x.results[0].conflicts.length);
  assert.equal(fits(x.results[0].slots, { start: day(0, 9), minutes: 61 }), false);
  assert.deepEqual(suggest(x.results[0].slots, 240), { start: day(0, 13), minutes: 240 });
  assert.deepEqual(suggest(x.results[0].slots, 240, day(0, 11)), { start: day(0), minutes: 60 });
});
test('minute-level oracle for 250 calendars with overlaps and different input orders', () => {
  let seed = 3;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed % 900;
  };
  for (let i = 0; i < 250; i++) {
    const parts = Array.from({ length: 15 }, () => {
      const start = rand();
      return { start, end: start + (rand() % 130) };
    });
    const expected = Array.from({ length: 540 }, (_, k) => k + 100).filter((k) =>
      parts.every((b) => k < b.start || k >= b.end),
    ).length;
    const actual = subtract([{ start: 100, end: 640 }], parts);
    assert.equal(
      actual.reduce((n, w) => n + w.end - w.start, 0),
      expected,
    );
    assert.deepEqual(subtract([{ start: 100, end: 640 }], parts.reverse()), actual);
  }
});
test('schedule rechecks fresh calendar and time, rejects conflicts, missing sources and bad input', () => {
  const d = draft(),
    p = saved();
  assert.equal(schedule(p, d, 0, block, now, 'again'), undefined);
  assert.equal(schedule(p, d, 0, { ...block, start: day(1) }, now, 'trial'), undefined);
  assert.equal(schedule(desk(), d, 0, { ...block, start: day(3) }, now, 'away'), undefined);
  assert.equal(schedule(desk(), d, 0, block, block.start + 1, 'past'), undefined);
  assert.equal(schedule(empty('B'), d, 0, block, now, 'gone'), undefined);
  assert.equal(schedule(desk(), d, 0, block, now, 'early', day(0)), undefined);
  for (const patch of [{ need: 0 }, { need: NaN }, { begin: 21, end: 8 }, { due: now }, { due: day(33) }, { reserved: -1 }])
    assert.equal(valid({ ...d, ...patch }, now), false);
  assert.equal(stamp(day(2)), '2027-01-06T09:00');
});
test('a real four hour block survives the usual refresh, sync and iCal export without diary details', () => {
  const p = fill(JSON.parse(JSON.stringify(saved())));
  const n = ahead(p, now).find((x) => x.id === 'trial')!;
  assert.ok(n.decision);
  assert.equal(n.long, 240);
  assert.deepEqual(n.decision.available, [540, 1380]);
  assert.equal(ideas(p, now, [], []).length, 0);
  const ics = feed(p, 'test', now);
  const stampUTC = (at: number) => date(at).replace(/[-:]/g, '').replace('.000', '');
  assert.ok(ics.includes('DTSTART:' + stampUTC(block.start)) && ics.includes('DTEND:' + stampUTC(block.start + 4 * hour)));
  assert.doesNotMatch(ics, /Doha|ÖrnekProje|Konferans/);
  assert.equal(records(joined(p, desk(), seen(desk()))!).length, 1);
  assert.equal(records(prunePlans(withoutItem(p, 'j'))).length, 0);
  assert.doesNotMatch(feed(withoutItem(p, 'trial'), 'test', now), /VEVENT/);
});
test('Sunday check-in stays pending until answered, morning follow-up is private and stops', () => {
  const p = saved(),
    at = reviewTime(draft());
  assert.equal(at, day(6, 18));
  assert.equal(duePlans(p, at - 1).length, 0);
  assert.equal(duePlans(p, at).length, 1);
  const mail = letters(p, 8, now).filter((x) => x.day === '2027-01-10' || x.day === '2027-01-11');
  assert.equal(mail.length, 2);
  assert.doesNotMatch(JSON.stringify(mail), /Doha|ÖrnekProje|Kampüs/);
  const a = { at, actual: 1 as const, finished: true, minutes: 810, meetings: 2, note: 'One reply' };
  assert.equal(report(p, 'trial', { ...a, at: at - 1 }), p);
  assert.equal(report(p, 'trial', { ...a, minutes: -1 }), p);
  const q = report(p, 'trial', a);
  assert.equal(duePlans(q, at).length, 0);
  assert.equal(
    letters(q, 8, at).some((m) => m.day === '2027-01-11'),
    false,
  );
  assert.equal(history(q, true).n, 0);
  assert.equal(history(q, false).done, 1);
  assert.equal(records(joined({ ...p, updated: at + 1 }, q)!)[0].decision.outcome?.note, 'One reply');
});
test('completed plans inform an optional median adjustment, changes of mind and misses stay separate', () => {
  const p = saved(),
    at = reviewTime(draft());
  const group = (mins: number[], finished = true): Profile => ({
    ...p,
    items: mins.map((minutes, i) => ({
      ...report(p, 'trial', { at, actual: 0, minutes, finished }).items[0],
      id: String(i),
    })),
  });
  assert.equal(history(group([900, 1200]), true).median, undefined);
  const q = group([900, 1800, 1200]);
  assert.equal(history(q, true).median, 1200 / 900);
  const more = group([960], false);
  more.items[0].decision!.available = [1380, 1380];
  assert.equal(history(more, true).misses, 1);
  assert.equal(history(report(p, 'trial', { at, actual: 'other', finished: true }), false).n, 0);
  // An outcome-only desk shows the archive. A fresh decision is where past pace is offered.
  assert.match(render({ ...q, items: [...q.items, { ...page, id: 'new' }] }, now), /ortanca oranı/);
});
test('the rendered desk shows the calculation, check-in form, and reported outcome', () => {
  const view = render(desk(), now);
  for (const word of [
    'Doha',
    'Londra',
    '9 sa',
    '23 sa',
    '6 sa eksik',
    'Takvimime ekle',
    'Alternatifi simüle et',
    'Varsayımları düzelt',
  ])
    assert.ok(view.includes(word), word);
  const p = saved(),
    at = day(6, 19);
  assert.match(render(p, now, 'trial'), /Forenod takviminde/);
  assert.match(render(p, at), /Gerçekte hangi yolu seçtin/);
  assert.match(
    render(report(p, 'trial', { actual: 0, at, finished: false, note: 'Yeni tarih aldım' }), at, 'trial'),
    /Yeni tarih aldım/,
  );
});
test('a rehearsal creates a starting choice but leaves the profile odds alone', () => {
  const h = hinge('choice', '2027-01-06', 0.5, { by: 'ben', first: 'Write' });
  const idea = fromHinge(h, now, 1);
  assert.equal(idea.pick, 1);
  assert.equal(idea.draft.ways[1].name, h.b.name);
  const p = example(),
    at = Date.now(),
    before = plan(p, at)!;
  const worlds = lived(before, at, 1),
    walk = new Walk(before, worlds, worlds.shown[0], 0);
  const q = walk.next();
  assert.ok(q);
  walk.choose(q, true, now);
  const after = plan({ ...p, items: [...p.items, walk.record('test', now)] }, at)!;
  assert.deepEqual(
    after.hinges.map((h) => h.odds),
    before.hinges.map((h) => h.odds),
  );
});
test('200 results with a small numerical lead do not prove superiority; an unseen event is unknown', () => {
  const notes: Note[] = Array.from({ length: 200 }, (_, i) => ({
    id: String(i),
    of: String(i),
    sort: 'olay',
    p: 0.625,
    base: 0.375,
    at: 0,
    to: DAY,
    v: 2,
    hash: '',
    salt: '',
    ask: '',
    yes: '',
    no: '',
    pages: [],
    on: (i + 2) * DAY,
    end: i % 2 === 0 || i === 199 ? 1 : 0,
  }));
  const r = tally(notes);
  assert.ok(r.off < r.base);
  assert.equal(r.better, false);
  const desk = { ...empty('A'), sealed: notes.slice(0, 3).map((n) => ({ ...n, end: undefined, on: undefined })) };
  const p = told(desk, ['0'], DAY * 2, ['0', '1']);
  assert.deepEqual(
    p.sealed!.map((n) => n.end),
    [1, 0, '-'],
  );
  assert.equal(tally(p.sealed!).n, 2);
});

test('in-memory desk API round trip from journal through Sunday to erasure, isolated from a second account', async () => {
  const { createRequire } = await import('node:module');
  const need = createRequire(import.meta.url),
    server = need.resolve('server-only');
  need.cache[server] = { id: server, filename: server, loaded: true, exports: {} } as never;
  process.env.FORENOD_DESKS = 'memory';
  const { GET: health } = await import('../src/app/api/health/desk/route.ts');
  assert.deepEqual(await (await health()).json(), { ok: true });
  const { POST: account } = await import('../src/app/api/masa/route.ts');
  const { POST: notebook } = await import('../src/app/api/masa/defter/route.ts');
  function request(body: unknown, cookie = '') {
    return new Request('http://masa.test/api/masa', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, origin: 'http://masa.test' },
      body: JSON.stringify(body),
    });
  }
  const password = 'demo-hafta-2027';
  const signup = async (tag: string) => {
    const r = await account(request({ op: 'kayit', name: 'Test User', mail: tag + '@ornek.test', password }));
    assert.equal(r.status, 200);
    return r.headers.get('set-cookie')!.split(';')[0];
  };
  const a = await signup('hafta-a'),
    b = await signup('hafta-b');
  const read = async (cookie: string) =>
    (await (await notebook(request({ op: 'oku' }, cookie))).json()) as { profile: Profile; rev: number };
  const write = (profile: Profile, rev: number) => notebook(request({ op: 'yaz', profile, rev }, a));
  assert.equal((await write(saved(), 0)).status, 200);
  const monday = await read(a);
  assert.equal(monday.rev, 1);
  assert.equal((await read(b)).profile, null);
  assert.match(feed(monday.profile, 'test', now), /BEGIN:VEVENT/);
  assert.equal((await write(saved(), 0)).status, 409);
  const answer = report(monday.profile, 'trial', {
    at: day(6, 19),
    actual: 0,
    finished: false,
    meetings: 4,
    note: 'Two replies',
  });
  assert.equal((await write(answer, 1)).status, 200);
  const sunday = await read(a);
  assert.equal(records(sunday.profile)[0].decision.outcome?.meetings, 4);
  assert.equal((await write(prunePlans(withoutItem(sunday.profile, 'j')), 2)).status, 200);
  assert.equal((await read(a)).profile.items.length, 0);
  // The real notebook codec must preserve the sealed pair, extra block and withdrawal.
  for (const mode of ['forecast', 'offer'] as const) {
    const p = joinStudy(desk(), mode, now - 1000);
    const scheduled = savePlan(
      p,
      { id: 'trial', draft: draft(), pick: 0, block, review: reviewTime(draft()) },
      now,
      { token: enrollment(p)!.token, lowRisk: true, self: 0.75 },
      () => 1,
    );
    assert.ok(scheduled);
    const current = await read(a);
    assert.equal((await write(scheduled, current.rev)).status, 200);
    const stored = await read(a);
    assert.deepEqual(extract(stored.profile, now), extract(scheduled, now));
    const entry = measured(stored.profile)[0].entry;
    const selected = mode === 'offer' ? offerEvent(stored.profile, 'trial', entry.event, now + 5, 'use') : stored.profile;
    if (mode === 'offer') {
      assert.ok(selected.items.some((n) => n.extraFor === 'trial'));
      assert.doesNotMatch(feed(selected, 'test', now), new RegExp(entry.event));
    }
    const complete = report(selected, 'trial', { at: day(6, 19), actual: 0, finished: true });
    assert.equal((await write(complete, stored.rev)).status, 200);
    const scored = await read(a);
    const row = extract(scored.profile, day(22))!.rows[0];
    assert.equal(row.y, 1);
    if (row.mode === 'offer') assert.equal(row.used, true);
    if (row.mode === 'forecast') assert.equal(row.self, 0.75);
    assert.equal((await read(b)).profile, null);
    assert.equal((await write(stopStudy(scored.profile, day(23)), scored.rev)).status, 200);
    const erased = await read(a);
    assert.equal(JSON.stringify(erased.profile).includes(entry.event), false);
    assert.equal(records(erased.profile)[0].decision.outcome?.finished, true);
  }
  for (const cookie of [a, b]) {
    assert.equal((await account(request({ op: 'sil', password }, cookie))).status, 200);
    assert.equal((await notebook(request({ op: 'oku' }, cookie))).status, 401);
  }
});

test('the same task is never subtracted as an alternative to itself', () => {
  const d = fromText('I need 15 hours to finish my paper by Friday.', now)!.draft;
  assert.equal(d.need, 900);
  assert.equal(d.ways[0].estimated, true);
  assert.notEqual(d.ways[0].name, d.goal);
  const x = fromText("Bu hafta Kampüs'da deneyleri bitirmem gerekiyor Perşembe Doha'ya gitmeyi düşünüyorum", now)!.draft;
  assert.match(x.goal, /Kampüs/);
  assert.match(x.ways[0].name, /Doha/);
});
test('week count is distinct and time error uses only actual finished, matched and adjusted plans', () => {
  const p = saved(),
    at = day(6, 19);
  const x = report(p, 'trial', { at, actual: 0, finished: true, changed: true, minutes: 840 }).items[0];
  x.decision!.draft.estimate = 600;
  const second = structuredClone(x);
  second.id = 'second';
  second.decision!.outcome!.finished = false;
  const third = structuredClone(second);
  third.id = 'third';
  third.decision!.created += 7 * DAY;
  third.decision!.outcome!.at += 7 * DAY;
  third.decision!.outcome!.actual = 1;
  assert.deepEqual(impact({ ...p, items: [x, second, third] }), {
    weeks: 2,
    changed: 3,
    answered: 3,
    measured: 1,
    before: 240,
    after: 60,
  });
});
test('the local day survives summer time boundaries', () => {
  for (const at of [+new Date(2027, 2, 27, 9), +new Date(2027, 9, 30, 9)]) {
    const d = blank(at);
    d.weekends = true;
    d.due = plusDay(at, 1, 18);
    assert.equal(simulate(empty('A'), d, at).before, 1080);
    d.ways[0].start = at;
    assert.equal(new Date(alternative(d, false).ways[0].start).getHours(), 9);
  }
});
