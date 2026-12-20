"use client";

/**
 * The moments the point is made of, one square each, in the order they were met. A square is as full as the moment now
 * is like that one: what lights up is what it is drawing on. An empty place is room for a moment not met yet.
 */
import { useEffect, useRef } from "react";

import s from "./live.module.css";

const COLS = 32, C = 10;

export default function Held({ like, cap = 512, dark = false, label }: { like: Float32Array | null; cap?: number; dark?: boolean; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // room is shown as it is needed: one more row than is full, four at least
  const rows = Math.min(Math.ceil(cap / COLS), Math.max(4, Math.ceil((like?.length ?? 0) / COLS) + 1));
  useEffect(() => {
    const el = canvas.current!, g = el.getContext("2d")!, n = like?.length ?? 0;
    const ink = dark ? "#fff" : "#000", line = dark ? "#333" : "#e2e2e2", mid = dark ? "#8a8a8a" : "#8d8d8d";
    const d = 2;
    el.width = COLS * C * d;
    el.height = rows * C * d;
    g.scale(d, d);
    g.lineWidth = 0.5;
    for (let i = 0; i < rows * COLS; i++) {
      const x = (i % COLS) * C + C / 2, y = Math.floor(i / COLS) * C + C / 2;
      if (i >= n) {
        g.fillStyle = line;
        g.fillRect(x - 0.5, y - 0.5, 1, 1);
        continue;
      }
      const v = like![i], r = 2 + 6 * Math.sqrt(v);
      g.fillStyle = v > 0.02 ? ink : mid;
      g.globalAlpha = v > 0.02 ? 0.25 + 0.75 * v : 0.7;
      g.fillRect(x - r / 2, y - r / 2, r, r);
      g.globalAlpha = 1;
    }
  }, [like, rows, dark]);
  return (
    <div className={s.held}>
      <canvas ref={canvas} style={{ aspectRatio: `${COLS} / ${rows}` }} role="img" aria-label={label} />
    </div>
  );
}
