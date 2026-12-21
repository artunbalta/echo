/**
 * The games (C138), in the order the sheet shows them: chance and time, other people, the mind's own work.
 */
import type { AnyRules, Family, GameId, Two } from './core';
import { rules as balloon } from './rules/balloon';
import { rules as lakes } from './rules/lakes';
import { rules as boxes } from './rules/boxes';
import { rules as orchard } from './rules/orchard';
import { rules as trust } from './rules/trust';
import { rules as field } from './rules/field';
import { rules as split } from './rules/split';
import { rules as boats } from './rules/boats';
import { rules as race } from './rules/race';
import { rules as towers } from './rules/towers';
import { rules as lanterns } from './rules/lanterns';
import { rules as sorting } from './rules/sorting';
import { rules as stop } from './rules/stop';

export const IDS: readonly GameId[] = [
  'balloon',
  'lakes',
  'boxes',
  'orchard',
  'trust',
  'field',
  'split',
  'boats',
  'race',
  'towers',
  'lanterns',
  'sorting',
  'stop',
];

export const GAMES: Readonly<Record<GameId, AnyRules>> = {
  balloon,
  lakes,
  boxes,
  orchard,
  trust,
  field,
  split,
  boats,
  race,
  towers,
  lanterns,
  sorting,
  stop,
};

export const FAMILIES: readonly { id: Family; name: Two; line: Two }[] = [
  {
    id: 'chance',
    name: ['Chance and time', 'Şans ve zaman'],
    line: [
      'How far you go, how long you look, how long you wait.',
      'Ne kadar ileri gittiğin, ne kadar baktığın, ne kadar beklediğin.',
    ],
  },
  {
    id: 'others',
    name: ['Other people', 'Başkaları'],
    line: [
      'What you give, what you send back, and when you go with the crowd.',
      'Ne verdiğin, neyi geri yolladığın, ne zaman kalabalığa uyduğun.',
    ],
  },
  {
    id: 'mind',
    name: ['The mind at work', 'İş başında akıl'],
    line: [
      'Planning, holding things in mind, finding a rule, stopping in time. Of these four, only Stop! teaches your echo.',
      'Plan yapmak, aklında tutmak, kuralı bulmak, zamanında durmak. Bu dördünden yalnızca Dur! yankına öğretir.',
    ],
  },
];

export const isGame = (id: string): id is GameId => (IDS as readonly string[]).includes(id);

/** The games of C134 and C135 that live on in one of these: an old link goes there. */
export const MOVED: Readonly<Record<string, GameId>> = {
  beads: 'boxes',
  later: 'orchard',
  return: 'trust',
  pot: 'field',
  dilemma: 'field',
  crowd: 'boats',
};

/** Every id the games of C134 and C135 had: a link to one of them never ends on a page that is not there. */
export const OLD: readonly string[] = [
  'balloon',
  'beads',
  'later',
  'coin',
  'urns',
  'split',
  'give',
  'trust',
  'pot',
  'stop',
  'effort',
  'crowd',
  'dice',
  'dilemma',
  'favour',
  'share',
  'unfair',
  'ball',
  'return',
  'payback',
];
