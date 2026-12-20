"use client";

/**
 * Where it had thought the body would be in a second, drawn once that second is over.
 *
 * Straight up is straight ahead. A wedge reaches as far as its chance is large (by area, so twice the chance looks
 * twice as big), the middle disc is the chance of standing still, the broken line is what would have been said of
 * anybody. The small ring is where they really were. It is always a second late on purpose: a guess shown before the
 * act would change the act (C95).
 */
import { WAYS, paceOf, wayOf } from "@echo/brain";

import s from "./live.module.css";

const R = 30, INNER = 6;
const reach = (p: number) => INNER + (R - INNER) * Math.sqrt(Math.min(1, p));
const at = (a: number, r: number): [number, number] => [Math.sin(a) * r, -Math.cos(a) * r];
/** Walking and running the same way are one wedge: how far it reaches is how likely that way was. */
const ways = (p: Float32Array): number[] => Array.from({ length: WAYS }, (_, w) => p[1 + w] + p[1 + WAYS + w]);

export interface Due {
  me: Float32Array;
  general: Float32Array;
  did: number;
}

export default function Rose({ due, size = 44, label }: { due: Due | null; size?: number; label?: string }) {
  const half = Math.PI / WAYS;
  const mine = due ? ways(due.me) : [], theirs = due ? ways(due.general) : [];
  const wedge = (w: number, p: number) => {
    const a = (w * 2 * Math.PI) / WAYS, r = reach(p), [x1, y1] = at(a - half * 0.82, r), [x2, y2] = at(a + half * 0.82, r), [x0, y0] = at(a + half * 0.82, INNER), [x3, y3] = at(a - half * 0.82, INNER);
    return `M${x3.toFixed(1)} ${y3.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}L${x0.toFixed(1)} ${y0.toFixed(1)}Z`;
  };
  const outline = theirs.map((p, w) => {
    const a = (w * 2 * Math.PI) / WAYS, r = reach(p), [x1, y1] = at(a - half, r), [x2, y2] = at(a + half, r);
    return `${w ? "L" : "M"}${x1.toFixed(1)} ${y1.toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }).join("") + "Z";
  const pace = due ? paceOf(due.did) : 0, did = due && pace ? at(wayOf(due.did), pace === 2 ? R * 0.92 : R * 0.62) : [0, 0];
  return (
    <svg className={s.rose} width={size} height={size} viewBox="-34 -34 68 68" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path className={s.ahead} d="M0 -33V-29" />
      <circle className={s.ring} r={R} />
      {due && (
        <>
          <path className={s.general} d={outline} />
          {mine.map((p, w) => (p > 0.004 ? <path key={w} className={s.me} d={wedge(w, p)} /> : null))}
          <circle className={s.me} r={INNER * Math.sqrt(Math.min(1, due.me[0]))} />
          <circle className={s.did} cx={did[0]} cy={did[1]} r="4.2" />
        </>
      )}
    </svg>
  );
}
