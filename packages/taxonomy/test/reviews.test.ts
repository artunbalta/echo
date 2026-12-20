import { REASONS } from '@forenod/game';
import { describe, expect, it } from 'vitest';
import {
  ASKED,
  PER_KIND,
  PER_PERSON,
  REVIEWS,
  REVIEW_KINDS,
  becauseOf,
  besides,
  forkOf,
  kindName,
  kindOfFork,
  readRemark,
  readReviews,
  reviewRule,
  teaches,
  wordsOf,
  worthKeeping,
  type ReviewIn,
  type ReviewKind,
} from '../src/reviews.ts';

// Every sentence here is invented. None of them was written by a person about a change of theirs.

const SAYS: [string, ReviewKind, 'a' | 'b'][] = [
  ['Could you add a test for the empty cart?', 'tests', 'a'],
  ['This needs a regression test before anything else', 'tests', 'a'],
  ['Is this covered by the tests?', 'tests', 'a'],
  ['Please extend the tests with the failed payment.', 'tests', 'a'],
  ['buna bir test ekleyelim', 'tests', 'a'],
  ['Testi eksik.', 'tests', 'a'],
  ['No need for a test here, it only moves a string.', 'tests', 'b'],
  ['I’m fine without tests for this one.', 'tests', 'b'],
  ['Bunun için teste gerek yok', 'tests', 'b'],

  ['Can we put this behind a feature flag?', 'way_back', 'a'],
  ['This would break existing clients.', 'way_back', 'a'],
  ['How do we roll this back if it goes wrong?', 'way_back', 'a'],
  ['Bu eski istemcileri bozar', 'way_back', 'a'],
  ['No need to keep backwards compatibility, nobody uses it yet', 'way_back', 'b'],
  ['Let’s drop the old format', 'way_back', 'b'],
  ['geriye dönük uyuma gerek yok', 'way_back', 'b'],

  ['Can we do this without adding a new dependency?', 'dependency', 'a'],
  ['Do we really need this package for two lines?', 'dependency', 'a'],
  ['The standard library already has this.', 'dependency', 'a'],
  ['bu kütüphaneye gerek var mı?', 'dependency', 'a'],
  ['I would use a library for this instead of writing our own', 'dependency', 'b'],
  ['kendimiz yazmayalım, hazır paket var', 'dependency', 'b'],

  ['Could this go in a separate PR?', 'size', 'a'],
  ['Please split this commit', 'size', 'a'],
  ['this change looks unrelated', 'size', 'a'],
  ['Bunu ayrı bir PR yapalım', 'size', 'a'],
  ['Bunu sonraki PR’da yaparız', 'later', 'b'],
  ['No need to split, I’ve read all of it', 'size', 'b'],
  ['bölmeye gerek yok, böyle girsin', 'size', 'b'],

  ['Can we reuse the existing date helper?', 'reuse', 'a'],
  ['This duplicates logic we have in the importer.', 'reuse', 'a'],
  ['Aynı kontrol zaten başka yerde var', 'reuse', 'a'],
  ['I’m okay to duplicate these four lines', 'reuse', 'b'],

  ['Could we rename this to something clearer?', 'names', 'a'],
  ['nit: the name is confusing', 'names', 'a'],
  ['bu isim yanıltıcı, değiştirelim', 'names', 'a'],
  ['The name is fine', 'names', 'b'],

  ['Please add a comment saying why this is needed', 'explain', 'a'],
  ['Can you explain why we wait twice?', 'explain', 'a'],
  ['Buraya neden böyle olduğunu yazalım', 'explain', 'a'],
  ['You can drop this comment, the code says it', 'explain', 'b'],
  ['bu yoruma gerek yok', 'explain', 'b'],

  ['Can this have a stricter type?', 'exact', 'a'],
  ['Please avoid using any here.', 'exact', 'a'],

  ['This would add a round trip on every request', 'fast', 'a'],
  ['Can we cache this?', 'fast', 'a'],
  ['Her istekte yeniden okuyoruz, yavaş kalır', 'fast', 'a'],
  ['This is fast enough', 'fast', 'b'],
  ['No need to optimise this', 'fast', 'b'],

  ['Please log the reason when this is refused', 'visible', 'a'],
  ['A clearer error message would help here', 'visible', 'a'],
  ['buraya bir log ekleyelim', 'visible', 'a'],
  ['This output is too noisy', 'visible', 'b'],

  ['An attacker could read somebody else’s invoices with this.', 'secure', 'a'],
  ['We are logging the full token here', 'secure', 'a'],
  ['Yetki kontrolü eksik', 'secure', 'a'],

  ['This block is never reached', 'leftovers', 'a'],
  ['Please remove the debug output', 'leftovers', 'a'],
  ['kullanılmayan değişken kalmış', 'leftovers', 'a'],
  ['Leave it in for now, we need it next week', 'leftovers', 'b'],

  ['Fix this before we merge, please', 'later', 'a'],
  ['Non-blocking: the spacing could be tidier', 'later', 'b'],
  ['Happy to see this in a follow-up.', 'later', 'b'],
  ['şimdilik böyle kalsın, sonra bakarız', 'later', 'b'],

  ['Let’s check with the platform team first', 'ask_first', 'a'],
  ['What do others think?', 'ask_first', 'a'],
  ['önce ekibe soralım', 'ask_first', 'a'],
  ['Your call.', 'ask_first', 'b'],
  ['I have no strong opinion on the order', 'ask_first', 'b'],
  ['sen bilirsin', 'ask_first', 'b'],

  ['For consistency, do it like the other handlers', 'usual', 'a'],
  ['We usually put these in the config', 'usual', 'a'],
  ['diğer dosyalardaki gibi olsun', 'usual', 'a'],
  ['I like this new approach, let’s move the rest to this', 'usual', 'b'],

  ['What happens if the list is empty?', 'edges', 'a'],
  ['This can be null when the user is gone', 'edges', 'a'],
  ['liste boş gelirse ne olur?', 'edges', 'a'],
  ['This can never happen', 'edges', 'b'],

  ['Can we simplify this?', 'simple', 'a'],
  ['Do we need this class?', 'simple', 'a'],
  ['bunu basitleştirelim', 'simple', 'a'],
  ['Could we make this configurable? Others will want it', 'simple', 'b'],
];
/** The word of a rule is in each of them, and none of them is that choice. */
const NOT: string[] = [
  'The tests pass now, thanks!',
  'Nice tests',
  'I added a test for this in the last commit',
  'CI is red because of the flaky login test',
  'Thanks, done.',
  'Good catch!',
  'Yes',
  'Which of the two is the new one?',
  'I read this twice and I follow it now',
  'Bumped the dependency yesterday',
  'The name of the author is in the header',
  'testler geçti, eline sağlık',
  'evet',
  'teşekkürler',
];
describe('what a remark in a review was about', () => {
  it.each(SAYS)('%s', (s, kind, way) => {
    expect(readRemark(s)).toMatchObject({ kind, way });
  });
  it.each(NOT)('leaves out: %s', (s) => {
    expect(readRemark(s)).toHaveProperty('left');
  });
  it('reads the same remark the same way twice, and has a way to be read both ways for every rule', () => {
    for (const [s] of SAYS) expect(readRemark(s)).toEqual(readRemark(s));
    const seen = new Set(SAYS.map(([, k]) => k));
    for (const r of REVIEWS) if (r.id !== 'verdict') expect(seen.has(r.id), r.id).toBe(true);
  });
  it('tells apart why something was left out', () => {
    expect(readRemark('```suggestion\nconst a = 1\n```')).toEqual({ left: 'no_words' });
    expect(readRemark('> could you add a test?')).toEqual({ left: 'no_words' });
    expect(readRemark('Thank you!')).toEqual({ left: 'no_choice' });
    expect(readRemark('The sky over the harbour is blue')).toEqual({ left: 'not_understood' });
    expect(
      readRemark('Could you add a test for the refund?\nOn second thought, no need for a test here.'),
    ).toEqual({ left: 'both_ways' });
  });
  it('an ask that may wait is read as waiting, whatever was asked for', () => {
    expect(readRemark('Please add a test for the refund.\nNot a blocker though.')).toMatchObject({
      kind: 'later',
      way: 'b',
    });
    expect(readRemark('Can we simplify this? Happy to do it in a follow-up')).toMatchObject({
      kind: 'later',
      way: 'b',
    });
  });
  it('looks at nothing that is code, a link, a quote or the name of somebody', () => {
    const w = wordsOf(
      'See `add a test` and [the note](https://example.com/secret?token=1) @somebody\n> rename this\n```js\n// TODO: add a test\n```\nFine.',
    );
    expect(w).not.toMatch(/add a test|example|secret|token|somebody|rename|TODO/);
    expect(w).toMatch(/the note/);
    expect(readRemark('`add a test` is what it prints')).toHaveProperty('left');
  });
  it('counts a long remark only for how it begins and what it asks at the end', () => {
    const story =
      'When the first worker starts it takes the lock and then walks over every row it can find in the table of orders. ' +
      'After that a second worker does the same with a fresh copy, and somewhere between the two a name was changed by hand. ' +
      'Everybody who was there that week knows the rest of it.';
    expect(readRemark(story)).toEqual({ left: 'not_understood' });
    expect(readRemark(`${story} Could you add a test for that?`)).toMatchObject({ kind: 'tests', way: 'a' });
    expect(readRemark(`We usually lock the row. ${story}`)).toMatchObject({ kind: 'usual', way: 'a' });
  });
});
describe('the reason somebody gave', () => {
  it('is the rest of their own sentence, without code', () => {
    expect(becauseOf('Add a test, because this broke twice last year.')).toBe(
      'because this broke twice last year',
    );
    expect(becauseOf('Keep the old name, otherwise the importer stops working. Thanks')).toBe(
      'otherwise the importer stops working',
    );
    expect(becauseOf(wordsOf('Wait here because `flushAll()` runs after the second one'))).toBe(
      'because … runs after the second one',
    );
    expect(becauseOf('Wait because orderStore.flushAll runs after the second one')).toBe(
      'because … runs after the second one',
    );
    expect(becauseOf('bir test ekleyelim, çünkü geçen yıl iki kez bozuldu')).toBe(
      'çünkü geçen yıl iki kez bozuldu',
    );
  });
  it('is nothing when there is none, or when it is too short to say anything', () => {
    expect(becauseOf('Please add a test')).toBeUndefined();
    expect(becauseOf('because of that')).toBeUndefined();
    expect(becauseOf('because `a` `b` `c`')).toBeUndefined();
  });
  it('is short', () => {
    const s = becauseOf(`Wait, because ${'the second one is slower than the first '.repeat(20)}`)!;
    expect(s.length).toBeLessThan(160);
  });
});
const review = (x: Partial<ReviewIn>): ReviewIn => ({
  id: 'R1',
  state: 'COMMENTED',
  body: '',
  at: '2026-11-02T10:00:00Z',
  repo: 'acme/shop',
  on: 'Refunds',
  remarks: [],
  ...x,
});
describe('a whole review', () => {
  it('held the change, or let it in with something said', () => {
    const { learnt, counts } = readReviews([
      review({
        id: 'R1',
        state: 'CHANGES_REQUESTED',
        remarks: [{ id: 'C1', body: 'Please add a test for the refund', at: '2026-11-02T10:00:00Z' }],
      }),
      review({
        id: 'R2',
        state: 'APPROVED',
        remarks: [{ id: 'C2', body: 'The name is confusing', at: '2026-11-03T10:00:00Z' }],
      }),
    ]);
    expect(learnt.map((x) => [x.from, x.kind, x.way])).toEqual([
      ['C1', 'tests', 'a'],
      ['R1', 'verdict', 'a'],
      ['C2', 'names', 'a'],
      ['R2', 'verdict', 'b'],
    ]);
    expect(counts).toMatchObject({ reviews: 2, remarks: 2, understood: 4 });
  });
  it('says nothing when it was approved without a word, or with thanks', () => {
    const { learnt, counts } = readReviews([
      review({ id: 'R1', state: 'APPROVED' }),
      review({ id: 'R2', state: 'APPROVED', body: 'Thanks!' }),
      review({ id: 'R3', state: 'COMMENTED', body: 'What a lovely harbour' }),
    ]);
    expect(learnt).toEqual([]);
    expect(counts.left).toMatchObject({ silent: 2, no_verdict: 1, no_choice: 1, not_understood: 1 });
  });
  it('everything that was read is either understood or left out, and counted', () => {
    const all = [...SAYS.map(([s]) => s), ...NOT].map((s, i) =>
      review({ id: `R${i}`, remarks: [{ id: `C${i}`, body: s, at: '2026-11-02T10:00:00Z' }] }),
    );
    const { learnt, counts: n } = readReviews(all);
    const left = n.left.no_words + n.left.no_choice + n.left.not_understood + n.left.both_ways;
    expect(n.remarks).toBe(learnt.length + left);
    expect(n.reviews).toBe(n.left.silent + n.left.no_verdict);
  });
});
describe('how much of the past is worth keeping', () => {
  const many = Array.from({ length: 400 }, (_, i) => ({
    i,
    kind: REVIEW_KINDS[i % 4]!,
    way: i % 8 < 6 ? 'a' : 'b',
    at: new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString(),
  }));
  it('the newest of each kind, whichever way it went, and the newest asks whatever they were about', () => {
    const { ways, asks } = teaches(many);
    for (const k of REVIEW_KINDS)
      expect(ways.filter((x) => x.kind === k).length).toBeLessThanOrEqual(PER_KIND);
    // the rare way is no commoner among the ones that are kept than it was
    for (const k of REVIEW_KINDS.slice(0, 4)) {
      const of = (xs: typeof many) => {
        const here = xs.filter((x) => x.kind === k);
        return here.filter((x) => x.way === 'a').length / here.length;
      };
      expect(of(ways)).toBeCloseTo(of(many), 5);
    }
    expect(asks).toHaveLength(PER_PERSON);
    expect(asks.every((x) => x.way === 'a')).toBe(true);
    expect(asks.map((x) => x.i)).toEqual([...asks.map((x) => x.i)].sort((a, b) => b - a));
    const kept = worthKeeping(many);
    expect(kept[0]!.at).toBe(many.at(-1)!.at);
    expect(new Set(kept)).toEqual(new Set([...ways, ...asks]));
    expect(kept).toHaveLength(new Set(kept).size);
  });
  it('a change held or let in is no ask: it is only kept for the way it went', () => {
    const all = many.map((x) => ({ ...x, kind: 'verdict' as const }));
    expect(teaches(all).asks).toEqual([]);
    expect(worthKeeping(all)).toHaveLength(PER_KIND);
  });
});
describe('what reviewers in general ask for', () => {
  it('is a share for every kind that can be asked for, and they come to one', () => {
    expect(Object.keys(ASKED).sort()).toEqual(REVIEW_KINDS.filter((k) => k !== 'verdict').sort());
    expect(Object.values(ASKED).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2);
  });
  it('gives the other thing as often as people ask for it, never the same one, and the same for the same remark', () => {
    const n = new Map<string, number>();
    const N = 6000;
    for (let i = 0; i < N; i++) {
      const key = Math.floor(((i + 0.5) / N) * 2 ** 32)
        .toString(16)
        .padStart(8, '0');
      const k = besides(key, 'tests');
      expect(besides(key, 'tests')).toBe(k);
      n.set(k, (n.get(k) ?? 0) + 1);
    }
    expect(n.has('tests')).toBe(false);
    for (const [k, v] of n) expect(v / N).toBeCloseTo(ASKED[k as 'edges']! / (1 - ASKED.tests!), 2);
    expect(REVIEW_KINDS).toContain(besides('not a digest', 'edges'));
  });
});
describe('the fork a remark stands for', () => {
  it('has two ways, says the same in both languages, and gives only reasons the point knows', () => {
    expect(new Set(REVIEWS.map((r) => r.id))).toEqual(new Set(REVIEW_KINDS));
    for (const r of REVIEWS)
      for (const l of ['en', 'tr'] as const) {
        const f = forkOf(r.id, l)!;
        expect(f.options).toHaveLength(2);
        expect(f.title.length).toBeLessThanOrEqual(80);
        expect(f.options[0]!.label).not.toBe(f.options[1]!.label);
        for (const o of f.options) {
          expect(o.label.length).toBeLessThanOrEqual(90);
          for (const w of [...o.for, ...o.against])
            expect(Object.keys(REASONS), `${r.id}: ${w}`).toContain(w);
        }
        // the two ways must not pull the same way, or an answer would teach nothing
        expect(f.options[0]!.for).not.toEqual(f.options[1]!.for);
      }
    expect(forkOf('nonsense')).toBeNull();
  });
  it('never calls anybody by a trait', () => {
    const all = JSON.stringify(REVIEWS.map((r) => [r.name, r.title, r.text, r.ways]));
    expect(all).not.toMatch(/\b(?:careful|brave|warm|shy|strict|picky|perfectionist|lazy|cautious|bold)\b/i);
  });
});
describe('the kind of a fork an agent has put', () => {
  const opts = (...l: string[]) => l.map((label) => ({ label }));
  it.each([
    [{ title: 'Cover the refund with a test now?', options: opts('Write it now', 'Leave it') }, 'tests'],
    [{ title: 'Where to keep the old field', options: opts('Behind a flag', 'Gone at once') }, 'way_back'],
    [{ title: 'Yeni kütüphane alınsın mı?', options: opts('Al', 'Alma') }, 'dependency'],
    [{ title: 'What to call the new table', options: opts('orders', 'purchases') }, 'other'],
    [{ title: 'How to read the permissions', options: opts('At the door', 'In each page') }, 'secure'],
    [
      { title: 'The new page behind a switch?', options: opts('For a few first', 'For everybody') },
      'way_back',
    ],
    [{ title: 'When the bank does not answer', options: opts('Give up', 'Wait') }, 'edges'],
  ] as const)('%o', (f, k) => {
    expect(kindOfFork({ ...f, options: [...f.options] })).toBe(k);
  });
  it('goes by the words given for each way only when nothing else says it', () => {
    const ways = [
      { label: 'A', for: ['way_back'] },
      { label: 'B', against: ['way_back'] },
    ];
    expect(kindOfFork({ title: 'Which of the two?', options: ways })).toBe('way_back');
    expect(kindOfFork({ title: 'Which test first?', options: ways })).toBe('tests');
  });
  it('has a name in both languages for each, and for what is left over', () => {
    for (const k of [...REVIEW_KINDS, 'other'])
      for (const l of ['en', 'tr'] as const) expect(kindName(k, l).length).toBeGreaterThan(2);
    expect(reviewRule.get('tests')!.id).toBe('tests');
  });
});
