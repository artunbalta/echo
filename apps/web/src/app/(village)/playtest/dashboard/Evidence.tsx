import { useState } from "react";
import { inference, interpretation, segment, family } from "@/lib/live/inference";
import { type WindowPlan, type RecordRow } from "@/lib/live/protocol";
import { signed, number, metricNames } from "@/lib/live/summary";
import s from "./Evidence.module.css";

const date = (x: number) =>
  new Date(x).toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const fmt = (x: number | null) => (x === null ? "—" : signed(x));
const labels = {
  learning: "6 vs 18 replies",
  frequency: "Frequency vs Echo",
  matching: "Other players vs own",
  pattern: "Pattern after centring",
};
export function groupOf(r: RecordRow, plans: WindowPlan[]) {
  const plan = plans.find((p) => p.id === r.data.study?.batch);
  const scope = segment(r, plan);
  return scope === "window" ? plan!.id : scope;
}
export function Cohorts({
  rows,
  plans,
  scope,
  change,
  now,
  created,
}: {
  rows: RecordRow[];
  plans: WindowPlan[];
  scope: string;
  change: (v: string) => void;
  now: number;
  created: (plan: WindowPlan) => void;
}) {
  const [confirm, set] = useState(false),
    [pending, busy] = useState(false),
    [fail, error] = useState(false);
  const running = plans.find((p) => p.closes > now);
  const current = plans.find((p) => p.id === scope);
  const list = [
    ["open", "Public · shared from the start"],
    ...plans.map((p) => [p.id, "Group · " + date(p.opens)]),
    ["late", "Shared later"],
    ["archive6", "Study 06 · archive"],
    ["archive5", "Study 05 · archive"],
    ["archive4", "Study 04 · archive"],
    ["archive3", "Study 03 · archive"],
    ["archive2", "Study 02 · archive"],
    ["archive", "Study 01 · archive"],
    ["other", "Outside a group window"],
  ];
  async function begin() {
    busy(true);
    error(false);
    try {
      const res = await fetch("/api/playtest/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startWindow: true }),
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      const { plan } = await res.json();
      created(plan);
      set(false);
    } catch {
      error(true);
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <div className={s.groups}>
        <label>
          Study 07{" "}
          <select
            aria-label="Study group"
            data-study-group
            value={scope}
            onChange={(e) => {
              change(e.target.value);
              set(false);
            }}
          >
            {list.map(([value, title]) => (
              <option key={value} value={value}>
                {title} ({rows.filter((x) => groupOf(x, plans) === value).length})
              </option>
            ))}
          </select>
        </label>
        {!running && !confirm && (
          <button data-start-group onClick={() => set(true)}>
            New 14-day group
          </button>
        )}
        {running && running !== current && (
          <button onClick={() => change(running.id)}>Open active group</button>
        )}
      </div>
      {current && (
        <p className={s.note} data-window>
          {date(current.opens)} – {date(current.closes)} ·{" "}
          {now < current.closes
            ? "Collecting"
            : now < current.opens + 30 * 86400000
              ? "Closed"
              : "Records expiring"}{" "}
          · Use this group’s link. Only runs shared from the start count toward the analysis.
        </p>
      )}
      {scope === "late" && (
        <p className={s.note}>
          These runs began sharing after play started, or the first upload arrived late. They are excluded
          from the main analysis.
        </p>
      )}
      {scope === "other" && (
        <p className={s.note}>
          Unrecognised group links and starts outside collection dates are shown separately.
        </p>
      )}
      {confirm && !running && (
        <div className={s.newGroup}>
          <h3>Start a separate study group?</h3>
          <p>
            This starts a 14-day window now. The end date is fixed. Share its new link yourself. No
            invitations are sent. Public sessions stay separate. The primary question is whether 18 replies
            improve on 6. All four comparisons use adjusted intervals.
          </p>
          <p>
            Save the aggregate after the window closes and before the first records expire on day 30. Keep
            this model version fixed.
          </p>
          <button onClick={() => set(false)} disabled={pending}>
            Cancel
          </button>
          <button data-confirm-group disabled={pending} onClick={() => void begin()}>
            Start 14 days
          </button>
          {fail && <p role="alert">Could not start a group. Refresh and try again.</p>}
        </div>
      )}
    </>
  );
}
export function Evidence({ rows, plan, now }: { rows: RecordRow[]; plan?: WindowPlan; now: number }) {
  const report = inference(rows, plan?.closes);
  const { effects, checkpoints, finished, starts } = report;
  const { learning } = effects;
  const closed = !!plan && now >= plan.closes && now < plan.opens + 30 * 86400000;
  const expired = !!plan && now >= plan.opens + 30 * 86400000;
  const status = expired
    ? "Partial archive"
    : closed
      ? "Window closed"
      : plan
        ? "Interim results"
        : "Exploratory results";
  const allowed = learning.n >= 30 && closed;
  const download = () => {
    const payload = {
      study: "letters-7",
      asOf: new Date(now).toISOString(),
      opens: plan ? new Date(plan.opens).toISOString() : null,
      closes: plan ? new Date(plan.closes).toISOString() : null,
      status,
      unit: "one shared run",
      measure: "Brier loss",
      familyAlpha: 0.05,
      intervalLevel: 0.9875,
      primary: "learning",
      ...report,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
    );
    const el = document.createElement("a");
    el.href = url;
    el.download = "echo-letters-7-" + new Date(now).toISOString().slice(0, 10) + ".json";
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className={s.evidence} data-evidence>
      <div className={s.top}>
        <h3>Do extra replies help?</h3>
        <span>{status}</span>
      </div>
      <p>
        {finished} of {starts} shared starts completed all six new letters{plan ? " before close" : ""}.{" "}
        {report.matchingCount} also opted into matching.
      </p>
      {finished === 0 ? (
        <p>Waiting for the first complete run.</p>
      ) : (
        <>
          <div className={s.levels}>
            {checkpoints.map((x, i) => (
              <div key={i}>
                <span>After {(i + 1) * 6}</span>
                <b>{number(x!)}</b>
                <i
                  style={{ width: (100 * x!) / Math.max(0.000001, ...checkpoints.map((p) => p ?? 0)) + "%" }}
                />
              </div>
            ))}
          </div>
          <p>
            Mean Brier loss on the same six replies. Shorter bars mean less error. {learning.positive}{" "}
            improved, {learning.negative} worsened and {finished - learning.positive - learning.negative} tied
            within rounding.
          </p>
          {family.map((k) => {
            const f = effects[k];
            return (
              <div className={s.effect} key={k} data-contrast={k}>
                <div>
                  <b>{labels[k]}</b>
                  <small>
                    {f.n} runs · {allowed ? interpretation(f) : "Descriptive"}
                  </small>
                </div>
                <div>
                  {fmt(f.gain)}
                  <small>
                    {f.lo === null || f.n < 3 ? "Interval unavailable" : fmt(f.lo) + " to " + fmt(f.hi)}
                  </small>
                </div>
              </div>
            );
          })}
          <p>
            Positive values favour Echo after 18 replies. Each interval is 98.75% for four planned
            comparisons. A live estimate can change. Selective sharing, repeated runs and missing replies can
            bias these results.
          </p>
          <details>
            <summary>Controls, uncertainty and sample size</summary>
            <p>
              The first two rows compare each player’s average error on the six test replies. The next two use
              three rates per player, one for each request type, and swap predictions across all consenting
              players. Centring removes each player’s overall tendency to agree. The unit of uncertainty is a
              run, even for swaps.
            </p>
            <p>
              Paired t intervals for the first two rows. Approximate leave-one-player-out jackknife intervals
              for swaps. Bonferroni adjustment across four comparisons. A minimum of 30 complete runs is a
              display safeguard. Precision depends on the actual spread. Treat live and unregistered results
              as descriptive.
            </p>
            {report.diagnostics.map((x) => (
              <div key={x.key} className={s.row}>
                <span>{metricNames[x.key]} − Echo</span>
                <span>{fmt(x.gain)}</span>
              </div>
            ))}
            {report.reference && (
              <div className={s.row}>
                <span>Other players’ pooled rate − Echo, by cost</span>
                <span>{fmt(report.reference.gain)}</span>
              </div>
            )}
            <p>
              For the pooled comparison each player is left out of the reference. The other controls are
              descriptive. “Without networks” removes both network forecasts and rescales the remaining
              weights.
            </p>
            <p>
              Omitting each letter in turn gives a learning gain from {fmt(report.leaveOneLetterOut![0])} to{" "}
              {fmt(report.leaveOneLetterOut![1])}. Allowing every visible incomplete start any possible gain
              gives {fmt(report.bounds![0])} to {fmt(report.bounds![1])}. These ranges describe sensitivity,
              not confidence.
            </p>
            <p>
              Learning SD {number(learning.sd ?? NaN)}.{" "}
              {learning.planned && finished >= 5
                ? "For a new independent study, detecting a 0.010 learning gain with 90% power would take about " +
                  learning.planned +
                  " complete runs at this spread."
                : "More variation or more complete runs are needed to estimate a sample size."}{" "}
              The estimate uses a two-sided paired test at 1.25% and is sensitive to the observed SD.
            </p>
          </details>
          {finished >= 5 && (
            <button data-save-evidence onClick={download}>
              Save aggregate results
            </button>
          )}
        </>
      )}
    </section>
  );
}
