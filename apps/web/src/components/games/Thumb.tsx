'use client';

/** A game as the sheet of all of them shows it (C138): its picture at a moment that says what it is, with nothing to press. */
import type { Lang } from '@/lib/say';
import type { GameId } from './core';
import { GAMES } from './list';
import { VIEWS } from './views';

const nothing = () => {};

export default function Thumb({ id, lang }: { id: GameId; lang: Lang }) {
  const g = GAMES[id],
    View = VIEWS[id];
  return (
    <View st={g.poster ? g.poster() : g.start(1)} ask={null} live={false} give={nothing} lang={lang} thumb />
  );
}
