/** Lives the lives and hands back the twenty kinds that came up most (C145). Nothing leaves the browser. */
import { listen, type Listened } from './ahead';
import type { Profile } from './memory';
import type { Bundle } from './weigh';
import { Deal, homeCity, lean, type Dealt } from './worlds';

export type Told = { dealt: Dealt; listened: Listened } | { failed: true };
let book: Promise<Bundle> | undefined, turn = 0;
self.onmessage = async ({ data }: MessageEvent<{ p: Profile; now: number }>) => {
  const mine = ++turn;
  try {
    const b = await (book ??= fetch('/life/yol.json').then((r) => (r.ok ? r.json() : Promise.reject(Error('yol'))))); if (mine !== turn) return;
    const listened = listen(data.p, data.now), deal = new Deal(b, listened, lean(data.p, listened, data.now), data.now); for (let k = 1; k <= 12; k++) deal.pour(2000, k);
    self.postMessage({ dealt: { ...deal.top(), home: homeCity(data.p, listened) }, listened } satisfies Told);
  } catch { book = undefined; if (mine === turn) self.postMessage({ failed: true } satisfies Told); }
};
