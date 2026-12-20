/** Somebody invented on a flat field, learned live: for looking at the pictures (dev only). */
import { Live, Net, rng, somebody } from "@echo/brain";

onmessage = async (e: MessageEvent<{ seed: number; speed: number; weights: string }>) => {
  const net = new Net(await (await fetch(e.data.weights)).json());
  const live = new Live({ weights: net, rand: rng(1), raw: true });
  const other = new Live({ weights: net, rand: rng(2) });
  for (const r of somebody(e.data.seed + 1, 3000)) other.step(r);
  const ticks = somebody(e.data.seed, 200_000);
  let n = 0;
  setInterval(() => {
    for (let i = 0; i < e.data.speed; i++) live.step(ticks.next().value!);
    if (n++ % 20 === 0) live.settle();
    if (n % 3 === 0) postMessage(live.report(true));
  }, 100);
};
