import { act, byId, estimate, itemOf, nameOf, type Choice, type Fork } from '@forenod/game';
import type { Lang } from '@/lib/say';

/** Three questions from the ferry, and one letter at work that has nothing to do with them. Worked out here, by what the game itself uses. */
const ASKED = ['trunk.ferry', 'queue.many', 'oar.missing'] as const;
const ACROSS = 'P12',
  UP = 'P13';
const LETTER: Fork = {
  title: 'The wrong boxes',
  text: 'A supplier has sent the wrong boxes, for the second time.',
  options: [
    { label: 'Firm', for: ['honest', 'fair'], scales: { forceful: 0.9, plain_spoken: 0.5 } },
    { label: 'Together', for: ['together'], scales: { helps: 0.8, forceful: -0.1 } },
    { label: 'Easy', for: ['no_fuss'], scales: { forceful: -0.9 } },
  ],
};
const SAYS: Record<Lang, string>[] = [
  {
    en: 'The wrong boxes, again. I need the right ones today.',
    tr: 'Yine yanlış kutular gelmiş. Doğruları bugün istiyorum.',
  },
  {
    en: 'The wrong boxes came again. Let’s go through the order together.',
    tr: 'Yine yanlış kutular gelmiş. Gelin siparişe birlikte bakalım.',
  },
  {
    en: 'The wrong boxes came, no trouble. Swap them when you next pass by.',
    tr: 'Kutular yanlış gelmiş, sorun değil. Yolunuz düşünce değiştirirsiniz.',
  },
];
/** Where some answers leave somebody, and what their agent would write from there. */
export interface Stand {
  x: number;
  y: number;
  says: string;
  p: number;
}
export interface Moves {
  asks: { id: string; title: string; text: string; options: { id: string; label: string }[] }[];
  /** by the answers so far, one after the other: `a/b` */ at: Record<string, Stand>;
  across: { hi: string; lo: string };
  up: { hi: string; lo: string };
  /** what pure luck would give */ luck: number;
}
export function moves(lang: Lang): Moves {
  const letter = itemOf('landing', LETTER);
  const asks = ASKED.map((id) => byId.get(id)!);
  const at: Moves['at'] = {};
  const go = (did: string[]): void => {
    const e = estimate(did.map((option, i): Choice => ({ scene: ASKED[i]!, option, ts: i * 60_000 })));
    const a = act(letter, e);
    at[did.join('/')] = {
      x: e.traits[ACROSS].m,
      y: e.traits[UP].m,
      says: SAYS[letter.options.findIndex((o) => o.id === a.option)]![lang],
      p: a.p,
    };
    for (const o of asks[did.length]?.options ?? []) go([...did, o.id]);
  };
  go([]);
  const ends = (k: string): { hi: string; lo: string } => ({
    hi: nameOf(k, true, lang),
    lo: nameOf(k, false, lang),
  });
  return {
    asks: asks.map((s) => ({
      id: s.id,
      title: s.title[lang],
      text: s.text[lang],
      options: s.options.map((o) => ({ id: o.id, label: o.label[lang] })),
    })),
    at,
    across: ends(ACROSS),
    up: ends(UP),
    luck: 1 / LETTER.options.length,
  };
}
