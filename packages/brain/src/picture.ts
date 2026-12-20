/**
 * The network as it is at this instant, for drawing: every number is one of its own, nothing is made up for show.
 *
 * Each layer is given whole. Of the tens of thousands of wires only the few that carry most right now are named:
 * a wire's strength is its weight times what comes down it, which is exactly what it adds to the unit it ends at.
 */
import { Net, Z } from "./net.js";
import { THINGS } from "./tick.js";

/** What a layer is, in the order they are drawn. */
export const LAYERS = ["now", "before", "place", "things", "body1", "body2", "trunk", "z"] as const;
export type Layer = (typeof LAYERS)[number];

export interface Wire {
  from: Layer;
  to: Layer;
  i: number;
  j: number;
  /** What it adds, as a share of the strongest in its bundle: -1..1. */
  v: number;
}
export interface Picture {
  layers: Record<Layer, Float32Array>;
  wires: Wire[];
  /** How much each thing in sight is being weighed (0..1) and what it is. */
  kinds: Uint8Array;
  weighed: Float32Array;
}

const top = (W: Float32Array, x: Float32Array, from: number, nIn: number, rowLen: number, nOut: number, most: number, a: Layer, b: Layer, out: Wire[]): void => {
  const best: { v: number; i: number; j: number }[] = [];
  let low = 0;
  for (let j = 0; j < nOut; j++)
    for (let i = 0; i < nIn; i++) {
      const v = W[j * rowLen + from + i] * x[from + i], m = Math.abs(v);
      if (m <= low && best.length === most) continue;
      best.push({ v, i, j });
      if (best.length > most) best.sort((p, q) => Math.abs(q.v) - Math.abs(p.v)), best.pop(), (low = Math.abs(best[most - 1].v));
    }
  const big = best.reduce((m, p) => Math.max(m, Math.abs(p.v)), 1e-9);
  for (const p of best) out.push({ from: a, to: b, i: p.i, j: p.j, v: p.v / big });
};

/** Taken right after `net.see`: what it holds then is the moment it has just seen. */
export function picture(net: Net, kinds: Uint8Array, n: number, most = 14): Picture {
  const h = net.held, w = net.w, wires: Wire[] = [];
  top(w["body.0.weight"], h.body, 0, 32, 104, 96, most, "now", "body1", wires);
  top(w["body.0.weight"], h.body, 32, 72, 104, 96, most, "before", "body1", wires);
  top(w["body.2.weight"], h.body1, 0, 96, 96, 64, most, "body1", "body2", wires);
  top(w["trunk.0.weight"], h.join, 0, 64, 144, 128, most, "body2", "trunk", wires);
  top(w["trunk.0.weight"], h.join, 64, 16, 144, 128, most >> 1, "place", "trunk", wires);
  top(w["trunk.0.weight"], h.join, 80, 64, 144, 128, most, "things", "trunk", wires);
  top(w["trunk.2.weight"], h.trunk, 0, 128, 128, Z, most, "trunk", "z", wires);
  return {
    layers: {
      now: h.body.slice(0, 32), before: h.body.slice(32), place: h.join.slice(64, 80), things: h.join.slice(80),
      body1: h.body1.slice(), body2: h.join.slice(0, 64), trunk: h.trunk.slice(), z: h.z.slice(),
    },
    wires,
    kinds: kinds.slice(0, n),
    weighed: h.weighed.slice(0, Math.min(n, THINGS)),
  };
}
