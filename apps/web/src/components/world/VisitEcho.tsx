"use client";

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
  forecastVisit,
  visitResults,
  voyageExamples,
  type Choice,
  type Cost,
  type Visit,
} from "@/lib/knowable/visit";

import { story, storyLength, type Scene } from "./villageStories";
import { allThingKinds, verbOf, type ThingKind } from "@echo/planet";
import { verbLabel, nameText } from "@/lib/i18n";
import { useVillageMemory } from "./useVillageMemory";
import { historyOf, type Domain } from "@/lib/knowable/habits";

function scenes(tr: boolean, helped: boolean): Scene[] {
  return tr
    ? [
        {
          cost: "quick",
          line: "İp koptu. Ağın şu ucunu tutar mısın? Bir düğüm atıp bırakacağım.",
          options: ["Uzat, tutayım.", "Ellerim dolu, kusura bakma."],
          replies: ["Tam orası. Şimdi çek. Oldu!", "Sorun değil. Şu kazığa bağlarım."],
        },
        {
          cost: "delay",
          line:
            (helped ? "Tuttuğun yer sağlam." : "Kazık tuttu.") +
            " Ama ağın arkası yırtılmış. Dikmek gün batımını bulur. Kalır mısın?",
          options: ["İğneyi ver, ben de dikeyim.", "Güneş batmadan yola çıkmalıyım."],
          replies: ["Öbür uçtan başla. Ortada buluşuruz.", "O zaman sahilden git. Patika erken kararıyor."],
        },
        {
          cost: "comfort",
          line: "Küçük kardeşim tekneden indi, titriyor. Paltonu biraz ödünç alabilir miyiz?",
          options: ["Al, ona sar.", "Ben de üşüyorum. Palto bende kalsın."],
          replies: ["Kolları uzun geldi. Bak, gülüyor şimdi.", "Anlıyorum. Onu rüzgârdan uzak tutayım."],
        },
        {
          cost: "quick",
          line:
            (helped ? "Paltonu katladım, şurada." : "Kardeşimi eve yolladım.") +
            " Şu sepeti kaldırırken kapıyı tutar mısın?",
          options: ["Geç, tutuyorum.", "Yetişmem gereken bir yer var."],
          replies: ["Sağ ol. Bu kapı hep üstüme kapanıyor.", "Peki. Altına bir taş sıkıştırırım."],
        },
        {
          cost: "delay",
          line: "Fırındaki son ekmekler daha çıkmadı. Ben un almaya giderken burada on dakika bekler misin?",
          options: ["Olur, fırına göz kulak olurum.", "On dakika bekleyemem."],
          replies: ["Kokusu değişince şu çanı çal.", "O zaman unu sabah alırım."],
        },
        {
          cost: "comfort",
          line:
            (helped ? "Çanı uzaktan duydum." : "İyi ki kalmışım, ekmekleri zor kurtardım.") +
            " Bir somun eksik. Kendi payından biraz ayırır mısın?",
          options: ["Yarısını al.", "Bugün hepsine ihtiyacım var."],
          replies: ["Kabuklu tarafını sana bıraktım.", "Seninkine dokunmam. Benimkini böleriz."],
        },
      ]
    : [
        {
          cost: "quick",
          line: "The rope snapped. Could you hold this end of the net while I tie a knot?",
          options: ["Pass it here.", "Sorry, my hands are full."],
          replies: ["Right there. Now pull. That’ll hold.", "I can loop it round that post."],
        },
        {
          cost: "delay",
          line:
            (helped ? "Your end held." : "The post held.") +
            " There’s a tear at the back, though. Mending it’ll take till sundown. Can you stay?",
          options: ["Give me a needle. I’ll stay.", "I need to leave before dark."],
          replies: [
            "Start at the other end. We’ll meet in the middle.",
            "Take the shore road, then. The path gets dark early.",
          ],
        },
        {
          cost: "comfort",
          line: "My little brother just got off the boat. He’s shivering. Could we borrow your coat?",
          options: ["Here. Wrap him up.", "I’m cold too. I’ll keep it."],
          replies: [
            "The sleeves go past his knees. Got him laughing, at least.",
            "I understand. I’ll get him out of the wind.",
          ],
        },
        {
          cost: "quick",
          line:
            (helped ? "I folded your coat. It’s over there." : "I sent my brother home.") +
            " Could you hold the gate while I lift this basket?",
          options: ["Go ahead. I’ve got it.", "I’m late. I have to go."],
          replies: ["Thanks. That gate always catches my heel.", "I’ll wedge a stone under it."],
        },
        {
          cost: "delay",
          line: "The last loaves are still in the oven. Could you watch them for ten minutes while I fetch flour?",
          options: ["Sure. I’ll watch the oven.", "I can’t spare ten minutes."],
          replies: ["Ring that bell when you smell the crust browning.", "I’ll get flour in the morning, then."],
        },
        {
          cost: "comfort",
          line:
            (helped ? "I heard the bell from the mill." : "Good thing I stayed. I nearly lost the whole batch.") +
            " We’re a loaf short. Could you spare some of yours?",
          options: ["Take half of mine.", "I need the whole loaf today."],
          replies: ["I left you the crusty end.", "Keep yours. I’ll split mine."],
        },
      ];
}

export function useVisitEcho(active: boolean, world: RefObject<PlanetWorld | null>, paused: boolean) {
  const memory = useVillageMemory(active, world, paused);
  const { state, set } = memory;
  const { round } = useCrossing();
  const available = voyageExamples(round?.choices ?? []);
  useEffect(() => {
    if (!round) set((s) => (s.initial.length ? { ...s, initial: [] } : s));
  }, [round, set]);
  useEffect(() => () => closePanel("visit"), []);
  return { ...memory, available, result: visitResults(state) };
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
      <header className="mb-4 flex items-center justify-between border-b border-black/20 pb-3">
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
      {inbox ? (
        <Conversation
          key={person.id}
          session={session}
          person={person}
          remote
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
                    ? "Henüz puanlanmış tahmin yok."
                    : "No scored predictions yet."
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
                  ? "Kendi yanıtları ve eşit tahminler puana girmez."
                  : "Echo’s own replies and tied guesses never count."
                : tr
                  ? "Yanıtlar yalnızca bu ziyaret için kullanılır. Yankın iki seçenek eşitken tahminde bulunmaz. Kendi yanıtlarından öğrenmez."
                  : "Only your own choices count. Memory is off until you turn it on."}
            </p>
          </div>

          <Memory session={session} tr={tr} />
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
              {tr ? "Dört vapur yanıtımı da bu ziyarette kullan" : "Use my four ferry answers for this visit"}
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
        {tr ? "Yankının tahmini ve benzer seçim sayın" : "Echo’s estimate and your replies in similar situations"}
      </p>
      {(["quick", "delay", "comfort"] as const).map((cost) => {
        const forecast = forecastVisit(state, cost);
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
        {tr ? "Aşağıdan bir seçimi çıkararak farkı görebilirsin." : "Ignore an answer below to see what changes."}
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
              {story(x.scene, tr, true, scenes(tr, true)).options[x.choice]}{" "}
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
  onBack,
  onNext,
  speak,
  onPrompt,
}: {
  session: Session;
  person: Person;
  remote?: boolean;
  onBack: () => void;
  onNext?: () => void;
  onPrompt?: (line: string) => void;
  speak?: (line: string, reply: string) => void;
}) {
  const tr = useLang() === "tr";
  const { state, set } = session;
  const offset = state.offset ?? 0;
  const [index, setIndex] = useState(offset + state.log.length);
  const previous = state.log[index - offset - 1];
  const scene = story(index, tr, previous?.choice === 0, scenes(tr, previous?.choice === 0));
  const [prediction, predict] = useState(() => forecastVisit(state, scene.cost, scene.topic));
  const answer = state.log[index - offset];
  const last = state.log
    .slice(0, index - offset)
    .filter((x) => x.speaker === person.id)
    .at(-1);
  const more = (remote && index % storyLength !== storyLength - 1) || index % 2 === 0;
  const updatedChance = forecastVisit(state, prediction.cost, scene.topic).p;
  const button =
    "min-h-11 w-full border border-current/30 px-3 py-2 text-left text-sm hover:underline underline-offset-4";
  const advance = () => {
    if (remote && index % 2) onNext?.();
    const next = story(index + 1, tr, answer?.choice === 0, scenes(tr, answer?.choice === 0));
    onPrompt?.(next.line);
    setIndex(index + 1);
    predict(forecastVisit(state, next.cost, next.topic));
  };

  function choose(choice: Choice | "echo") {
    const updated = decideVisit(state, person.id, index, prediction, choice, scene.topic);
    if (updated === state) return;
    set(updated);
    const pick = updated.log.at(-1)!.choice;
    speak?.(scene!.options[pick], scene!.replies[pick]);
  }
  return (
    <div data-visit-conversation={index}>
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
              <button className={button} key={choice} data-visit-choice={choice} onClick={() => choose(choice)}>
                {scene.options[choice]}
              </button>
            );
          })}
          {prediction.call !== null && (
            <button className={button} data-visit-delegate onClick={() => choose("echo")}>
              {tr ? "Yankım yanıtlasın" : "Let my Echo reply"}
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
        <button type="button" onClick={onBack} className="mt-2 min-h-10 text-[13px] underline underline-offset-4">
          {tr ? "Tahminleri gör" : "Review predictions"}
        </button>
      )}
    </div>
  );
}

const domains: Record<Domain, [string, string]> = {
  help: ["Helping", "Yardım"],
  animals: ["Animals", "Hayvanlar"],
  people: ["People", "İnsanlar"],
  study: ["Looking closely", "İnceleme"],
  collect: ["Gathering", "Toplama"],
  make: ["Making things", "Üretim"],
  roam: ["Exploring", "Keşif"],
  rest: ["Resting", "Dinlenme"],
  play: ["Play", "Oyun"],
  trade: ["Trading", "Takas"],
  pace: ["Pace", "Tempo"],
};
const actionLabels: Record<string, [string, string]> = {
  jump: ["Jump", "Zıpla"],
  stroll: ["Walk", "Yürü"],
  run: ["Run", "Koş"],
  map: ["Read the map", "Haritaya bak"],
  attend: ["Join a gathering", "Topluluğa katıl"],
  row: ["Row", "Kürek çek"],
  ask: ["Ask for directions", "Yol sor"],
  make: ["Craft an item", "Bir eşya yap"],
  hold: ["Carry", "Taşı"],
  drop: ["Put away", "Kaldır"],
  discard: ["Discard", "Bırak"],
};
const validKinds = new Set<string>(allThingKinds());
function actionName(verb: string, kind: string, tr: boolean) {
  const label = validKinds.has(kind) ? verbOf(kind as ThingKind, verb)?.label : null;
  if (label) return verbLabel(tr ? "tr" : "en", label);
  return actionLabels[verb]?.[tr ? 1 : 0] ?? verb.replaceAll("-", " ");
}
function Memory({ session, tr }: { session: Session; tr: boolean }) {
  const { state, set, enabled, failed, returned, show, companion } = session;
  const [confirm, ask] = useState(false);
  const stats = historyOf(state);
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
              ? "Buradaki yanıtlarını ve bundan sonraki eylemlerini ve temponu bu tarayıcıda tutar. Ses, yazışma veya rota saklamaz."
              : "Keep these replies and learn from future actions and walking pace in this browser. No audio, chat text or routes are saved."}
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
            <ol className="my-2 max-h-56 overflow-auto">
              {activities
                .map((a, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 border-t border-black/15 py-1">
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
              <button type="button" data-forget-memory className="min-h-10 underline" onClick={() => ask(true)}>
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
