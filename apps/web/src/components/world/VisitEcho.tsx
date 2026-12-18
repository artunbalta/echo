"use client";

import { useEffect, useRef, useState } from "react";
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

type Pair = [string, string];
type Scene = { cost: Cost; line: string; options: Pair; replies: Pair };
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

export function useVisitEcho() {
  const [state, set] = useState<Visit>({ initial: [], log: [] });
  const { round } = useCrossing();
  const available = voyageExamples(round?.choices ?? []);
  useEffect(() => {
    if (!round) set((s) => (s.initial.length ? { ...s, initial: [] } : s));
  }, [round]);
  useEffect(() => () => closePanel("visit"), []);
  return { state, set, available, result: visitResults(state) };
}
type Session = ReturnType<typeof useVisitEcho>;

export function VisitButton({ session }: { session: Session }) {
  const tr = useLang() === "tr";
  const { calls, correct } = session.result;
  const label = session.state.log.length ? (tr ? "Aç" : "View") : tr ? "Dene" : "Try it";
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
  const [person, setPerson] = useState(() => sender(world, state.log.length));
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
  const more = state.log.length < 6;
  const next = () => {
    const continuing = state.log.length % 2 ? state.log.at(-1)?.speaker : null;
    const resident = world.region.village?.settlement.people.find((p) => p.id === continuing);
    setPerson(
      resident
        ? { id: resident.id, name: resident.given + " " + resident.family }
        : sender(world, state.log.length),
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
        <button className="min-h-10 px-1 text-sm underline underline-offset-4" onClick={() => closePanel("visit")}>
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
              {tr
                ? "Yanıtlar yalnızca bu ziyaret için kullanılır. Yankın iki seçenek eşitken tahminde bulunmaz. Kendi yanıtlarından öğrenmez."
                : "Replies stay in this tab. Echo skips guesses until one answer looks more likely. Its own replies never count."}
            </p>
          </div>
          {state.log.length > 0 && <Estimates state={state} tr={tr} />}
          {more && (
            <button
              type="button"
              data-visit-note
              className="min-h-12 w-full bg-black p-3 text-sm text-white"
              onClick={next}
            >
              {tr ? "Köyden gelen notu aç" : "Read a village note"}
            </button>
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
              {scenes(tr, true)[x.scene]!.options[x.choice]}{" "}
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
      <button className="mt-3 min-h-10 underline underline-offset-4" onClick={() => set({ initial: [], log: [] })}>
        {tr ? "Ziyareti sıfırla" : "Forget this visit"}
      </button>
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
  const [index, setIndex] = useState(state.log.length);
  const previous = state.log[index - 1];
  const scene = scenes(tr, previous?.choice === 0)[index];
  const [prediction, predict] = useState(() => forecastVisit(state, scene?.cost ?? "quick"));
  const answer = state.log[index];
  const last = state.log
    .slice(0, index)
    .filter((x) => x.speaker === person.id)
    .at(-1);
  const more = index + 1 < 6 && (remote || index % 2 === 0);
  const updatedChance = forecastVisit(state, prediction.cost).p;
  const button =
    "min-h-11 w-full border border-current/30 px-3 py-2 text-left text-sm hover:underline underline-offset-4";
  const advance = () => {
    if (remote && index % 2) onNext?.();
    const next = scenes(tr, answer?.choice === 0)[index + 1]!;
    onPrompt?.(next.line);
    setIndex(index + 1);
    predict(forecastVisit(state, next.cost));
  };
  if (!scene)
    return (
      <p className="py-3">{tr ? "Şimdilik bu kadar. Görüşürüz." : "That’s everything for now. See you around."}</p>
    );
  function choose(choice: Choice | "echo") {
    const updated = decideVisit(state, person.id, index, prediction, choice);
    if (updated === state) return;
    set(updated);
    const pick = updated.log[index]!.choice;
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
                ? "Geçen sefer acelen vardı. "
                : "You were in a hurry last time. "}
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
            {tr ? "Yanıtların sadece bu ziyarette kullanılır." : "Echo uses your replies only during this visit."}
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
