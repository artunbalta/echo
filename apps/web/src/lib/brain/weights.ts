/**
 * Which shared network runs in the browser (C117, section 6): ONE line. A new one is a new file in `public/brain`
 * beside the old, under its own version's name, and that name here. THE OLD FILE STAYS: whoever has a point goes on with the
 * network it was learned through until the new one has been tried on their own last visit, and for good if it did worse
 * there (across.ts).
 *
 * Where it came from is written in the file itself (`from`) and travels with every report, so that no number is ever
 * shown without saying what it was trained on.
 *
 * IT IS ASKED FOR UNTIL IT COMES. A line that drops, a train in a tunnel, a server busy with something else: whenever
 * nothing has come for a while it is given up on and asked for again, for as long as the page is open. Only a server that
 * says there is no such file is believed.
 */
import type { SkillWeights, Weights } from "@echo/brain";

export const WEIGHTS = "/brain/v1.json";
/** How to get there without being stuck (section 11), once there is one for this network. */
export const SKILL: string | null = null;
/** What a network may be called: `NET_NAME` of @echo/shared, which is not worth its weight in here. */
const NAME = /^[\w.+:-]{1,80}$/;

// Fetched by the worker, when there is a yes, and by nobody else. Its own address may not be one a path can be added
// to, so the page's origin is named.
async function once<T>(path: string, cache: RequestCache): Promise<T> {
  const stop = new AbortController();
  let t: ReturnType<typeof setTimeout> | undefined;
  const wait = () => (clearTimeout(t), (t = setTimeout(() => stop.abort(new Error(`${path}: nothing came`)), STALLS_MS)));
  try {
    wait();
    const r = await fetch(new URL(path, self.location.origin), { signal: stop.signal, cache });
    if (!r.ok) throw Object.assign(new Error(`${path}: ${r.status}`), { none: r.status === 404 || r.status === 410 });
    const parts: BlobPart[] = [], from = r.body!.getReader();
    for (;;) {
      wait();
      const { done, value } = await from.read();
      if (done) break;
      parts.push(value as BlobPart);
    }
    return JSON.parse(await new Blob(parts).text()) as T;
  } finally {
    clearTimeout(t);
  }
}
/** Nothing has come for so long: it is asked for again, at once at first and then less often. Milliseconds. */
const STALLS_MS = 10_000;
const AGAIN_MS = [300, 2000, 5000, 15_000];

/**
 * `tries`: how often, for whoever would rather be told that it did not come than wait for it. `cache`: "no-cache" for a
 * file that may have changed under the same name, asked about every time and answered from the browser's own store when
 * it has not.
 */
export async function load<T>(path: string, tries = Infinity, cache: RequestCache = "default"): Promise<T> {
  for (let k = 1; ; k++) {
    try {
      return await once<T>(path, cache);
    } catch (e) {
      if (k >= tries || (e as { none?: boolean }).none) throw e;
      await new Promise<void>((on) => setTimeout(on, AGAIN_MS[Math.min(k, AGAIN_MS.length) - 1]));
    }
  }
}
/** The network in use, or an earlier one by its name: the file beside it. */
export const loadWeights = (tries?: number, net?: string): Promise<Weights> =>
  net === undefined ? load<Weights>(WEIGHTS, tries) : NAME.test(net) ? load<Weights>(WEIGHTS.replace(/[^/]+(?=\.json$)/, net), tries) : Promise.reject(new Error("no such network"));
/**
 * The network a point was learned through. Where a server says that it is there no more, the one in use; and only where it says so:
 * under another network a point is somebody else, and a line that dropped is no reason for that.
 */
export const itsWeights = (net: string, tries?: number): Promise<Weights> => loadWeights(tries, net).catch((e: unknown) => ((e as { none?: boolean }).none ? loadWeights(tries) : Promise.reject(e)));
export const loadSkill = (): Promise<SkillWeights | null> => (SKILL ? load<SkillWeights>(SKILL, 3).catch(() => null) : Promise.resolve(null));
