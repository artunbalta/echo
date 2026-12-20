import { Ways, type Net, type Weights } from "../../src/index";

/** The same network, people being taken to lie so many times as far apart along the learned ways as it says. */
export function narrowed(net: Net, by: number): Net {
  const ways = Ways.of(net);
  if (ways && by !== 1) for (const a of new Set([ways.spread, ways.first, ...(ways.day ? [ways.day] : [])])) for (let i = 0; i < a.length; i++) a[i] *= by;
  return net;
}
/** The same network, never having been taught how people differ. */
export const bare = (w: Weights): Weights => ({ ...w, mats: Object.fromEntries(Object.entries(w.mats).filter(([name]) => !name.startsWith("ways."))) });
