"use client";

import { useEffect, useState } from "react";
import type { PlanetWorldOptions, PlanetWorld, WorldLayer } from "@/game/world/PlanetWorld";
import { createMeasureChain } from "@/game/world/measure";
import { parcelLayers } from "@/game/world/parcelWorld";
import { createTouchControls, stickAxes } from "@/game/world/touchInput";
import type { PlayerLayer } from "@/game/world/playerLayer";
import WorldCanvas from "@/components/world/WorldCanvas";
import {
  phases,
  interval,
  duration,
  warmup,
  resultsText,
  distribution,
  fixed,
  type TestResults,
} from "@/game/world/frameTest";

export default function TestRun(
  props: Pick<PlanetWorldOptions, "seed" | "seaLevel" | "peakElevation" | "radiusKm" | "cell" | "k" | "commons">,
) {
  const [active, ready] = useState(false);
  useEffect(() => ready(true), []);
  const [running, run] = useState(false);
  const [result, finish] = useState<TestResults | null>(null);
  const [status, note] = useState("");
  const [progress, show] = useState(-1);
  const [manual, copyManually] = useState(false);
  const stop = (message: string) => {
    run(false);
    note(message);
  };
  useEffect(() => {
    if (!running) return;
    const hidden = () => {
      if (document.hidden) stop("Test paused in the background. Start again for a clean run.");
    };
    const turned = () => stop("Screen orientation changed. Start again in this position.");
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("orientationchange", turned);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("orientationchange", turned);
    };
  }, [running]);
  function layers(world: PlanetWorld): WorldLayer[] {
    const touch = createTouchControls();
    const stack = parcelLayers({ chain: createMeasureChain({ preview: true }), touch, lanterns: false });
    const player = stack.find((l) => l.name === "player") as PlayerLayer;
    const samples = phases.map(() => [] as number[]);
    let start = -1,
      yaw = 0,
      last = -1,
      current = -1,
      min = Infinity,
      max = 0;
    const walk = stickAxes(0, -45),
      rest = stickAxes(0, 0);
    const runner: WorldLayer = {
      name: "camera-test",
      async build() {},
      update() {
        const elapsed = start < 0 ? 0 : performance.now() - start;
        const turn = Math.min(1, Math.max(0, (elapsed - warmup - interval) / interval));
        if (start >= 0) player.camera().yaw = yaw + 2 * Math.PI * turn;
        touch.setStick(elapsed >= warmup + 2 * interval ? walk : rest);
      },
      dispose() {
        world.onPresented = undefined;
        touch.setStick(rest);
      },
    };
    world.onPresented = (renderer) => {
      const t = performance.now();
      if (start < 0) {
        start = t;
        yaw = player.camera().yaw;
      }
      const elapsed = t - start;
      const step = Math.floor(elapsed / 1000);
      if (step !== current) {
        current = step;
        show(step);
      }
      // Assign each complete frame interval to the phase where it began.
      if (last >= start + warmup) {
        const i = Math.floor((last - start - warmup) / interval);
        samples[i]?.push(t - last);
        min = Math.min(min, renderer.getPixelRatio());
        max = Math.max(max, renderer.getPixelRatio());
      }
      last = t;
      if (elapsed < duration) return;
      world.onPresented = undefined;
      if (samples.some((group) => !group.length)) return stop("Too few frames to measure. Try again.");
      const canvas = renderer.domElement;
      finish({
        rows: [...samples, samples.flat()].map(distribution),
        min,
        max,
        width: canvas.clientWidth,
        height: canvas.clientHeight,
      });
      run(false);
    };
    return [runner, ...stack];
  }
  if (running)
    return (
      <main data-village className="relative h-[100dvh] w-screen overflow-hidden bg-white">
        <WorldCanvas
          {...props}
          devInfo={false}
          layers={layers}
          onPhase={(phase) => {
            if (phase === "failed") stop("The village couldn’t load. Check WebGL and try again.");
          }}
        />
        <div className="absolute inset-0 z-50 flex touch-none items-end justify-center pb-10">
          <button
            className="bg-black px-5 py-3 text-sm tabular-nums text-white"
            onClick={() => stop("Run cancelled.")}
            data-benchmark-progress={progress}
          >
            {progress < 0
              ? "Loading"
              : progress * 1000 < warmup
                ? "Warming up"
                : phases[Math.min(2, Math.floor((progress * 1000 - warmup) / interval))]}
            {progress >= 0 && " · " + (duration / 1000 - progress) + "s"} · Cancel
          </button>
        </div>
      </main>
    );
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-white px-5 py-10 text-black">
      <section className="w-full max-w-md text-[15px] leading-relaxed">
        <a className="text-xs tracking-[.2em]" href="/echo">
          ECHO
        </a>
        <h1 className="mb-5 mt-6 font-serif text-4xl font-normal tracking-tight">
          {result ? "Your results" : "Village performance"}
        </h1>
        {result ? (
          <div data-benchmark-results>
            <p>
              {result.width} × {result.height} CSS px · Render scale {fixed(result.min)}–{fixed(result.max)}
            </p>
            <table className="my-5 w-full text-right tabular-nums">
              <thead>
                <tr className="border-b border-black">
                  <th className="text-left font-normal">Scene</th>
                  <th>FPS</th>
                  <th>p95 ms</th>
                  <th>&gt;50 ms</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row, i) => (
                  <tr key={i} className="border-b border-neutral-300 last:font-semibold">
                    <td className="py-2 text-left">{phases[i] ?? "Total"}</td>
                    <td>{row?.fps}</td>
                    <td>{row?.p95}</td>
                    <td>{row?.stalls}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-sm">
              At 60 FPS each frame takes about 16.7 ms. The p95 column shows the time within which 95% of frames
              finished. The last column counts frames longer than 50 ms.
            </p>
            <button
              className="mt-5 min-h-12 w-full bg-black px-4 text-white"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(resultsText(result));
                  note("Copied.");
                } catch {
                  copyManually(true);
                }
              }}
            >
              Copy results
            </button>
            {manual && (
              <textarea
                className="mt-3 w-full border p-2"
                rows={6}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                value={resultsText(result)}
              />
            )}
          </div>
        ) : (
          <>
            <p>
              See how smoothly the village runs on this device. The camera will turn once, then walk forward. Keep
              the screen in one position for 18 seconds after loading.
            </p>
            <p className="mt-4 text-sm text-neutral-600">
              Results stay on your device. You can copy them at the end.
            </p>
          </>
        )}
        {status && (
          <p className="mt-3" role="status">
            {status}
          </p>
        )}
        <button
          data-run-test
          disabled={!active}
          className={"mt-4 min-h-12 w-full border border-black px-4 " + (result ? "" : "bg-black text-white")}
          onClick={() => {
            finish(null);
            note("");
            show(-1);
            copyManually(false);
            run(true);
          }}
        >
          {result ? "Run again" : "Start test"}
        </button>
      </section>
    </main>
  );
}
