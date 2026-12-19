"use client";

import { useLive, OptIn, Sync } from "@/components/live/Sharing";
import { villageReading } from "@/lib/live/readings";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useCrossing } from "@/components/first/Crossing";
import { useLang } from "@/lib/lang";
import { closePanel, openPanel } from "@/lib/panels";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import type { MomentsLayer } from "@/game/world/momentsLayer";
import type { PlayerLayer } from "@/game/world/playerLayer";
import type { VillagersLayer } from "@/game/world/villagersLayer";
import {
  decideVisit,
  forecastNote,
  nextNote,
  scoredNotes,
  visitResults,
  voyageExamples,
  type Choice,
  type Cost,
  type Visit,
} from "@/lib/knowable/visit";

import { scenes, story, storyLength } from "./villageStories";
import NetworkView from "./NetworkView";
import LearningCurve, { LiveLoss } from "./LearningCurve";
import BlindTest from "./BlindTest";
import { actionName, domains, validKinds } from "@/lib/knowable/words";
import { nameText } from "@/lib/i18n";
import { useVillageMemory } from "./useVillageMemory";
import { Skills, NoteBar } from "./Readiness";
import { readiness } from "@/lib/knowable/readiness";
import { clearContext, counts, emptyAreas, responseBand } from "@/lib/knowable/villageContext";
import { contextScore } from "@/lib/knowable/villageNet";
import { historyOf } from "@/lib/knowable/habits";

export function useVisitEcho(active: boolean, world: RefObject<PlanetWorld | null>, paused: boolean) {
  const memory = useVillageMemory(active, world, paused);
  const live = useLive("village");
  const { active: sharing, publish } = live;
  useEffect(() => {
    if (!active || !sharing) return;
    const next = villageReading(memory.state, live.seconds());
    if (JSON.stringify(live.latest()?.log) !== JSON.stringify(next.log)) publish(next);
  }, [memory.state, active, sharing, publish]);
  const { state, set } = memory;
  const { round } = useCrossing();
  const available = voyageExamples(round?.choices ?? []);
  useEffect(() => {
    if (!round) set((s) => (s.initial.length ? { ...s, initial: [] } : s));
  }, [round, set]);
  useEffect(() => () => closePanel("visit"), []);
  const openLoss = useRef(false);
  const openSkills = useRef(false);
  return { ...memory, live, available, openLoss, openSkills, result: visitResults(state) };
}
type Session = ReturnType<typeof useVisitEcho>;

export function VisitButton({ session }: { session: Session }) {
  const tr = useLang() === "tr";
  const { calls, correct } = session.result;
  const label = session.enabled
    ? tr
      ? "Açık"
      : "On"
    : session.state.log.length
      ? tr
        ? "Aç"
        : "View"
      : tr
        ? "Dene"
        : "Try it";
  return (
    <button
      data-visit-echo
      className="pointer-events-auto inline-flex min-h-10 items-center gap-2 max-[390px]:gap-1 bg-black px-3 text-[13px] text-white hover:bg-neutral-800"
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => openPanel("visit")}
    >
      {tr ? "Yankın" : "Your Echo"}{" "}
      <span className="tabular-nums text-white/75">{calls ? correct + "/" + calls : label}</span>
    </button>
  );
}

type Person = { id: string; name: string };
function sender(world: PlanetWorld, index: number): Person {
  const ctx = world.context(),
    residents = ctx.layer<VillagersLayer>("villagers");
  const plans = residents?.plans() ?? [];
  const rank = Math.floor(index / 2);
  const id = plans[rank % Math.max(1, plans.length)]?.person;
  const person = ctx.region.village?.settlement.people.find((p) => p.id === id);
  return {
    id: id ?? "note" + rank,
    name: person ? person.given + " " + person.family : (ctx.region.village?.settlement.name ?? "Echo"),
  };
}

export function VisitLetters({ session, world }: { session: Session; world: PlanetWorld }) {
  const tr = useLang() === "tr";
  const ref = useRef<HTMLDialogElement>(null);
  const { state, set, available, result } = session;
  const [view, change] = useState<"notes" | "loss" | "test">(session.openLoss.current ? "loss" : "notes");
  const count =
    state.log.filter((x) => x.forecast.trial).length + (state.actions ?? []).filter((x) => x.trial).length;
  useEffect(() => {
    session.openLoss.current = false;
  }, [session.openLoss]);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [view]);
  const [inbox, setInbox] = useState(false);
  const [person, setPerson] = useState(() => sender(world, (state.offset ?? 0) + state.log.length));
  useEffect(() => {
    const dialog = ref.current!;
    const player = world.context().layer<PlayerLayer>("player");
    const moments = world.context().layer<MomentsLayer>("moments");
    const quiet = (event: KeyboardEvent) => event.stopPropagation();
    window.addEventListener("keydown", quiet, true);
    moments?.pauseForPortrait(true);
    player?.setInputEnabled(false);
    dialog.showModal();
    return () => {
      window.removeEventListener("keydown", quiet, true);
      dialog.close();
      moments?.pauseForPortrait(false);
      player?.setInputEnabled(true);
    };
  }, [world]);
  const progress = (state.offset ?? 0) + state.log.length;
  const next = () => {
    const continuing = state.log.length % 2 ? state.log.at(-1)?.speaker : null;
    const resident = world.region.village?.settlement.people.find((p) => p.id === continuing);
    setPerson(
      resident
        ? { id: resident.id, name: resident.given + " " + resident.family }
        : sender(world, (state.offset ?? 0) + state.log.length),
    );
    setInbox(true);
  };
  return (
    <dialog
      ref={ref}
      onCancel={() => closePanel("visit")}
      aria-labelledby="visit-title"
      data-visit-panel
      className="m-auto max-h-[90dvh] w-[min(460px,94vw)] overflow-y-auto overscroll-contain bg-white p-5 text-left text-black backdrop:bg-black/50 sm:p-7"
    >
      <header className="flex items-center justify-between pb-1">
        <h2 id="visit-title" className="font-serif text-3xl">
          {tr ? "Yankın" : "Your Echo"}
        </h2>
        <button
          className="min-h-10 px-1 text-sm underline underline-offset-4 focus-visible:outline-black"
          onClick={() => closePanel("visit")}
        >
          {tr ? "Kapat" : "Close"}
        </button>
      </header>
      <nav
        aria-label={tr ? "Yankın" : "Your Echo"}
        className="mb-4 flex justify-between gap-1 border-b border-black/25 text-[13px]"
      >
        {(["notes", "loss", "test"] as const).map((key, i) => (
          <button
            key={key}
            type="button"
            data-echo-tab={key}
            aria-pressed={view === key}
            className={
              "min-h-11 border-b-2 " +
              (view === key ? "border-black" : "border-transparent text-neutral-600 hover:text-black")
            }
            onClick={() => change(key)}
          >
            {(tr ? ["Köy", "Kayıp eğrisi", "Kör test"] : ["Village", "Loss curve", "Blind test"])[i]}
            {key === "loss" && count > 0 ? " · " + count : ""}
          </button>
        ))}
      </nav>
      {view === "loss" && (
        <>
          {!count && (
            <button
              type="button"
              data-start-learning
              className="min-h-11 w-full bg-black p-3 text-sm text-white"
              onClick={() => {
                change("notes");
                if (!inbox) next();
              }}
            >
              {tr ? "İlk notu yanıtla" : "Answer a village note"}
            </button>
          )}
          <NetworkView state={state} tr={tr} />
          <LearningCurve state={state} tr={tr} />
          {!session.live.active && (
            <details className="my-4 border-t border-black pt-3 text-sm">
              <summary className="cursor-pointer underline underline-offset-4">
                {tr ? "Araştırmaya katıl" : "Share with ECHO research"}
              </summary>
              <OptIn live={session.live} village tr={tr} />
              <button
                type="button"
                data-village-live
                disabled={!session.live.opted}
                className="min-h-11 bg-black px-4 text-white disabled:opacity-40"
                onClick={() => session.live.start(villageReading(state, 0))}
              >
                {tr ? "Bu ziyaret için paylaş" : "Share for this visit"}
              </button>
            </details>
          )}
          <Sync live={session.live} tr={tr} />
          <p className="text-xs text-neutral-600">
            {session.live.active
              ? tr
                ? "Paylaşım bu ziyarette açık. Cihaz hafızasını Köy sekmesinden yönetebilirsin."
                : "Sharing is on for this visit. Manage device memory in the Village tab."
              : session.enabled
                ? tr
                  ? "Bu cihazda saklanır."
                  : "Saved on this device."
                : tr
                  ? "Sadece bu ziyarette. Saklamak için Köy sekmesinden hafızayı aç."
                  : "This visit only. Turn on memory in Village to keep these scores."}
          </p>
        </>
      )}
      {view === "test" && (
        <BlindTest
          state={state}
          set={set}
          tr={tr}
          play={() => {
            change("notes");
            if (!inbox) next();
          }}
        />
      )}
      <div hidden={view !== "notes"}>
        {inbox ? (
          <Conversation
            key={person.id}
            session={session}
            person={person}
            remote
            visible={view === "notes"}
            inspect={change}
            onNext={next}
            onBack={() => setInbox(false)}
          />
        ) : (
          <>
            <div className="leading-snug" data-visit-summary>
              <p className="mb-3 font-serif text-2xl">
                {result.calls
                  ? tr
                    ? "Doğru tahminler · " + result.correct + "/" + result.calls
                    : "Correct predictions · " + result.correct + " of " + result.calls
                  : state.log.length
                    ? tr
                      ? "Henüz net bir tahmin yok."
                      : "No directional guesses yet."
                    : tr
                      ? "Sence ne diyeceğini bilebilir mi?"
                      : "Can it guess what you’ll say?"}
              </p>
              {!state.log.length && (
                <p className="my-3 text-sm">
                  {tr
                    ? "Köylülerin notlarını yanıtla. Yankın sen seçmeden tahminde bulunur. İstersen bir yanıtı ona bırakabilirsin."
                    : "Answer a note from the village. Your Echo makes a prediction before you choose. You can also let it speak for you."}
                </p>
              )}
              <p className="mb-4 text-[13px] text-neutral-600">
                {session.enabled
                  ? tr
                    ? "Eşit tahminler sadece kayba girer. Yankın kendi yanıtlarından öğrenmez."
                    : "Ties count toward loss only. Echo never learns from its own replies."
                  : tr
                    ? "Yanıtlar yalnızca bu ziyaret için kullanılır. Yankın iki seçenek eşitken tahminde bulunmaz. Kendi yanıtlarından öğrenmez."
                    : "Only your own choices count. Memory is off until you turn it on."}
              </p>
            </div>

            <Memory session={session} tr={tr} />
            <Skills session={session} />
            <button
              type="button"
              data-visit-note
              className="min-h-12 w-full bg-black p-3 text-sm text-white"
              onClick={next}
            >
              {progress
                ? (tr ? "Sonraki not" : "Next village note") +
                  " · " +
                  ((progress % storyLength) + 1) +
                  " / " +
                  storyLength
                : tr
                  ? "Köyden gelen notu aç"
                  : "Read a village note"}
            </button>
            {progress >= storyLength && (
              <p className="mt-2 text-xs">
                {tr ? "Yeni tur aynı öykülere geri döner." : "A new round revisits the same stories."}
              </p>
            )}
            {!state.log.length && available.length > 0 && (
              <label className="mt-3 flex min-h-10 items-center gap-3 text-sm">
                <input
                  className="size-4 accent-black"
                  type="checkbox"
                  checked={!!state.initial.length}
                  onChange={(e) => set({ ...state, initial: e.target.checked ? available : [] })}
                />
                {tr
                  ? "Dört vapur yanıtımı da bu ziyarette kullan"
                  : "Use my four ferry answers for this visit"}
              </label>
            )}
            {(state.log.length > 0 || !!state.actions?.length) && (
              <div className="mt-5">
                <Estimates state={state} tr={tr} />
              </div>
            )}
            {state.log.length > 0 && <RecordOfVisit session={session} tr={tr} />}
          </>
        )}
      </div>
    </dialog>
  );
}

const costNames = {
  quick: ["a quick favour", "kısa bir yardım"],
  delay: ["a delay", "zamanından vermen"],
  comfort: ["a personal cost", "kendi payından vermen"],
};

function Estimates({ state, tr }: { state: Visit; tr: boolean }) {
  return (
    <div className="mb-5" data-visit-estimates>
      <h3 className="font-medium">{tr ? "Bir dahaki sefere ne yapardın?" : "Would you help next time?"}</h3>
      <p className="mb-2 text-[13px] text-neutral-600">
        {tr
          ? "Yankının tahmini ve benzer seçim sayın"
          : "Echo’s estimate and your replies in similar situations"}
      </p>
      {(["quick", "delay", "comfort"] as const).map((cost) => {
        const forecast = forecastNote(state, cost);
        return (
          <div key={cost} className="flex justify-between border-t border-black/15 py-2 text-sm">
            <span className="first-letter:uppercase">
              {costNames[cost][tr ? 1 : 0]} · {forecast.similar}
            </span>
            <span className="tabular-nums">
              {forecast.call === null ? (tr ? "Kararsız" : "Even") : Math.round(forecast.p * 100) + "%"}
            </span>
          </div>
        );
      })}
      <p className="text-[12px] text-neutral-600">
        {tr
          ? "Aşağıdan bir seçimi çıkararak farkı görebilirsin."
          : "Ignore an answer below to see what changes."}
      </p>
    </div>
  );
}

function RecordOfVisit({ session, tr }: { session: Session; tr: boolean }) {
  const { state, set, result } = session;
  return (
    <div className="mt-4 text-[13px]">
      <p>
        {tr
          ? "Bunlar yalnızca bu seçimlerin sonuçları. Kişilik ölçümü değildir."
          : "These results describe these choices only. A few replies can’t establish a pattern."}
      </p>
      {result.n > 0 && (
        <details className="my-3">
          <summary className="cursor-pointer py-2 underline underline-offset-4">
            {tr ? "Olasılık hatası" : "Prediction error"}
          </summary>
          <p>
            {tr
              ? "Karesel olasılık hatası (Brier). Düşük daha iyi. Eşit olasılıklar dahil."
              : "Mean squared probability error (Brier). Lower is better. Includes ties."}
          </p>
          <p className="my-2 tabular-nums">
            Echo {result.brier!.toFixed(3)} · {tr ? "Genel sıklık" : "Overall frequency"}{" "}
            {result.reference!.toFixed(3)} · {tr ? "Yarı yarıya" : "Even odds"} 0.250
          </p>
        </details>
      )}
      <ol>
        {state.log.map((x, i) => (
          <li className="border-t border-black/20 py-2" key={x.scene}>
            <p>
              {story(x.forecast.slot ?? x.scene, tr, true, scenes(tr, true)).options[x.choice]}{" "}
              {x.delegated
                ? "(Echo)"
                : x.forecast.call === null
                  ? tr
                    ? "· Tahmin yok"
                    : "· No call"
                  : x.choice === x.forecast.call
                    ? tr
                      ? "· Bildi"
                      : "· Matched"
                    : tr
                      ? "· Bilemedi"
                      : "· Missed"}
            </p>
            {!x.delegated && (
              <button
                type="button"
                data-ignore={i}
                className="min-h-9 text-neutral-600 underline underline-offset-4"
                onClick={() =>
                  set((s) => ({
                    ...s,
                    log: s.log.map((item) => (item === x ? { ...item, ignored: !x.ignored } : item)),
                  }))
                }
              >
                {x.ignored
                  ? tr
                    ? "Tekrar kullan"
                    : "Use again"
                  : tr
                    ? "Gelecekte kullanma"
                    : "Ignore in future guesses"}
              </button>
            )}
          </li>
        ))}
      </ol>
      {!session.enabled && (
        <button className="mt-3 min-h-10 underline underline-offset-4" onClick={session.forget}>
          {tr ? "Ziyareti sıfırla" : "Forget this visit"}
        </button>
      )}
    </div>
  );
}

export function Conversation({
  session,
  person,
  remote = false,
  visible = true,
  onBack,
  onNext,
  speak,
  inspect,
  onPrompt,
}: {
  session: Session;
  person: Person;
  remote?: boolean;
  visible?: boolean;
  onBack: () => void;
  onNext?: () => void;
  inspect?: (page: "loss" | "test") => void;
  onPrompt?: (line: string) => void;
  speak?: (line: string, reply: string) => void;
}) {
  const tr = useLang() === "tr";
  const { state, set } = session;
  const offset = state.offset ?? 0;
  const [index, setIndex] = useState(offset + state.log.length);
  const previous = state.log[index - offset - 1];
  const [prediction, predict] = useState(() => {
    const slot = nextNote(state);
    const prompt = story(slot, tr, previous?.choice === 0, scenes(tr, previous?.choice === 0));
    return forecastNote(state, prompt.cost, prompt.topic, slot, person.id);
  });
  const scene = story(prediction.slot!, tr, previous?.choice === 0, scenes(tr, previous?.choice === 0));
  const answer = state.log[index - offset];
  // The current reply is never timed as a prediction input. Only a
  // completed, uninterrupted human decision may inform a later one.
  const start = useRef<number | null>(null);
  const timing = visible && !answer && !!state.areas && session.enabled;
  useEffect(() => {
    if (!timing || document.hidden || !document.hasFocus()) return;
    start.current = performance.now();
    const cancel = () => {
      start.current = null;
    };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      cancel();
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [index, timing, person.id]);
  const last = state.log
    .slice(0, index - offset)
    .filter((x) => x.speaker === person.id)
    .at(-1);
  const more = (remote && index % storyLength !== storyLength - 1) || index % 2 === 0;
  const [automatic, allow] = useState<string | null>(null);
  const earned = readiness(state, prediction.cost);
  const trusted = earned.ready && Math.max(prediction.p, 1 - prediction.p) >= earned.needs.sure;
  const updatedChance = forecastNote(state, prediction.cost, scene.topic, prediction.slot, person.id).p;
  const button =
    "min-h-11 w-full border border-current/30 px-3 py-2 text-left text-sm hover:underline underline-offset-4";
  const advance = () => {
    if (remote && index % 2) onNext?.();
    const slot = nextNote(state);
    const next = story(slot, tr, answer?.choice === 0, scenes(tr, answer?.choice === 0));
    onPrompt?.(next.line);
    setIndex(index + 1);
    predict(forecastNote(state, next.cost, next.topic, slot, person.id));
  };

  function choose(choice: Choice | "echo") {
    const band =
      choice !== "echo" && timing && start.current !== null
        ? responseBand(performance.now() - start.current)
        : undefined;
    const updated = decideVisit(state, person.id, index, prediction, choice, scene.topic, band);
    if (updated === state) return;
    set(updated);
    const pick = updated.log.at(-1)!.choice;
    speak?.(scene!.options[pick], scene!.replies[pick]);
  }
  // Authority lasts for this conversation and this cost only. Recheck
  // each new prompt. A simulation never trains the next forecast.
  const handled = useRef(-1);
  useEffect(() => {
    if (answer || automatic !== prediction.cost || !trusted || handled.current === index) return;
    handled.current = index;
    choose("echo");
  }, [automatic, answer, index, prediction, trusted]);
  return (
    <div data-visit-conversation={index}>
      <NoteBar state={state} scope={prediction.cost} />
      {automatic && (
        <button type="button" className="underline text-sm py-2" onClick={() => allow(null)} data-end-handoff>
          {tr ? "Devri durdur" : "Stop handing over replies"}
        </button>
      )}
      {remote && (
        <p className="text-[13px]">
          {tr ? "Gönderen" : "From"} {person.name}
        </p>
      )}
      <div aria-live="polite" className="my-4 font-serif text-[21px] leading-snug max-[480px]:text-[18px]">
        {!answer && last && index % 2 === 0 && (
          <span>
            {last.choice === 0
              ? tr
                ? "Yardımın için sağ ol. "
                : "Thanks again for helping. "
              : tr
                ? "Seni yeniden görmek güzel. "
                : "Good to see you again. "}
          </span>
        )}
        {answer && (
          <p className="mb-3 font-sans text-[14px]">
            {answer.delegated ? "Echo" : tr ? "Sen" : "You"} · {scene.options[answer.choice]}
          </p>
        )}
        {answer ? scene.replies[answer.choice] : scene.line}
      </div>
      {!answer ? (
        <div className="grid gap-2" data-talk-choices>
          {([0, 1] as const).map((i) => {
            const choice = (index % 3 === 1 || index === 5 ? 1 - i : i) as Choice;
            return (
              <button
                className={button}
                key={choice}
                data-visit-choice={choice}
                onClick={() => choose(choice)}
              >
                {scene.options[choice]}
              </button>
            );
          })}
          {trusted && !automatic && (
            <button type="button" className={button} data-auto-note onClick={() => allow(prediction.cost)}>
              {tr
                ? "Bu sohbette aynı türden hazır yanıtları Yankıma bırak"
                : "Let Echo handle eligible notes of this kind in this conversation"}
            </button>
          )}
          {prediction.call !== null && (
            <button
              className={button}
              data-visit-delegate
              data-trusted={trusted}
              onClick={() => choose("echo")}
            >
              {trusted
                ? tr
                  ? "Yankım yanıtlasın"
                  : "Let my Echo reply"
                : tr
                  ? "Yankımın cevabını dene"
                  : "Rehearse Echo’s answer"}
            </button>
          )}
          <p className="mt-1 text-xs opacity-75">
            {session.enabled
              ? tr
                ? "Bu cihazda hatırlanır."
                : "Remembered on this device."
              : tr
                ? "Yanıtların sadece bu ziyarette kullanılır."
                : "Echo uses your replies only during this visit."}
          </p>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm" data-visit-result>
            {answer.delegated
              ? tr
                ? "Yankın yanıtladı. Bu seçimden öğrenmez."
                : "Echo replied. This turn won’t teach it anything."
              : prediction.call === null
                ? tr
                  ? "Yankın henüz bir seçim yapamadı."
                  : "Echo had no clear prediction yet."
                : (tr ? "Yankının tahmini" : "Echo expected") + " “" + scene.options[prediction.call] + "”"}
          </p>
          {!answer.delegated && (
            <p data-visit-change className="mb-4 text-sm tabular-nums opacity-80">
              {tr ? "Benzer bir durumda yardım etme ihtimalin" : "Chance you’d help in a similar situation"} ·{" "}
              <span className="whitespace-nowrap">
                {Math.round(prediction.p * 100)}% → {Math.round(updatedChance * 100)}%
              </span>
            </p>
          )}
          {answer.forecast.trial && (
            <p data-note-loss className="mb-3 text-[13px] tabular-nums">
              {tr ? "Seçim öncesi olasılık" : "Before you chose"} ·{" "}
              {(answer.forecast.trial.p[answer.choice] * 100).toFixed(1)}% · {tr ? "Kayıp" : "Loss"}{" "}
              {(-Math.log(answer.forecast.trial.p[answer.choice])).toFixed(3)}
            </p>
          )}
          {answer.forecast.trial && inspect && (
            <>
              <LiveLoss state={state} tr={tr} open={() => inspect("loss")} />
              {scoredNotes(state) === 6 && state.challenge?.early && (
                <p className="mb-3 text-[13px]">
                  {tr
                    ? "İlk kör test tahminleri hazır. 12 yanıt sonra karşılaştırabilirsin."
                    : "First blind predictions saved. Compare after 12 more replies."}
                </p>
              )}
              {state.challenge?.late && state.challenge.answers.length === 0 && scoredNotes(state) === 18 && (
                <button
                  data-open-blind
                  type="button"
                  className="mb-3 min-h-11 w-full bg-black p-2 text-sm text-white"
                  onClick={() => inspect("test")}
                >
                  {tr ? "İki Yankını karşılaştır" : "Compare your two Echoes"}
                </button>
              )}
            </>
          )}
          <button className={button} data-visit-next onClick={more ? advance : onBack}>
            {more
              ? remote && index % 2
                ? tr
                  ? "Sıradaki not"
                  : "Next note"
                : tr
                  ? "Devam et"
                  : "Continue"
              : remote
                ? tr
                  ? "Sonuçları gör"
                  : "See results"
                : tr
                  ? "Görüşürüz."
                  : "See you around."}
          </button>
        </>
      )}
      {remote && (more || !answer) && (
        <button
          type="button"
          onClick={onBack}
          className="mt-2 min-h-10 text-[13px] underline underline-offset-4"
        >
          {tr ? "Tahminleri gör" : "Review predictions"}
        </button>
      )}
    </div>
  );
}

function Memory({ session, tr }: { session: Session; tr: boolean }) {
  const { state, set, enabled, failed, returned, show, companion } = session;
  const [confirm, ask] = useState(false);
  const stats = historyOf(state);
  const context = counts(state);
  const score = state.areas && contextScore(state);
  const disclosure = tr
    ? "Ziyaret ettiğin bölgelerin sayısını, konuştuğun köylüleri ve önceki kararlarının yaklaşık süresini bu tarayıcıda tutar. Rota, ses ve yazışma kaydedilmez."
    : "This browser remembers area visit counts, which villagers you talk to and rough response times. No routes, audio or chat text are saved.";
  const activities = state.actions ?? [];
  const tested = activities.filter((a) => a.predicted);
  const n = stats.actions.length;
  const lastAction = stats.actions.at(-1);
  const nextMove =
    stats.run > stats.walk
      ? tr
        ? "Koştuğunu gördüm. Sana daha hızlı ayak uyduracağım."
        : "You tend to run. I’ll pick up my pace."
      : stats.walk > stats.run
        ? tr
          ? "Genelde yürüyorsun. Ben de yavaşlayacağım."
          : "You tend to walk. I’ll take it slower."
        : stats.tally.study || stats.tally.rest
          ? tr
            ? "İlgini çeken şeylerin yanında biraz daha duracağım."
            : "I’ll linger a little longer at things that catch your attention."
          : tr
            ? "Yankın temponu ve ilgi alanlarını örnek alır."
            : "Your Echo follows your pace and takes an interest in the things you do.";
  const replies = state.log.filter((x) => !x.delegated && !x.ignored).length;
  return (
    <div data-village-memory={enabled ? "on" : "off"} className="mb-4 border-t border-black/25 pt-3 text-sm">
      {failed && (
        <p role="alert" className="mb-3">
          {tr
            ? "Tarayıcı hafızasına erişilemedi. Cihaz ayarlarını kontrol et."
            : "Browser storage is unavailable. Check your device settings."}
        </p>
      )}
      {!enabled ? (
        <>
          <button
            type="button"
            data-enable-memory
            onClick={session.enable}
            className="min-h-11 w-full border border-black px-2 font-medium"
          >
            {tr ? "Beni bu cihazda hatırla" : "Remember me on this device"}
          </button>
          <p className="mt-2 text-[13px] text-neutral-600">
            {tr
              ? "Yanıtlarını ve bundan sonraki eylemlerini ve temponu hatırlar. "
              : "Keep these replies, future actions and walking pace. "}
            {disclosure}
          </p>
        </>
      ) : (
        <>
          <p className="font-medium" data-memory-count>
            {returned ? (tr ? "Tekrar hoş geldin. " : "Welcome back. ") : ""}
            {tr
              ? n + " gözlem · " + replies + " yanıt"
              : n +
                (n === 1 ? " observation · " : " observations · ") +
                replies +
                (replies === 1 ? " reply" : " replies")}
          </p>
          {state.areas ? (
            <div data-context-count className="mt-2 text-[13px]">
              {tr
                ? `${context.visits} bölge ziyareti · ${context.residents} köylü · ${context.timed} süreli yanıt`
                : `Area visits ${context.visits} · Villagers ${context.residents} · Timed replies ${context.timed}`}
              {score && (
                <p data-context-loss className="mt-1 tabular-nums text-neutral-600">
                  {tr
                    ? `Aynı ${score.n} yanıtta ortalama kayıp. İpuçlarıyla `
                    : `Mean loss on the same ${score.n} ${score.n === 1 ? "reply" : "replies"}. With context `}
                  {score.after.toFixed(3)}
                  {tr ? ", ipuçları olmadan " : ", without "}
                  {score.before.toFixed(3)}
                  {tr ? ". Düşük değer daha iyi." : ". Lower is better."}
                </p>
              )}
            </div>
          ) : (
            <div className="my-2 text-[13px]">
              {disclosure}
              <button
                type="button"
                data-enable-context
                className="block min-h-10 underline"
                onClick={() => set((s) => ({ ...s, areas: emptyAreas() }))}
              >
                {tr ? "Bu ipuçlarını kullan" : "Use village context"}
              </button>
            </div>
          )}
          {lastAction && returned && (
            <p className="mt-1 text-[13px]">
              {tr ? "Son gözlem" : "Last seen"} · {actionName(lastAction.verb, lastAction.kind, tr)}
            </p>
          )}
          {tested.length > 0 && (
            <p className="mt-1" data-action-score>
              {tr ? "Nesne seçimlerinde doğru tahmin" : "Object choices predicted correctly"} ·{" "}
              {tested.filter((a) => a.verb === a.predicted).length}/{tested.length}
            </p>
          )}
          <p className="my-2 text-[13px] text-neutral-600">
            {stats.interests.length
              ? (tr ? "En sık yaptıkların" : "Most frequent activities") +
                " · " +
                stats.interests
                  .slice(0, 3)
                  .map((d) => domains[d][tr ? 1 : 0] + " (" + stats.tally[d] + ")")
                  .join(", ")
              : tr
                ? "Eşyaları incele, birine yardım et veya köyü gez."
                : "Examine an object, help someone, or explore the village."}
            {stats.run + stats.walk > 0 && (
              <span className="mt-1 block">
                {tr ? "Yürüyüş" : "Walking"} · {stats.walk}　{tr ? "Koşu" : "Running"} · {stats.run}
              </span>
            )}
          </p>
          <button
            type="button"
            data-companion-toggle
            className="min-h-11 w-full border border-black px-2"
            onClick={() => {
              show(!companion);
              closePanel("visit");
            }}
          >
            {companion ? (tr ? "Yalnız yürü" : "Walk alone") : tr ? "Yankımla yürü" : "Walk with my Echo"}
          </button>
          <p className="mt-1 text-xs text-neutral-600">{nextMove}</p>
          <details className="mt-1" data-manage-memory>
            <summary className="cursor-pointer py-3 underline underline-offset-4">
              {tr ? "Hafızayı yönet" : "Manage memory"}
            </summary>
            <p className="text-xs">
              {tr
                ? "Bu tarayıcıda son 160 gözlem (etkinlik başına 32) ve 96 konuşma kararı saklanır. Birini çıkarınca gelecek tahminler değişebilir."
                : "This browser keeps the last 160 observations (32 per activity) and 96 story decisions. Excluding one can change future choices."}
            </p>
            {state.areas && (
              <button
                type="button"
                data-clear-context
                className="min-h-10 underline"
                onClick={() => set(clearContext)}
              >
                {tr ? "Bölge, sohbet ve süre ipuçlarını sil ve kapat" : "Clear and turn off village context"}
              </button>
            )}
            <ol className="my-2 max-h-56 overflow-auto">
              {activities
                .map((a, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 border-t border-black/15 py-1"
                  >
                    <span className={a.ignored ? "line-through" : ""}>
                      {actionName(a.verb, a.kind, tr)}
                      {validKinds.has(a.kind) && a.kind !== "villager"
                        ? " · " + nameText(tr ? "tr" : "en", a.kind.replaceAll("-", " "))
                        : ""}
                    </span>
                    {a.predicted && (
                      <small>
                        {tr ? "Tahmin" : "Guess"} · {actionName(a.predicted, a.kind, tr)}
                      </small>
                    )}
                    <button
                      type="button"
                      className="min-h-10 underline"
                      data-ignore-action={i}
                      onClick={() =>
                        set((s) => ({
                          ...s,
                          actions: s.actions?.map((h, j) => (i === j ? { ...h, ignored: !h.ignored } : h)),
                        }))
                      }
                    >
                      {a.ignored ? (tr ? "Geri al" : "Restore") : tr ? "Çıkar" : "Exclude"}
                    </button>
                  </li>
                ))
                .reverse()}
            </ol>
            {!confirm ? (
              <button
                type="button"
                data-forget-memory
                className="min-h-10 underline"
                onClick={() => ask(true)}
              >
                {tr ? "Köy hafızasını sil" : "Forget village memory"}
              </button>
            ) : (
              <div>
                <p>
                  {tr
                    ? "Bu cihazdaki köy hafızası silinsin ve öğrenme kapatılsın mı?"
                    : "Clear village memory on this device and stop learning?"}
                </p>
                <button
                  type="button"
                  data-confirm-forget
                  className="mr-5 min-h-10 underline"
                  onClick={() => {
                    session.forget();
                    ask(false);
                  }}
                >
                  {tr ? "Sil ve durdur" : "Clear and stop"}
                </button>
                <button type="button" className="min-h-10" onClick={() => ask(false)}>
                  {tr ? "Vazgeç" : "Cancel"}
                </button>
              </div>
            )}
          </details>
        </>
      )}
    </div>
  );
}
