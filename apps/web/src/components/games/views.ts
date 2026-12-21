/**
 * Each game's picture (C138), by its id.
 */
import type { ComponentType } from 'react';
import type { GameId } from './core';
import type { ViewProps } from './ink';
import balloon from './views/balloon';
import lakes from './views/lakes';
import boxes from './views/boxes';
import orchard from './views/orchard';
import trust from './views/trust';
import field from './views/field';
import split from './views/split';
import boats from './views/boats';
import race from './views/race';
import towers from './views/towers';
import lanterns from './views/lanterns';
import sorting from './views/sorting';
import stop from './views/stop';

export const VIEWS: Readonly<Record<GameId, ComponentType<ViewProps>>> = {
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
