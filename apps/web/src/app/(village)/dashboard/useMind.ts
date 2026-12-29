import { useEffect, useState } from 'react';
import { brain } from '@/lib/brain/client';
import { openStore, PAUSED_KEY, type KeptPoint } from '@/lib/brain/store';
import { landingConsent, CONSENT_KEY } from '@/game/world/measure';
import { seat } from '@/lib/ten/seat';
import { axes, questions, type Forecast, type Signals } from './forecast';
import type { Profile, Item } from './memory';
import { spoken } from './tongue';

export type Mind = Forecast & { connection: 'demo' | 'live' | 'saved' | 'empty' | 'off' };
function permitted() {
  try {
    return (
      landingConsent() === 'accepted' && !brain.closed && !seat() && localStorage.getItem(PAUSED_KEY) !== '1'
    );
  } catch {
    return false;
  }
}

async function village(sample: boolean) {
  const signals: Signals = {};
  let point: KeptPoint | undefined;
  if (sample || !permitted()) return { signals, connection: sample ? 'demo' : 'off' };
  // If this session has an active network it also knows the very last moments,
  // including the short-term state not carried across reloads.
  if (brain.state === 'learning' && brain.report?.moments) {
    await Promise.all(
      axes.map(async (a) => {
        signals[a] = await brain.weigh(questions[a].text);
      }),
    );
  }
  const db = await openStore();
  try {
    point = (await db?.point()) ?? undefined;
  } finally {
    db?.close();
  }
  if (!permitted()) return { signals: {}, connection: 'off' };
  return { point, signals, connection: signals.katki ? 'live' : point ? 'saved' : 'empty' };
}
export function useMind(profile: Profile, scene: Item | undefined, sample: boolean) {
  const [model, set] = useState<Mind | null>(),
    [revision, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  useEffect(() => {
    // Stop walking once on entry, never when the user later presses play.
    if (scene && brain.state === 'echo') brain.takeBack();
  }, [scene?.id]);
  useEffect(() => {
    if (!scene) return;
    let gone = false;
    set(undefined);
    const change = (e: StorageEvent) => {
      if (!sample && [CONSENT_KEY, PAUSED_KEY, null].includes(e.key)) refresh();
    };
    window.addEventListener('storage', change);
    let mode = [permitted(), brain.state, Boolean(brain.report?.moments)].join('/');
    const unsubscribe = sample
      ? undefined
      : brain.subscribe(() => {
          const now = [permitted(), brain.state, Boolean(brain.report?.moments)].join('/');
          if (mode !== now) {
            mode = now;
            refresh();
          }
        });
    const worker = new Worker(new URL('./policy.worker.ts', import.meta.url), {
      type: 'module',
name: spoken('forenod-policy'),
    });
    const timer = window.setTimeout(() => {
      worker.terminate();
      if (!gone) set(null);
    }, 24000);
    function finish(f: Mind | null) {
      clearTimeout(timer);
      if (!gone) set(f);
      worker.terminate();
    }
    worker.onerror = () => finish(null);
    void village(sample)
      .then(({ signals, connection, point }) => {
        if (gone) return;
        worker.onmessage = ({ data }) => {
          if (!data) return finish(null);
          if (!sample && connection !== 'off' && !permitted()) {
            refresh();
            return;
          }
          const live = connection === 'live' ? brain.report : null;
          finish({
            ...data,
            connection,
            ticks: live?.ticks ?? data.ticks,
            moments: live?.moments ?? data.moments,
          });
        };
        worker.postMessage({ profile, scene, signals, point }, point ? [point.data] : []);
      })
      .catch(() => finish(null));
    return () => {
      unsubscribe?.();
      gone = true;
      clearTimeout(timer);
      worker.terminate();
      window.removeEventListener('storage', change);
    };
  }, [profile, scene, sample, revision]);
  return { model, refresh };
}
