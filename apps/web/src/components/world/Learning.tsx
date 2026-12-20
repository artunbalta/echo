"use client";

/**
 * What it is learning while they play (C118), in the world: the corner, and the page behind the corner.
 *
 * The corner stands under the village's name, where the old echo's eight dots stood: how much less surprised it is by
 * this person than by people in general, and the guess it made a second ago, drawn once the second is over. It tells
 * nobody what to do, and it can be made quiet, down to the small drawing. Behind it is everything the live network may
 * show of itself, and what a person may say to it: stop, forget me, let it play (`lib/brain/play.ts`), and, where they
 * walk alone, walk beside me (`lib/brain/beside.ts`).
 *
 * WHAT IS DRAWN AND WHAT IS SAID of a report are `components/live`'s. This file knows which of the states it is in
 * (`lib/brain/client.ts`), because "nothing is kept" and "it has stopped" are claims about this browser and not about
 * a report, and it is the one that has to be right about them.
 *
 * STOPPING IS NOT FORGETTING, and the two buttons say so: after a stop what was learned is still here and it can go
 * on; forgetting erases the point and the record from this device at once, and is asked twice because there is no way
 * back. What was told to the server, if anything was, is the privacy page's to erase, and the question says that too.
 */
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import LiveGauge from "@/components/live/LiveGauge";
import LivePanel from "@/components/live/LivePanel";
import { sayIdle, type Idle } from "@/components/live/reading";
import s from "@/components/live/live.module.css";
import type { MeasureChain } from "@/game/world/measure";
import { brain, type BrainState } from "@/lib/brain/client";
import { onWriting, setWriting, writing } from "@/lib/brain/writing";
import { t, useLang } from "@/lib/i18n";
import { closePanel, openPanel, usePanel } from "@/lib/panels";
import { seat, type Seat } from "@/lib/ten/seat";
import { LEAST_TICKS } from "@/lib/which/link";

import Sitting from "@/components/ten/Sitting";
import KnowsYou from "./KnowsYou";
import { letItPlay, PlayButton, usePlayKey, useStanding } from "./LetItPlay";
import EchoPanel from "./Panel";

const noFocus = (e: React.MouseEvent) => e.preventDefault();

const never = () => false;
/** One thing about the brain, and again whenever it changes. On the server there is none. */
const useBrain = <T,>(read: () => T, still: T): T => useSyncExternalStore(brain.subscribe, read, () => still);
const useReport = () => useBrain(() => brain.report, null);
const usePaused = () => useBrain(() => brain.paused, false);
const useWaiting = () => useBrain(() => brain.waiting, false);
/** One of the ten sits here (C127): their echo has no part in it, and they are told how long they have played. */
const useSeat = (): Seat | null => useSyncExternalStore(() => () => {}, seat, () => null);

/** Why it is not learning now, or undefined while it is (or while their echo has the body and it waits). */
const idle = (state: BrainState, paused: boolean, begun: boolean, waiting: boolean): Idle | undefined =>
  state === "cannot" ? "cannot" : paused ? "stopped" : state === "off" || state === "asking" ? "off" : begun ? undefined : waiting ? "waiting" : "coming";

// The corner's words, or only its drawing: the person's choice, kept in this browser like the map's.
const QUIET_KEY = "echo.gauge.quiet";
let quiet: boolean | null = null;
const quieted = new Set<() => void>();
const isQuiet = (): boolean => {
  if (quiet === null) {
    try {
      quiet = localStorage.getItem(QUIET_KEY) === "1";
    } catch {
      quiet = false;
    }
  }
  return quiet;
};
const setQuiet = (on: boolean) => {
  quiet = on;
  try {
    if (on) localStorage.setItem(QUIET_KEY, "1");
    else localStorage.removeItem(QUIET_KEY);
  } catch {
    // for this page only
  }
  quieted.forEach((fn) => fn());
};
const useQuiet = () =>
  useSyncExternalStore(
    (fn) => {
      quieted.add(fn);
      return () => void quieted.delete(fn);
    },
    isQuiet,
    never,
  );

/** The corner, and the one thing to press beside it: nothing before the question has been answered, nor under the page it opens. */
export function LearningGauge({ coarse = false, keyed = true }: { coarse?: boolean; /** `O` is free on this page. */ keyed?: boolean }) {
  const lang = useLang();
  const report = useReport();
  const state = useStanding();
  const paused = usePaused();
  const waiting = useWaiting();
  const small = useQuiet();
  const sitting = useSeat();
  const line = usePlayKey(keyed && !sitting);
  const open = usePanel() !== null;
  if (open || (state === "asking" && !sitting)) return null;
  // one of the ten hears at once that nothing is written down before the question is answered
  if (state === "asking") return <Sitting seat={sitting!} report={null} lang={lang} />;
  const why = idle(state, paused, !!report?.ticks, waiting);
  return (
    <div data-learning={state} className="hud-in pointer-events-auto flex flex-wrap items-stretch gap-1.5">
      <LiveGauge dark report={report} lang={lang} quiet={small} playing={state === "echo"} said={why && sayIdle(why, lang)} onOpen={() => openPanel("live")} />
      {sitting ? <Sitting seat={sitting} report={report} lang={lang} /> : <PlayButton keycap={keyed && !coarse} quiet={small} />}
      {line ? (
        <p data-play-line role="status" className={`${s.said} hud-shadow hud-in`}>
          {line}
        </p>
      ) : null}
      {sitting || state !== "learning" ? null : <KnowsYou report={report} lang={lang} />}
    </div>
  );
}

/** Everything it may show of itself, and what may be said to it. */
export function LearningPanel({ chain, alone = true }: { chain: MeasureChain; /** Nobody else plays in this world: in a room there is no second one of anybody. */ alone?: boolean }) {
  const lang = useLang();
  const report = useReport();
  const state = useStanding();
  const paused = usePaused();
  const waiting = useWaiting();
  const small = useQuiet();
  const sitting = useSeat();
  const pen = useSyncExternalStore(onWriting, () => writing() === true, never);
  const beside = useBrain(() => (alone && !sitting && brain.canAccompany ? (brain.beside ? "there" : "may") : null), null);
  const open = usePanel() === "live";
  const [asked, setAsked] = useState(false);
  // The network's picture is made only while somebody looks at it.
  useEffect(() => {
    if (!open) return;
    brain.draw(true);
    return () => {
      brain.draw(false);
      setAsked(false);
    };
  }, [open]);
  if (!open) return null;

  const why = idle(state, paused, !!report?.ticks, waiting);
  const begin = () => {
    chain.accept();
    brain.again();
  };
  const walk = () => {
    brain.walkBeside(!brain.beside);
    closePanel("live");
  };
  // what there is of them to tell them by, in a test a friend takes: minutes of play that are still wanting
  const left = Math.ceil((LEAST_TICKS - (report?.ticks ?? 0)) / 600);
  const button = (name: string, words: string, press: () => void, main = false): ReactNode => (
    <button key={name} type="button" data-learning-do={name} data-main={main || undefined} onMouseDown={noFocus} onClick={press}>
      {words}
    </button>
  );
  const buttons: ReactNode[] = asked
    ? [
        <p key="ask" data-learning-sure>
          {t(lang, "live.forget.sure")}
        </p>,
        button("forget-yes", t(lang, "live.forget.yes"), () => void brain.forget().then(() => setAsked(false)), true),
        button("forget-no", t(lang, "live.forget.no"), () => setAsked(false)),
      ]
    : state === "cannot"
      ? []
      : why === "off"
        ? [button("begin", t(lang, "live.begin"), begin, true)]
        : [
            ...(paused
              ? [button("again", t(lang, "live.again"), () => brain.again(), true)]
              : [...(sitting ? [] : [button("play", t(lang, state === "echo" ? "play.back" : "play.let"), () => letItPlay(lang), true)]), ...(beside ? [button("beside", t(lang, beside === "there" ? "beside.back" : "beside.let"), walk)] : []), button("stop", t(lang, "live.stop"), () => brain.pause(true))]),
            button("forget", t(lang, "live.forget"), () => setAsked(true)),
          ];

  return (
    <EchoPanel tab="live" label={t(lang, "hub.live")} wide attrs={{ "data-learning-panel": state }}>
      <div className="min-h-0 overflow-y-auto overscroll-contain">
        <LivePanel dark report={report} cast={brain.cast} networks={brain.networks} lang={lang} said={why && sayIdle(why, lang)} />
      </div>
      {/* Outside what scrolls, so that what may be said to it is never below the fold. */}
      <div className={s.live} data-dark>
        <div className={`${s.foot} ${s.under}`}>
          {!brain.keeps && !why ? <p data-learning-unkept>{t(lang, "live.unkept")}</p> : null}
          {buttons}
          <div className={s.plain}>
            {/* Somebody who knows them is shown two echoes (/which), and the record this browser keeps is drawn for whoever
                walked it, theirs to save. Each in a tab of its own: the world stays. */}
            {!asked && !sitting && brain.keeps && why !== "off" && why !== "cannot" ? (
              <>
                {left > 0 ? (
                  <button type="button" data-plain data-learning-do="which" disabled>
                    {t(lang, "live.which.left", { n: left })}
                  </button>
                ) : (
                  <a data-plain data-learning-do="which" href="/which" target="_blank" rel="noreferrer">
                    {t(lang, "live.which")}
                  </a>
                )}
                <a data-plain data-learning-do="record" href="/walk" target="_blank" rel="noreferrer">
                  {t(lang, "live.record")}
                </a>
              </>
            ) : null}
            {/* How they write is a yes of its own (C129), given under the first line they type, or here; and taken back here. */}
            {!asked && brain.keeps && why !== "off" && why !== "cannot" ? (
              <button type="button" data-plain data-learning-do="pen" aria-pressed={pen} onMouseDown={noFocus} onClick={() => setWriting(!pen)}>
                {t(lang, pen ? "live.pen.stop" : "live.pen")}
              </button>
            ) : null}
            <button type="button" data-plain data-learning-do="quiet" aria-pressed={small} onMouseDown={noFocus} onClick={() => setQuiet(!small)}>
              {t(lang, small ? "live.loud" : "live.quiet")}
            </button>
          </div>
        </div>
      </div>
    </EchoPanel>
  );
}
