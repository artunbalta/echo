"use client";

import { useRef, useState } from "react";
import { useLang, type Lang } from "@/lib/lang";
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
    play: "Play ECHO",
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
    play: "ECHO’yu oyna",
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
                <a href="/first" className={s.action}>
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

// Small ink drawings. The highlights, bees and falling seal are local SVG parts.
function Coin({ x, y, angle = 0 }: { x: number; y: number; angle?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path fill="black" d="M-24 -4v7c0 11 48 11 48 0v-7" />
      <ellipse cy="-4" rx="24" ry="7.5" />
      <ellipse cy="-4" rx="16" ry="4" strokeWidth="1" />
      <path stroke="white" strokeWidth="1" d="M-20 1v5M-16 3v4M-12 4v4M-7 5v4M-2 5v4M3 5v4M8 5v4M13 4v4M17 3v4" />
    </g>
  );
}

function Pouch() {
  return (
    <>
      <path
        fill="none"
        d="M32 248h405M75 239q-3-19-17-30 19 5 27 24-2-30 8-43-2 26 4 39l15-19-5 19M385 236q2-26 15-41-6 23-5 36 10-21 29-22l-20 29M57 262h52m13 0h7m201 0h81m-263 12h59m26 0h11"
      />
      <ellipse cx="217" cy="244" rx="114" ry="9" fill="black" />
      <g transform="rotate(-8 205 160)">
        <path
          d="M184 89Q170 62 136 48C156 22 165 47 178 36S204 15 218 32C226 44 240 16 254 40L240 89C281 112 320 189 289 221Q270 246 200 245Q90 240 117 170Q127 128 184 89Z"
          strokeWidth="3.5"
        />
        <path
          d="M139 47Q161 29 175 67Q168 47 177 38Q199 19 194 51Q199 23 218 33Q226 44 254 40L226 81L230 49L215 83L209 49L201 85L184 57L191 85Z"
          fill="black"
        />
        <path d="M164 44Q170 38 179 36M217 39Q209 40 207 47" stroke="white" />
        <path
          fill="black"
          d="M234 93Q236 112 263 136L248 128Q295 210 240 225L256 210Q224 235 154 226Q172 247 249 241Q310 235 298 178Q283 123 234 93Z"
        />
        <path
          d="M184 99Q155 118 145 141M194 100Q173 125 172 144M213 99L209 121M222 101Q230 115 231 130M144 170Q126 198 155 214M157 217L160 218"
          fill="none"
        />
        <path d="M172 87Q205 69 247 85Q253 96 244 100Q212 93 179 101Z" strokeWidth="3" />
        <path d="M177 94Q200 79 246 92M186 85L184 95M193 82L191 93M235 85L233 95M242 86L240 98" strokeWidth="1.5" />
        <path
          d="M194 95C161 50 109 113 198 93C240 94 227 62 197 91Q167 105 163 141M197 93Q170 146 194 167"
          strokeWidth="7"
          fill="none"
        />
        <path
          d="M194 95C161 50 109 113 198 93C240 94 227 62 197 91Q167 105 163 141M197 93Q170 146 194 167"
          strokeWidth="2"
          fill="none"
          stroke="white"
        />
      </g>
      <Coin x={296} y={239} />
      <Coin x={294} y={231} />
      <Coin x={299} y={223} />
      <Coin x={294} y={215} />
      <Coin x={345} y={239} />
      <Coin x={344} y={230} />
      <Coin x={324} y={202} angle={19} />
      <Coin x={269} y={266} angle={-5} />
      <g className={s.glint} fill="black" stroke="none">
        <path d="M340 110Q342 140 363 143Q342 145 340 176Q338 145 317 143Q338 140 340 110ZM378 89Q380 105 392 108Q380 110 378 128Q377 110 364 108Q377 105 378 89Z" />
      </g>
    </>
  );
}

function Jar() {
  return (
    <>
      <path d="M-32-107C-31-88-51-94-51-73V-15Q-51 0-35 0H35Q51 0 51-15V-73C51-94 31-88 32-107Z" strokeWidth="3" />
      <path fill="black" d="M-45-72Q4-67 45-72V-13Q45-6 34-6H-34Q-45-6-45-13Z" />
      <path stroke="white" d="M-37-59V-28M-37-21V-18M39-40V-18M35-14L32-13" strokeWidth="3" />
      <path
        d="M-40-111L-57-86Q-55-80-48-83C-38-91-34-70-22-81Q-16-86-7-80C5-74 9-88 22-81C35-71 41-90 49-82Q54-79 56-87L40-111Z"
        strokeWidth="3"
      />
      <path fill="black" d="M-37-113Q0-123 37-113L41-104H-41Z" />
      <path d="M-41-102H41M-33-99L-41-86M-20-97L-24-85M-12-99L-13-92M7-98L11-88M32-98L38-86" />
      <circle cy="-39" r="26" />
      <path
        d="M-16-38L-10-48H1L7-38L1-28H-10ZM1-48L7-58H18M7-38H18L22-47M1-28L7-18H16M18-38L23-29"
        strokeWidth="1.6"
        fill="none"
      />
      <path d="M-4-98Q-21-87-12-73C-6-58 6-68 1-78Q-4-88 4-98" fill="black" stroke="white" strokeWidth="1.4" />
    </>
  );
}

function Honey() {
  return (
    <>
      <path d="M36 249H444M49 259H117M126 259H129M306 262H423M160 272H226" />
      {[108, 240, 372].map((x) => (
        <g key={x} transform={`translate(${x} 247)`}>
          <Jar />
        </g>
      ))}
      <path d="M55 101C87 37 197 54 172 89C145 119 120 27 267 58" strokeDasharray="3 7" strokeWidth="1.6" fill="none" />
      <g className={s.bee}>
        <g transform="translate(298 63) rotate(18)">
          <path d="M-2-10C-20-47-47-18-9-8M-1-9C3-47 30-26 4-10M15-5L20-19M17-5L27-15" />
          <ellipse rx="22" ry="13" fill="black" />
          <path d="M-13-9Q-7-2-12 8M-1-10Q4-1 0 10" fill="none" strokeWidth="5" stroke="white" />
          <circle cx="13" cy="-4" r="2" stroke="none" />
        </g>
      </g>
    </>
  );
}

function Envelope({ open, count }: { open: boolean; count: number }) {
  return (
    <g transform={open ? "translate(0 47)" : "translate(0 2)"} strokeWidth="3">
      {open && (
        <>
          <path d="M87 53L228-34Q240-42 252-34L393 53V229H87Z" fill="black" />
          <g className={s.letter}>
            <path d="M113-17H367V210H113Z" />
            {Array.from({ length: count }, (_, i) => (
              <g key={i} transform={`translate(${240 + (i - (count - 1) / 2) * 66} 80) scale(.53)`}>
                <Jar />
              </g>
            ))}
          </g>
        </>
      )}
      <path d="M87 53L240 153L393 53V229H87Z" />
      <path d="M87 229L228 127Q240 118 252 127L393 229Z" />
      {!open && (
        <>
          <path d="M87 53L228 156Q240 165 252 156L393 53Z" />
          <g className={s.seal}>
            <circle cx="240" cy="149" r="31" fill="black" />
            <circle cx="240" cy="149" r="24" stroke="white" strokeWidth="1" fill="none" />
            <path d="M225 149Q240 129 255 149Q240 169 225 149Z" stroke="none" />
            <circle cx="240" cy="149" r="4" fill="black" />
          </g>
        </>
      )}
    </g>
  );
}
