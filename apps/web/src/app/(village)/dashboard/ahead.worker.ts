/** The part that never stops (C144): it reads the desk again whenever something changes in it and goes on living what it heard, a thousand lives at a time, until more would change nothing. Nothing leaves the browser. */
import { askers, batch, listen, pour, roadsOf, say, sum, type Sum, type Turns } from './ahead';
import type { Profile } from './memory';
import { weigh, type Bundle } from './weigh';
import { learn } from './words';

export type Ask = { p: Profile; now: number; /** The page that shows the lives themselves wants them back whole. */ whole?: boolean };
/** Only the page of numbers says what these lives came to, and it asks for all of them; beside the diary a few are enough (C174). */
const SAID = [2], REST = 160;
let turn = 0, book: Promise<Bundle & { turns: Turns }> | undefined;
self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  const mine = ++turn, { p, now, whole } = data; learn(p.words);
  try {
    const b = await (book ??= fetch('/life/yol.json').then((r) => (r.ok ? r.json() : Promise.reject(Error('yol')))));
    const l = listen(p, now), roads = roadsOf(l); let sums: Sum[] = [];
    if (mine !== turn) return;
    if (whole) { const a = askers(l.self, l.state, now), who = a.length === 1 ? a[0] : a, W = weigh(b, who, roads); sums = W.map(sum); self.postMessage({ ahead: say(b, l, sums, now), W, who, listened: l }); return; }
    for (let k = 1; k <= SAID[SAID.length - 1]; k++) {
      const next = batch(b, l, now, k); sums = next.map((s, i) => pour(sums[i], s));
      const lives = sums.reduce((s, x) => s + x.lives, 0); self.postMessage(SAID.includes(k) ? { ahead: say(b, l, sums, now), lives, done: k === SAID[SAID.length - 1] } : { lives });
      await new Promise((r) => setTimeout(r, k < 4 ? 0 : REST)); if (mine !== turn) return;
    }
  } catch { if (mine === turn) { book = undefined; self.postMessage({ failed: true }); } }
};
