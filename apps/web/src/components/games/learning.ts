'use client';

/**
 * A game and the network in this browser (C134): the same yes, the same worker and the same record as the village.
 *
 * A game opens a session of its own (the cell `games`), so that nothing which counts visits to a village counts it, and
 * no tick is made: what a game teaches is its answers, one at a time, at the moments they are (`@echo/brain` game.ts).
 * Nothing here talks to a server. Without a yes, after a "stop", at the table ten friends sit at, or where the network
 * cannot run, a game is only a game.
 */
import { useEffect, useState } from 'react';
import { brain } from '@/lib/brain/client';
import { GAMES as CELL, type Weighed } from '@/lib/brain/games';
import { acceptConsent, declineConsent, landingConsent } from '@/game/world/measure';
import { seat } from '@/lib/ten/seat';

export type Said = 'unset' | 'accepted' | 'declined';

export interface Learning {
  /** What they have said about being learned from; null until this page has read it. */
  said: Said | null;
  /** Answers are learned from now. */
  on: boolean;
  accept(): void;
  decline(): void;
  weigh(moment: string): Promise<Weighed | null>;
  /** `verb` -1: nothing begun within `within` seconds. */
  chose(moment: string, thing: number, verb: number, within: number): Promise<boolean>;
}

// One page, one brain, one session of games: a second game on the same page goes on in it.
let told: Said | null = null;
let since: number | null = null;

const tell = (said: Said) => {
  // said once: a yes said again would also take back a "stop" (client.ts), and only a new yes may
  if (told !== said) brain.said(said);
  told = said;
};
const open = () => {
  if (since !== null || brain.closed || seat() !== null || landingConsent() !== 'accepted') return;
  const at = Date.now();
  brain.open({ id: at, at, cell: CELL });
  since = performance.now();
};
const learning = () => since !== null && brain.state === 'learning' && seat() === null;

export function useLearning(): Learning {
  const [said, setSaid] = useState<Said | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const now = landingConsent();
    setSaid(now);
    tell(now);
    open();
    const look = () => setOn(learning());
    look();
    const off = brain.subscribe(look);
    // what is held is written down when they go, as the village does
    const rest = () => since !== null && brain.rest();
    const hidden = () => document.hidden && rest();
    window.addEventListener('pagehide', rest);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      off();
      window.removeEventListener('pagehide', rest);
      document.removeEventListener('visibilitychange', hidden);
      rest();
    };
  }, []);

  return {
    said,
    on,
    accept: () => {
      acceptConsent();
      setSaid('accepted');
      tell('accepted');
      open();
      setOn(learning());
    },
    decline: () => {
      declineConsent();
      setSaid('declined');
      tell('declined');
      setOn(false);
    },
    weigh: (moment) => (learning() ? brain.weigh(moment) : Promise.resolve(null)),
    chose: (moment, thing, verb, within) =>
      learning()
        ? brain.chose(moment, thing, verb, within, (performance.now() - since!) / 1000)
        : Promise.resolve(false),
  };
}
