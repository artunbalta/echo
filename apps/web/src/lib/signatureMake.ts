/** The numbers of how a copy of somebody's point plays (`lib/signature.ts`): what the worker does, with nothing of a worker in it. */
import { Copy, Net, sights, signature, type Compiled, type Weights } from "@echo/brain";

/** Throws where the copy was made for another network. The copy is written over when its numbers are read. */
export function signatureOf(weights: Weights, moments: readonly string[], text: string): number[] {
  const net = new Net(weights), copy = new Copy(JSON.parse(text) as Compiled, net);
  try {
    return signature((z) => copy.lean(z), sights(net, moments));
  } finally {
    copy.forget();
  }
}
