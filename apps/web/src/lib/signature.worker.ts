/** Makes the numbers once and is ended by the page: `lib/signature.ts` says what for. */
import { loadWeights } from "./brain/weights";
import { netOf, signatureOf } from "./signatureMake";

const page = self as unknown as { postMessage(m: number[] | null): void; onmessage: ((e: MessageEvent<string>) => void) | null };
/** The moments everybody is asked about (`packages/brain/weights/moments.json`). */
const moments = async (): Promise<string[]> => {
  const r = await fetch(new URL("/brain/moments.json", self.location.origin));
  if (!r.ok) throw new Error(`moments: ${r.status}`);
  return ((await r.json()) as { moments: string[] }).moments;
};
page.onmessage = (e) =>
  // the network the copy was made for, which need not be the newest (brain/across.ts)
  void Promise.all([loadWeights(undefined, netOf(e.data)), moments()])
    .then(([weights, list]) => page.postMessage(signatureOf(weights, list, e.data)))
    .catch(() => page.postMessage(null));
