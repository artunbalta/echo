"use client";

import { useMemo, useRef, useState } from "react";
import { comparisons, emptyBatch, labels, limit, mergeReports, review } from "@/lib/first/studyReports";
import s from "../Study.module.css";
import r from "./Review.module.css";

function signed(x: number) {
  return (x >= 0.0005 ? "+" : x <= -0.0005 ? "−" : "") + Math.abs(x).toFixed(3);
}
function summaryFile(data: ReturnType<typeof review>) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "echo-village-review.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Invitation() {
  const [message, notice] = useState("");
  const prompt = useRef<HTMLParagraphElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt.current?.innerText ?? "");
      notice("Invitation copied. Add your contact and file policy before sending.");
    } catch {
      notice("Select the invitation above and copy it manually.");
    }
  }
  return (
    <details className={r.method}>
      <summary>Invite participants</summary>
      <p>
        Recruit adults who haven’t tried the village letters or the blind test. Before inviting anyone, explain who
        will see their file, how to request deletion and the date you’ll delete it. Use the same invitation for
        every participant.
      </p>
      <p className={r.quote} ref={prompt}>
        Would you try a short study about choices in a village? It takes about five minutes. You must be 18 or
        older and new to ECHO’s village letters and blind test. Play once, on your own, and choose the replies you
        would give. You can stop at any time. Live sharing is optional and off by default.
        <br />
        <br />
        https://echovirtualworld.com/playtest/study
      </p>
      <div className={s.actions}>
        <button onClick={() => void copy()}>Copy invitation</button>
        <a href="/playtest/study" target="_blank" rel="noopener noreferrer">
          Open participant page
        </a>
      </div>
      <p className={s.small} role="status">
        {message}
      </p>
    </details>
  );
}

function Protocol() {
  return (
    <details className={r.method}>
      <summary>Read the study plan</summary>
      <h3>Before recruitment</h3>
      <p>
        Record the build, dates, recruitment channel and fixed number of eligible first attempts before inspecting
        any files. Keep an independent count of starts, including withdrawals. Never replace missing reports with
        later participants. Use separate batches for each build or group. File summaries are exploratory and
        rounded. Version 1 files must stay separate.
      </p>
      <h3>Primary comparison</h3>
      <p>
        Does the forecast after 18 replies have lower mean Brier loss on six unseen notes than that player’s
        forecast after six replies? Both predictions are made before the six test replies. Subtract loss at 18 from
        loss at six. Average within each player first. Give each scored report equal weight.
      </p>
      <h3>Controls</h3>
      <p>
        Secondary comparisons use the same six replies. Frequency uses 18 replies, with one pseudocount per
        outcome. Even odds always assigns 0.50. The fixed cost rule assigns a chance of agreeing of 0.65 for a
        quick favour, 0.40 for time and 0.45 for sharing. These are design assumptions. The final contrast compares
        two predictions after 18 replies. Both see the same note history. One omits the online activity trace.
      </p>
      <p>
        Training uses three blocks of six followed by one test block. Each includes two notes per cost. Button
        positions vary within each block, with an equal split by cost. Follow-up wording uses the earlier reply. No
        preliminary scores, delegated answers, village history or adaptive ordering enter the task.
      </p>
      <h3>What can go wrong</h3>
      <p>
        Turned-in files are voluntary and editable. A run ID cannot detect someone playing more than once. Small
        groups, selective returns, familiar questions, differences in device access and related participants can
        all affect the result. A better score on these prompts cannot establish general knowledge of a person or a
        benefit over a population model.
      </p>
    </details>
  );
}

function Effects({ data }: { data: ReturnType<typeof review> }) {
  const primary = data.comparisons.early;
  if (!primary)
    return (
      <p className={r.empty}>
        Average gains appear after five participants return scored reports. This display threshold protects small
        groups only partially. It says nothing about statistical power.
      </p>
    );
  const axis = Math.max(0.02, ...comparisons.map((k) => Math.abs(data.comparisons[k]!.mean)));
  return (
    <>
      <div className={r.highlight}>
        <div>
          <span>Mean gain from 6 to 18</span>
          <strong data-review-primary>{signed(primary.mean)}</strong>
        </div>
        <p>
          Positive values favour Echo after 18 replies. For the last comparison they favour the prediction with the online activity trace. Each participant contributes one difference per comparison, rounded to 0.02.
        </p>
      </div>
      <div className={r.chart} aria-label="Paired differences in Brier loss">
        {comparisons.map((k) => {
          const { mean, sd, bounds, positive, negative, roundedZero } = data.comparisons[k]!;
          const left = mean < 0 ? 50 + (mean / axis) * 50 : 50;
          return (
            <details key={k}>
              <summary>
                <span>{labels[k]}</span>
                <i aria-hidden>
                  <b style={{ left: left + "%", width: (Math.abs(mean) / axis) * 50 + "%" }} />
                </i>
                <b>{signed(mean)}</b>
              </summary>
              <p>
                {positive} positive · {negative} negative · {roundedZero} rounded to zero. Between-player standard
                deviation {sd.toFixed(3)}.
              </p>
              <p>
                {bounds
                  ? "Across all attempts, sensitivity bounds run from " +
                    signed(bounds[0]) +
                    " to " +
                    signed(bounds[1]) +
                    "."
                  : "Enter the original number of attempts and resolve import issues to see sensitivity bounds."}
              </p>
            </details>
          );
        })}
      </div>
      <p className={s.small}>
        Expand a line to inspect counts. Bars share a zero at the midpoint and extend to ±{axis.toFixed(3)}.
        Rounding alone can shift a mean by up to 0.01. <strong>These are descriptive results.</strong>
      </p>
      {primary.bounds && (
        <p className={s.small} data-review-bounds>
          For the primary comparison, allowing every unscored attempt any gain from −1 to +1 and including rounding
          gives a range of {signed(primary.bounds[0])} to {signed(primary.bounds[1])}. This range describes
          sensitivity to missing data. It does not measure sampling uncertainty.
        </p>
      )}
    </>
  );
}

export default function StudyReview() {
  const [batch, setBatch] = useState(emptyBatch);
  const [attempts, setAttempts] = useState("");
  const [busy, loading] = useState(false);
  const [problem, notice] = useState("");
  const [paste, write] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const n = /^[1-9]\d*$/.test(attempts) ? Number(attempts) : null;
  const data = useMemo(() => review(batch, n), [batch, n]);
  const hasFiles = batch.byId.size + batch.invalid > 0;
  function reset() {
    generation.current++;
    setBatch(emptyBatch());
    setAttempts("");
    write("");
    notice("");
    loading(false);
    if (file.current) file.current.value = "";
  }
  function parse(text: string): unknown {
    try {
      return text.length <= 4096 ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  }
  function add(entries: unknown[]) {
    setBatch((b) => mergeReports(b, entries));
    notice("");
  }
  async function files(list: FileList | null) {
    if (!list?.length || busy) return;
    const selected = Array.from(list);
    if (file.current) file.current.value = "";
    if (selected.length > limit) {
      notice("Select up to 2,000 files at a time.");
      return;
    }
    const id = ++generation.current;
    loading(true);
    const inputs = [];
    for (const f of selected) {
      if (id !== generation.current) return;
      try {
        inputs.push(f.size <= 4096 ? parse(await f.text()) : null);
      } catch {
        inputs.push(null);
      }
    }
    if (id === generation.current) {
      add(inputs);
      loading(false);
    }
  }
  return (
    <main className={s.page} lang="en" data-study-reviewer>
      <div className={s.shell}>
        <header>
          <b>ECHO</b>
          <span>Village letters</span>
          <span>Study 04</span>
        </header>
        <div className={r.content}>
          <h1>Study review</h1>
          <p className={s.lead}>Did twelve more replies help Echo predict six new ones?</p>
          <p>
            Use only reports from consenting adults in the same group. Files stay in this tab. Refreshing or
            clearing the review removes them here. Neither action deletes the original files.
          </p>
          <Invitation />
          <Protocol />
          <section className={r.section}>
            <h2>Returned reports</h2>
            <p>
              Choose <strong>echo-village-study.json</strong> files or paste one report. The short ferry playtest
              uses a separate format.
            </p>
            <input
              hidden
              ref={file}
              type="file"
              multiple
              accept=".json,application/json"
              aria-label="Study files"
              onChange={(e) => void files(e.target.files)}
            />
            <div className={s.actions}>
              <button className={s.primary} onClick={() => file.current?.click()} disabled={busy}>
                {busy ? "Reading…" : "Add reports"}
              </button>
              <button
                className={s.plain}
                disabled={!hasFiles && !paste && !busy && !attempts}
                data-review-clear
                onClick={reset}
              >
                Clear review
              </button>
            </div>
            <details>
              <summary>Paste a report</summary>
              <textarea
                aria-label="Study report"
                disabled={busy}
                autoComplete="off"
                spellCheck={false}
                rows={6}
                value={paste}
                onChange={(e) => write(e.target.value)}
              />
              <button
                data-review-add
                disabled={!paste.trim() || busy}
                onClick={() => {
                  add([parse(paste)]);
                  write("");
                }}
              >
                Add this report
              </button>
            </details>
            <p role="status">{problem}</p>
            <label className={r.attempts}>
              Eligible first attempts
              <input
                type="text"
                placeholder="Total"
                inputMode="numeric"
                value={attempts}
                onChange={(e) => setAttempts(e.target.value.trim())}
                autoComplete="off"
              />
            </label>
            <p className={s.small}>
              Use your independent tally of all starts, including withdrawals. Leave blank if unknown.
            </p>
            {attempts && (!n || n < data.valid || n > limit) && (
              <p role="alert">Enter a whole number between {Math.max(data.valid, 1)} and 2,000.</p>
            )}
            {hasFiles && (
              <>
                <p className={r.status} data-review-status role="status">
                  {data.valid} accepted · {data.duplicates} duplicates · {data.conflicts} conflicting IDs ·{" "}
                  {data.invalid} invalid
                </p>
                {!!(data.invalid + data.conflicts) && (
                  <p role="alert">
                    Invalid reports and all copies of conflicting IDs are excluded. Clear this review and reload
                    the original verified files before using the results.
                  </p>
                )}
                <div className={r.figures}>
                  <div>
                    <b>{data.finished}</b>Completed
                  </div>
                  <div>
                    <b>{data.exits}</b>Early stops
                  </div>
                  <div>
                    <b>{data.scored}</b>Scores shared
                  </div>
                  <div>
                    <b>{data.noReport ?? "—"}</b>Missing reports
                  </div>
                </div>
                <h2>Matched forecasts</h2>
                <Effects data={data} />
                <div className={s.actions}>
                  <button
                    data-review-save
                    disabled={
                      busy || !data.valid || !!(data.invalid + data.conflicts) || (!!attempts && !data.attempts)
                    }
                    onClick={() => summaryFile(data)}
                  >
                    Download summary
                  </button>
                </div>
                <p className={s.small}>
                  The summary omits run IDs and individual scores. Keep small-group results private. Each identical
                  ID and report counts once.
                </p>
              </>
            )}
          </section>
        </div>
        <footer>
          <a href="/playtest/dashboard">Live dashboard</a>
          <a href="/playtest/study">Village study</a>
        </footer>
      </div>
    </main>
  );
}
