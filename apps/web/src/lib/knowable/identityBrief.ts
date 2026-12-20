import { count, fixed, signed } from "./format";
import type { TwinAudit } from "./audit";
import type { IdentityCheck } from "./identityShuffle";

export function reading(check: IdentityCheck, twin: TwinAudit) {
  if (check.reviewScale)
    return {
      title: "Check the scales before interpreting the result.",
      next: "Reconcile out-of-range answers, predictions and item endpoints. Rerun the audit before comparing providers.",
    };
  if (check.lift === null)
    return {
      title: "Too little overlap to swap predictions.",
      next: "Include at least two respondents with both waves and a prediction for the same item.",
    };
  if (Math.abs(check.lift) < 0.0005)
    return {
      title: "The shuffle barely changed accuracy.",
      next: "Check whether forecasts vary across people. Ask for a holdout study before paying for personalisation.",
    };
  if (check.lift < 0)
    return {
      title: "Shuffling improved accuracy on these answers.",
      next: "Verify the ID join, question direction and wave dates. Ask for a fresh blind evaluation before deployment.",
    };
  if (twin.vs_crowd_ci95[1] < 0)
    return {
      title: "Matching helped. The crowd still scored higher.",
      next: "Try blending forecasts with the crowd and compare the revised model on a fresh wave before paying for it.",
    };
  if (twin.vs_crowd_ci95[0] > 0)
    return {
      title: "Matching the person helped here.",
      next: "Freeze predictions on the next wave. Measure whether the gain changes a real product decision enough to cover its cost.",
    };
  return {
    title: "Matching helped. A gain over the crowd is uncertain.",
    next: "Compare with a simple population forecast on fresh answers before buying personalisation.",
  };
}

export const method =
  "For each item, try every other eligible person’s prediction in turn. Average their scores, then average items within groups, groups within people and people equally. Each score is one minus absolute error divided by the item’s range.";
export const limits =
  "The gap is descriptive. It can reflect subgroup differences or data leakage. It cannot establish future performance. The crowd comparison uses the main audit’s coverage, which can include singleton items.";
export const points = (n: number | null) => (n === null ? "—" : signed(n * 100, 1) + " pt");

interface Options {
  check: IdentityCheck;
  twin: TwinAudit;
  model: number;
  when: string;
  synthetic: boolean;
}

/** Aggregate-only HTML. No filenames, respondent IDs, item names, twin labels or scripts. */
export function identityBrief({ check: c, twin: t, model, when, synthetic }: Options): string {
  const text = reading(c, t);
  const stamp = when.replace(/[^0-9 UTC:-]/g, "");
  const tag = synthetic ? "Synthetic example" : "Local panel";
  const key = "Model " + String(Number(model)).padStart(2, "0");
  const warning = synthetic
    ? "Synthetic example · All observations are generated. These scores say nothing about a real provider."
    : "Local evaluation · Review consent and small groups before sharing.";
  const detail = [
    ["Matched people", count(c.people) + " / " + count(t.people)],
    ["Comparable items", count(c.items)],
    ["Eligible answers", count(c.cells) + " / " + count(c.complete)],
    ["Accuracy with correct IDs", fixed(c.own)],
    ["Mean shuffled accuracy", fixed(c.shuffled)],
    ["Identity difference", points(c.lift)],
    ["Model minus crowd", points(t.vs_crowd)],
    ["Crowd difference, 95% interval", points(t.vs_crowd_ci95[0]) + " to " + points(t.vs_crowd_ci95[1])],
    ["Gain from one earlier answer", points(t.one_look_gain)],
  ];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>ECHO · ${key} · ${tag}</title>
<style>
@page { size:A4; margin:16mm; }
* { box-sizing:border-box; }
body { color:#000; background:#fff; font:16px/1.42 "Helvetica Neue",Helvetica,Arial,sans-serif; letter-spacing:-.018em; margin:auto; max-width:800px; padding:clamp(22px,5vw,40px); }
header { display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; border-bottom:1px solid; padding-bottom:18px; font-size:14px; }
h1,h2 { font-weight:500; line-height:1.04; letter-spacing:-.05em; text-wrap:balance; }
h1 { font-size:clamp(34px,5vw,54px); margin:30px 0 16px; }
h2 { font-size:28px; margin:32px 0 12px; }
aside { font-size:14px; font-weight:600; margin:14px 0; }
table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; margin-top:22px; }
th,td { padding:10px 0; border-bottom:1px solid #ccc; text-align:left; font-weight:400; }
td { font-weight:600; text-align:right; padding-left:10px; }
p { margin:6px 0 14px; }
footer { font-size:14px; }
@media print {
  body { padding:0; font-size:10.5pt; }
  header { padding-bottom:12px; }
  h1 { font-size:24pt; margin:20px 0 12px; }
  h2 { font-size:16pt; margin:20px 0 6px; }
  footer { font-size:9pt; }
  th,td { padding:4px 0; }
}
</style><body>
<header><strong>ECHO / TWIN AUDIT</strong><span>${key} · ${stamp}</span></header>
<aside>${warning}</aside>
<h1>${text.title}</h1><p>${text.next}</p>
<table>${detail.map(([label, val]) => `<tr><th>${label}</th><td>${val}</td></tr>`).join("")}</table>
<h2>What the scores mean</h2>
<p>A positive identity difference means correct matches scored higher. One point is 0.01 on the accuracy scale. Both scores exclude missing answers and items with fewer than two eligible predictions.</p>
<footer><p>${method}</p><p>${limits} The 95% interval applies only to model minus crowd.</p>
<p>Made on this device. Model numbers follow the selector order. Labels and individual records are omitted.</p></footer></body></html>`;
}
