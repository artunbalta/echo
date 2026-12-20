"use client";

import { answerProbe, probes, scoreChallenge } from "@/lib/knowable/challenge";
import { scoredNotes, type Visit } from "@/lib/knowable/visit";
import type { Dispatch, SetStateAction } from "react";

export default function BlindTest({
  state,
  set,
  tr,
  play,
}: {
  state: Visit;
  set: Dispatch<SetStateAction<Visit>>;
  tr: boolean;
  play: () => void;
}) {
  const c = state.challenge;
  const n = c?.answers.length ?? 0;
  const scores = c && scoreChallenge(c);
  const ix = tr ? 1 : 0;
  const options = probes[n]?.[tr ? 3 : 2];
  const format = new Intl.NumberFormat(tr ? "tr-TR" : "en", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  const labels = {
    echo: ["Echo", "Yankın"],
    neural: ["Network", "Sinir ağı"],
    frequency: ["Frequency", "Sıklık"],
  };
  const button =
    "min-h-11 w-full border border-black/30 px-3 py-2 text-left text-sm hover:underline underline-offset-4";
  return (
    <section data-blind-test className="space-y-4 text-sm leading-snug">
      <h3 className="font-serif text-2xl leading-tight">
        {tr
          ? "Yankın altı yanıttan sonra mı, on sekizden sonra mı seni daha iyi tanıyor?"
          : "Which Echo knows you better?"}
      </h3>
      {!c?.late ? (
        <>
          <p>
            {tr
              ? "6. ve 18. yanıtlarından sonra Yankın aynı altı yeni soruya ne diyeceğini tahmin eder. İki tahmin de hazır olunca sorular sana açılır."
              : "After your sixth and eighteenth replies, Echo predicts how you’ll answer the same six new questions. You’ll see the questions once both sets of predictions are in."}
          </p>
          <p className="tabular-nums" data-checkpoint>
            {scoredNotes(state)} / 18 {tr ? "kişisel yanıt" : "personal replies"}
            {c?.early && (tr ? " · İlk tahminler saklandı." : " · First predictions saved.")}
          </p>
          <button className={button} onClick={play}>
            {tr ? "Köy notlarına dön" : "Answer village notes"}
          </button>
        </>
      ) : scores ? (
        <div className="space-y-4" data-blind-result>
          <p>
            {tr
              ? "Aynı altı yanıt için ortalama kayıp. Düşük olan daha iyi."
              : "Mean loss on the same six answers, in nats. Lower is better."}
          </p>
          <table className="w-full text-right tabular-nums">
            <thead>
              <tr>
                <th className="text-left">Model</th>
                <th>{tr ? "6. yanıt" : "After 6"}</th>
                <th>{tr ? "18. yanıt" : "After 18"}</th>
              </tr>
            </thead>
            <tbody>
              {(["echo", "neural", "frequency"] as const).map((k) => (
                <tr className="border-t border-black/20" key={k}>
                  <th className="py-2 text-left font-normal">{labels[k][ix]}</th>
                  <td>{format.format(scores.early[k])}</td>
                  <td>{format.format(scores.late[k])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {tr
              ? "Bu sonuç yalnızca bu altı soru için geçerli. Birkaç yanıt sonucu tersine çevirebilir."
              : "This comparison covers just six questions. A few answers could reverse it."}
          </p>
          <details>
            <summary className="cursor-pointer py-2 underline">
              {tr ? "Tahminleri aç" : "Reveal the predictions"}
            </summary>
            <ol>
              {c.answers.map((a, j) => {
                const prompt = probes[j][tr ? 3 : 2];
                const percent = (p: number) => ((a === 0 ? p : 1 - p) * 100).toFixed(1) + "%";
                return (
                  <li key={j} className="border-t border-black/20 py-3">
                    {prompt[0]}
                    <div className="my-1 font-serif text-lg">{prompt[a + 1]}</div>Echo · {percent(c.early.echo[j])}{" "}
                    → {percent(c.late!.echo[j])}
                  </li>
                );
              })}
            </ol>
          </details>
        </div>
      ) : (
        <div className="space-y-2" data-blind-prompt={n} aria-live="polite">
          <p>
            {n + 1} / {probes.length}
          </p>
          <p className="pb-2 font-serif text-xl">{options[0]}</p>
          {([0, 1] as const).map((i) => {
            const choice = (n === 1 || n === 2 || n === 5 ? 1 - i : i) as 0 | 1;
            return (
              <button
                key={choice}
                data-blind-choice={choice}
                className={button}
                onClick={() =>
                  set((s) => (s.challenge ? { ...s, challenge: answerProbe(s.challenge, n, choice) } : s))
                }
              >
                {options[1 + choice]}
              </button>
            );
          })}
        </div>
      )}
      <p className="text-xs text-neutral-600">
        {tr
          ? "Bu testin yanıtları eğitime ve kayıp eğrisine girmez. Tahminler altı seçimden sonra açılır."
          : "Test answers stay out of training and the loss curve. Predictions are revealed after all six choices."}
      </p>
    </section>
  );
}
