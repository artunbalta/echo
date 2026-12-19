"use client";

import { useMemo, useState } from "react";
import { networkView } from "@/lib/knowable/learning";
import type { Visit } from "@/lib/knowable/visit";
import s from "./NetworkView.module.css";

type Probe = NonNullable<ReturnType<typeof networkView>>;
type Link = { id: number; value: number; weight: number; term: number };

function strongest(values: readonly number[], weights: readonly number[]) {
  return values
    .map((value, id) => ({ id, value, weight: weights[id]!, term: value * weights[id]! }))
    .filter(({ term }) => Number.isFinite(term) && term !== 0)
    .sort((a, b) => Math.abs(b.term) - Math.abs(a.term) || a.id - b.id)
    .slice(0, 4);
}

const row = (index: number, count: number) => (100 * (index + 0.5)) / count;

/** Width is proportional to the magnitude of the signed term at the receiving
 * unit, with separate scales on each side. The two layers have different units. */
function edge(link: Link, scale: number, x1: number, y1: number, x2: number, y2: number) {
  const mid = (x1 + x2) / 2;
  return (
    <path
      key={link.id}
      d={`M ${x1},${y1} C ${mid},${y1} ${mid},${y2} ${x2},${y2}`}
      vectorEffect="non-scaling-stroke"
      strokeDasharray={link.term < 0 ? "4 3" : undefined}
      strokeWidth={0.8 + 2.7 * Math.abs(link.term / scale)}
    />
  );
}

function ProbeView({ data, tr }: { data: Probe; tr: boolean }) {
  const [choice, choose] = useState<number | null>(null);
  const [selected, select] = useState<number | null>(null);
  const pick = (turkish: string, english: string) => (tr ? turkish : english);
  const locale = tr ? "tr-TR" : "en-US";
  const decimal = new Intl.NumberFormat(locale, { maximumSignificantDigits: 3 });
  const scientific = new Intl.NumberFormat(locale, { notation: "scientific", maximumSignificantDigits: 2 });
  const formatNumber = (n: number) =>
    (n && (Math.abs(n) < 0.001 || Math.abs(n) >= 1000) ? scientific : decimal).format(n);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const signed = (n: number) => (n > 0 ? "+" : "") + formatNumber(n);
  const output =
    choice !== null && data.choices[choice] !== undefined ? choice : data.p.indexOf(Math.max(...data.p));
  const units = strongest(data.hidden, data.outputWeights[output]!);
  const unit = units.find((link) => link.id === selected) ?? units[0];
  const center = row(unit ? units.indexOf(unit) : 0, Math.max(units.length, 1));
  const inputs = unit
    ? strongest(
        data.features.map((f) => f.value),
        data.inputWeights[unit.id]!,
      )
    : [];
  const chooseOutput = (i: number) => {
    choose(i);
    select(null);
  };
  const unitName = pick("Birim", "Unit");
  const inputName = pick("Girdi", "Input");
  const probability = (i: number) => percent.format(data.p[i]!);
  const contribution = pick("Katkı", "Contribution");
  const unitLabel = pick("Bir birim seç", "Select a unit");
  return (
    <div className={s.body}>
      <p className={s.title}>{data.label}</p>
      <p>
        {pick(
          "Sinir ağı öğrendikten sonra aynı durumu yeniden değerlendiriyor. Puan için ilk tahmin kullanılır.",
          "The neural network revisits this situation after learning. The score still uses the original forecast.",
        )}
      </p>
      {data.choices.length <= 3 ? (
        <div className={s.options} role="group" aria-label={pick("Yanıt seç", "Choose an answer")}>
          {data.choices.map((name, i) => (
            <button
              key={i}
              type="button"
              data-network-choice={i}
              aria-pressed={i === output}
              onClick={() => chooseOutput(i)}
            >
              <span>{name}</span>
              <span>{probability(i)}</span>
            </button>
          ))}
        </div>
      ) : (
        <label className={s.dropdown}>
          {pick("Yanıt seç", "Choose an answer")}
          <select data-network-choice="" value={output} onChange={(e) => chooseOutput(Number(e.target.value))}>
            {data.choices.map((name, i) => (
              <option key={i} value={i}>
                {probability(i)} · {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!unit ? (
        <p className={s.note}>
          {pick(
            "Bu yanıt için sıfırdan farklı bir birim katkısı yok.",
            "No units contribute a nonzero term to this answer.",
          )}
        </p>
      ) : (
        <>
          <div className={s.axes} aria-hidden="true">
            <span>{pick("Girdiler", "Inputs")}</span>
            <span>{pick("Birimler", "Units")}</span>
            <span>{pick("Yanıt", "Answer")}</span>
          </div>
          <div
            className={s.plot}
            style={{ height: Math.max(units.length, inputs.length, 1) * 44 }}
            role="group"
            aria-label={unitLabel}
          >
            <svg
              viewBox="0 0 100 100"
              stroke="currentColor"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <g data-network-incoming="">
                {inputs.map((link, i) => edge(link, inputs[0]!.term, 36, row(i, inputs.length), 61, center))}
              </g>
              <g data-network-outgoing="">
                {units.map((link, i) => edge(link, units[0]!.term, 61, row(i, units.length), 90, 50))}
              </g>
            </svg>
            {inputs.map((link, i) => (
              <div
                className={s.input}
                key={link.id}
                data-network-input={link.id}
                style={{ top: row(i, inputs.length) + "%" }}
                title={data.features[link.id]!.name}
              >
                <span>{data.features[link.id]!.name}</span>
              </div>
            ))}
            {units.map((link, i) => (
              <button
                type="button"
                key={link.id}
                className={s.unit}
                data-network-unit={link.id}
                aria-pressed={link === unit}
                aria-label={unitName + " " + (link.id + 1)}
                style={{ top: row(i, units.length) + "%" }}
                onClick={() => select(link.id)}
              >
                <span>{link.id + 1}</span>
              </button>
            ))}
            <span className={s.output} aria-hidden="true">
              {probability(output)}
            </span>
          </div>
          <div className={s.formula} aria-live="polite" aria-atomic="true" data-network-term="">
            <span>
              {unitName} {unit.id + 1}
            </span>
            <span>{pick("Ağırlık", "Weight")}</span>
            <span>{contribution}</span>
            <b>{formatNumber(unit.value)}</b>
            <b>× {formatNumber(unit.weight)}</b>
            <b>≈ {signed(unit.term)}</b>
          </div>
          <p className={s.note}>
            {pick(
              "Bir birim seç. Her katmanda en güçlü dört katkıyı gösteriyoruz. Düz çizgi artı, kesik çizgi eksi. Kalın çizgiler daha büyük katkıları gösterir.",
              "Select a unit. Each layer shows up to four of its strongest contributions. Solid lines add, dashed lines subtract. Thicker lines show larger contributions.",
            )}
          </p>
          <details className={s.math}>
            <summary>{pick("Hesabı incele", "Inspect the calculation")}</summary>
            <p>
              {unitName} {unit.id + 1} · {data.choices[output]}
            </p>
            <p>
              {pick(
                "Birimin etkinliğini bağlantı ağırlığıyla çarptığında bu yanıtın ham puanına katkısını bulursun.",
                "Multiply the unit’s activation by the connection weight to get its contribution to this answer’s raw score.",
              )}
            </p>
            {inputs.length > 0 && (
              <table>
                <caption>
                  {tr ? unit.id + 1 + ". birime gelen katkılar" : "Contributions into unit " + (unit.id + 1)}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{inputName}</th>
                    <th scope="col">{pick("Değer", "Value")}</th>
                    <th scope="col">{pick("Ağırlık", "Weight")}</th>
                    <th scope="col">{pick("Katkı", "Term")}</th>
                  </tr>
                </thead>
                <tbody>
                  {inputs.map((link) => (
                    <tr key={link.id}>
                      <th scope="row">{data.features[link.id]!.name}</th>
                      <td>{formatNumber(link.value)}</td>
                      <td>{formatNumber(link.weight)}</td>
                      <td>{signed(link.term)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p>
              {pick(
                "Sayılar yuvarlanır. Olasılıklar tüm ağdan hesaplanır. Birimler yalnızca modelin yaptığı hesapları gösterir.",
                "Values are rounded. Probabilities use the whole network. The units describe calculations inside this model.",
              )}
            </p>
          </details>
        </>
      )}
    </div>
  );
}

export default function NetworkView({ state, tr }: { state: Visit; tr: boolean }) {
  const data = useMemo(() => networkView(state, tr), [state, tr]);
  return (
    <details data-network-view="" className={s.view}>
      <summary>
        <span>{tr ? "Cihazdaki öğrenen ağ" : "Online neural network"}</span>
        {data && (
          <span>
            {data.steps} {tr ? "güncelleme" : data.steps === 1 ? "update" : "updates"}
          </span>
        )}
      </summary>
      {data ? (
        <ProbeView key={data.label} data={data} tr={tr} />
      ) : (
        <p className={s.empty}>
          {tr
            ? "Ağın öğrendiği bir seçim olduğunda bağlantılarını burada görebilirsin."
            : "Once the network learns from an eligible choice, you can inspect its connections here."}
        </p>
      )}
    </details>
  );
}
