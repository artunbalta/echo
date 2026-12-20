import { useState } from "react";
import { type RecordRow } from "@/lib/live/protocol";
import { curve, metricNames, number } from "@/lib/live/summary";
import s from "./Dashboard.module.css";

const dashes = ["", "7 4", "1 4", "10 3 2 3", "3 4", "12 6", "2 5", "9 6", "2 4 6 4"];
const tones = ["#000", "#737373", "#111", "#666", "#333", "#888", "#555", "#888", "#444"];
export default function Plot({ rows, probe }: { rows: RecordRow[]; probe: boolean }) {
  const [mode, change] = useState<"mean" | "raw">("raw");
  const [focus, point] = useState<number | null>(null);
  const [excluded, hide] = useState<number[]>([3, 5, 6, 7, 8]);
  const { keys, points } = curve(rows, probe, mode === "mean");
  const visible = keys.map((_, k) => k).filter((k) => !excluded.includes(k));
  const n = points.length;
  const idx = focus === null ? n - 1 : Math.min(n - 1, focus);
  const hi = Math.max(0.1, ...points.flatMap((p) => visible.map((k) => p.vals[k])));
  const max = Math.ceil(hi * 5) / 5;
  const x = (i: number) => (n === 1 ? 50 : (i * 100) / (n - 1));
  const y = (v: number) => 100 - (v / max) * 100;
  return (
    <div data-loss-plot={probe ? "brier" : "log"}>
      <div className={s.flex}>
        <h3>
          {probe ? "Brier loss" : "Log loss"}{" "}
          <small>{probe ? "Six unseen decisions" : "Before each choice · nats"}</small>
        </h3>
        <div className={s.modes}>
          {(["raw", "mean"] as const).map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => change(m)}>
              {m === "raw" ? "Per choice" : "Running mean"}
            </button>
          ))}
        </div>
      </div>
      {!n ? (
        <p className={s.wait}>
          {probe ? "Waiting for a decision after letter 18." : "Waiting for a scored choice."}
        </p>
      ) : (
        <>
          <div
            className={s.graph}
            role="slider"
            tabIndex={0}
            aria-label="Inspect decision"
            aria-valuemin={1}
            aria-valuemax={n}
            aria-valuenow={idx + 1}
            aria-valuetext={
              "Choice " +
              (idx + 1) +
              ". " +
              visible.map((k) => metricNames[keys[k]] + " " + number(points[idx].vals[k])).join(". ")
            }
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              point(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - box.left) / box.width) * (n - 1)))));
            }}
            onPointerLeave={() => point(null)}
            onBlur={() => point(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                point(Math.max(0, Math.min(n - 1, idx + (e.key === "ArrowRight" ? 1 : -1))));
              }
            }}
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={s.gridline} style={{ bottom: i * 25 + "%" }}>
                <span>{((max * i) / 4).toFixed(2)}</span>
              </div>
            ))}
            <svg viewBox="0 0 100 100" aria-hidden preserveAspectRatio="none">
              {visible.map((k) => (
                <polyline
                  key={k}
                  points={points.map((p, i) => x(i) + "," + y(p.vals[k])).join(" ")}
                  fill="none"
                  stroke={tones[k]}
                  strokeWidth={k === 0 ? 2.25 : 1.9}
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray={dashes[k]}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
            </svg>
            {points.map((p, i) => (
              <div key={i} className={s.tick} style={{ left: x(i) + "%" }}>
                {(i === 0 ||
                  i === n - 1 ||
                  ((i + 1) % Math.ceil(n / 6) === 0 && i > n / 10 && n - 1 - i > n / 10)) && <span>{i + 1}</span>}
                {n <= 24 &&
                  visible.map((k) => <i key={k} style={{ top: y(p.vals[k]) + "%", background: tones[k] }} />)}
              </div>
            ))}
            <div className={s.cursor} style={{ left: x(idx) + "%" }}>
              {visible.map((k) => (
                <i key={k} style={{ top: y(points[idx].vals[k]) + "%", background: tones[k] }} />
              ))}
            </div>
          </div>
          <div className={s.flex}>
            <span>
              Decision {idx + 1} of {n}
            </span>
            <span>
              {points[idx].n} {points[idx].n === 1 ? "run" : "runs"} at this point
            </span>
          </div>
          <div className={s.legend}>
            {keys.map((key, k) => (
              <button
                key={key}
                aria-pressed={!excluded.includes(k)}
                disabled={visible.length === 1 && visible[0] === k}
                onClick={() => hide((old) => (old.includes(k) ? old.filter((i) => i !== k) : [...old, k]))}
              >
                <svg width="29" height="8">
                  <path
                    d="M1 4H28"
                    strokeWidth="2"
                    stroke={tones[k]}
                    strokeDasharray={dashes[k]}
                    strokeLinecap="round"
                  />
                </svg>
                {probe && key === "base" ? "Frequency" : metricNames[key]}
                <strong>{number(points[idx].vals[k])}</strong>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
