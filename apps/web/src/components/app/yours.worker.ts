/**
 * Where their point is, for /app: the point this browser kept, through the network it was learned with, cast into the
 * same two directions the world and the landing draw. Somebody with nothing kept is drawn where everybody starts, among
 * the invented people, and for them the store is not even opened. Read only: nothing is written, nothing is sent.
 */
import { Live } from '@echo/brain';

import { Caster } from '@/lib/brain/cast';
import { openStore } from '@/lib/brain/store';
import { itsWeights, loadWeights } from '@/lib/brain/weights';

self.onmessage = async (e: MessageEvent<'kept' | 'fresh'>) => {
  try {
    let had = null;
    if (e.data === 'kept') {
      const store = await openStore();
      had = (await store?.point().catch(() => null)) ?? null;
      store?.close();
    }
    const weights = had ? await itsWeights(had.net, 3) : await loadWeights(3);
    const live = new Live({ weights, ...(had ? { saved: had.data } : {}), raw: true });
    const place = live.point.place?.c;
    const caster = place ? Caster.of(live.net) : null;
    self.postMessage(caster && place ? caster.cast(place) : null);
  } catch {
    self.postMessage(null);
  }
};
