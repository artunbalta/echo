"use client";

import { useState } from "react";
import type { AuditResult } from "@/lib/knowable/audit";
import { count, fixed, signed } from "@/lib/knowable/format";
import type { IdentityCheck } from "@/lib/knowable/identityShuffle";
import { identityBrief, limits, method, points, reading } from "@/lib/knowable/identityBrief";

interface Props {
  checks: Record<string, IdentityCheck>;
  result: AuditResult;
  synthetic: boolean;
  when: string;
  download: (name: string, text: string, type: string) => void;
}

export default function IdentityPanel({ checks, result, synthetic, when, download }: Props) {
  const [index, select] = useState(0);
  const models = Object.keys(result.twins);
  const key = models[index]!;
  const twin = result.twins[key]!;
  const check = checks[key]!;
  const text = reading(check, twin);
  const model = index + 1;
  const alias = String(model).padStart(2, "0");
  const brief = () =>
    download(
      `echo-${synthetic ? "synthetic-" : ""}model-${alias}-${when.slice(0, 10)}.html`,
      identityBrief({ check, twin, model, when, synthetic }),
      "text/html;charset=utf-8",
    );
  const rows = [
    ["Correct matches", check.own],
    ["Shuffled matches", check.shuffled],
  ] as const;

  return (
    <section
      data-identity-check
      aria-labelledby="identity-heading"
      className="mt-8 rounded-2xl border border-parchment/20 bg-ink-deep/60 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 id="identity-heading" className="font-serif text-2xl leading-tight text-parchment sm:text-[1.8rem]">
          What if we shuffle the identities?
        </h3>
        <label className="min-w-0 max-w-full text-sm">
          <span className="sr-only">Model to evaluate</span>
          <select
            data-identity-model
            value={index}
            onChange={(e) => select(Number(e.target.value))}
            className="max-w-full rounded-lg border border-parchment/25 bg-ink px-3 py-2 text-parchment outline-offset-4 focus-visible:outline-echo"
          >
            {models.map((name, j) => (
              <option key={name} value={j}>
                {String(j + 1).padStart(2, "0")} · {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div aria-live="polite" className="mt-6 grid gap-6 md:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-[13px] text-parchment/70">Accuracy change from matching the right person</p>
          <p data-identity-gap className="mb-4 font-serif text-[2.9rem] leading-tight tabular-nums text-echo-soft">
            {points(check.lift)}
          </p>
          {rows.map(([label, v], i) => (
            <div key={label} className="mt-3">
              <div className="flex justify-between gap-2 text-sm text-parchment">
                <span>{label}</span>
                <span className="tabular-nums">{fixed(v)}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-parchment/10" aria-hidden>
                <div
                  className={i === 0 ? "h-full bg-echo-soft" : "h-full bg-parchment/65"}
                  style={{ width: Math.min(100, Math.max(0, (v ?? 0) * 100)) + "%" }}
                />
              </div>
            </div>
          ))}
          <p className="mt-4 text-xs leading-relaxed text-parchment/70">
            {count(check.people)} of {count(twin.people)} people · {count(check.items)} items · {count(check.cells)} of{" "}
            {count(check.complete)} complete answers
          </p>
        </div>
        <div className="border-t border-parchment/15 pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <p className="font-serif text-xl leading-tight text-parchment">{text.title}</p>
          <p className="mt-2 text-sm leading-relaxed text-parchment/80">{text.next}</p>
          <p className="mt-3 text-xs leading-relaxed text-parchment/70">
            Model minus crowd {points(twin.vs_crowd)} · 95% interval {signed(twin.vs_crowd_ci95[0] * 100, 1)} to{" "}
            {points(twin.vs_crowd_ci95[1])}
          </p>
          <button type="button" data-identity-brief onClick={brief} className="btn btn-sm btn-ghost kn-noprint mt-5">
            Download one-page brief
          </button>
          <p className="kn-noprint mt-2 text-xs leading-relaxed text-parchment/65">
            Printable HTML · Model {alias}
            {synthetic ? " · Synthetic" : ""}. No file names, model labels or individual rows.
          </p>
        </div>
      </div>
      <details className="mt-5 border-t border-parchment/15 pt-4 text-sm leading-relaxed text-parchment/75">
        <summary className="cursor-pointer text-parchment">How the shuffle works and what it can tell you</summary>
        <p className="mt-3">
          {method} This gives the exact average across all shuffles where nobody keeps their prediction for that item.
        </p>
        <p className="mt-3">
          We need both answers and a prediction for the person, plus another eligible respondent on that item. We exclude
          incomplete cells and singletons on both sides. One point is 0.01 of accuracy.
        </p>
        <p className="mt-3">{limits} The interval above applies to the crowd comparison alone.</p>
      </details>
    </section>
  );
}
