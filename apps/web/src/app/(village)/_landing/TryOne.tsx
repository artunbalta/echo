"use client";

import { useRef, useState } from "react";
import { useLang, type Lang } from "@/lib/lang";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { pouchOutline, pouchStrokes } from "./pouch";
import s from "./Rule.module.css";

type First = "take" | "leave" | "owner";
type Second = "one" | "three" | "pass";
type Stage = "ask1" | "seen" | "ask2" | "opened";

// Commit the prediction at the first choice. No random input or second answer enters this rule.
const callFrom = (first: First): "one" | "three" => (first === "take" ? "three" : "one");

const COPY = {
  en: {
    title: "Two choices. One simple rule.",
    ask1: "A pouch of gold lies in the grass. No one is watching. What do you do?",
    first: { take: "Take it", leave: "Leave it", owner: "Look for the owner" },
    sawWhat: { take: "You took the gold.", leave: "You left the gold.", owner: "You looked for the owner." },
    sealed: "ECHO used that choice to predict your next move. The envelope is sealed.",
    next: "Next choice",
    ask2: "A honey stall stands unattended. The sign says “One jar each.” What do you do?",
    second: { one: "Take one jar", three: "Take three jars", pass: "Walk past" },
    wrote: "Before you chose, ECHO wrote",
    call: { one: "“You’ll take one jar.”", three: "“You’ll take three jars.”" },
    right: "It was right.",
    wrong: "It guessed wrong.",
    after: "The rule in this demo predicts three jars if you took the gold and one if you didn’t.",
    play: "Enter the world",
    again: "Try again",
  },
  tr: {
    title: "İki seçim. Tek bir kural.",
    ask1: "Otların arasında bir kese altın var. Kimse bakmıyor. Ne yaparsın?",
    first: { take: "Alırım", leave: "Bırakırım", owner: "Sahibini ararım" },
    sawWhat: { take: "Altını aldın.", leave: "Altını bıraktın.", owner: "Sahibini aradın." },
    sealed: "ECHO bu seçimine bakarak bir sonraki hamleni tahmin etti. Zarf mühürlendi.",
    next: "İkinci seçim",
    ask2: "Bal tezgâhının başında kimse yok. Tabelada “Kişi başı bir kavanoz” yazıyor. Ne yaparsın?",
    second: { one: "Bir kavanoz alırım", three: "Üç kavanoz alırım", pass: "Geçip giderim" },
    wrote: "Sen seçmeden önce ECHO şöyle yazdı",
    call: { one: "“Bir kavanoz alacaksın.”", three: "“Üç kavanoz alacaksın.”" },
    right: "Doğru bildi.",
    wrong: "Yanıldı.",
    after: "Bu örneğin kuralına göre altını aldıysan üç kavanoz, almadıysan bir kavanoz alacağın tahmin ediliyor.",
    play: "Dünyaya gir",
    again: "Tekrar dene",
  },
} satisfies Record<Lang, object>;

export default function TryOne() {
  const lang = useLang();
  const copy = COPY[lang];
  const [stage, setStage] = useState<Stage>("ask1");
  const [prediction, setPrediction] = useState<{ first: First; called: ReturnType<typeof callFrom> }>();
  const [second, setSecond] = useState<Second>();
  const prompt = useRef<HTMLDivElement>(null);
  const first = prediction?.first;
  const called = prediction?.called;
  function show(next: Stage) {
    setStage(next);
    prompt.current?.focus({ preventScroll: true });
    // Keep short screens on the new scene when answering from the very last row.
    prompt.current?.closest("section")?.scrollIntoView({ block: "nearest" });
  }
  const next = (
    <svg aria-hidden="true" width="25" height="20" viewBox="0 0 25 20" fill="none" stroke="currentColor" strokeWidth="1.45">
      <path d="M1 10H23M14 1L23 10 14 19" />
    </svg>
  );
  return (
    <section id="how" lang={lang} aria-labelledby="rule-title" className={s.rule}>
      <h2 id="rule-title">{copy.title}</h2>
      <div className={s.body}>
        <svg
          className={s.art}
          viewBox="0 0 480 300"
          stroke="black"
          strokeWidth="2.4"
          fill="white"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <g key={stage} className={s.enter}>
            {stage === "ask1" ? (
              <Pouch />
            ) : stage === "ask2" ? (
              <Honey />
            ) : (
              <Envelope open={stage === "opened"} count={called === "three" ? 3 : 1} />
            )}
          </g>
        </svg>
        <div className={s.prompt} ref={prompt} tabIndex={-1} aria-live="polite" aria-atomic="true">
          {stage === "ask1" && (
            <>
              <p className={s.question}>{copy.ask1}</p>
              {(Object.keys(copy.first) as First[]).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  data-choice={choice}
                  onClick={() => {
                    setPrediction({ first: choice, called: callFrom(choice) });
                    show("seen");
                  }}
                >
                  {copy.first[choice]}
                  {next}
                </button>
              ))}
            </>
          )}
          {stage === "seen" && first && (
            <>
              <p className={s.question} data-saw={first}>
                {copy.sawWhat[first]}
              </p>
              <p>{copy.sealed}</p>
              <button className={s.action} type="button" data-next onClick={() => show("ask2")}>
                {copy.next}
                {next}
              </button>
            </>
          )}
          {stage === "ask2" && (
            <>
              <p className={s.question}>{copy.ask2}</p>
              {(Object.keys(copy.second) as Second[]).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  data-choice={choice}
                  onClick={() => {
                    setSecond(choice);
                    show("opened");
                  }}
                >
                  {copy.second[choice]}
                  {next}
                </button>
              ))}
            </>
          )}
          {stage === "opened" && second && called && (
            <>
              <div data-call={called} data-right={second === called}>
                <p>{copy.wrote}</p>
                <p className={s.question}>{copy.call[called]}</p>
                <p>
                  <strong>{second === called ? copy.right : copy.wrong}</strong> {copy.after}
                </p>
              </div>
              <div className={s.actions}>
                <a href={OPEN_VILLAGE_PATH} className={s.action}>
                  {copy.play}
                  {next}
                </a>
                <button
                  type="button"
                  data-again
                  onClick={() => {
                    setPrediction(undefined);
                    setSecond(undefined);
                    show("ask1");
                  }}
                >
                  {copy.again}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Pouch() {
  return (
    <g transform="translate(228 262) rotate(4) scale(1.36)" fill="#000" stroke="none">
      <path d={pouchOutline} />
      {pouchStrokes.map(({ d, width, white }) => (
        <path key={d} d={d} strokeWidth={width} stroke={white ? "#fff" : "#000"} fill="none" />
      ))}
    </g>
  );
}

function Jar() {
  return (
    <g fill="#000" stroke="none">
      <path d="M-39 -112Q0 -116 39 -112L40 -98H-40Z" />
      <path d="M-35 -94H35C34 -81 48 -84 48 -64V-11Q48 0 35 0H-35Q-48 0 -48 -11V-64C-48 -84 -34 -81 -35 -94Z" />
      <path d="M-27 -79Q-38 -75 -38 -61V-34" fill="none" stroke="white" strokeWidth="4" />
      <path d="M4 -71C0 -61 -11 -48 -11 -39A15 15 0 0 0 19 -39C19 -48 8 -61 4 -71Z" fill="white" />
    </g>
  );
}

function Honey() {
  return (
    <>
      {[94, 240, 386].map((x) => (
        <g key={x} transform={`translate(${x} 223) scale(1.3)`}>
          <Jar />
        </g>
      ))}
    </>
  );
}

function Envelope({ open, count }: { open: boolean; count: number }) {
  return (
    <g transform={open ? "translate(240 199) scale(.80)" : "translate(240 150) scale(.87)"} fill="#000" stroke="none">
      <path d="M-202 -114H202V114H-202Z" />
      {open && (
        <>
          <path d="M-201 -114L0 -240L201 -114Z" />
          <g className={s.letter}>
            <path d="M-181 5V-195H181V5" fill="white" stroke="black" strokeWidth="5" />
            {Array.from({ length: count }, (_, i) => (
              <g key={i} transform={`translate(${(i - (count - 1) / 2) * 72} -124) scale(.53)`}>
                <Jar />
              </g>
            ))}
          </g>
        </>
      )}
      <path d="M-202 -114L0 46L202 -114V114H-202Z" />
      <path d="M-185 99L0 -24L185 99" stroke="white" strokeWidth="5" fill="none" />
      <path d="M-200 -114H200L0 45Z" fill={open ? "#fff" : "#000"} />
      {!open && (
        <>
          <path d="M-195 -108L0 47L195 -108" stroke="white" strokeWidth="5" fill="none" />
          <circle className={s.seal} cy="39" r="31" stroke="white" strokeWidth="8" />
        </>
      )}
    </g>
  );
}
