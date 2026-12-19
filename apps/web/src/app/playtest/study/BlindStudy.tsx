"use client";
import { useLive, OptIn, Sync } from "@/components/live/Sharing";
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
  const chance = (p: number, pick: Choice) => ((pick === 0 ? p : 1 - p) * 100).toFixed(1) + "%";
  return (
    <>
      <h1 tabIndex={-1}>After six or eighteen?</h1>
      <p>
        Both versions of Echo predicted your last six replies before you read those letters. The lower the score,
        the closer the predictions came to your choices.
      </p>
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
            ["Echo after 18", echo],
            ["Your overall reply frequency", frequency],
            ["Fixed rule by cost", context],
            ["Even odds", neutral],
            ["Network with recent history", network],
            ["Network without recent history", noTrace],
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
      if (live.opted) live.start();
      change(startStudy());
      move("play");
    }
  }
  function choose(pick: Choice) {
    if (step !== "play" || !run) return;
    const next = answerStudy(run, count, pick);
    change(next);
    if (live.active) live.publish(studyReading(next, live.seconds()));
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
            <span>Study 01</span>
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
                This study starts with a blank history. Play privately or share results as you go. Your replies
                stay on this device. No file is required.
              </p>
              <p className={s.small}>
                Use Stop to withdraw and delete a shared run. Closing this tab leaves any shared results in place.
              </p>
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
              <div className={s.actions}>
                <button data-study-start className={s.primary} disabled={!canStart} onClick={start}>
                  Open the first letter
                </button>
                <button className={s.plain} onClick={clear}>
                  Decline
                </button>
              </div>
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
                      live.publish({ ...studyReading(run, live.seconds()), phase: "stopped" });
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
              <h1 tabIndex={-1}>Your report</h1>
              {complete && run && (
                <>
                  <OptIn live={live} />
                  <button
                    className={s.primary}
                    data-study-direct
                    disabled={!live.opted}
                    onClick={() => {
                      live.start(studyReading(run, Math.round((performance.now() - started.current) / 1000)));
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
                  network that saw recent history. Each value is rounded to 0.02.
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
                No study record remains on this page. Any downloaded files, shared copies or clipboard history are
                yours to manage.
              </p>
              <a href="/first">Play The Last Ferry</a>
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
