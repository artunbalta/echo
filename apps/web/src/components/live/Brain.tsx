"use client";

/**
 * The shared network at this instant. Every square is one unit: full when it says yes, hollow when it says no, large
 * when it says it loudly. The lines are the wires that carry most just now. Nothing is drawn that is not one of its
 * numbers (`picture.ts`), and nothing is left moving when nothing moves.
 */
import { useEffect, useRef } from "react";
import type { Layer, Picture } from "@echo/brain";

import { sayIn, type Lang } from "@/lib/say";
import { looksAt } from "./things";
import s from "./live.module.css";

const W = 720, H = 254, C = 8.6;
/** Where each layer stands: left edge, top edge, columns, rows. */
const PLACE: Record<Layer, { x: number; y: number; cols: number; rows: number }> = {
  now: { x: 2, y: 22, cols: 8, rows: 4 },
  before: { x: 2, y: 84, cols: 12, rows: 6 },
  things: { x: 2, y: 168, cols: 16, rows: 4 },
  place: { x: 2, y: 230, cols: 8, rows: 2 },
  body1: { x: 208, y: 34, cols: 8, rows: 12 },
  body2: { x: 344, y: 52, cols: 8, rows: 8 },
  trunk: { x: 480, y: 40, cols: 8, rows: 16 },
  z: { x: 634, y: 74, cols: 8, rows: 8 },
};
const LAYERS = Object.keys(PLACE) as Layer[];
const spot = (l: Layer, i: number): [number, number] => {
  const p = PLACE[l];
  return [p.x + (i % p.cols) * C + C / 2, p.y + Math.floor(i / p.cols) * C + C / 2];
};

export default function Brain({ picture, lang, dark = false }: { picture: Picture | null; lang: Lang; dark?: boolean }) {
  const t = sayIn(lang), canvas = useRef<HTMLCanvasElement>(null), goal = useRef<Picture | null>(null), now = useRef<Record<Layer, Float32Array> | null>(null), kick = useRef<() => void>(() => {});
  useEffect(() => {
    goal.current = picture;
    kick.current();
  }, [picture]);
  useEffect(() => {
    const el = canvas.current!, g = el.getContext("2d")!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ink = dark ? "#fff" : "#000", ground = dark ? "#0c0c0c" : "#fff", mid = dark ? "#b4b4b4" : "#595959";
    let frame = 0;
    const size = () => {
      const d = Math.min(3, window.devicePixelRatio || 1), w = el.clientWidth || W;
      el.width = Math.round(w * d);
      el.height = Math.round(((w * H) / W) * d);
      kick.current();
    };
    const names: [Layer, string][] = [
      ["now", t("the body now", "beden, şu an")],
      ["before", t("the last three seconds", "son üç saniye")],
      ["things", t("what is around", "çevredekiler")],
      ["place", t("hour, weather, ground", "saat, hava, yer")],
      ["z", t("this moment", "bu an")],
    ];
    const draw = () => {
      frame = 0;
      const p = goal.current, k = el.width / W;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, W, H);
      g.font = `400 ${Math.max(10.5, 10.5 / Math.max(0.55, el.clientWidth / W))}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      g.fillStyle = mid;
      let moving = false;
      if (p) {
        const was = (now.current ??= Object.fromEntries(LAYERS.map((l) => [l, new Float32Array(p.layers[l].length)])) as Record<Layer, Float32Array>);
        // the wires first, under the units
        for (const w of p.wires) {
          const [x1, y1] = spot(w.from, w.i), [x2, y2] = spot(w.to, w.j), m = (x1 + x2) / 2;
          g.strokeStyle = ink;
          g.globalAlpha = 0.1 + 0.62 * Math.abs(w.v) ** 1.5;
          g.lineWidth = 0.4 + 0.9 * Math.abs(w.v);
          g.setLineDash(w.v < 0 ? [2, 2.4] : []);
          g.beginPath();
          g.moveTo(x1 + C / 2, y1);
          g.bezierCurveTo(m, y1, m, y2, x2 - C / 2, y2);
          g.stroke();
        }
        g.setLineDash([]);
        g.globalAlpha = 1;
        for (const l of LAYERS) {
          const want = p.layers[l], have = was[l];
          let big = 0.3;
          for (const v of want) big = Math.max(big, Math.abs(v));
          if (l === "now" || l === "before") big = Math.min(big, 1.4);
          for (let i = 0; i < want.length; i++) {
            const d = want[i] - have[i];
            if (Math.abs(d) > 0.004 * big) (have[i] += calm ? d : d * 0.3), (moving ||= !calm);
            else have[i] = want[i];
            const v = have[i] / big, r = (C - 2) * Math.min(1, Math.sqrt(Math.abs(v)));
            const [x, y] = spot(l, i);
            g.fillStyle = ground;
            g.fillRect(x - C / 2 + 0.5, y - C / 2 + 0.5, C - 1, C - 1);
            if (r < 0.7) {
              g.fillStyle = mid;
              g.globalAlpha = 0.5;
              g.fillRect(x - 0.5, y - 0.5, 1, 1);
              g.globalAlpha = 1;
            } else if (v > 0) {
              g.fillStyle = ink;
              g.fillRect(x - r / 2, y - r / 2, r, r);
            } else {
              g.strokeStyle = ink;
              g.lineWidth = 0.8;
              g.strokeRect(x - r / 2 + 0.4, y - r / 2 + 0.4, Math.max(0.2, r - 0.8), Math.max(0.2, r - 0.8));
            }
          }
        }
      }
      // the names last, each on a strip of ground, so no wire runs through a word; beside "around you", what it weighs most there
      const things = p ? looksAt(p.weighed as Float32Array, p.kinds, lang) : "";
      for (const [l, name] of names) {
        const said = l === "things" && things ? `${name}: ${things}` : name, wide = g.measureText(said).width, x = Math.min(PLACE[l].x, W - 2 - wide);
        g.fillStyle = ground;
        g.fillRect(x - 2, PLACE[l].y - 17, wide + 6, 14);
        g.fillStyle = mid;
        g.fillText(said, x, PLACE[l].y - 6);
      }
      if (moving) frame = requestAnimationFrame(draw);
    };
    kick.current = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const watch = new ResizeObserver(size);
    watch.observe(el);
    size();
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
      kick.current = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, dark]);
  return (
    <div className={s.brain}>
      <canvas ref={canvas} width={W} height={H} style={{ aspectRatio: `${W} / ${H}` }} role="img" aria-label={t("The network at this instant, every unit as large as what it says.", "Ağın şu anki hâli: her birim, söylediği kadar büyük.")} />
    </div>
  );
}
