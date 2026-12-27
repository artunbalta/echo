/** The delivery sums (C163), held against the two tables of the guide. Every figure in them is made up to check the sums and belongs to nobody. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { between, changed, check, end, enough, free, holds, load, nth, odds, run, spare, union, worlds, type Branch, type Cause, type Change, type Job, type Plan } from '../src/lib/desk/teslim';

const H = 60, DUE = '2027-01-18';
const base: Plan = {
  start: '2027-01-11',
  hands: [{ id: 'A', min: 2 * H, rate: 70 }, { id: 'B', min: 5 * H, rate: 60 }, { id: 'K', min: 2 * H, rate: 45 }],
  jobs: [{ id: 'kapsam', deal: 'x', hands: ['A'], min: 4 * H }, { id: 'yapim', deal: 'x', hands: ['B'], min: 10 * H, after: ['kapsam'] }, { id: 'kabul', deal: 'x', hands: ['K'], min: 4 * H, after: ['yapim'] }],
};
const meet: Job = { id: 'gorusme', deal: 'x', hands: ['A', 'B'], min: H, rank: 0 }, more: Change = { job: { id: 'yapim', min: 15 * H } }, talked: Change = { add: [meet], job: { id: 'yapim', min: 15 * H, after: ['kapsam', 'gorusme'] } };
const quick: Change[] = [talked, { job: { id: 'kapsam', min: H } }], slow: Change[] = [talked, { job: { id: 'kapsam', min: 3 * H } }];
const ended = (p: Plan, deal = 'x') => end(p, run(p), deal);

test('the four plans of the guide, to the day and the dollar', () => {
  const rows = ([[], [more], quick, slow] as Change[][]).map((c) => { const e = ended(changed(base, c)); return [e.n, e.day, e.hours]; });
  assert.deepEqual(rows, [[6, '2027-01-18', 1060], [7, '2027-01-19', 1360], [6, '2027-01-18', 1280], [7, '2027-01-19', 1420]]);
  assert.equal(nth(base, 6), DUE); assert.equal(between(base, '2027-01-11', DUE), 6);
});
test('two hours more of acceptance and even the quickest way of taking it on misses the day', () => {
  const p = changed(base, quick); assert.equal(ended(p).day, DUE);
  assert.equal(ended(changed(p, [{ job: { id: 'kabul', min: 6 * H } }])).day, '2027-01-19');
});

const causes: Cause[] = [{ id: 'sorun', p: 0.2 }, { id: 'onay', p: 0.75, given: { of: 'sorun', is: false } }];
const happens: Change[] = [{ when: { sorun: true }, take: { hand: 'B', n: 3, min: 5 * H } }];
const branches: Branch[] = [{ id: 'simdi', changes: [] }, { id: 'yazili', changes: [more] }, { id: 'birlikte', changes: [{ when: { onay: true }, ...talked }, { when: { onay: true }, job: { id: 'kapsam', min: H } }, { when: { onay: false }, ...talked }, { when: { onay: false }, job: { id: 'kapsam', min: 3 * H } }] }];
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
test('one trouble behind two delays: its three outcomes, weighed and not drawn', () => {
  const all = worlds(causes); assert.equal(all.length, 3); for (const [on, p] of [[{ sorun: false, onay: true }, 0.6], [{ sorun: false, onay: false }, 0.2], [{ sorun: true, onay: false }, 0.2]] as const) near(all.find((w) => w.on.sorun === on.sorun && w.on.onay === on.onay)!.p, p);
  const got = odds(base, branches, happens, causes, 'x', DUE);
  for (const [i, want] of [[0.8, 6.2, '2027-01-19', 1060], [0, 7.2, '2027-01-20', 1360], [0.6, 6.6, '2027-01-20', 1336]].entries()) { near(got[i].onTime, want[0] as number); near(got[i].mean, want[1] as number); assert.equal(got[i].most.day, want[2]); near(got[i].cost, want[3] as number); }
  assert.deepEqual([...odds(base, [...branches].reverse(), happens, causes, 'x', DUE)].reverse(), got, 'the order of the branches changes nothing');
});

test('somebody in two departments has one day, whatever they are written down for', () => {
  const p: Plan = { ...base, jobs: [{ id: 'a', deal: 'x', hands: ['B'], min: 12 * H }, { id: 'b', deal: 'y', hands: ['B'], min: 9 * H }, { id: 'c', deal: 'z', hands: ['B'], min: 100 }] }, r = run(p), day = new Map<number, number>();
  for (const u of r.used) day.set(u.n, (day.get(u.n) ?? 0) + u.min); assert.ok([...day.values()].every((m) => m <= 5 * H)); assert.equal(r.used.reduce((s, u) => s + u.min, 0), 21 * H + 100);
  assert.deepEqual(run({ ...p, jobs: [...p.jobs, p.jobs[0]] }).used, r.used, 'asked for twice, done once');
});
test('a team is not counted on top of the people in it', () => {
  const p: Plan = { start: base.start, hands: [{ id: 'takim', min: 6 * H }, { id: 'B', min: 5 * H, in: 'takim' }], jobs: [{ id: 'a', deal: 'x', hands: ['B'], min: 5 * H, rank: 1 }, { id: 'b', deal: 'x', hands: ['takim'], min: 5 * H }] };
  assert.deepEqual(run(p).used.map((u) => [u.n, u.hand, u.min]), [[1, 'B', 300], [1, 'takim', 60], [2, 'takim', 240]]);
});
test('a ring, something missing and a closed day are three different faults', () => {
  const ring = { ...base, jobs: [{ ...base.jobs[0], after: ['kabul'] }, base.jobs[1], base.jobs[2]] }; assert.deepEqual(check(ring), [{ kind: 'dongu', jobs: ['kabul', 'kapsam', 'yapim'] }]); assert.equal(run(ring).days.length, 0); assert.equal(ended(ring).n, undefined);
  const lost = { ...base, jobs: [base.jobs[0], { ...base.jobs[1], after: ['yok'] }] }; assert.deepEqual(check(lost), [{ kind: 'eksik', job: 'yapim', after: 'yok' }]); assert.equal(ended(lost).n, undefined); assert.equal(run(lost).jobs.kapsam.to, 2);
  const sunday = { ...base, jobs: [{ ...base.jobs[0], on: '2027-01-17' }] }; assert.deepEqual(check(sunday), [{ kind: 'takvim', job: 'kapsam', day: '2027-01-17' }]);
});
test('hours nobody said are not none', () => {
  const p = changed(base, [{ hand: { id: 'B', min: null } }]), e = ended(p); assert.equal(e.n, undefined); assert.deepEqual(e.unknown, ['B']); assert.equal(run(p).jobs.kapsam.to, 2); assert.equal(e.left, 14 * H);
  assert.deepEqual(ended(changed(base, [{ job: { id: 'yapim', hands: [] } }])).nobody, ['yapim']);
  assert.equal(ended(changed(base, [{ hand: { id: 'B', min: null, share: { x: 5 * H } } }])).n, 6, 'what they give to this one is enough to know');
});
test('hours that are shut come off once', () => {
  assert.deepEqual(union([[60, 120], [90, 180], [200, 210]]), [[60, 180], [200, 210]]);
  const wed = '2027-01-13', b = { id: 'B', min: 5 * H, shut: [{ day: wed, from: 14 * H, till: 16 * H }, { day: wed, from: 15 * H, till: 16 * H }] };
  const long = (s: [number, number][]) => s.reduce((n, [x, y]) => n + y - x, 0); assert.equal(long(free(b, wed)), 3 * H); assert.equal(long(free({ ...b, open: [9 * H, 18 * H] }, wed)), 5 * H, 'where the working day is known, they still have five'); assert.equal(long(free({ ...b, shut: [{ day: wed, to: '2027-01-14' }] }, '2027-01-14')), 0); assert.equal(long(free(b, '2027-01-14')), 5 * H);
  assert.deepEqual(free({ id: 'B', min: 3 * H, shut: [{ day: wed, from: 10 * H, till: 11 * H }] }, wed), [[540, 600], [660, 720]]);
  assert.deepEqual(free({ id: 'B', min: 3 * H, open: [10 * H, 12 * H] }, wed), [[600, 720]], 'never more than the hours they work');
});
test('what is done in one go waits for a day that has room for it', () => {
  const p: Plan = { start: '2027-01-13', hands: [{ id: 'B', min: 5 * H, open: [9 * H, 14 * H], shut: [{ day: '2027-01-13', from: 11 * H, till: 12 * H }] }], jobs: [{ id: 'a', deal: 'x', hands: ['B'], min: 3 * H, whole: true }] };
  assert.equal(ended(p).day, '2027-01-14'); assert.equal(ended(changed(p, [{ job: { id: 'a', whole: false } }])).day, '2027-01-13');
  const never = run(changed(p, [{ job: { id: 'a', min: 6 * H } }])); assert.equal(never.jobs.a.left, 6 * H, 'and is said to be left where there is none');
});
test('two sit down together only where both have the hour', () => {
  const p: Plan = { start: '2027-01-11', hands: [{ id: 'A', min: 2 * H, open: [9 * H, 11 * H] }, { id: 'B', min: 5 * H, open: [13 * H, 18 * H], shut: [] }], jobs: [{ ...meet }] };
  assert.equal(ended(p).n, undefined); assert.equal(ended(changed(p, [{ hand: { id: 'B', open: [10 * H, 18 * H] } }])).n, 1);
});
test('waiting for the customer takes days and nobody\'s hours', () => {
  const p = changed(base, [{ add: [{ id: 'yanit', deal: 'x', hands: [], min: 0, wait: 2, after: ['kapsam'] }], job: { id: 'yapim', after: ['yanit'] } }]), e = ended(p); assert.equal(e.n, 8); assert.equal(e.hours, 1060);
});
test('the queue: class, then the nearest day, then who was first, then the name', () => {
  const j = (id: string, x: Partial<Job> = {}): Job => ({ id, deal: id, hands: ['K'], min: 2 * H, ...x }), order = (jobs: Job[]) => run({ ...base, jobs }).used.map((u) => u.job).join('');
  assert.equal(order([j('d'), j('c', { at: 1 }), j('b', { due: '2027-02-01', at: 9 }), j('a', { rank: 1, at: 9 })]), 'abdc'); assert.equal(order([j('b'), j('a')]), 'ab');
  assert.equal(order([j('z', { from: '2027-01-11' }), j('a', { from: '2027-01-12' }), j('y')]), 'yza', 'whoever came later waits behind whoever stood there');
});
test('what was there, came, was done and was called off always adds up to what is left', () => {
  const p: Plan = { ...base, jobs: [...base.jobs, { id: 'yeniden', deal: 'x', hands: ['B'], min: 3 * H, from: '2027-01-14' }, { id: 'vaz', deal: 'x', hands: ['B'], min: 7 * H, off: true }] }, r = run(p);
  for (let n = 1; n <= r.days.length; n++) { const l = load(p, r, 'B', n), left = p.jobs.filter((j) => !j.off && j.hands[0] === 'B' && (!j.from || j.from <= r.days[n - 1])).reduce((s, j) => s + j.min - r.used.filter((u) => u.job === j.id && u.n <= n).reduce((a, u) => a + u.min, 0), 0); assert.equal(l.end, left); assert.equal(l.start + l.came - l.done - l.off, l.end); }
  assert.equal(load(p, r, 'B').end, 0);
});
test('what the day hangs on, both ways', () => {
  assert.deepEqual(spare(base, 'x', DUE).map((s) => s.min), [0, 0, 0], 'no room anywhere'); assert.equal(spare(base, 'x', '2027-01-19').find((s) => s.job === 'yapim')!.min, 5 * H);
  const late = changed(base, [more]); assert.deepEqual(spare(late, 'x', DUE), []); const e = enough(late, 'x', DUE); assert.deepEqual(e.hand, [{ id: 'A', min: 4 * H }, { id: 'K', min: 4 * H }, { id: 'B', min: 7.5 * H }]); assert.deepEqual(e.job.find((j) => j.id === 'yapim'), { id: 'yapim', min: 5 * H });
  assert.deepEqual(holds(base, 'x').map((h) => h.days), [2, 2, 2]);
});
test('money that leaves the till stands apart from anybody\'s hours', () => { const e = ended({ ...base, spend: [{ deal: 'x', sum: 200 }, { deal: 'y', sum: 9 }] }); assert.equal(e.hours, 1060); assert.equal(e.spent, 200); assert.equal(ended(changed(base, [{ hand: { id: 'K', rate: undefined } }])).hours, undefined); });
test('found by the second program: a team is never short by its own meeting, and what is all done has a day', () => {
  const p: Plan = { start: base.start, hands: [{ id: 'takim', min: 3 * H }, { id: 'B', min: 5 * H, in: 'takim' }], jobs: [{ id: 'a', deal: 'x', hands: ['B', 'takim'], min: 2 * H }] };
  assert.equal(ended(p).n, undefined); assert.equal(ended(changed(p, [{ hand: { id: 'takim', min: 4 * H } }])).n, 1);
  assert.deepEqual([ended(changed(base, ['kapsam', 'yapim', 'kabul'].map((id) => ({ job: { id, min: 0 } })))).n, ended(changed(base, ['kapsam', 'yapim', 'kabul'].map((id) => ({ job: { id, min: 0 } })))).day], [0, base.start]);
});
