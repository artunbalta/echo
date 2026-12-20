'use client';

import { useEffect, useRef, useState } from 'react';

export interface Live {
  kind: string;
  [k: string]: any;
}
const KINDS = [
  'hello',
  'changed',
  'sealed',
  'opened',
  'auto',
  'offer',
  'ran',
  'granted',
  'revoked',
  'rolled_back',
  'paused',
  'resumed',
  'plan',
  'settings',
  'connected',
  'duel',
  'check',
  'checked',
];
/** One open line to the server. The page hears about a question the moment an agent asks it. */
export function useLive(on: (m: Live) => void): boolean {
  const [up, setUp] = useState(false);
  const f = useRef(on);
  f.current = on;
  useEffect(() => {
    let es: EventSource | null = null,
      again: ReturnType<typeof setTimeout> | undefined,
      wait = 1500;
    const open = () => {
      es = new EventSource('/v1/live');
      es.onopen = () => {
        wait = 1500;
        setUp(true);
      };
      es.onerror = () => {
        setUp(false);
        if (es?.readyState === EventSource.CLOSED) {
          es.close();
          clearTimeout(again);
          again = setTimeout(open, wait);
          wait = Math.min(30_000, wait * 2);
        }
      };
      for (const k of KINDS)
        es.addEventListener(k, (e) => {
          try {
            f.current({ ...JSON.parse((e as MessageEvent).data), kind: k });
          } catch {
            /* half a message */
          }
        });
    };
    const seen = () => {
      if (document.visibilityState === 'hidden') {
        es?.close();
        clearTimeout(again);
        setUp(false);
      } else if (!es || es.readyState === EventSource.CLOSED) {
        open();
        f.current({ kind: 'changed' });
      }
    };
    open();
    document.addEventListener('visibilitychange', seen);
    return () => {
      es?.close();
      clearTimeout(again);
      document.removeEventListener('visibilitychange', seen);
    };
  }, []);
  return up;
}
