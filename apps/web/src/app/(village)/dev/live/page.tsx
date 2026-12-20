"use client";

/** The live pictures with somebody invented behind them (dev only): `?seed=5&speed=10&dark=1&lang=tr`. */
import { useEffect, useState } from "react";
import type { LiveReport } from "@echo/brain";

import LiveGauge from "@/components/live/LiveGauge";
import LivePanel from "@/components/live/LivePanel";

export default function LivePage() {
  const [report, setReport] = useState<LiveReport | null>(null), [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setQ(p);
    const w = new Worker(new URL("./toy.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<LiveReport>) => setReport(e.data);
    w.postMessage({ seed: Number(p.get("seed") ?? 5), speed: Number(p.get("speed") ?? 1), weights: "/brain/v1.json" });
    return () => w.terminate();
  }, []);
  const dark = q?.get("dark") === "1", lang = q?.get("lang") === "tr" ? "tr" : "en";
  return (
    <main style={{ background: dark ? "#1b2a2a" : "#fff", minHeight: "100vh", padding: 24 }}>
      <LiveGauge report={report} lang={lang} dark={dark} onOpen={() => {}} />
      <div style={{ maxWidth: 860, marginTop: 16, border: "1px solid currentColor", color: dark ? "#fff5" : "#000" }}>
        <LivePanel report={report} lang={lang} dark={dark}>
          <button type="button" data-main="">{lang === "tr" ? "Bırak, o oynasın" : "Let it play"}</button>
          <button type="button">{lang === "tr" ? "Öğrenmeyi durdur" : "Stop learning"}</button>
          <button type="button">{lang === "tr" ? "Beni unut" : "Forget me"}</button>
        </LivePanel>
      </div>
    </main>
  );
}
