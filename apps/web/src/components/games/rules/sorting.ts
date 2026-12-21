/**
 * Sorting (C138): the Wisconsin Card Sorting Test (Berg, 1948; Grant & Berg, 1948). Four cards lie across the top:
 * one black triangle, two striped stars, three white crosses, four dotted circles (the test's colours are fills here:
 * black, striped, white, dotted). Each new card goes with one of them, by its fill, its shape or its number; which of
 * the three is never said. The only answer is "Right" or "Wrong".
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. It is a hunt for a hidden rule, and then a hunt for the next one: after six
 * right in a row the rule changes without a word, from fill to shape to number and round again, as the test's own
 * order goes. The rule that has just been found is the one thing to let go of, and that is the whole difficulty. The
 * cards are dealt as Nelson (1976) dealt them: each card goes with a different key card by each of the three, so every
 * answer says which rule was followed, and none matches a key card on all three. Six rules found, or 64 cards, ends it.
 *
 * THE VILLAGE'S QUESTION: none. Finding a rule is not one of the village's moments; the game is still played, and still
 * says what was done.
 *
 * WHAT IT SAYS AT THE END is the test's own two measures: the rules found and in how many cards, and how often, after a
 * rule changed, a card still went by the old one (the perseverative errors the test is known for). And, where it
 * happened, how often a rule was lost after five right in a row.
 */
import { dice, shuffle, wait, type Answer, type Rules, type Two } from '../core';

/** What a card shows: how many (1–4), which shape, which fill. Shapes and fills in the key cards' order. */
export interface Card {
  n: number;
  shape: number;
  fill: number;
}
export type Dim = 'fill' | 'shape' | 'number';

/** The key cards, left to right: one black triangle, two striped stars, three white crosses, four dotted circles. */
export const KEYS: readonly Card[] = [0, 1, 2, 3].map((k) => ({ n: k + 1, shape: k, fill: k }));
/** The rules, in the order they come. */
export const RULES: readonly Dim[] = ['fill', 'shape', 'number', 'fill', 'shape', 'number'];
/** Right in a row that finds a rule; the most cards there are. */
export const RUN = 6;
export const CARDS = 64;

/** The key card a card goes with, by a rule. */
export const by = (c: Card, d: Dim) => (d === 'fill' ? c.fill : d === 'shape' ? c.shape : c.n - 1);

/** The cards that go with a different key card by each of the three rules: 4 × 3 × 2 = 24 of them. */
export const CLEAR: readonly Card[] = (() => {
  const out: Card[] = [];
  for (let n = 1; n <= 4; n++)
    for (let shape = 0; shape < 4; shape++)
      for (let fill = 0; fill < 4; fill++)
        if (new Set([n - 1, shape, fill]).size === 3) out.push({ n, shape, fill });
  return out;
})();

export interface Sort {
  card: Card;
  /** The key card it was put with. */
  key: number;
  /** The rule then (its place in `RULES`), whether it was right, and whether it went by the rule before. */
  rule: number;
  right: boolean;
  old: boolean;
  /** Right in a row before it. */
  run: number;
}

export interface State {
  deck: readonly Card[];
  /** The card now, the rule now (its place in `RULES`), and right in a row under it. */
  i: number;
  rule: number;
  run: number;
  /** A card to sort, or one just sorted, shown with its answer. */
  phase: 'sort' | 'shown';
  sorts: Sort[];
}

const same = (a: Card, b: Card) => a.n === b.n && a.shape === b.shape && a.fill === b.fill;

const PILES: readonly Answer[] = KEYS.map((_, k) => ({
  say: [`Card ${k + 1}`, `${k + 1}. kart`],
  key: String(k + 1),
}));

const t2 = (en: string, tr: string): Two => [en, tr];
const DIM: Record<Dim, Two> = {
  fill: ['fill', 'dolgu'],
  shape: ['shape', 'şekil'],
  number: ['number', 'sayı'],
};
/** A rule's name for a Turkish sentence that says what something went by: "dolguya", "şekle", "sayıya". */
const DIM_TO: Record<Dim, string> = { fill: 'dolguya', shape: 'şekle', number: 'sayıya' };

export const rules: Rules<State> = {
  id: 'sorting',
  family: 'mind',
  name: ['Sorting', 'Sıralama'],
  line: [
    'Put each card with one of the four. The rule is never said, and it changes.',
    'Her kartı dördünden birinin yanına koy. Kural söylenmez, ve değişir.',
  ],
  from: ['Wisconsin Card Sorting · Grant & Berg, 1948', 'Wisconsin Kart Eşleme · Grant ve Berg, 1948'],
  looks: [
    'Keeping to a rule after it stops working is what the test is best known for; it has been used for that since 1948.',
    'İşe yaramayı bırakan bir kurala bağlı kalmak, testin en çok bilindiği şeydir; 1948’den beri bunun için kullanılıyor.',
  ],
  keys: [
    'Tap the card at the top it goes with, or press 1 to 4.',
    'Üstteki kartlardan uyduğuna dokun ya da 1–4 tuşlarına bas.',
  ],
  moments: [],
  start: (seed) => {
    const r = dice(seed),
      deck: Card[] = [];
    // the 24 in turn, shuffled each time round, never the same card twice running
    while (deck.length < CARDS) {
      const round = shuffle(r, CLEAR);
      if (deck.length && same(round[0]!, deck[deck.length - 1]!))
        [round[0], round[1]] = [round[1]!, round[0]!];
      deck.push(...round);
    }
    return { deck: deck.slice(0, CARDS), i: 0, rule: 0, run: 0, phase: 'sort', sorts: [] };
  },
  ask: (s) => {
    if (s.phase === 'shown') return wait(s.sorts[s.sorts.length - 1]?.right ? 750 : 1000);
    if (s.i >= CARDS || s.rule >= RULES.length) return null;
    return { answers: PILES, board: true };
  },
  answer: (s, i) => {
    if (s.phase === 'shown') return { ...s, i: s.i + 1, phase: 'sort' };
    if (i < 0 || i >= KEYS.length) return s;
    const card = s.deck[s.i]!,
      right = by(card, RULES[s.rule]!) === i,
      old = !right && s.rule > 0 && by(card, RULES[s.rule - 1]!) === i,
      run = right ? s.run + 1 : 0,
      found = run >= RUN;
    return {
      ...s,
      phase: 'shown',
      rule: found ? s.rule + 1 : s.rule,
      run: found ? 0 : run,
      sorts: [...s.sorts, { card, key: i, rule: s.rule, right, old, run: s.run }],
    };
  },
  points: (s) => s.sorts.filter((x) => x.right).length,
  progress: (s) => {
    const over = s.phase === 'sort' && (s.i >= CARDS || s.rule >= RULES.length);
    return over ? [CARDS, CARDS] : [s.i, CARDS];
  },
  saw: (s) => {
    const found = s.rule,
      cards = s.sorts.length,
      out: Two[] = [];
    if (found >= RULES.length)
      out.push(
        t2(
          `You found all ${RULES.length} rules, in ${cards} cards; it cannot be done in fewer than ${RULES.length * RUN}.`,
          `${RULES.length} kuralın hepsini ${cards} kartta buldun; ${RULES.length * RUN} karttan azında bulunamaz.`,
        ),
      );
    else if (found)
      out.push(
        t2(
          `You found ${found} of the ${RULES.length} rules in the ${cards} cards; the one you were looking for went by ${DIM[RULES[found]!][0]}.`,
          `${cards} kartta ${RULES.length} kuralın ${found} tanesini buldun; aradığın kural ${DIM_TO[RULES[found]!]} göreydi.`,
        ),
      );
    else
      out.push(
        t2(
          `You did not find the first rule in the ${cards} cards: it went by ${DIM.fill[0]}.`,
          `${cards} kartta ilk kuralı bulamadın: ${DIM_TO.fill} göreydi.`,
        ),
      );
    // the test's own measure: after a change, cards that still went by the rule before
    const old = s.sorts.filter((x) => x.old).length;
    if (found)
      out.push(
        old
          ? t2(
              `After the rule changed, ${old === 1 ? 'one card' : `${old} cards`} still went by the old one.`,
              `Kural değiştikten sonra ${old} kartı hâlâ eskisine göre koydun.`,
            )
          : t2(
              'After the rule changed, no card went by the old one.',
              'Kural değiştikten sonra hiçbir kartı eskisine göre koymadın.',
            ),
      );
    else {
      // nothing found, so nothing to keep to: what the cards went by instead, the most first
      const went = (['fill', 'shape', 'number'] as const)
        .map((d) => [d, s.sorts.filter((x) => by(x.card, d) === x.key).length] as const)
        .filter(([, n]) => n > 0)
        .sort((a, b) => b[1] - a[1]);
      const en = went.map(([d, n], k) => `by ${DIM[d][0]} ${n}${k ? '' : n === 1 ? ' time' : ' times'}`),
        tr = went.map(([d, n]) => `${n} kez ${DIM_TO[d]}`);
      out.push(
        went.length
          ? t2(
              `Your cards went ${en.length > 1 ? `${en.slice(0, -1).join(', ')} and ${en[en.length - 1]}` : en[0]}.`,
              `Kartlarını ${tr.join(', ')} göre koydun.`,
            )
          : t2(
              'None of your cards went by fill, shape or number.',
              'Hiçbir kartını dolguya, şekle ya da sayıya göre koymadın.',
            ),
      );
    }
    // a rule lost after five right in a row
    const lost = s.sorts.filter((x) => !x.right && x.run === RUN - 1).length;
    if (lost)
      out.push(
        t2(
          `${lost === 1 ? 'Once' : `${lost} times`} you had five right in a row and then lost the rule.`,
          `${lost === 1 ? 'Bir' : lost} kez arka arkaya beş doğrudan sonra kuralı kaçırdın.`,
        ),
      );
    return out;
  },
  poster: () => ({
    deck: [{ n: 3, shape: 1, fill: 3 }],
    i: 0,
    rule: 0,
    run: 0,
    phase: 'sort',
    sorts: [],
  }),
};
