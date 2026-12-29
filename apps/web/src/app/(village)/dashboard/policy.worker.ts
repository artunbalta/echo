import { loadWeights } from '@/lib/brain/weights';
import type { KeptPoint } from '@/lib/brain/store';
import type { Profile, Item } from './memory';
import { forecast, type Signals } from './forecast';
import { learn } from './words';

type Input = { profile: Profile; scene: Item; point?: KeptPoint; signals: Signals };
// This worker has no persistent store. Each revision is rebuilt against the
// village point. Terminating it drops all weights derived from personal text.
self.onmessage = async ({ data }: MessageEvent<Input>) => {
  try {
    const { profile, scene, point, signals } = data; learn(profile.words);
    const weights = await loadWeights(2, point?.net);
    if (point && point.net !== weights.version) throw Error('version');
    self.postMessage(forecast(profile, scene, weights, point?.data, signals));
  } catch {
    self.postMessage(null);
  }
};
