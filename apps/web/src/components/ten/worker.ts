/// <reference lib="webworker" />
/** Where the walks of the ten are read (C127): the same count as `packages/brain/scripts/friends.ts`, in this browser. Nothing goes anywhere but back to the page. */
import { Net, askAbout, openWalk, pointOf, type Weights } from "@echo/brain";

import { load } from "@/lib/brain/weights";
import { NETWORK, type FromCounter, type ToCounter } from "@/lib/ten/say";

const say = (m: FromCounter, give: Transferable[] = []) => self.postMessage(m, give);
let net: Promise<{ net: Net; name: string }> | null = null;

self.onmessage = async ({ data: m }: MessageEvent<ToCounter>) => {
  try {
    const { net: n, name } = await (net ??= load<Weights>(NETWORK, 3).then((w) => ({ net: new Net(w), name: w.version })));
    const one = openWalk(new Uint8Array(m.one));
    if (m.kind === "first") {
      const point = pointOf(n, one);
      say({ kind: "first", i: m.i, point, net: name }, [point]);
    } else say({ kind: "second", i: m.i, day: askAbout(n, m.i, one, openWalk(new Uint8Array(m.two)), m.points), net: name });
  } catch (e) {
    say({ kind: "failed", why: String(e).slice(0, 200) });
  }
};
