"use client";
import { useRef, useEffect, useState, type ReactNode } from "react";
import { step } from "@/lib/steps";
import { decompose, predict } from "@/lib/first/model";
import { forecast, RETURN_DELAY, type Voyage } from "@/lib/first/voyage";
import { scenes, type Lang, type Pick } from "@/lib/first/story";
import { Mark } from "./Objects";
import s from "./First.module.css";

type Base = { v: Voyage; lang: Lang; close: () => void };
function Room({
  children,
  close,
  lang,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
  lang: Lang;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className={s.room}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header className={s.header}>
        <span className={s.logo}>ECHO</span>
        <button onClick={close} data-reflect-close>
          {lang === "tr" ? "Kapat" : "Close"}
          <Mark name="close" />
        </button>
      </header>
      <div className={s.stage}>
        <section className={s.reflect}>{children}</section>
      </div>
    </dialog>
  );
}

const confidence = (p: number) => Math.round(Math.max(p, 10000 - p) / 100);
export default function Reflection({
  v,
  lang,
  close,
  invite,
  start,
}: Base & { invite: () => void; start: number }) {
  const tr = lang === "tr";
  const all = scenes(lang);
  const [n, select] = useState(start),
    [mode, set] = useState<"honest" | "why" | "what">("honest");
  const [changes, change] = useState<number>();
  const quoteRef = useRef<HTMLQuoteElement>(null);
  useEffect(() => {
    if (mode !== "honest") quoteRef.current?.scrollIntoView({ block: "nearest" });
  }, [mode, changes]);
  const history = v.choices.slice(0, n + 1);
  const analysis = v.model === 2 ? decompose(history) : undefined;
  const j = analysis?.strongest.index ?? n;
  const sensitive = analysis?.effects.reduce((a, b) => Math.abs(a.delta) >= Math.abs(b.delta) ? a : b);
  const mask = changes ?? (1 << (sensitive?.index ?? n));
  const trial = history.map((p, i) => mask & (1 << i) ? (1 - p) as Pick : p);
  const f = v.forecasts[n]!,
    a = v.choices[n + 1]!,
    prev = v.choices[j]!;
  const scene = all[n + 1]!,
    past = all[j]!,
    match = f.call === a;
  const alt = analysis ? predict(trial) : forecast(trial, 1);
  const points = (b: number) => (b < 0 ? "−" : b > 0 ? "+" : "") +
    (Math.abs(b) / 100).toFixed(2).replace(".", tr ? "," : ".") + (tr ? " puan" : " pp");
  const percent = (p: number) => (tr ? "%" + (p / 100).toFixed(2).replace(".", ",") : (p / 100).toFixed(2) + "%");
  const title = tr ? "Yankınla tanış" : "Meet your Echo";
  const actions = tr
    ? [
        ["limonları topladın", "iskeleye yürüdün"],
        ["balıkçıya yardım ettin", "vapura koştun"],
        ["kuru yerini verdin", "saçağın altında kaldın"],
        ["şapkayı aldın", "yoluna devam ettin"],
      ]
    : [
        ["gathered the lemons", "walked to the pier"],
        ["helped the fisherman", "ran for the ferry"],
        ["gave up your spot", "stayed dry"],
        ["rowed out for the hat", "kept walking"],
      ];
  const then = actions[j]![prev];
  const stakes = tr
    ? ["Vapur kalkıyordu", "Tek kuru yer senindi", "Kürek çekmek on dakika sürecekti"]
    : ["The ferry was leaving", "There was one dry spot", "Rowing would take ten minutes"];
  const why =
    f.baseline !== undefined
      ? tr
        ? `${stakes[n]}. “${scene.options[0]}” için tahminim ${percent(f.baseline)} idi. Seçimlerinle ${percent(f.p)} oldu. En çok ağırlığı “${past.options[prev]}” seçimine verdim.`
        : `${stakes[n]}. My estimate for “${scene.options[0]}” went from ${percent(f.baseline)} to ${percent(f.p)}. The biggest clue was when you ${then}.`
      : tr
        ? `Bir önceki anda ${then}. Önümde sadece ${n + 1} seçimin vardı. Sonuncusuna en çok ağırlığı verdim.`
        : `You ${then}. I gave your latest choice the most weight.`;
  const what = analysis
    ? tr
      ? `Bu bir prova. “${scene.options[0]}” için tahminim ${percent(alt.p)} olurdu. Mühürlü tahminim ${percent(f.p)}. ${alt.call === f.call ? "Aynı seçeneği söylerdim." : "Bu kez diğer seçeneği söylerdim."}`
      : `I’d put “${scene.options[0]}” at ${percent(alt.p)}. My sealed estimate was ${percent(f.p)}. ${alt.call === f.call ? "I’d still make the same call." : "That would change my call."}`
    : tr
      ? `Önceki seçimin “${past.options[1 - prev]}” olsaydı bu kez “${scene.options[alt.call]}” derdim. Bu bir prova.`
      : `Had you chosen “${past.options[1 - prev]}”, I’d have guessed “${scene.options[alt.call]}”. The seal stays intact.`;
  const comments = tr
    ? [
        [
          "Acele ederken de birine vakit ayırdın.",
          "Vapura yetişmek ağır bastı. O anın senin için ne kadar önemli olduğunu bilemem.",
        ],
        [
          "Yağmurda kendi yerini verdin. Bu kez bedeli ıslanmaktı.",
          "Bu kez kuru kalmayı seçtin. Nedenini yalnızca sen biliyorsun.",
        ],
        [
          "Tanımadığın biri için bir daha denize açıldın.",
          "Kaybolan şapkanın peşinden gitmedin. Belki de o gün yeterince yol almıştın.",
        ],
      ]
    : [
        [
          "You made time for someone, even with the ferry leaving.",
          "You ran for the ferry. I can’t tell what missing it would have cost you.",
        ],
        [
          "You gave up your shelter. This time it cost you getting wet.",
          "You chose to stay dry. Only you know why.",
        ],
        [
          "You went back out to sea for a stranger.",
          "You let the hat drift away. Maybe you’d travelled far enough for one day.",
        ],
      ];
  const quote =
    mode === "honest"
      ? (tr
          ? match
            ? "Bunu bildim. "
            : "Burada yanıldım. "
          : match
            ? "I got this one right. "
            : "I got this one wrong. ") + comments[n]![a]
      : mode === "why"
        ? why
        : what;
  return (
    <Room lang={lang} close={close} title={title}>
      <div className={s.time}>{title}</div>
      <div className={s.rounds}>
        {v.forecasts.map((_, i) => (
          <button
            key={i}
            onClick={() => {
              select(i);
              change(undefined);
              set("honest");
            }}
            aria-pressed={n === i}
          >
            {all[i + 1]!.title}
          </button>
        ))}
      </div>
      <blockquote ref={quoteRef} aria-live="polite" key={n + mode}>
        {quote}
      </blockquote>
      {analysis && mode === "why" && (
        <div className={s.breakdown} data-decomposition>
          <div><span>{tr ? "Seçimlerinden önce" : "Before your choices"}</span><b>{percent(analysis.baseline)}</b></div>
          {analysis.effects.map(({ index, points: effect }) => (
            <div key={index} data-effect={index}>
              <span>{all[index]!.options[history[index]!]}</span><b>{points(effect)}</b>
            </div>
          ))}
          <div><span>{scene.options[0]}</span><b>{percent(f.p)}</b></div>
          <p>{tr
            ? `Her seçimin etkisini, yanıtları olası her sırada hesaba katarak puan cinsinden ölçtüm. Tek tek tersine çevirdiğim ${history.length} yanıtın ${analysis.reversals} tanesi tahminimi değiştirdi.`
            : `I averaged each choice’s effect in percentage points (pp) across every order of adding the answers. Reversing one answer at a time changed my call in ${analysis.reversals} of ${history.length} cases.`}</p>
        </div>
      )}
      {analysis && mode === "what" && (
        <div className={s.trial} data-trial>
          <p>{tr ? "Önceki seçimlerini değiştirip dene. Mühür aynı kalır." : "Try different answers. Your sealed guess stays intact."}</p>
          {history.map((original, i) => (
            <div role="group" aria-label={all[i]!.title} key={i}>
              {all[i]!.options.map((label, option) => (
                <button key={option} aria-pressed={option === trial[i]}
                  onClick={() => change(option === original ? mask & ~(1 << i) : mask | (1 << i))}>
                  {label}
                </button>
              ))}
            </div>
          ))}
          <button className={s.link} onClick={() => change(0)}>
            {tr ? "İlk seçimlerime dön" : "Restore my choices"}
          </button>
        </div>
      )}
      <div className={s.record}>
        <div>
          <span>{tr ? "Mühürlü tahmin" : "Sealed guess"}</span>
          <strong>{scene.options[f.call]}</strong>
        </div>
        <div>
          <span>{tr ? "Sen" : "You"}</span>
          <strong>{scene.options[a]}</strong>
        </div>
        {v.self && (
          <div>
            <span>{tr ? "Niyetin" : "Intention"}</span>
            <strong>{scene.options[v.self[n]!]}</strong>
          </div>
        )}
        <details>
          <summary>
            <Mark name="lock" /> {tr ? "Mühür" : "Seal"} {f.hash.slice(0, 8)} ·{" "}
            {tr ? "Model ağırlığı" : "Model weight"} {tr ? "%" : ""}
            {confidence(f.p)}
            {tr ? "" : "%"}
          </summary>
          <p>
            {f.spread !== undefined
              ? tr
                ? `27 olası davranış biçimini tarttım. Tahminlerin ağırlıklı standart sapması ${(f.spread / 100).toFixed(1).replace(".", ",")} puan. Niyetini ve arkadaşının tahminlerini kullanmadım. Doğruluğum henüz ölçülmedi.`
                : `I weighed 27 possible patterns. My guesses varied by ${(f.spread / 100).toFixed(1)} points (weighted standard deviation). I left out your intentions and friends’ guesses. My accuracy remains untested.`
              : tr
                ? "İki seçenek eşit başlar. Daha yeni seçimlerin etkisi daha güçlüdür. Bu oran gerçek hayattaki doğruluğumu göstermez."
                : "Both options start even. Recent choices count more. This number doesn’t measure my real-world accuracy."}
          </p>
          <code>{f.hash}</code>
        </details>
      </div>
      <div className={s.row}>
        <button className={s.secondary} data-why onClick={() => set("why")}>
          {tr ? "Neden böyle düşündün?" : "Why did you think that?"}
        </button>
        <button className={s.secondary} data-what onClick={() => set("what")}>
          {tr ? "Ya tersini yapsaydım?" : "What if I’d done the opposite?"}
        </button>
      </div>
      <button className={s.link} onClick={invite}>
        {tr ? "Bir de arkadaşıma sor" : "Ask a friend too"} <Mark />
      </button>
    </Room>
  );
}

export function Tomorrow({
  v,
  lang,
  close,
  ready,
  update,
}: Base & { ready: boolean; update: (next: Voyage) => void }) {
  const tr = lang === "tr",
    title = tr ? "Dönüş bileti" : "The return ticket";
  const options = tr ? ["Biletimi veririm", "Vapura binerim"] : ["Give up my ticket", "Board the ferry"];
  const guess = v.tomorrow!;
  const opens = new Date(v.created + RETURN_DELAY).toLocaleString(tr ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <Room lang={lang} title={title} close={close}>
      <div className={s.time}>
        {tr ? "İkinci mektup" : "Second letter"} <Mark name="lock" /> <code>{guess.hash.slice(0, 8)}</code>
      </div>
      <h1>{title}</h1>
      {!ready ? (
        <>
          <p className={s.body}>
            {tr
              ? `Yeni bir seçim seni bekliyor. ${opens} itibarıyla bu cihazda tekrar açabilirsin. Kaydın ilk gününden itibaren yedi gün geçerli.`
              : `A new decision awaits. Reopen this page on this device from ${opens}. Your save lasts seven days from the start.`}
          </p>
          <button className={s.primary} onClick={close}>
            {tr ? "Görüşürüz" : "See you then"}
          </button>
        </>
      ) : (
        <>
          <p className={s.body}>
            {tr
              ? "Sabah seferinde son bileti aldın. Dün yağmurda bekleyen yolcu limana koşarak geldi. Bir sonraki vapur iki saat sonra."
              : "You have the last ticket. Yesterday’s passenger comes running down the pier. The next crossing is two hours away."}
          </p>
          {v.revisit === undefined ? (
            <div className={s.choices}>
              {([0, 1] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    update({ ...v, revisit: p });
                    step("ferry_returned");
                  }}
                >
                  {options[p]}
                  <Mark />
                </button>
              ))}
            </div>
          ) : (
            <div className={s.record}>
              <div>
                <span>ECHO</span>
                {options[guess.call]}
              </div>
              <div>
                <span>{tr ? "Sen" : "You"}</span>
                {options[v.revisit]}
              </div>
              <p>
                {tr
                  ? "Bu tahmin ilk günün dört kararından geldi. Arkadaş turun ayrı kalır."
                  : "This guess used yesterday’s four choices. Your friend round stays separate."}
              </p>
            </div>
          )}
        </>
      )}
    </Room>
  );
}
