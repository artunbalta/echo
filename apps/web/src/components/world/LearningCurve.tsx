"use client";

import { useMemo, useState } from "react";
import { learningRows } from "@/lib/knowable/learning";
import type { Visit } from "@/lib/knowable/visit";
import s from "./LearningCurve.module.css";

type Row = ReturnType<typeof learningRows>[number];
type Scope = "all" | Row["kind"];
const models = ["loss", "baselineLoss", "neuralLoss"] as const;
const probability = { loss: "p", baselineLoss: "baseline", neuralLoss: "neural" } as const;
type Model = (typeof models)[number];
type Values = Record<Model, number>;
type Point = { row: Row; mean: Values };

// Filters select already scored events. They never replay the model or change its evidence.
function series(rows: Row[]): Point[] {
  const sums = { loss: 0, baselineLoss: 0, neuralLoss: 0 };
  return rows.map((row, i) => {
    for (const m of models) sums[m] += row[m];
    const n = i + 1;
    return {
      row,
      mean: { loss: sums.loss / n, baselineLoss: sums.baselineLoss / n, neuralLoss: sums.neuralLoss / n },
    };
  });
}

// Same cumulative series as the main chart. The full curve stays one tap
// away while the game keeps the active conversation mounted.
export function LiveLoss({ state, tr, open }: { state: Visit; tr: boolean; open: () => void }) {
  const values = useMemo(() => series(learningRows(state, tr)).map((p) => p.mean.loss), [state, tr]);
  if (values.length < 2) return null;
  const top = Math.max(0.7, ...values);
  const y = (v: number) => 30 - (27 * v) / top;
  const latest = values[values.length - 1];
  return (
    <button
      type="button"
      data-live-loss
      onClick={open}
      className="mb-3 flex min-h-11 w-full items-center justify-between gap-2 border-t border-black/20 text-[13px] tabular-nums"
    >
      <span>
        {tr ? "Ortalama kayıp" : "Mean loss"} ·{" "}
        {latest.toLocaleString(tr ? "tr-TR" : "en", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
      </span>
      <svg width="118" height="34" viewBox="0 0 118 34" aria-hidden="true">
        <polyline
          points={values.map((v, i) => 1 + (i * 113) / (values.length - 1) + "," + y(v)).join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="114" cy={y(latest)} r="2.5" fill="currentColor" />
      </svg>
    </button>
  );
}

function download(points: Point[]) {
  // Numeric event order and picks only. Display strings and resident names stay outside the file.
  const csv = [
    "index,event_id,kind,first_encounter,ignored,option_count,chosen_index," +
      "echo_nll,frequency_nll,network_nll,mean_echo_nll,mean_frequency_nll,mean_network_nll,network_no_trace_nll," +
      "echo_probabilities,frequency_probabilities,network_probabilities,network_no_trace_probabilities,prior_probabilities,weight_prior,weight_frequency,weight_network,weight_no_trace",
    ...points.map(({ row, mean }, i) =>
      [
        i + 1,
        row.id,
        row.kind === "story" ? "story" : "object",
        +row.fresh,
        +row.ignored,
        row.p.length,
        row.pick,
        ...models.map((m) => row[m]),
        ...models.map((m) => mean[m]),
        row.ablatedLoss,
        ...[row.p, row.baseline, row.neural, row.ablated, row.prior].map((values) => values.join("|")),
        ...row.mix,
      ].join(","),
    ),
  ].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "echo-loss.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function axisTop(max: number) {
  if (!max) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  return (Math.ceil((max / power) * 2) * power) / 2;
}

function Graph({
  points,
  index,
  choose,
  cumulative,
  tr,
}: {
  points: Point[];
  index: number;
  choose: (n: number) => void;
  cumulative: boolean;
  tr: boolean;
}) {
  const last = points.length - 1;
  const values = points.map((p) => (cumulative ? p.mean : p.row));
  const selected = values[index];
  let max = 0;
  for (const v of values) for (const m of models) max = Math.max(max, v[m]);
  const ceiling = axisTop(max);
  const x = (i: number) => (last ? (100 * i) / last : 50);
  const y = (v: number) => 100 * (1 - v / ceiling);
  const tick = useMemo(
    () => new Intl.NumberFormat(tr ? "tr-TR" : "en", { maximumSignificantDigits: 3 }),
    [tr],
  );
  const label = tr ? "Seçimi incele" : "Inspect a choice";
  const summary = tr
    ? `${index + 1} / ${points.length}. Yankın ${tick.format(selected.loss)}, sıklık ${tick.format(selected.baselineLoss)}, ağ ${tick.format(selected.neuralLoss)}.`
    : `${index + 1} of ${points.length}. Echo ${tick.format(selected.loss)}, frequency ${tick.format(selected.baselineLoss)}, network ${tick.format(selected.neuralLoss)}.`;

  return (
    <div className={s.chart}>
      <div aria-hidden="true" className={s.scale}>
        {[ceiling, ceiling / 2, 0].map((v, i) => (
          <span key={i} style={{ top: `${50 * i}%` }}>
            {tick.format(v)}
          </span>
        ))}
      </div>
      <div className={s.plot}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0H100M0 50H100M0 100H100" className={s.grid} />
          {last > 0 &&
            models.map((m) => (
              <polyline
                key={m}
                className={s[m]}
                points={values.map((v, i) => x(i) + "," + y(v[m])).join(" ")}
              />
            ))}
        </svg>
        <div aria-hidden="true" className={s.cursor} style={{ left: `${x(index)}%` }}>
          {models.map((m) => (
            <i key={m} className={s[m]} style={{ top: `${y(selected[m])}%` }} />
          ))}
        </div>
        {last > 0 && (
          <input
            type="range"
            data-learning-index
            min="1"
            max={points.length}
            step="1"
            value={index + 1}
            aria-label={label}
            aria-valuetext={summary}
            onChange={(e) => choose(e.currentTarget.valueAsNumber - 1)}
          />
        )}
      </div>
    </div>
  );
}

export default function LearningCurve({ state, tr }: { state: Visit; tr: boolean }) {
  const [scope, setScope] = useState<Scope>("all");
  const [fresh, setFresh] = useState(false);
  const [cumulative, setCumulative] = useState(true);
  const [pinned, setPinned] = useState<number | null>(null);
  const rows = useMemo(() => learningRows(state, tr), [state, tr]);
  const points = useMemo(
    () => series(rows.filter((r) => (scope === "all" || scope === r.kind) && (!fresh || r.fresh))),
    [rows, scope, fresh],
  );
  const count = points.length;
  const controlMean = points.reduce((sum, p) => sum + p.row.ablatedLoss, 0) / (count || 1);
  const found = pinned === null ? -1 : points.findIndex((p) => p.row.id === pinned);
  const index = found < 0 ? count - 1 : found;
  const point = points[index];
  const names: Record<Model, string> = tr
    ? { loss: "Yankın", baselineLoss: "Sıklık", neuralLoss: "Sinir ağı" }
    : { loss: "Echo", baselineLoss: "Frequency", neuralLoss: "Network" };
  const decimal = useMemo(
    () => new Intl.NumberFormat(tr ? "tr-TR" : "en", { maximumFractionDigits: 3, minimumFractionDigits: 3 }),
    [tr],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(tr ? "tr-TR" : "en", { style: "percent", maximumFractionDigits: 1 }),
    [tr],
  );
  const choose = (i: number) => setPinned(i === count - 1 ? null : points[i].row.id);
  const kind = (row: Row) => (row.kind === "story" ? (tr ? "Hikâye" : "Story") : tr ? "Eylem" : "Action");
  const heading = tr ? "Tahmin kaybı" : "Prediction loss";

  return (
    <section
      id="learning-curve"
      data-learning-curve
      data-learning-count={rows.length}
      data-learning-visible={count}
      className={s.curve}
      lang={tr ? "tr" : "en"}
      aria-label={heading}
      tabIndex={-1}
    >
      <div className={s.head}>
        <h3>{heading}</h3>
        <span>{tr ? `${count} seçim` : `${count} ${count === 1 ? "choice" : "choices"}`}</span>
      </div>
      {rows.length === 0 ? (
        <p>
          {tr
            ? "Köyden bir notu kendin yanıtla ya da birden çok eylem sunan bir nesnede seçim yap. Seçiminden önce kaydedilmiş ilk tahmin burada görünecek."
            : "Answer a village note yourself or choose between actions on an object. Echo’s prediction will appear here after you choose."}
        </p>
      ) : (
        <>
          <p>{tr ? "Düşük kayıp daha iyi bir tahmin demek." : "Lower loss means a better prediction."}</p>
          <div className={s.filters}>
            <select
              aria-label={tr ? "Seçim türü" : "Choice type"}
              value={scope}
              onChange={(e) => {
                setScope(e.currentTarget.value as Scope);
                setPinned(null);
              }}
            >
              <option value="all">{tr ? "Tümü" : "All choices"}</option>
              <option value="story">{tr ? "Hikâyeler" : "Stories"}</option>
              <option value="object">{tr ? "Eylemler" : "Actions"}</option>
            </select>
            <select
              aria-label={tr ? "Grafik ölçüsü" : "Chart measure"}
              value={cumulative ? "mean" : "raw"}
              onChange={(e) => setCumulative(e.currentTarget.value === "mean")}
            >
              <option value="mean">{tr ? "Birikimli ortalama" : "Running mean"}</option>
              <option value="raw">{tr ? "Her seçim" : "Per choice"}</option>
            </select>
          </div>
          <label className={s.toggle}>
            <input
              type="checkbox"
              checked={fresh}
              onChange={(e) => {
                setFresh(e.currentTarget.checked);
                setPinned(null);
              }}
            />
            {tr ? "Yalnızca ilk karşılaşmalar" : "First encounters only"}
          </label>
          {!point ? (
            <div className={s.empty}>
              <p>{tr ? "Bu filtrelerle eşleşen seçim yok." : "No choices match these filters."}</p>
              <button
                type="button"
                onClick={() => {
                  setScope("all");
                  setFresh(false);
                  setPinned(null);
                }}
              >
                {tr ? "Tümünü göster" : "Show all choices"}
              </button>
            </div>
          ) : (
            <>
              <Graph points={points} index={index} choose={choose} cumulative={cumulative} tr={tr} />
              <div className={s.scrub}>
                <button
                  type="button"
                  aria-label={tr ? "Önceki seçim" : "Previous choice"}
                  disabled={!index}
                  onClick={() => choose(index - 1)}
                >
                  <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
                    <path d="M19 8H1L8 1M1 8L8 15" />
                  </svg>
                </button>
                <span>
                  {tr ? "Seçim" : "Choice"} {index + 1} / {count}
                </span>
                <button
                  type="button"
                  aria-label={tr ? "Sonraki seçim" : "Next choice"}
                  disabled={index === count - 1}
                  onClick={() => choose(index + 1)}
                >
                  <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
                    <path d="M1 8H19L12 1M19 8L12 15" />
                  </svg>
                </button>
              </div>
              <div aria-live="polite" aria-atomic="true" data-learning-inspect={point.row.id}>
                <p className={s.context}>
                  {kind(point.row)} · {point.row.label}
                  {point.row.fresh && (tr ? " · İlk kez" : " · First encounter")}
                </p>
                <p className={s.chosen}>{point.row.chosen}</p>
                {point.row.ignored && (
                  <p className={s.note}>
                    {tr
                      ? "Bu seçim burada kalır. Gelecekteki tahminlerde kullanılmaz."
                      : "This score stays here. Echo leaves this choice out of future predictions."}
                  </p>
                )}
              </div>
              <table
                className={s.scores}
                aria-label={
                  tr
                    ? "Seçtiğin yanıtın olasılığı ve nat cinsinden tahmin kaybı"
                    : "Probability assigned to your choice and prediction loss in nats"
                }
              >
                <thead>
                  <tr>
                    <th scope="col">Model</th>
                    <th scope="col">{tr ? "Olasılık" : "Chance"}</th>
                    <th scope="col" className={!cumulative ? s.active : undefined}>
                      {tr ? "Kayıp" : "Loss"}
                    </th>
                    <th scope="col" className={cumulative ? s.active : undefined}>
                      {tr ? "Ort." : "Mean"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((m) => (
                    <tr key={m}>
                      <th scope="row">
                        <svg width="18" height="10" aria-hidden="true">
                          <path className={s[m]} d="M0 5H18" />
                        </svg>
                        {names[m]}
                      </th>
                      <td>{percent.format(point.row[probability[m]][point.row.pick])}</td>
                      <td className={!cumulative ? s.active : undefined}>{decimal.format(point.row[m])}</td>
                      <td className={cumulative ? s.active : undefined}>{decimal.format(point.mean[m])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={s.note}>
                {tr
                  ? "Değerler nat cinsinden. Kısa bir geçmiş, öğrenmeyi göstermeye yetmez."
                  : "Loss is in nats. A short history can’t establish that Echo is learning."}
              </p>
              {point.row.local && (
                <p className={s.note} data-context-comparison>
                  {tr ? "Seçtiğin yanıta köy ipuçları olmadan " : "For the reply you chose, Echo gave "}
                  {percent.format(point.row.pick === 0 ? point.row.local.base : 1 - point.row.local.base)}
                  {tr ? ", ipuçlarıyla " : " without village context and "}
                  {percent.format(point.row.p[point.row.pick])}
                  {tr ? " olasılık verdi." : " with it."}
                </p>
              )}
              <details className={s.details} data-mixture>
                <summary>
                  {tr ? "Yankım bu tahmini nasıl yaptı?" : "How did Echo make this forecast?"}
                </summary>
                <p>
                  {tr
                    ? "Ağırlıklar yanıtından önce belirlenir. Yankın önceki kararlarını ve izin verdiysen köydeki davranışlarını kullanır."
                    : "Weights are fixed before you choose. Echo uses earlier replies and, with your permission, patterns from your village visits."}
                </p>
                <table className={s.scores}>
                  <thead>
                    <tr>
                      <th scope="col">Model</th>
                      <th scope="col">{tr ? "Olasılık" : "Chance"}</th>
                      <th scope="col">{tr ? "Ağırlık" : "Weight"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[point.row.prior, point.row.baseline, point.row.neural, point.row.ablated].map(
                      (dist, i) => (
                        <tr key={i}>
                          <th scope="row">
                            {
                              [
                                tr ? "Köy kuralları" : "Village rules",
                                names.baselineLoss,
                                names.neuralLoss,
                                tr ? "İzsiz ağ" : "No trace",
                              ][i]
                            }
                          </th>
                          <td>{percent.format(dist[point.row.pick])}</td>
                          <td>{percent.format(point.row.mix[i])}</td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </details>
              <details className={s.details} data-trace-comparison>
                <summary>{tr ? "Son davranışlarım işe yaradı mı?" : "Did recent activity help?"}</summary>
                <p>
                  {tr
                    ? "İki ağ aynı seçimlerle eğitildi. Yalnızca biri yakın geçmişi de gördü. Filtredeki tüm seçimlerin ortalama kaybı aşağıda."
                    : "Two networks trained on the same choices. Only one saw recent activity as an input. These means cover all filtered choices."}
                </p>
                <table className={s.scores}>
                  <tbody>
                    <tr>
                      <th scope="row">{tr ? "Yakın geçmişle" : "With recent activity"}</th>
                      <td>{decimal.format(points[count - 1].mean.neuralLoss)}</td>
                    </tr>
                    <tr>
                      <th scope="row">{tr ? "Yakın geçmiş olmadan" : "Without recent activity"}</th>
                      <td>{decimal.format(controlMean)}</td>
                    </tr>
                  </tbody>
                </table>
              </details>
              <details className={s.details}>
                <summary>{tr ? "Seçeneklerin olasılıkları" : "All option probabilities"}</summary>
                <table className={s.scores}>
                  <thead>
                    <tr>
                      <th scope="col">{tr ? "Seçenek" : "Option"}</th>
                      {models.map((m) => (
                        <th key={m} scope="col">
                          {names[m]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {point.row.choices.map((choice, i) => (
                      <tr key={i} className={point.row.pick === i ? s.active : undefined}>
                        <th scope="row">{choice}</th>
                        {[point.row.p, point.row.baseline, point.row.neural].map((arr, k) => (
                          <td key={k}>{percent.format(arr[i])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
              <details className={s.details}>
                <summary>{tr ? "Nasıl hesaplanır?" : "How is this scored?"}</summary>
                <p>
                  {tr
                    ? "Her tahmin sen seçmeden önce yapıldı. Olasılık sütunu modelin seçtiğin yanıta biçtiği olasılığı gösterir. Kayıp bu olasılığın doğal logaritmasının eksisidir. Model hatalı bir tahmine çok güvendiyse kayıp yükselir."
                    : "We score the forecast made before you chose. Chance shows the probability given to what you picked. Loss is its negative natural logarithm. A confident mistake costs more."}
                </p>
                <p>
                  {tr
                    ? "Yankın kullanılan tahmini, notlardaki ağ üç hazır model ve cihazda öğrenen ağın tahminini, sıklık ise aynı türdeki önceki seçimlerine göre yapılan tahmini gösterir."
                    : "Echo is the forecast used in play. For notes, Network combines three pretrained networks with your online network. The diagram shows the online part. Frequency uses your past choices of the same type."}
                </p>
                <p>
                  {tr
                    ? "Ortalama, seçili karara kadar filtreye uyan kayıtları içerir. İlk karşılaşmalar filtresi her durum için yalnızca ilk kararını gösterir. Yankına bıraktığın seçimler sayılmaz."
                    : "The mean includes matching choices up to the selected point. The first encounters filter keeps the first recorded choice for a note or action menu in retained memory. Choices delegated to Echo are excluded."}
                </p>
              </details>
              <p className={s.note}>
                {tr
                  ? "CSV, filtrelenmiş olay numaralarını, seçenek sayılarını, sıfırdan başlayan seçim indekslerini ve kayıpları, olasılıkları ve model ağırlıklarını içerir. Dosya seçimlerini açığa çıkarabilir."
                  : "The CSV includes filtered event IDs, option counts, zero-based picks, losses, probabilities and model weights. This file can reveal your choices."}
              </p>
              <button
                className={s.download}
                data-learning-download
                type="button"
                onClick={() => download(points)}
              >
                {tr ? "Filtrelenmiş puanları indir (CSV)" : "Download filtered scores (CSV)"}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
