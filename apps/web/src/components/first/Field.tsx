"use client";
import { useLive, OptIn, Sync } from "@/components/live/Sharing";
import { ferryReading } from "@/lib/live/readings";
import { blank, type Reading } from "@/lib/live/protocol";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import First from "./First";
import { pairedScore, type Voyage } from "@/lib/first/voyage";
import {
  atReveal,
  blankFeedback,
  newReportId,
  obstacles,
  report,
  selectObstacle,
  type Feedback,
  type FieldResult,
  type Obstacle,
  type Reach,
} from "@/lib/first/field";
import s from "./Field.module.css";

type View = "welcome" | "play" | "questions" | "preview" | "cleared" | "expired";
const empty = (): Reach => ({ self: false, friend: false, meet: false });

function Check({
  checked,
  onChange,
  children,
  id,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
  id: string;
}) {
  return (
    <label className={s.check}>
      <input type="checkbox" id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}
function Dialog({ children, close }: { children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className={s.dialog}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="field-title"
    >
      {children}
    </dialog>
  );
}

function Survey({ value, change }: { value: Feedback; change: (v: Feedback) => void }) {
  const { assisted, comprehension, clarity, friction } = value;
  return (
    <>
      <fieldset>
        <legend>Did anyone help you play?</legend>
        <div className={s.row}>
          {([false, true] as const).map((answer) => (
            <button
              key={Number(answer)}
              type="button"
              data-help={String(answer)}
              aria-pressed={assisted === answer}
              onClick={() => change({ ...value, assisted: assisted === answer ? null : answer })}
            >
              {answer ? "Yes" : "No"}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>When did ECHO make each prediction?</legend>
        <div className={s.row}>
          {(["before", "after", "unsure"] as const).map((answer) => (
            <button
              key={answer}
              type="button"
              data-understanding={answer}
              aria-pressed={comprehension === answer}
              onClick={() => change({ ...value, comprehension: comprehension === answer ? null : answer })}
            >
              {{ before: "Before my choice", after: "After my choice", unsure: "Not sure" }[answer]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>How clear was it what to do?</legend>
        <div className={s.scale}>
          <div className={s.row}>
            {([1, 2, 3, 4, 5] as const).map((answer) => (
              <button
                key={answer}
                type="button"
                data-clarity={answer}
                aria-pressed={clarity === answer}
                onClick={() => change({ ...value, clarity: clarity === answer ? null : answer })}
              >
                {answer}
              </button>
            ))}
          </div>
          <div className={s.ticks}>
            <span>Very unclear</span>
            <span>Very clear</span>
          </div>
        </div>
      </fieldset>
      <fieldset>
        <legend>What got in your way?</legend>
        <div className={s.list}>
          {(Object.keys(obstacles) as Obstacle[]).map((key) => (
            <Check
              id={"field-" + key}
              key={key}
              checked={friction.includes(key)}
              onChange={() => change({ ...value, friction: selectObstacle(friction, key) })}
            >
              {obstacles[key]}
            </Check>
          ))}
        </div>
      </fieldset>
    </>
  );
}

function Export({ text, back, clear }: { text: string; back: () => void; clear: () => void }) {
  const [allowed, setAllowed] = useState(false);
  const [copied, setCopied] = useState<"yes" | "manual" | "download" | null>(null);
  const copy = async () => {
    if (!allowed) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      setCopied("manual");
    }
  };
  const download = () => {
    if (!allowed) return;
    const url = URL.createObjectURL(new Blob([text + "\n"], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "echo-playtest.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    setCopied("download");
  };
  return (
    <>
      <h1 tabIndex={-1}>Your report</h1>
      <p>This is everything in the file. The random ID helps spot duplicate reports. Nothing has been sent.</p>
      <pre className={s.json} data-field-report>
        {text}
      </pre>
      <p className={s.fine}>
        Return the file or copied text to the person who invited you. They may know who sent it from your message.
        Clearing this page won’t recall a shared copy.
      </p>
      <Check
        id="field-export"
        checked={allowed}
        onChange={(v) => {
          setAllowed(v);
          setCopied(null);
        }}
      >
        I choose to export this report.
      </Check>
      <div className={s.row}>
        <button type="button" disabled={!allowed} className={s.primary} data-field-download onClick={download}>
          Download JSON
        </button>
        <button type="button" disabled={!allowed} data-field-copy onClick={() => void copy()}>
          Copy report
        </button>
      </div>
      {copied && (
        <p role="status">
          {copied === "manual"
            ? "Select the text below and copy it."
            : copied === "download"
              ? "Check your downloads for echo-playtest.json."
              : "Copied. Paste it into a message to your host."}
        </p>
      )}
      {copied === "manual" && (
        <textarea
          className={s.json}
          aria-label="Report text"
          readOnly
          value={text}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      <div className={s.row}>
        <button className={s.link} type="button" onClick={back}>
          Edit feedback
        </button>
        <button className={s.link} type="button" data-field-clear onClick={clear}>
          {copied ? "Finish and clear" : "Withdraw and clear"}
        </button>
      </div>
    </>
  );
}

export default function Field() {
  const live = useLive("ferry");
  const snapshot = useRef<Reading>(blank("ferry"));
  const [view, setView] = useState<View>("welcome");
  const [modal, setModal] = useState<"invite" | "stop" | null>(null);
  const [adult, setAdult] = useState(false),
    [opted, setOpted] = useState(false);
  const run = useRef<{ id: string; started: number; reach: Reach; result: FieldResult | null } | null>(null);
  const [answers, setAnswers] = useState<Feedback>(blankFeedback);
  const [include, setInclude] = useState(false);
  const main = useRef<HTMLElement>(null);
  const clear = useCallback((next: View = "cleared") => {
    run.current = null;
    snapshot.current = blank("ferry");
    setAdult(false);
    setOpted(false);
    setAnswers(blankFeedback());
    setInclude(false);
    setModal(null);
    setView(next);
  }, []);
  useEffect(() => {
    if (view !== "welcome" && view !== "play") {
      main.current?.scrollTo(0, 0);
      main.current?.querySelector("h1")?.focus({ preventScroll: true });
    }
  }, [view]);
  const begin = () => {
    if (!adult || !opted || run.current) return;
    run.current = { started: performance.now(), id: newReportId(), reach: empty(), result: null };
    if (live.opted) live.start();
    setView("play");
  };
  function capture(v?: Voyage, stopped = false) {
    const r = run.current;
    if (!r) return;
    const seconds = r.result?.seconds ?? Math.max(1, Math.round((performance.now() - r.started) / 1000));
    snapshot.current = {
      ...(v ? ferryReading(v, "ferry", seconds) : snapshot.current),
      seconds,
      ...(stopped ? { phase: "stopped" as const } : {}),
      invited: r.reach.friend,
      reflected: r.reach.meet,
      predictedSelf: r.reach.self,
    };
    live.publish(snapshot.current);
  }
  function sendFeedback() {
    const data: Reading = {
      ...snapshot.current,
      assisted: answers.assisted ?? undefined,
      comprehension: answers.comprehension ?? undefined,
      clarity: answers.clarity ?? undefined,
      friction: answers.friction,
    };
    if (live.active) live.publish(data);
    else if (live.opted) live.start(data);
    else return;
    clear();
  }
  const hooks = useMemo(
    () => ({
      lang: "en" as const,
      onChoice: (v: Voyage) => capture(v),
      onReveal: (v: Voyage) => {
        const current = run.current;
        if (!current || current.result || !v.opened) return;
        current.result = atReveal(current.started, performance.now(), pairedScore(v));
        if (!current.result) clear("expired");
        else capture(v);
      },
      onExit: () => {
        if (run.current?.result) setView("questions");
        else setModal("stop");
      },
      onInvite: () => {
        if (run.current) {
          run.current.reach.friend = true;
          capture();
        }
        setModal("invite");
      },
      onMeet: () => {
        if (run.current) {
          run.current.reach.meet = true;
          capture();
        }
      },
    }),
    [clear],
  );

  if (view === "play")
    return (
      <div
        lang="en"
        onClickCapture={(e) => {
          if (run.current && e.target instanceof Element && e.target.closest("[data-self]"))
            run.current.reach.self = true;
        }}
      >
        <First field={{ ...hooks, sharing: live.active ? <Sync live={live} /> : undefined }} />
        {modal && (
          <Dialog close={() => setModal(null)}>
            {modal === "invite" ? (
              <>
                <h2 id="field-title">Invites are off in this test.</h2>
                <p>Your round stays on this screen. You can start a separate game with a friend afterwards.</p>
              </>
            ) : (
              <>
                <h2 id="field-title">Stop playing?</h2>
                <p>You can leave feedback even if you didn’t reach the end.</p>
              </>
            )}
            <div className={s.row}>
              <button type="button" className={s.primary} onClick={() => setModal(null)}>
                Keep playing
              </button>
              {modal === "stop" && (
                <button
                  type="button"
                  data-field-early
                  onClick={() => {
                    setModal(null);
                    capture(undefined, true);
                    setView("questions");
                  }}
                >
                  Give feedback
                </button>
              )}
              <button
                className={s.link}
                type="button"
                data-field-clear
                onClick={() => {
                  if (live.active) live.drop();
                  clear();
                }}
              >
                Withdraw and clear
              </button>
            </div>
          </Dialog>
        )}
      </div>
    );
  const current = run.current;
  return (
    <main lang="en" ref={main} className={s.page} data-field-view={view}>
      <div className={s.body}>
        {view === "welcome" ? (
          <>
            <div className={s.brand}>
              <b>ECHO</b>
              <span>Playtest · 3 minutes</span>
            </div>
            <h1>The Last Ferry</h1>
            <p className={s.lead}>
              Four choices on the way to the pier. Tell us what felt clear and where you got stuck.
            </p>
            <p>
              Play at your own pace. We measure the time from starting the story to opening your letters and note
              which controls you use.
            </p>
            <p>Feedback is optional. Play privately or share results as you go. No file is required.</p>
            <p className={s.fine}>
              Use End playtest to withdraw. Closing this tab leaves any shared results in place.
            </p>
            <div className={s.checks}>
              <Check id="field-adult" checked={adult} onChange={setAdult}>
                I’m 18 or older.
              </Check>
              <Check id="field-consent" checked={opted} onChange={setOpted}>
                I agree to take part in this playtest.
              </Check>
            </div>
            <OptIn live={live} />
            <div className={s.row}>
              <button
                type="button"
                data-field-start
                className={s.primary}
                disabled={!adult || !opted}
                onClick={begin}
              >
                Start playtest
              </button>
              <button type="button" className={s.link} onClick={() => clear()}>
                Decline
              </button>
            </div>
            <footer className={s.footer}>
              <a href="/playtest/pair">Playing with a friend?</a>
              <a href="/playtest/study">Village study</a>
            </footer>
          </>
        ) : view === "questions" && current ? (
          <>
            <h1 tabIndex={-1}>How did it go?</h1>
            <p>All questions are optional. Choose again to clear an answer.</p>
            <Survey value={answers} change={setAnswers} />
            {!live.active && <OptIn live={live} />}
            {(live.active || live.opted) && (
              <div className={s.row}>
                <button data-field-send className={s.primary} onClick={sendFeedback}>
                  Send results and feedback
                </button>
                {live.active && (
                  <button className={s.link} onClick={() => clear()}>
                    Finish without feedback
                  </button>
                )}
              </div>
            )}
            {!live.active && current.result?.score && (
              <div className={s.optional}>
                <Check id="field-score" checked={include} onChange={setInclude}>
                  Include a rounded prediction comparison.
                </Check>
                <p className={s.fine}>
                  One number compares ECHO with a baseline across three predictions. Positive means less error. The
                  score can reveal that you always chose the same kind of action.
                </p>
              </div>
            )}
            <div className={s.row}>
              {!live.active && (
                <button type="button" data-field-review className={s.primary} onClick={() => setView("preview")}>
                  Review report
                </button>
              )}
              <button type="button" data-field-clear className={s.link} onClick={() => clear()}>
                Withdraw and clear
              </button>
            </div>
          </>
        ) : view === "preview" && current ? (
          <Export
            text={JSON.stringify(report(current.id, current.result, current.reach, answers, include), null, 2)}
            back={() => setView("questions")}
            clear={() => clear()}
          />
        ) : (
          <>
            <h1 tabIndex={-1}>{view === "expired" ? "Session expired" : "Session cleared"}</h1>
            <p>This tab’s answers have been cleared. Any copies you made are yours to manage.</p>
            <a className={s.link} href="/echo/first">
              Play The Last Ferry outside the test
            </a>
          </>
        )}
        <Sync live={live} />
      </div>
    </main>
  );
}
