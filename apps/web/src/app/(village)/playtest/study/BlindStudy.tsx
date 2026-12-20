"use client";
import { useLive, OptIn, Sync } from "@/components/live/Sharing";
import { batchPattern } from "@/lib/live/protocol";
import { studyReading } from "@/lib/live/readings";

import { useEffect, useRef, useState } from "react";
import { answerStudy, startStudy, studyReport, studyScores, type StudySession } from "@/lib/first/blindStudy";
import { completed } from "@/lib/first/studyReports";
import type { Choice } from "@/lib/knowable/visit";
import { probes } from "@/lib/knowable/challenge";
import s from "../Study.module.css";

type Step = "welcome" | "play" | "stop" | "offer" | "preview" | "result" | "cleared";

function Results({ run }: { run: StudySession }) {
  const results = studyScores(run)!;
  const c = run.visit.challenge!;
  const { echo, early, frequency, context, neutral, network, noTrace } = results.losses;
  const changes = c.answers.map((pick, i) => (pick === 0 ? 1 : -1) * (c.late!.echo[i] - c.early.echo[i]));
  const biggest = changes.reduce((idx, v, i) => (Math.abs(v) > Math.abs(changes[idx]) ? i : idx), 0);
  const gap = early - echo;
  const chance = (p: number, pick: Choice) => ((pick === 0 ? p : 1 - p) * 100).toFixed(1) + "%";
  return (
    <>
      <h1 tabIndex={-1}>
        {Math.abs(gap) < 0.0005
          ? "A close call."
          : gap > 0
            ? "Twelve more replies helped."
            : "Six replies did better."}
      </h1>
      <p className={s.lead}>
        Echo got closer on {changes.filter((v) => v > 1e-9).length} of the last six letters.
      </p>
      <p>
        After 6, 12 and 18 replies, Echo predicted the same six new choices. It never learned from the answers to
        those six. Lower scores mean smaller errors.
      </p>
      <div className={s.checkpoint} data-checkpoints>
        {[
          [6, early],
          [12, results.losses.middle],
          [18, echo],
        ].map(([n, v]) => (
          <div key={n}>
            <span>After {n}</span>
            <b>{v.toFixed(4)}</b>
            <i style={{ width: (100 * v) / Math.max(0.001, early, echo, results.losses.middle) + "%" }} />
          </div>
        ))}
      </div>
      {Math.abs(changes[biggest]) > 0.0005 && (
        <div className={s.change}>
          <p className={s.small}>The biggest shift · Letter {19 + biggest}</p>
          <p className={s.lead}>“{probes[biggest][2][0]}”</p>
          <p>You chose “{probes[biggest][2][c.answers[biggest] + 1]}”</p>
          <p>
            Echo put the chance of that reply at {chance(c.early.echo[biggest], c.answers[biggest])} after six
            letters and {chance(c.late!.echo[biggest], c.answers[biggest])} after eighteen.
          </p>
        </div>
      )}
      <table data-study-result>
        <thead>
          <tr>
            <th>Forecast</th>
            <th>Mean Brier loss</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Echo after 6", early],
            ["Echo after 12", results.losses.middle],
            ["Echo after 18", echo],
            ["Final six training replies only", results.losses.tail],
            ["Echo without neural predictions", results.losses.noNetworks],
            ["Your overall reply frequency", frequency],
            ["Fixed rule by cost", context],
            ["Even odds", neutral],
            ["With online activity trace", network],
            ["Without online activity trace", noTrace],
          ].map(([name, value]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{Number(value).toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={s.small}>
        We squared the difference between the predicted probability of agreeing and your reply, then averaged over
        six letters. The frequency and network comparisons use the first 18 answers. One short round cannot tell
        how well Echo knows you.
      </p>
      <details>
        <summary>Compare the six forecasts</summary>
        <p>Each percentage shows the chance Echo assigned to the reply you chose.</p>
        {c.answers.map((a, i) => (
          <div className={s.probe} key={i}>
            <p>{probes[i][2][0]}</p>
            <strong>{probes[i][2][a + 1]}</strong>
            <div>
              After 6 · {chance(c.early.echo[i], a)} &nbsp; After 18 · {chance(c.late!.echo[i], a)}
            </div>
          </div>
        ))}
      </details>
    </>
  );
}

export default function BlindStudy() {
  const live = useLive("study");
  const [step, setStep] = useState<Step>("welcome");
  const [ready, hydrated] = useState(false);
  const [match, agreeMatch] = useState(false);
  const batch = useRef<string | undefined>(undefined);
  const entry = useRef<{ entry: "before"; match: boolean; batch?: string }>({ entry: "before", match: false });
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("group");
    if (id && batchPattern.test(id)) batch.current = id;
    hydrated(true);
  }, []);
  const [adult, age] = useState(false);
  const [first, eligibility] = useState(false);
  const [consent, agree] = useState(false);
  const [include, includeGains] = useState(false);
  const [allowed, allowExport] = useState(false);
  const [message, setMessage] = useState("");
  const [run, change] = useState<StudySession | null>(null);
  const main = useRef<HTMLElement>(null);
  const started = useRef(0);
  const invocation = useRef(0);
  const count = run?.count ?? 0;
  const complete = count === completed;
  const canStart = adult && first && consent;
  const report = step === "preview" && run ? JSON.stringify(studyReport(run, include), null, 2) : "";
  useEffect(() => {
    main.current?.scrollTo(0, 0);
    main.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [step, count]);
  useEffect(() => {
    if (!live.opted) agreeMatch(false);
  }, [live.opted]);
  function move(to: Step) {
    invocation.current++;
    allowExport(false);
    setMessage("");
    setStep(to);
  }
  function clear() {
    change(null);
    age(false);
    eligibility(false);
    agree(false);
    includeGains(false);
    move("cleared");
  }
  function start() {
    if (canStart && !run) {
      started.current = performance.now();
      const fresh = startStudy();
      entry.current = { entry: "before", match: match && live.opted, batch: batch.current };
      if (live.opted) live.start(studyReading(fresh, 0, entry.current));
      change(fresh);
      move("play");
    }
  }
  function choose(pick: Choice) {
    if (step !== "play" || !run) return;
    const next = answerStudy(run, count, pick);
    change(next);
    if (live.active) live.publish(studyReading(next, live.seconds(), entry.current));
    if (next.count === completed) move(live.active ? "result" : "offer");
  }
  function download() {
    if (!allowed || !report) return;
    const url = URL.createObjectURL(new Blob([report + "\n"], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "echo-village-study.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Check your downloads for echo-village-study.json. Return only the file you choose to share.");
  }
  async function copy() {
    if (!allowed || !report) return;
    const i = invocation.current;
    try {
      await navigator.clipboard.writeText(report);
      if (i === invocation.current)
        setMessage("Copied. You can now paste the report into a private message to your host.");
    } catch {
      if (i === invocation.current) setMessage("Select the report text above and copy it, or download the file.");
    }
  }
  const exit = (
    <button
      type="button"
      className={s.plain}
      data-study-clear
      onClick={() => {
        if (live.active) live.drop();
        clear();
      }}
    >
      Withdraw and clear
    </button>
  );
  const finish = complete ? (
    <button className={s.plain} data-study-finish onClick={() => move("result")}>
      See my results and close export
    </button>
  ) : null;
  const q = run?.current;
  return (
    <main ref={main} className={s.page} lang="en" data-study-view={step}>
      <div className={s.shell}>
        <header>
          <b>ECHO</b>
          <span>Village letters</span>
          {step === "play" ? (
            <button className={s.plain} data-study-stop onClick={() => move("stop")}>
              Stop
            </button>
          ) : (
            <span>Study 07</span>
          )}
        </header>
        <article className={step === "play" ? s.play : s.content}>
          {step === "welcome" && (
            <>
              <h1>Village letters</h1>
              <p className={s.lead}>The village has a few favours to ask. How will you reply?</p>
              <p>
                Read 24 short notes and choose a reply to each. Allow about five minutes. We’re testing whether
                earlier choices help predict later ones. You’ll see the scores at the end.
              </p>
              <p>
                Echo starts with a blank history. Play privately or share your results as you go. A group link
                identifies the invitation you used. No file is required.
              </p>
              <p className={s.small}>
                Use Stop to withdraw and delete a shared run. Closing this tab leaves any shared results in place.
              </p>
              <fieldset
                disabled={!ready}
                aria-label="Study participation"
                style={{ minWidth: 0, margin: 0, padding: 0, border: 0 }}
              >
                <div className={s.checks}>
                  <label>
                    <input
                      id="study-adult"
                      type="checkbox"
                      checked={adult}
                      onChange={(e) => age(e.target.checked)}
                    />
                    I’m at least 18.
                  </label>
                  <label>
                    <input
                      id="study-first"
                      type="checkbox"
                      checked={first}
                      onChange={(e) => eligibility(e.target.checked)}
                    />
                    I haven’t tried ECHO’s village notes or blind test before.
                  </label>
                  <label>
                    <input
                      id="study-consent"
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => agree(e.target.checked)}
                    />
                    I choose to take part in this study.
                  </label>
                </div>
                <OptIn live={live} />
                {live.opted && (
                  <div className={s.checks}>
                    <label>
                      <input
                        type="checkbox"
                        data-study-match
                        checked={match}
                        onChange={(e) => agreeMatch(e.target.checked)}
                      />
                      Also compare my forecasts with other players’.
                    </label>
                    <p className={s.small}>
                      Optional. After you finish, share three pairs of numbers with ECHO research for 30 days. Each
                      pair gives your acceptance rate and Echo’s average prediction for one type of request. A rate
                      of 0% or 100% reveals both replies in that pair. Other players never see your results.
                    </p>
                  </div>
                )}
                <div className={s.actions}>
                  <button data-study-start className={s.primary} disabled={!canStart} onClick={start}>
                    Open the first letter
                  </button>
                  <button className={s.plain} onClick={clear}>
                    Decline
                  </button>
                </div>
              </fieldset>
            </>
          )}
          {step === "play" && q && run && (
            <>
              <div className={s.counter}>Letter {String(count + 1).padStart(2, "0")} / 24</div>
              <div className={s.progress} aria-hidden>
                {Array.from({ length: completed }, (_, i) => (
                  <i key={i} data-past={i <= count} />
                ))}
              </div>
              <h1 className={s.prompt} key={count} tabIndex={-1}>
                {q.line}
              </h1>
              <div className={s.replies} key={"options-" + count}>
                {([run.first[count], 1 - run.first[count]] as Choice[]).map((pick, i) => (
                  <button key={pick} data-study-choice={i} onClick={() => choose(pick)}>
                    <span aria-hidden>{i === 0 ? "A" : "B"}</span>
                    {q.options[pick]}
                  </button>
                ))}
              </div>
            </>
          )}
          {step === "stop" && (
            <>
              <h1 tabIndex={-1}>Stop here?</h1>
              <p>
                You’ve answered {count} of 24 notes.{" "}
                {live.active
                  ? "End here to keep what you’ve shared, or withdraw to delete the run."
                  : "You can clear this session or preview a progress report."}
              </p>
              <div className={s.actions}>
                <button className={s.primary} onClick={() => move("play")}>
                  Keep playing
                </button>
                <button
                  onClick={() => {
                    if (live.active && run) {
                      live.publish({ ...studyReading(run, live.seconds(), entry.current), phase: "stopped" });
                      clear();
                    } else move("offer");
                  }}
                  data-study-early
                >
                  End here
                </button>
                {exit}
              </div>
            </>
          )}
          {step === "offer" && (
            <>
              <h1 tabIndex={-1}>{complete ? "Your results are ready." : "Your report"}</h1>
              {complete && (
                <>
                  <p>Nothing has been shared. You can see your results without sending anything.</p>
                  <button data-study-private className={s.primary} onClick={() => move("result")}>
                    See my results privately
                  </button>
                </>
              )}
              {complete && run && (
                <>
                  <OptIn live={live} />
                  <button
                    className={s.primary}
                    data-study-direct
                    disabled={!live.opted}
                    onClick={() => {
                      live.start(
                        studyReading(
                          run,
                          Math.min(604800, Math.round((performance.now() - started.current) / 1000)),
                          { entry: "end", match: false, batch: batch.current },
                        ),
                      );
                      move("result");
                    }}
                  >
                    Share and see results
                  </button>
                </>
              )}
              <h3 style={{ marginTop: 28 }}>Optional file</h3>
              <p>
                No report has been sent. The file contains a random run ID to spot duplicates, the study version
                and the number of notes you answered.
              </p>
              {complete && (
                <>
                  <div className={s.checks}>
                    <label>
                      <input
                        id="study-gains"
                        type="checkbox"
                        checked={include}
                        onChange={(e) => includeGains(e.target.checked)}
                      />
                      Include five rounded score differences.
                    </label>
                  </div>
                  <p className={s.small}>
                    Optional. These numbers compare forecasts on the same six letters. They can reveal patterns in
                    your answers. Individual replies and per-letter scores stay out of the file.
                  </p>
                  <p>You can review the file before opening your detailed results, or skip sharing altogether.</p>
                </>
              )}
              <div className={s.actions}>
                <button className={s.primary} data-study-review onClick={() => move("preview")}>
                  Preview report
                </button>
                {finish}
                {exit}
              </div>
            </>
          )}
          {step === "preview" && (
            <>
              <h1 tabIndex={-1}>Check your file</h1>
              <p>
                This is the entire report. If you share it, the person receiving it may know who sent it. Clearing
                this page cannot recall a copy.
              </p>
              <pre data-study-report>{report}</pre>
              {include && (
                <p className={s.small}>
                  Positive differences favour Echo after 18 replies. For trace, a positive value favours the
                  model using the online activity trace. Each value is rounded to 0.02.
                </p>
              )}
              <label>
                <input
                  id="study-export"
                  type="checkbox"
                  checked={allowed}
                  onChange={(e) => {
                    allowExport(e.target.checked);
                    setMessage("");
                  }}
                />
                I choose to export this report.
              </label>
              <div className={s.actions}>
                <button data-study-download className={s.primary} disabled={!allowed} onClick={download}>
                  Download file
                </button>
                <button disabled={!allowed} onClick={() => void copy()}>
                  Copy report
                </button>
              </div>
              <p className={s.small} role="status">
                {message || "Send it yourself through the channel you agreed with your host."}
              </p>
              <div className={s.actions}>
                <button className={s.plain} onClick={() => move("offer")}>
                  Edit report
                </button>
                {finish}
                {exit}
              </div>
            </>
          )}
          {step === "result" && run && (
            <>
              {live.status === "sending" && (
                <p role="status" className={s.small}>
                  Saving your final scores. Keep this tab open until it says “Shared with ECHO”.
                </p>
              )}
              {live.status === "failed" && (
                <p role="status" className={s.small}>
                  Your last scores have not synced. Keep this tab open to retry.
                </p>
              )}
              <Results run={run} />
              <div className={s.actions}>
                <button className={s.primary} data-study-clear onClick={clear}>
                  Finish and clear this tab
                </button>
              </div>
            </>
          )}
          {step === "cleared" && (
            <>
              <h1 tabIndex={-1}>Session cleared</h1>
              <p>
                This tab has cleared your replies. You can delete shared results from{" "}
                <a href="/playtest/privacy">your shared runs</a> in this browser. Copies you saved separately stay
                with you.
              </p>
              <a href="/echo/first">Play The Last Ferry</a>
            </>
          )}
        </article>
        <footer>
          {step === "welcome" ? (
            <a href="/playtest">Looking for the short ferry playtest?</a>
          ) : (
            <span>Voluntary · 18+</span>
          )}
          {live.status === "off" ? <span>Private by default</span> : <Sync live={live} />}
        </footer>
      </div>
    </main>
  );
}
