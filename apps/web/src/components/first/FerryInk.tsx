import s from "./FerryInk.module.css";

// All five plates use one harbour, seen from different points along the crossing.
// The waterline of each background element sits at y=0 in its own coordinates.
function Coast({ at }: { at: string }) {
  return (
    <g transform={at}>
      <path d="M0 0q14-1 27-5l18-3q6-6 14-5l2-3h7l4-3 9-2 9 2 8-1 14 4 22 2 7 3 10 1 14 5 23 2 14 2 37 1-213 1z" />
      <path d="M36-5v-5l5-3 5 2v3h6v-7l6-3 5 3 7 1v-7l4-2 5 1 1 4h6v-5h4l3 5 10-1 4 4h6v-3l5-1 4 2v5l7-2 4 1v3l3-1 1-6 5-3 6 4 12 1v8l6 1v-4l5-3 7 4v5l6-1 4 2v-3h6v4l5 1z" />
      <path d="M66-13q-3-4 1-21 3 9 1 21M103-14q-3-7 1-19 2 7 1 16M107-14q-1-6 1-13 3 8 1 13M111-12q-1-6 1-9 2 4 0 9M129-10q-3-8 0-15 3 7 1 15M158-7q-1-4 2-17 2 5 0 19" />
      <path d="M81-20l1-20h5l2 21M80-40l-1-2h11l-1 2M81-43v-4l3.5-3 4 3v4" />
      <path
        fill="white"
        d="M82-22l1-17h2v7l-1 1v7zM83-44v-2h3v2zM37-7v-3l4-2v5zm16-5v-3l4-1v4zm18-5v-4l3-1v3zm24 3v-3l6-1v4zm26 5v-5l3-1v5zm17-3v-4l4-2v5zm13 4v-6l4 1v6zM25-3l21-2 6-2 7 2-23 2zm31-6 8-2 14 1 11-2-25 4zm31 3 2-2h13l-6 2zm22-1h23l-11 1zm25 1h6l6 2-7-1zm24 2h18l-7 1zm-90 1 18-1 7 2z"
      />
      <path d="M-11 3l63-1-13 2zm66 1 26-1-6 2zm45-1h73l-32 1zm89 0h28l-26 1zM7 7l51-1-2 1zm72-1h31l-5 1zm58 1h60l-20 1z" />
    </g>
  );
}

function Birds({ at }: { at: string }) {
  return (
    <g transform={at}>
      <g className={s.gulls}>
        <path d="M-12-3q8-1 12 2Q5-7 16-7 7-6 1 1l-2.5.5Q-4-2-12-3m29 11q6-1 8 1 4-4 10-4-6 1-9 6l-2-.2q-2-2-7-2.8m21-11q4 0 6 1 3-2 8-2-4 1-7 3.5l-2 0z" />
      </g>
    </g>
  );
}

function Ripples({ at }: { at: string }) {
  return (
    <path
      transform={at}
      d="M0 0l47-1-14 1zm32 4 51-1-18 2zM19 8l23-1-8 2zm58-1h31l-16 1zm10-5 53-1-20 1zm33 5 34-1-5 2zm39-5 56 1-57 .5zm75 4 55-1-20 2zm-58 3h41l-15 1zm73-7h50l-25 1zM47 12l23-1-4 2zm46-2h42l-20 1.8zm54 3 21-1-6 2zm52-1h50l-19 1zm70-2 36 1-27 1zM7 16l29-2-4 2zm80-1h34l5 1zm77 2 29-1 10 2zm61-2 21-1-8 2z"
    />
  );
}

function Ferry({ at }: { at: string }) {
  return (
    <g transform={at}>
      <g className={s.sail}>
        {/* Mast, rigging, wind pennant and funnel */}
        <path
          stroke="black"
          fill="none"
          strokeWidth="1.2"
          d="M8-23L46-71l46 35M48-70Q97-56 143-60T207-83l47 62M173-35l34-48M48-63l26 37m132-45-17 48"
        />
        <path d="M44-21l1-63h2l2 63zm-7-41 .5-2h19.5v1zm9-13-9-2-17 2 15-7 11-1zM205-24l1-74h2l1.5 74zm-9-45v-1.5h22l-.4 1zM207-94l7-2-7-2zM119-43l-4-42 17-1 6 43zM151-44v-23h3l1 25zm5-13v-3h4v-3h3v5zM108-49v-11h4v11zm-6-5h13v2h-13z" />
        <path fill="white" d="M118-74l14-1 1.5 10-14.5 1zM118-81h1l2 18h-1z" />
        <path d="M121-73h10v3l-10 1z" />
        <g className={s.smoke}>
          <path d="M121-88q-1-4-6-4l-18-1q-4 0-9-4l-14-3q12 1 23 2 9-2 13 1 18 2 18 9-4-4-14-5zM95-101l-20-3q16 0 24 2 19 1 21 5z" />
        </g>
        {/* Bridge and two decks */}
        <path
          fill="white"
          stroke="black"
          strokeWidth="1.8"
          d="M30-18l3-13 26-1v-13l30-1v-4h74v-9h27l1 15h18l1 12 17-1 3 15z"
        />
        <path d="M29-30l3-2 197-2 2 2-44 2zm27-13v-3h29v-5l76 .3v-8h-2v-2l34-.5v3h-2v12l20 1v2zm5 2h38v6H61zm44 0h67v6h-67zm72 0h29v6h-29zM34-28h37v8H34zm42 0h113v7H76zm118-1h32v7h-32z" />
        <path stroke="white" strokeWidth="1.8" strokeDasharray="2 6" d="M62-38h144M34-24h190M163-54h26" />
        <path stroke="white" strokeWidth="5.2" strokeDasharray="4.8 2.1" d="M166-54h22" />
        <path stroke="white" strokeWidth="1.3" d="M62-42h124M75-45h72M102-48l49 1M52-35l147 1" />
        <path
          fill="none"
          stroke="black"
          strokeWidth="1.35"
          d="M15-22l14 1M11-27l21 3m196-1 21-5M226-28l20-5M239-32v8M179-61l-3-7m-13 1h21"
        />
        {/* Sheer of the hull and foam */}
        <path d="M2-24Q83-12 260-27l-10 9-9 14-32 3L30 1 14-6z" />
        <path fill="white" d="M12-20Q112-12 251-24l-4 3Q124-11 15-18zm10 10 32 7-18-1zm183 3 37-5-8 5z" />
        <path stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeDasharray=".4 6" d="M50-11l64 2 87-4" />
      </g>
      <path d="M-14 0l32-3 48 2 100-2 24-1 58 1L268-6l-10 5 20 1-29 2-68-1-57 2L60 1 23 3zm3 6 37-2 15 1-13 2zm53 0 108-2-32 3zm110-1 77-2 25 1-42 3zm119-2 16-1-7 2zM25 10l60-2-20 3zm72 0 36-1 5 2zm50-1 66-1-12 2zm80 0 30-1-15 2zM56 13l58-1-27 3zm65 0h32l10 1zm46 1 26-2 18 1zm-80 4 51-2-18 3zm57-1 34-1-9 2z" />
    </g>
  );
}

// The sloped stones also appear under the cart, seen from further along the quay.
function Stones({ at }: { at: string }) {
  return (
    <path
      transform={at}
      d="M0 0l19-1 5 1zm30 1 6-4 18 1-16 .6zm27-3 23 1-5 2-14-1zm83-2 47 1-13 2-25-1zm42 4 13-3 34 1-34 1zM22 6l11-3 26 1-2 2-30-1zm45-3 15 1-4 2-22-1zM105 4l30-2 13 1-4 2zm68 2 13-3 23 1-16 1zm48-3 32 1-6 1zm42 2 26 1-7 1zM15 12l12-4 5 1zm26-1 17-3 16 1-7 1zm46 2 18-5 21 1-9 3zm39 0 6-1 9-4 28 1-27 2zm52 1 10-4 27 1 1 2-24-1zm42 0 13-4 26 2-26 .5zm35 1 13-4 17 1-17 1zm31 0 22-2 8 3zm-224 5 13-4 17 2-30 3zm44 2 12-5 21 1-19 1zm35-1 6-4 35 2-33 .5-2 3zm44-1 13-2 21 3-18-1zm50 3 8-5 31 1-25 1zm43-3 21 2-6 1zm-196 6 35-2-4 3zm47 2 14-3 14 1-5 2zm37 2 21-5 17 1-20 1zm49 0 15-4 30 1-27 1zm-76 4 24-3-8 3zm57-2 38 1-7 1z"
    />
  );
}

function Lemon({ at, leaf = false }: { at: string; leaf?: boolean }) {
  return (
    <g transform={at}>
      {leaf && <path d="M-10 2q-8-1-11-7 9 0 11 7zm1-1q-10-1-11-1 4 5 11 1" />}
      <path
        fill="white"
        stroke="black"
        strokeWidth="1.55"
        d="M-13-1l3-.6C-7-9 3-10 9-4L13-3l.5 2-2 1C9 8-4 11-10 3l-3-1z"
      />
      <path d="M-10 0q5 6 12 4L0 6l5-1-1-1 6-4Q8 7 0 7q-8 1-10-7M-8-2l3-2-2 3zm4-3 1-1 2 1zm9 2h2L6-2zm3-1 2 1-2 1zM-4 1l1 2-2-1zm4 0 1 .5-1 1zm3 0 2-2-1 2z" />
    </g>
  );
}

export function Downhill() {
  return (
    <>
      <Coast at="translate(184 64) scale(.74)" />
      <Birds at="translate(317 34) scale(.97)" />
      <Ferry at="translate(275 88) scale(.46)" />
      <Ripples at="translate(206 92) scale(.69 1)" />
      <path d="M177 82l35 6 28 12 47 5 64 8-41-4-31-1 18 2-72-9-20-11-42-6zM311 113l36 4-12 1z" />
      <g transform="translate(31 81) rotate(12)">
        <Stones at="translate(-4 -1)" />
        <path d="M14-6l33-5 91-3 45 1 21 5-18 2-31 2 15 4-53 4-64-1-21-4 54-1-54-1zm41 12 21-1 33 2-46 1zM117 9l38-4 12 3-8 3zM180 16l31-4 4 2-24 3zm80 0-21 2 5 2 15-1z" />
      </g>
      {/* Broken corner, three pine slats, short end facing the pier. */}
      <g transform="translate(86 24) rotate(13)">
        <path d="M0 4l22-20 109-1 1 58-25 25L0 62z" />
        <path fill="white" stroke="black" strokeWidth="1.7" d="M1 4l22-20 106-1-25 21z" />
        <path d="M7 1l21-15h3zm5 1 15-9 83-4 6-4 9-1-19 16-84 1 9-1 60-3zm29-13 34-2 23 2zm-15 1 16 .7-22 2zm75 7 15-11h2zm-31-4 37-2-7 2z" />
        <path
          stroke="white"
          strokeWidth="1.2"
          fill="none"
          d="M19-3l92-1M42-5l75-5M28-5l24-2M39-11l-13 1M86 1l19-13M23-14l-8 7"
        />
        <path
          fill="white"
          stroke="black"
          strokeWidth="2"
          d="M0 4l105-1v17L1 22zM1 25l103-2v18L1 42zM2 45l103-1v16L2 62z"
        />
        <path d="M12 10l60-3-40 3zm7 3 40-2-10 3zm31 3 14-3 26-1-54 6zm14-6 39-3-19 2zm-49 9 12-3 12 1zm-7 9 82-1-45 2zm5 3 36-1-18 2zm18 5q14-6 31-2-15-1-31 2zm14 1 48-7-5 3zm-11 2 24-3-9 3zm30-1 30-3-7 3zm-52 9 38 1-29 2zm8 7 54-7-12 3zm-6 4 29-3-10 2zm24-1 29-4 32-2-20 2zm26 0 24-2-9 2z" />
        <path d="M4 4L10 3l3 56-7 1zm74-1L93 2l-1 61-12 1zm19 1 9-2-1 61-8 1z" />
        <path
          stroke="white"
          strokeWidth="1.2"
          d="M8 7l2 25m-1 6 1 16M81 8l2 17m1 8 1 28M90 4l-2 31m-1 9 2 9M100 6l-1 35M102 29l-1 23m8-48 18-17m-15 19 14-12m-19 26 16-14m-16 33 6-5m9-8 8-8m-3 8-9 8"
        />
        <path stroke="white" strokeWidth="2.8" strokeLinecap="round" strokeDasharray=".1 18" d="M85 10v50M8 12l1 47" />
        <path d="M106 43l15-13 24 6-7 6z" />
      </g>
      <Lemon at="translate(190 86) rotate(12) scale(.92)" />
      <Lemon at="translate(202 100) rotate(-24) scale(.93)" />
      <Lemon at="translate(180 105) rotate(38) scale(.89)" leaf />
      <Lemon at="translate(159 115) rotate(-19)" leaf />
      <Lemon at="translate(230 107) rotate(17) scale(.83)" leaf />
      <Lemon at="translate(261 131) rotate(51) scale(1.1)" leaf />
      <path d="M216 131q-16 2-23-8 13-3 23 8m-88-24-9-6q8-2 9 6zm-4 2-16 1q11-7 16-1zM244 140l27 0-7 3zM284 131l29 4-7 1zm16 12 25 4-9 1zm14 7 41 4-11 1zM276 120l21 2-11 1z" />
      <g className={s.roll}>
        <path d="M308 146l-27-2q16-5 27 2z" />
        <g className={s.tumble}>
          <Lemon at="translate(300 136) rotate(11) scale(1.03)" />
        </g>
      </g>
    </>
  );
}

function Crossing() {
  return (
    <>
      <Coast at="translate(24 103) scale(.79)" />
      <Coast at="translate(414 108) scale(-.53 .53)" />
      <Ripples at="translate(13 113) scale(1.35 .75)" />
      <Ripples at="translate(54 139) scale(1 .95)" />
      <Ferry at="translate(88 128)" />
      <Birds at="translate(78 32)" />
    </>
  );
}

// Wheels sit on different planes, with the near rim caught behind a raised stone.
function Wheel({ at }: { at: string }) {
  return (
    <g transform={at}>
      <path stroke="black" strokeWidth="3" d="M0-30v60M-30 0h60M15 26l-30-52M-26 15l52-30M26 15l-52-30m11 41 30-52" />
      <circle r="30" stroke="black" strokeWidth="8" fill="none" />
      <circle r="31.5" stroke="white" strokeWidth="1.3" fill="none" strokeDasharray="53 3 12 3 80 5" />
      <circle r="8" />
      <circle r="5" fill="white" />
      <path d="M-4-3l6-1 2 3-2 5h-4l-2-4zM17-21l11 15-2-11z" />
    </g>
  );
}
export function Whistle() {
  return (
    <>
      <Birds at="translate(247 42) scale(.48)" />
      <Ferry at="translate(268 85) scale(.54)" />
      <Birds at="translate(211 25) scale(.85)" />
      <Ripples at="translate(184 96) scale(.8 .8)" />
      <path d="M50 113l172-3 169 2-89 2-37-1zm177 3 52 1-23 2zm92-1 44 2h-18zM42 124l64-4 92 7 20 3-39 2 24 2-40 2 56 4-70 3-64-5 42-2-14-4-58-1 29-4zm138 24 35-5 29 3-35 1-11 4z" />
      <Stones at="translate(34 118) scale(1.09 1.15)" />
      <g transform="translate(363 113) scale(.5)">
        <Bollard />
      </g>
      <g transform="translate(-23 0)">
        <Wheel at="translate(115 98) scale(.75 .88)" />
        <path d="M91 89l74 19 1 6-80-20z" />
        <g className={s.rock}>
          <g transform="translate(77 52) rotate(-7)">
            <path d="M62 59l99-5 39-12 6 5-25 9-120 13zM113 48l93-29 4 2-1 4-98 31zM29 55l12 1-17 30-4-1z" />
            <path stroke="white" strokeWidth="1.35" d="M151 39l47-15m-33 29 36-8m-85 14 54-3" />
            <path d="M0 4l23-12 106 4 12 6-5 55-98 2L-3 39z" />
            {/* The catch, with a spread tail extending over the gunwale. */}
            <path
              fill="white"
              stroke="black"
              strokeWidth="2"
              d="M23 8Q5-9 31-17L23-27l18 3 7-4 4 12 33-3 15-2 7-8 5-11 1 13 12 6-16 1-7 8Q87 7 68 9z"
            />
            <path d="M22-9q7-14 39-10l37-3q11-4 12-10l2 7 8 3-13 1-7 8-9 6 2-8-6 7 1-4-8 6 4-9-11 4 1-5-24 1-12 8-1-3 5-6-9 2-3 6zm4-17 16 3 3-3 3 8-9-3-6 1zM11-2l7-9 5 9z" />
            <path
              stroke="black"
              strokeWidth="1.4"
              fill="none"
              d="M42 3q9-11 23-14m-19 14q6-7 17-10m-11 10 12-6m-27-9q6 3 0 10M22-2l6 2"
            />
            <circle cx="28" cy="-7" r="2.35" />
            <path
              fill="white"
              stroke="black"
              strokeWidth="2"
              d="M-4 1l39 8 109-10v11L36 22l-41-11zM35 24l107-11-3 16-102 9zm4 17 98-9-3 19-91 6z"
            />
            <path d="M-4 7l37 5 1 5zm52 5 44-6-21 4zm37 0L133 3l-7 4zm-41 16 43-7-12 4zm5 6 26-6-7 3zm32-6 53-11-5 4zm-6 4 54-8-31 6zm18 8 34-3-9 3zm-6 6 44-5-27 5zm5 5 31-4-7 3zM40 10l9-2 3 47H42zm73-8 9-1-5 56-10 1z" />
            <path
              stroke="white"
              fill="none"
              d="M-1 16l30 7M2 21l12 3M0 29l34 10M8 35l21 7M2 27l20 5m-18 4 3-22M22 26v12m9-15 2 21M44 13l2 14m0 7 1 18M116 10l-5 38"
            />
            {/* Rope and netting */}
            <path
              fill="white"
              stroke="black"
              strokeWidth="1.75"
              d="M65 6q12-19 31-15 34 1 44 12 4 4 1 13l-10-6-16 5-7 12-9-3-7-13-13-2-7-4z"
            />
            <path d="M73 3Q88-12 113-4l20 3 8 12-5-5-13-4-11 6-4 15-7-5-2-10-9-2z" />
            <path
              fill="none"
              stroke="black"
              strokeWidth="2.2"
              d="M106-4q5 33 22 36 15-3 14-24M98-1q7 27 15 34 10 9 20 6 11-4 10-15"
            />
            <path
              fill="none"
              stroke="white"
              d="M87 1l6-7 7 10 7-6 6 6 6-5m-27 5 9-10 8 11 6-7M99 13l9-7-9-2m3 13 5-6m-1 7-7-10"
            />
          </g>
        </g>
        <g className={s.rim}>
          <Wheel at="translate(152 111) scale(.92 1)" />
        </g>
        <path fill="white" stroke="black" strokeWidth="1.7" d="M170 143l12-13 22 1 5 5-5 6z" />
        <path d="M170 143l13-11 1 5 21-4 5 6-8 5-27 2zM129 144l32 3-30 1-20-4z" />
      </g>
    </>
  );
}

function Bollard() {
  return (
    <>
      <path d="M-20 2l3-6 7-3q2-14-1-21l-6-2-1-9q19-5 35 0l-1 8-5 2q-4 13-1 21l7 4 1 6z" />
      <path fill="white" d="M-16-38q14-2 29 0l-20 3-8-1zM-7-28h3l-2 16zm1 19-1 5 16 1-21 1z" />
    </>
  );
}

// Broken strokes of two different weights let the rain fall off into the paper.
// No random numbers at render time, so printed and hydrated plates coincide.
const showers = Array.from({ length: 73 }, (_, i) => {
  const x = 205 + ((i * 1297) % 201);
  const y = 4 + ((i * 277) % 119);
  const length = 4 + (i % 13);
  return "M" + x + " " + y + "l-" + Math.floor(length * 0.42) + " " + length;
});
export function Squall() {
  return (
    <>
      <Ferry at="translate(274 107) scale(.4)" />
      <Ripples at="translate(95 110)" />
      <path d="M43 125l95-1 30 1-32 1zm114-1h95l-54 2zm124-1 94 1-44 2zM55 133l49-6 32 1-40 2 35 1zm88-2h42l-11 1zm-53 8 52-5-27 5zm56 3 31-4-13 4zm30 12 36-4-11 4zm42-18 93-6 24 3-36 1-21 6-100 1zm-26 11 64-5-1 3 18 2zm25 10 49-7 15 3zm55-12 36-3-4 2zm25 6 47-5-14 4zm26-11 42-2-19 2z" />
      <g fill="none" stroke="black">
        <path className={s.rain} strokeWidth=".72" d={showers.slice(0, 45).join("")} />
        <path className={s.drizzle} strokeWidth="1.2" d={showers.slice(45).join("")} />
        <path d="M170 109q-1-19 0-34M183 89v16M160 122v-5m0 10v3m19-26v19m23-51-7 17m3 4-9 29m137 0 16-44m-30-4 9-21m-24 57 13-40" />
      </g>
      {/* The dry patch at the end of the covered pier. */}
      <path d="M31 113l22-2 17 1-11-2 1-5 9-2 3-43-11 28-10 3 4-14-7 8 3-26 22-32 92-1 13 33-41 2-8 67-89-2 31-3-30-1 16-3-23-1z" />
      <path
        fill="white"
        d="M85 59l31-2-3 53H81zM77 118l35-3v2zm16 3 20-1v1zm28-64 4 1-2 35zm-3 15 1-8 1 44h-3zM56 97l10-25-8 33-2-5zm3 11 11-9-9 11z"
      />
      <path d="M81 64l40-7-2 6-35 7 30-3-1 3-31 4zm-2 11 36-4v3l-35 6zm-1 9 43-7v4l-41 6zm0 7 38-7 3 3-40 7zm0 7 40-8v4l-36 7zm0 11 40-11v2zm0 2 34-8 3 8zM120 127l7-73 8-4-5 74-3-6-3 7zm52 5 1-80h4l2 80 5 4-18 1z" />
      <path
        stroke="black"
        strokeWidth="2.4"
        fill="none"
        d="M135 94l38-36m0 19-22-21m-17 11q0 20 13 13 10-5 1-12-4-3-8 2m16-7q-4 10 3 15 10 8 11-4"
      />
      <path d="M55 33l21-16 70-4 54 26-1 15q-7 10-17 1-10 10-19 1-9 8-20 0-8 9-20 1-8 8-17 0-10 9-19 1-10 7-18-1-8 7-18 1l-10-6z" />
      <path
        fill="white"
        d="M76 19l10-.6-16 23-13 1zm23-1 9-1-1 24-18 1zm24-1h11l11 24-19 .5zm22-1 36 21-18 3zm-97 29 28-1 120-3-25 3zM76 49l11-1v8q-4 4-10 0zm36-1 12-1v8q-7 6-12 0zm36-1 14-1v8q-5 6-13 1zm39-1 10-1v6q-3 7-10 2z"
      />
      <path d="M54 31l17-18 77-4 63 29-12 8-7-7 6 2-52-27-70 3-14 15zm6-19 76-5-48 1z" />
      {/* A passenger waiting with a sodden coat and case. */}
      <g transform="translate(243 16)">
        <path d="M-9 43l4-6-1-9-4-2-1-8 2-4-1-3 7-3 9 2 5 5-1 9-3 7-2 2 4 3 2 4 9 5 7 22 9 20-9 8-5-9 2 14-8 2 3 18 6 3v3H9l-7-24-7 20-10 6h-10l3-3 6-5 3-27-8-1 6-18-5 6-12-6 10-25 7-6z" />
        <path
          fill="white"
          d="M-11 24l4-2-1-5 5 2 2 3 1 5 2-4 2 1-2 3-5 2 6 2-7 3-5-4-3-1 3-3zM-9 15l2-3 7-2 4 1-8 2-6 4zm11-1 5 2 1 4zM-6 38l10-4 4 4-6-2-6 4 10 4-14-4zm-7 6 6-2-5 5 8 4-8-1-10 19 7-20zm-13 27 7-11-6 13zm10 3 5-17-1 11-6 12 3-6zm4-2 5-16-2 11zM11 46l11 21-5-3-2 3 2-7zm-13 6 10 9-7-3zm-14 35 9-10-6 11zm6 7 4-21-1 16zm12-8-9 11 8-7zm15-2 6 13-9-12-13-7zm-22 3 12-10 5-7-2 6zm16 18 1 12-4-9zm-21 0-3 14 1-19z"
        />
        <path d="M-12 23l4-1 1 1-2 1zm4 5 4-1-3 2zM-28 78h8v5h-8zm-3 5h14l-1 6-13-1z" />
        <path stroke="black" fill="none" strokeWidth="2" d="M-31 91q-1-11 7-9l6 1q4-1 4 7" />
        <rect x="-45" y="88" width="46" height="29" rx="3" transform="rotate(-6 -20 105)" />
        <path
          stroke="white"
          strokeWidth="1.25"
          fill="none"
          d="M-44 94l40-5 3 22-36 5m4-22 3 21m18-23 2 21m-21-18 3 16m-12-9 2 9m1-6 1 3m23-26-1 12"
        />
      </g>
      <path
        fill="none"
        stroke="black"
        strokeWidth=".9"
        d="M267 34l-12 34m15-2-15 49m4-38-7 21m-38-43-8 18M253 29l-11 31m9 47-11 29"
      />
      <path
        stroke="black"
        fill="none"
        strokeWidth="1.2"
        d="M113 149q1-6 20-5m12 6q-6 4-22 3m188-26q17-1 14 4m-25-2q-5 6 13 4m-108-14 2 5 4-3m-50 8 2 3 4-5"
      />
    </>
  );
}

export function Hat() {
  return (
    <>
      <Coast at="translate(395 73) scale(-1 1)" />
      <Birds at="translate(121 27)" />
      <Birds at="translate(210 50) scale(.7)" />
      <Ripples at="translate(101 77) scale(.98)" />
      <Ripples at="translate(81 97) scale(.72 .8)" />
      <Ripples at="translate(72 128) scale(1.1 1.16)" />
      <path d="M22 69l101-2 24 5-97 4zm11 6 66 1-35 3zm27 9-8-9 9-1 2 29zm27-3 8 9-3 9z" />
      <g transform="translate(76 66) scale(.9)">
        <Bollard />
      </g>
      {/* A line runs from the post down to the empty boat. */}
      <path
        stroke="black"
        fill="none"
        strokeWidth="1.8"
        d="M68 51q-7 5 0 10 6 3 14 0 8-5-1-8-6-2-14 5 10 30 19 34M62 57l17-3-15-1 5 7 2-6q-4 18 2 26m9-25 4 13"
      />
      <g transform="translate(81 105)">
        <g className={s.skiff}>
          <path fill="white" stroke="black" strokeWidth="2" d="M-8-10Q84-32 165-11l-18 18-64 5-60-3z" />
          <path d="M-3-10Q75-28 156-12L138 8 28 9z" />
          <path
            fill="white"
            d="M23-10l67-7 4 9-41 3zm79-6 22 3 11 9-31-5zm-44 13 23 .5-8 5-31-3zm-9-8 9-1 22 8H68zm9-2-30 1 4-3 23-1zm63 7 11 1 4 1-1 3-27-4z"
          />
          <path d="M43-20l39 24-9-1-36-20zm60 0 28 19-6 1-27-17zm-88 9 28 12-12 1z" />
          <path d="M-13-12Q75 7 164-12l9-5Q163-1 153 19 87 35 26 15Z" />
          <path
            fill="white"
            d="M2-7q79 18 159-2l-6 9Q96 17 18 3zm22 13Q88 23 151 5l-3 4Q97 25 31 11zm53 11 52-2-28 4zm63-4 14-5-4 7z"
          />
          <path d="M0-10l8-2 16 24-6-1zm109 2 9 4-9 18-5 1zM32-6l26 4 4 2zM131 2l26-7-9 5zm16 5 15-18-9 19z" />
          <path stroke="white" fill="none" strokeWidth="1.8" d="M42 6l41-16m-21 3 36-10 37 14M26-13l35 16" />
          <path stroke="black" strokeWidth="2" fill="none" d="M39 7l63-25 40 14m-15-3 7 10" />
          <path d="M80-10l22-10 6 2-30 14zm41-6 19 5 8 9-12-2z" />
        </g>
      </g>
      <path d="M62 116l47 3 36 9 45 1-44 4-52-9 12-1zm127 11 53-9-9 7-28 3zm-70 8 75-3-6 3-36 1zm-17 5 77-2-25 4zm86-9 43-4-18 5zm39 13 41-3-19 4zm27-32 21-1-11 2zM302 150l26-4 10 2zm51-35 51 3-29 1z" />
      <g className={s.drift}>
        <g transform="translate(310 116) rotate(-12)">
          <path
            fill="white"
            stroke="black"
            strokeWidth="2.3"
            d="M-44 2q-3-7 22-11l6-16q3-4 9-4h19q7 1 9 5l3 14Q49-6 43 3q-17 11-52 8Q-39 10-44 2Z"
          />
          <path d="M-44 2q12 5 35 5 40 1 52-8l-3 6q-12 10-56 6l-24-4zm24-7 5-20 2-2-1 16 4 2 25 1 3-14 4 16-11 5-24 1z" />
          <path d="M-21-13q13 5 44-1l1 8Q15 3-23-2zm-18 11 12-5 1 4-4 3zm51 4 20-7-3 4zM-9-26l19-1 5 2-14 3z" />
          <path
            stroke="black"
            fill="none"
            strokeWidth=".85"
            d="M-27-3l9 10m-4-9 8 8m1-11 6 10m2-7 4 6m6-7 1 8m8-8-1 7m7-8-1 7m14-8-7 7m14-8-7 7M-14-21l16-1m14 1-19 2m-10 2 20 1"
          />
        </g>
        <path d="M265 125l46-3 20-2 28-6-4 4-31 7h16l-6 4-29-2zm10 8 44-3-14 3zm74-8 32-4-9 5z" />
      </g>
      <path d="M338 132q28-1 39-7-8 9-39 7M266 116q-21 0-10 8-14-9 10-8m-3 20 71-2-40 3zm6 5q36 4 82-6-34 11-82 6M103 150l46-3 11 3zM78 153l19 1 2 1z" />
    </>
  );
}

export default function FerryInk({ scene }: { scene: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-ink={scene}
      className={s.ink}
      viewBox="0 0 440 170"
      style={{ width: "100%", height: "100%" }}
      strokeLinejoin="round"
      fill="#000"
    >
      {scene === 0 ? (
        <Downhill />
      ) : scene === 1 ? (
        <Whistle />
      ) : scene === 2 ? (
        <Squall />
      ) : scene === 3 ? (
        <Hat />
      ) : (
        <Crossing />
      )}
    </svg>
  );
}
