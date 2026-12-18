"use client";

import { useEffect, useRef, useState } from "react";
import First from "@/components/first/First";
import s from "../Study.module.css";

// One attempt per pair. Track milestones only, without retaining the Voyage,
// either person's answers, their scores or the regular story's saved state.
export default function PairTest() {
  const [phase, set] = useState<"ready" | "play" | "feedback" | "done">("ready");
  const [player, consentPlayer] = useState(false);
  const [friend, consentFriend] = useState(false);
  const [permission, allow] = useState(false);
  const clock = useRef(0);
  const [handback, recordHandback] = useState<number>();
  const [comparison, recordComparison] = useState<number>();
  const [friction, rate] = useState("Skipped");
  const [sharing, share] = useState("");
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (phase === "play") return;
    root.current?.scrollTo(0, 0);
    root.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [phase]);
  const seconds = () => Math.max(1, Math.round((performance.now() - clock.current) / 1000));
  function clear() {
    recordHandback(undefined);
    recordComparison(undefined);
    rate("Skipped");
    clock.current = 0;
    consentPlayer(false);
    consentFriend(false);
    allow(false);
    share("");
    set("done");
  }
  if (phase === "play")
    return (
      <First
        field={{
          pair: true,
          onInvite: () => recordHandback(seconds()),
          onReveal: () => recordComparison(seconds()),
          onExit: () => set("feedback"),
          onMeet: () => {},
        }}
      />
    );
  const report = [
    "ECHO · Pair playtest 1",
    "Phone returned with guesses: " + (handback ? handback + " s" : "No"),
    "Comparison opened: " + (comparison ? comparison + " s" : "No"),
    "Hardest part: " + friction,
  ].join("\n");
  return (
    <main lang="en" ref={root} className={s.page} data-pair={phase}>
      <div className={s.shell}>
        <header>
          <b>ECHO</b>
          <span>Friends · Playtest</span>
        </header>
        <div className={s.content}>
          {phase === "ready" ? (
            <>
              <h1 tabIndex={-1}>Who knows you better?</h1>
              <p className={s.lead}>One phone. One player. One friend.</p>
              <p>
                The friend goes first and predicts three choices. The player looks away, takes the phone back and
                plays the story alone. Then look at both sets of guesses and the player’s choices together.
              </p>
              <p className={s.small}>
                This voluntary test times the handoff and the comparison. No answers or scores go into the
                feedback. Nothing is submitted automatically. Either person can stop and clear the session by
                closing this tab.
              </p>
              <div className={s.checks}>
                <label>
                  <input
                    id="pair-player"
                    type="checkbox"
                    checked={player}
                    onChange={(e) => consentPlayer(e.target.checked)}
                  />
                  I’m the player, 18 or older, and I agree to take part.
                </label>
                <label>
                  <input
                    id="pair-friend"
                    type="checkbox"
                    checked={friend}
                    onChange={(e) => consentFriend(e.target.checked)}
                  />
                  I’m the friend, 18 or older, and I agree to take part.
                </label>
              </div>
              <div className={s.actions}>
                <button
                  className={s.primary}
                  data-pair-start
                  disabled={!player || !friend}
                  onClick={() => {
                    clock.current = performance.now();
                    set("play");
                  }}
                >
                  Start together
                </button>
                <button className={s.plain} onClick={clear}>
                  Decline
                </button>
              </div>
            </>
          ) : phase === "feedback" ? (
            <>
              <h1 tabIndex={-1}>How did it go?</h1>
              <p>
                The game has been cleared. If you both want to give feedback, pick the hardest part together. Times
                are from the start, including breaks.
              </p>
              <div className={s.actions} role="group" aria-label="Hardest part">
                {["Guessing", "Passing the phone", "Playing", "Comparing", "None"].map((option) => (
                  <button
                    key={option}
                    aria-pressed={friction === option}
                    className={friction === option ? s.primary : undefined}
                    onClick={() => {
                      rate(friction === option ? "Skipped" : option);
                      allow(false);
                      share("");
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <p style={{ whiteSpace: "pre-line", borderBlock: "1px solid", paddingBlock: 18 }} data-pair-report>
                {report}
              </p>
              <p className={s.small}>
                Return this note to the person who invited you if you wish. They may know you from your message.
              </p>
              <label>
                <input
                  type="checkbox"
                  id="pair-share"
                  checked={permission}
                  onChange={(e) => allow(e.target.checked)}
                />
                We both agree to copy this note.
              </label>
              <div className={s.actions}>
                <button
                  data-pair-copy
                  disabled={!permission}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(report);
                      share("Copied.");
                    } catch {
                      share("Select the text above to copy it.");
                    }
                  }}
                >
                  Copy feedback
                </button>
                <button data-pair-clear className={s.primary} onClick={clear}>
                  Clear and leave
                </button>
              </div>
              <p role="status">{sharing}</p>
            </>
          ) : (
            <>
              <h1 tabIndex={-1}>Session cleared.</h1>
              <p>You can close this tab. Any copy you made stays on your clipboard.</p>
            </>
          )}
        </div>
        <footer>
          <span>The Last Ferry</span>
          <span>Two people</span>
        </footer>
      </div>
    </main>
  );
}
