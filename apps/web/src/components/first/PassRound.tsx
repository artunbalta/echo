"use client";
import { useEffect, useRef, useState } from "react";
import type { Lang, Picks } from "@/lib/first/story";
import type { Voyage } from "@/lib/first/voyage";
import { compare } from "@/lib/first/voyage";
import { FriendPredict } from "./FriendDuel";
import { Result } from "./FriendPanel";
import { step } from "@/lib/steps";
import s from "./PassRound.module.css";

// The room stays on top while the device changes hands. No invitation,
// persistent key or reply is created for the unsaved pass.
export default function PassRound({
  lang,
  voyage,
  picks,
  finish,
  close,
  returnToPlayer,
  study = false,
}: {
  study?: boolean;
  returnToPlayer: () => void;
  lang: Lang;
  voyage: Voyage;
  picks?: Picks;
  finish: (value: Picks) => void;
  close: () => void;
}) {
  const tr = lang === "tr";
  const verified = compare(voyage);
  const [phase, set] = useState<"give" | "predict" | "return" | "compare" | "cancel">(
    picks && verified ? "compare" : "give",
  );
  const [reply, save] = useState(picks);
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo(0, 0);
    scroll.current?.focus({ preventScroll: true });
    if (phase === "compare" && !study) step("ferry_compared");
  }, [phase, study]);
  function leave() {
    if (phase === "give" || phase === "compare") close();
    if (phase === "predict") set("cancel");
  }
  return (
    <dialog
      ref={dialog}
      className={s.room}
      data-local-room={phase}
      aria-label={tr ? "Aynı telefonda" : "Pass the phone"}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      <header>
        <strong>ECHO</strong>
        <span>{tr ? "Son Vapur" : "The Last Ferry"}</span>
        {phase !== "return" && phase !== "cancel" && (
          <button type="button" data-local-close onClick={leave}>
            {study && phase === "give"
              ? "Stop"
              : phase === "predict"
                ? tr
                  ? "Vazgeç"
                  : "Cancel"
                : tr
                  ? "Kapat"
                  : "Close"}
          </button>
        )}
      </header>
      <div className={s.scroll} ref={scroll} data-duel-scroll tabIndex={-1}>
        {phase === "predict" ? (
          <FriendPredict
            lang={lang}
            local={(p) => {
              save(p);
              set("return");
            }}
          />
        ) : phase === "compare" && reply && verified ? (
          <Result
            lang={lang}
            actual={verified.actual}
            echo={verified.echo}
            self={voyage.self}
            guesses={reply}
            probabilities={voyage.forecasts.map((f) => f.p / 10000)}
            local
            study={study}
            close={close}
          />
        ) : (
          <section className={s.curtain}>
            {phase === "give" ? (
              <>
                <h1>{tr ? "Telefonu arkadaşına ver." : "Pass the phone."}</h1>
                <p>
                  {tr
                    ? "Üç kararı da arkadaşın tahmin edecek. Sıra ona gelince ekranda senin seçimlerin ve ECHO’nun tahminleri görünmeyecek."
                    : "Your friend gets three guesses. Your choices and Echo’s predictions stay hidden while they play."}
                </p>
                <p>{tr ? "Bu tur sekmeyi kapatınca silinir." : "This round lasts only in this tab."}</p>
                <button type="button" data-local-begin onClick={() => set("predict")}>
                  {tr ? "Arkadaşı benim. Başlayalım." : "I’m the friend. Let me guess."}
                </button>
              </>
            ) : (
              <>
                <h1>{tr ? "Telefonu geri ver." : "Hand it back."}</h1>
                <p>
                  {phase === "cancel"
                    ? tr
                      ? "Bu tahminler silindi."
                      : "These guesses have been discarded."
                    : verified
                      ? tr
                        ? "Üç tahmin de hazır. Sonuçları yalnızca telefonun sahibi açsın."
                        : "Three guesses are in. Let the player open the results."
                      : tr
                        ? "Tahminlerin kilitlendi. Arkadaşın hikâyeyi bitirince karşılaştırabilirsiniz."
                        : "Guesses locked. Compare them after the player finishes the crossing."}
                </p>
                <button
                  type="button"
                  data-local-return
                  onClick={() => {
                    if (!reply || phase === "cancel") {
                      close();
                      return;
                    }
                    finish(reply);
                    if (verified) set("compare");
                    else returnToPlayer();
                  }}
                >
                  {phase !== "cancel" && verified
                    ? tr
                      ? "Telefon bende. Karşılaştır."
                      : "I’m back. Compare our scores."
                    : tr
                      ? "Telefon bende. Hikâyeye dön."
                      : "I’m back. Return to the story."}
                </button>
              </>
            )}
          </section>
        )}
      </div>
    </dialog>
  );
}
