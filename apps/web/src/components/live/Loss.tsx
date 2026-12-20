"use client";

/**
 * The loss, live: how surprised it was by the next second, every ten seconds one dot, and the same for people in
 * general. What lies between the two lines is what it has learned of this person and not of the game.
 *
 * The lines are five-minute means and the dots are what they are the means of: a bad stretch stays where it fell.
 * It rises when somebody does something new, and that is as it should be (8.4).
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { sayIn, type Lang } from "@/lib/say";
import s from "./live.module.css";

/** Ten-second stretches in five minutes. */
const LAST = 30;

export interface LossCurve {
  me: Float32Array;
  general: Float32Array;
  n: Uint16Array;
}
const mean = (a: Float32Array, n: Uint16Array, to: number): number => {
  let v = 0, w = 0;
  for (let i = Math.max(0, to + 1 - LAST); i <= to; i++) if (n[i]) (v += a[i] * n[i]), (w += n[i]);
  return w ? v / w : NaN;
};
/** Stretches in which anything was asked: the dots there are. */
export const dots = (c: LossCurve | null | undefined): number => (c ? c.n.reduce((k, v) => k + (v > 0 ? 1 : 0), 0) : 0);
export const clock = (stretches: number): string => `${Math.floor(stretches / 6)}:${String((stretches % 6) * 10).padStart(2, "0")}`;

export default function Loss({ curve, lang, tall = 0.4, names, frame }: { curve: LossCurve; lang: Lang; /** Its height next to its width. */ tall?: number; names?: { me: string; general: string }; /** Before there are two dots: the empty chart, with this said in it, rather than a line of text where a chart will be. */ frame?: string }) {
  const t = sayIn(lang), [on, setOn] = useState<number | null>(null), box = useRef<HTMLElement>(null), [w, setW] = useState(420);
  // drawn at the width it has, so that the letters on it are as large as the letters beside it
  const shown = dots(curve) > 1;
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([e]) => e.contentRect.width > 80 && setW(Math.round(e.contentRect.width)));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [shown]);
  const h = Math.max(150, Math.round(w * tall));
  const at = Array.from({ length: curve.me.length }, (_, i) => i).filter((i) => curve.n[i] > 0), n = at.length;
  const me = names?.me ?? t("your point", "senin noktan"), general = names?.general ?? t("people in general", "genel olarak insanlar");
  if (n < 2 && frame !== undefined) {
    // the same box the chart will fill, drawn at once: the page never holds an empty hole where a chart is coming
    const fy = (v: number) => 8 + (1 - v) * (h - 28);
    return (
      <figure className={s.loss} style={{ margin: 0 }} ref={box} data-loss-frame="">
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={frame}>
          {[0, 0.5, 1].map((v) => <path key={v} className={v ? s.grid : s.base} d={`M26 ${fy(v)}H${w - 118}`} />)}
          <text className={s.tick} x={26} y={h - 5}>0:00</text>
          <text className={s.empty} x={(w - 92) / 2} y={fy(0.5) - 10} textAnchor="middle">{frame}</text>
        </svg>
        <figcaption aria-live="off">{t("Surprise, in bits. Lower is better.", "Şaşkınlık, bit olarak. Düşük iyidir.")}</figcaption>
      </figure>
    );
  }
  if (n < 2) return <p className={s.small}>{t("The first dots come after twenty seconds of play.", "İlk noktalar yirmi saniye oynayınca gelir.")}</p>;
  const spots = at.map((i) => ({ i, me: mean(curve.me, curve.n, i), general: mean(curve.general, curve.n, i), raw: curve.me[i], rawGeneral: curve.general[i] }));
  // the dots decide nothing about the scale beyond the highest twentieth: one wild stretch must not flatten the rest
  const highs = spots.map((p) => p.raw).sort((a, b) => a - b), top = Math.ceil(Math.max(0.5, ...spots.flatMap((p) => [p.me, p.general]), highs[Math.floor(0.95 * (n - 1))]) * 2) / 2;
  const left = 26, right = 118, up = 8, down = 20;
  const x = (k: number) => left + (n > 1 ? (k / (n - 1)) * (w - left - right) : 0), y = (v: number) => up + (1 - Math.min(v, top) / top) * (h - up - down);
  const num = (v: number) => v.toLocaleString(lang === "tr" ? "tr-TR" : "en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const line = (k: "me" | "general") => spots.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const between = line("me") + spots.map((_, i) => `L${x(n - 1 - i).toFixed(1)} ${y(spots[n - 1 - i].general).toFixed(1)}`).join("") + "Z";
  const end = spots[n - 1];
  let a = y(end.me), b = y(end.general);
  const off = 28 - Math.abs(a - b);
  if (off > 0) a <= b ? ((a -= off / 2), (b += off / 2)) : ((a += off / 2), (b -= off / 2));
  const find = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * w;
    setOn(Math.max(0, Math.min(n - 1, Math.round(((px - left) / (w - left - right)) * (n - 1)))));
  };
  const p = on === null ? null : spots[Math.min(on, n - 1)];
  return (
    <figure className={s.loss} style={{ margin: 0 }} ref={box}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" tabIndex={0}
        aria-label={t(`Loss over ${clock(end.i + 1)} minutes. ${me}: ${num(end.me)} bits. ${general}: ${num(end.general)} bits.`, `${clock(end.i + 1)} dakikalık loss. ${me}: ${num(end.me)} bit. ${general}: ${num(end.general)} bit.`)}
        onPointerMove={find} onPointerDown={find} onPointerLeave={() => setOn(null)} onBlur={() => setOn(null)}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!by) return;
          e.preventDefault();
          e.stopPropagation();
          setOn((i) => Math.max(0, Math.min(n - 1, (i ?? n - 1) + by)));
        }}>
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <path className={v ? s.grid : s.base} d={`M${left} ${y(v)}H${w - right}`} />
            <text className={s.tick} x={left - 6} y={y(v) + 3.5} textAnchor="end">{v.toLocaleString(lang === "tr" ? "tr-TR" : "en", { maximumFractionDigits: 2 })}</text>
          </g>
        ))}
        {p && <path className={s.hair} d={`M${x(on!)} ${up}V${h - down}`} />}
        <path className={s.between} d={between} />
        {spots.map((c, i) => <circle key={c.i} className={s.raw} cx={x(i)} cy={y(c.raw)} r={i === on ? 3 : n > 120 ? 1 : 1.6} />)}
        <path className={s.general} d={line("general")} />
        <path className={s.me} d={line("me")} />
        <circle className={s.end} cx={x(n - 1)} cy={y(end.me)} r="4" />
        <text className={s.name} x={w - right + 10} y={a + 1}><tspan className={s.big}>{num(end.me)}</tspan><tspan x={w - right + 10} dy="12">{me}</tspan></text>
        <text className={s.name} x={w - right + 10} y={b + 1}><tspan className={s.big}>{num(end.general)}</tspan><tspan x={w - right + 10} dy="12">{general}</tspan></text>
        <text className={s.tick} x={left} y={h - 5}>0:00</text>
        <text className={s.tick} x={w - right} y={h - 5} textAnchor="end">{clock(end.i + 1)}</text>
      </svg>
      <figcaption aria-live="off">
        {p ? (
          <><b>{clock(p.i)}</b> {t("that stretch", "o aralık")}: <b>{num(p.raw)}</b> · {general}: <b>{num(p.rawGeneral)}</b> {t("bits", "bit")}</>
        ) : (
          t("Surprise, in bits. Lower is better.", "Şaşkınlık, bit olarak. Düşük iyidir.")
        )}
      </figcaption>
    </figure>
  );
}
