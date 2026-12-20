import { Birds, Board, Bollard, Box, Coast, Ferry, Sea, Someone, Under, cut, grain, rain, sea } from './kit';
import s from './Ink.module.css';

const W = '#fff';
/** A boat on trestles, one wet brush, two tins nobody has labelled. */
export function Brush() {
  return (
    <>
      <Coast at="translate(250 84) scale(.82)" />
      <Birds at="translate(196 34)" />
      <Sea y={88} h={18} x={206} w={234} rows={4} seed={3} />
      <path d="M14 76Q120 112 250 62L228 122Q196 146 128 148 62 146 40 124Z" />
      <path
        fill={W}
        d="M18 79Q122 113 246 66l-3 7Q122 119 21 84zM30 98q92 30 207-12l-2 5Q124 130 32 102zM36 113q90 28 194-12l-3 5Q124 144 38 117zM48 128q76 18 168-10l-5 4Q124 150 54 131z"
      />
      <path
        fill={W}
        d={
          cut(60, 100, 96, 108, 1) +
          cut(120, 112, 170, 106, 1) +
          cut(66, 120, 108, 127, 1) +
          cut(150, 124, 200, 112, 1) +
          cut(90, 138, 140, 141, 1) +
          cut(176, 96, 214, 84, 1)
        }
      />
      <path d="M70 140l10-2 14 46h-9zM104 140h10l-18 44h-8zM186 134l10-3 14 53h-9zM220 122l8-4-21 66h-8zM66 160h52v6H66zm118-4h46v6h-46z" />
      <Under x={60} y={184} w={170} />
      <Sea y={190} h={18} rows={4} seed={11} x={10} w={420} />
      <Box x={276} y={150} w={122} h={36} d={18} seed={21} slats={3} light />
      {/* the darker one */}
      <path d="M288 92v48q0 7 25 7t25-7V92z" />
      <path fill={W} d="M294 104h38v25q-19 5-38 0z" />
      <path d="M301 111h24v2h-24zm0 6h16v2h-16z" />
      <ellipse cx="313" cy="92" rx="25" ry="7.5" />
      <ellipse cx="313" cy="91" rx="21" ry="5.4" fill={W} />
      <path d="M293 91q20 8 40 0-4 6-20 6t-20-6z" />
      {/* the other */}
      <path fill={W} stroke="#000" strokeWidth="2" d="M352 100v44q0 7 24 7t24-7v-44z" />
      <path
        d={grain(
          [
            [354, 108],
            [398, 108],
            [398, 146],
            [354, 146],
          ],
          9,
          5,
          1.1,
        )}
      />
      <ellipse cx="376" cy="100" rx="24" ry="7.2" fill={W} stroke="#000" strokeWidth="2" />
      <ellipse cx="376" cy="101" rx="18" ry="4.4" />
      <g className={s.sway}>
        <path d="M318 88l52-38 7 2 3 6-55 35zM374 48q10-9 23-15l7 10q-9 9-23 15z" />
        <path fill={W} d="M330 84l38-28 2 2-38 28zM392 38l4 5-10 7-3-4z" />
        <path d="M304 92q8-8 17-5l4 6q-8 9-21 8z" />
      </g>
      <path d="M306 98q-3 6 0 9 3-3 0-9z" className={s.drip} />
      <path d="M309 99l1 12 2-12z" />
    </>
  );
}
/** The post of a fortnight, and one envelope with a loud voice. */
export function Letters({ tr }: { tr?: boolean }) {
  return (
    <g transform="translate(26 24) scale(.88)">
      <path
        d={grain(
          [
            [-20, 150],
            [470, 144],
            [470, 200],
            [-20, 204],
          ],
          8,
          9,
          1.4,
          0.06,
        )}
      />
      <g transform="rotate(-3 120 130)">
        <Board
          q={[
            [58, 120],
            [214, 120],
            [214, 132],
            [58, 132],
          ]}
          light
          rows={2}
          seed={2}
        />
        <Board
          q={[
            [50, 131],
            [206, 131],
            [206, 143],
            [50, 143],
          ]}
          light
          rows={2}
          seed={3}
        />
        <Board
          q={[
            [62, 142],
            [218, 142],
            [218, 154],
            [62, 154],
          ]}
          light
          rows={2}
          seed={4}
        />
        <Board
          q={[
            [54, 153],
            [212, 153],
            [212, 166],
            [54, 166],
          ]}
          rows={3}
          seed={5}
        />
      </g>
      <path d="M50 172l172-9 10 5-160 12z" />
      <g transform="translate(86 26) rotate(-7)">
        <path d="M5 7h226v104H5z" />
        <Board
          q={[
            [0, 0],
            [224, 0],
            [224, 104],
            [0, 104],
          ]}
          light
          rows={0}
          w={2.4}
        />
        <path
          d={
            cut(2, 2, 112, 54, 2.2) +
            cut(222, 2, 110, 54, 2.2) +
            cut(0, 103, 78, 44, 1) +
            cut(224, 103, 146, 44, 1)
          }
        />
        <path fill={W} stroke="#000" strokeWidth="2" d="M176 10h36v30h-36z" strokeDasharray="3.2 2" />
        <path d="M180 14h28v22h-28z" />
        <path fill={W} d="M183 30q10-5 22 0l-3 3h-16zM193 28v-11l8 9z" />
        <path
          fill="none"
          stroke="#000"
          strokeWidth="1.4"
          d="M150 12a13 13 0 1 0 .1 0M128 22q10-5 18 0t18 0M128 28q10-5 18 0t18 0"
        />
        <rect x="26" y="62" width="172" height="27" fill={W} stroke="#000" strokeWidth="2.4" />
        <text
          x="112"
          y="82.5"
          textAnchor="middle"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
          fontWeight="800"
          fontSize="20"
          letterSpacing={tr ? '0' : '.6'}
        >
          {tr ? 'HEMEN AÇINIZ' : 'OPEN AT ONCE'}
        </text>
      </g>
      <g transform="translate(250 176) rotate(-9)">
        <path d="M0 0q60-13 108-8l2 10-104 9-9-4z" />
        <path fill={W} d="M8 1q54-10 98-7l1 3Q62-5 11 5zM6 8l4-2 4 3 4-3 4 2 4-3 4 3 4-3 4 2 4-3 4 3-18 3z" />
        <path d="M108-10l62-7q9 1 9 8t-8 9l-62 5z" />
        <path fill={W} d="M122-5a2.6 2.6 0 1 0 .1 0M150-9a2.6 2.6 0 1 0 .1 0M112-9l50-6-48 8z" />
      </g>
      <path d={cut(240, 188, 430, 172, 3)} />
    </g>
  );
}
/** One lamp left, an hour of somebody else's judgement. */
export function Stall() {
  const stripes = Array.from({ length: 9 }, (_, i) => i);
  return (
    <>
      <Coast at="translate(-34 150) scale(.8)" />
      <Sea y={152} h={10} x={0} w={120} rows={3} seed={8} />
      <path d="M86 62h6v124h-6zM346 62h6v124h-6z" />
      {stripes.map((i) => (
        <path
          key={i}
          fill={i % 2 ? W : '#000'}
          stroke="#000"
          strokeWidth="1.8"
          d={`M${104 + i * 26} 18h26l${(i - 4) * 5 + 2.5} 42q-${15.5} 13 -31 0z`}
          transform={`translate(${-((i - 4) * 0)} 0)`}
        />
      ))}
      <path d="M96 12h250l6 8H90z" />
      <path
        fill={W}
        d={grain(
          [
            [98, 13],
            [344, 13],
            [348, 19],
            [94, 19],
          ],
          2,
          5,
          1,
        )}
      />
      <g fill="none" stroke="#000" strokeWidth="1.8">
        <path d="M130 70v12q0 6 5 6t5-5M170 70v12q0 6 5 6t5-5M296 70v12q0 6 5 6t5-5" />
      </g>
      {/* the last lamp */}
      <g className={s.sway}>
        <path fill="none" stroke="#000" strokeWidth="2" d="M236 68v12M220 98q0-19 16-19t16 19" />
        <path d="M222 94h28l-4-8h-20zM218 142h36l4 8h-44zM226 152h20v5h-20z" />
        <path fill={W} stroke="#000" strokeWidth="2" d="M222 95q-9 23 0 46h28q9-23 0-46z" />
        <path d="M236 106q9 12 4 21-4 5-8 0-4-9 4-21z" />
        <path fill={W} d="M236 115q4 7 1 11-3-2-1-11z" />
        <path d={cut(226, 98, 222, 136, 1.2) + cut(247, 99, 251, 134, 1.2)} />
      </g>
      <Board
        q={[
          [78, 158],
          [362, 158],
          [354, 188],
          [84, 188],
        ]}
        rows={5}
        seed={14}
      />
      <Board
        q={[
          [72, 150],
          [368, 150],
          [368, 158],
          [72, 158],
        ]}
        light
        rows={2}
        seed={6}
      />
      <Box x={108} y={132} w={44} h={18} d={8} seed={31} slats={2} light />
      <path d="M112 132q5-9 10-1 5-9 11 0 5-8 10 1zM296 150q3-18 20-18t20 18z" />
      <path fill={W} d="M303 144q6-9 16-8-9 2-12 9z" />
      <Someone at="translate(398 196) scale(.94)" hat flip />
      <path d={cut(60, 190, 432, 197, 4) + sea(30, 198, 390, 10, 3, 6)} />
    </>
  );
}
/** Deck, rain, somebody's coat. A door with a light behind it. */
export function Door() {
  return (
    <>
      <path d="M0 0h190v184H0z" />
      <path
        fill={W}
        d={
          grain(
            [
              [4, 4],
              [186, 4],
              [186, 24],
              [4, 24],
            ],
            3,
            3,
            1.2,
          ) +
          grain(
            [
              [4, 30],
              [58, 30],
              [58, 178],
              [4, 178],
            ],
            13,
            8,
            1.2,
          ) +
          grain(
            [
              [152, 30],
              [186, 30],
              [186, 178],
              [152, 178],
            ],
            13,
            12,
            1.1,
          )
        }
      />
      <path fill={W} d="M66 30q40-12 80 0v150H66z" />
      <path d="M71 35q35-10 70 0v145H71z" />
      <path
        fill={W}
        d={grain(
          [
            [74, 108],
            [138, 108],
            [138, 176],
            [74, 176],
          ],
          9,
          19,
          1.1,
        )}
      />
      <circle cx="106" cy="70" r="25" fill={W} />
      <circle cx="106" cy="70" r="20.5" />
      <circle cx="106" cy="70" r="17.5" fill={W} />
      <path d={cut(93, 78, 116, 56, 1) + cut(98, 83, 121, 62, 1)} />
      <path fill={W} d="M130 116h7v4h-7zm2 4h3v12h-3z" />
      <path
        fill={W}
        d="M86 92a2 2 0 1 0 .1 0M126 92a2 2 0 1 0 .1 0M86 47a2 2 0 1 0 .1 0M126 47a2 2 0 1 0 .1 0"
      />
      <Sea y={132} h={22} x={196} w={244} rows={5} seed={9} />
      <Coast at="translate(330 130) scale(.5)" />
      <path d="M190 102h250v6H190zM190 126h250v3H190zM226 104h5v82h-5zM318 104h5v82h-5zM410 104h5v82h-5z" />
      {/* the coat */}
      <g className={s.flap}>
        <path d="M248 98q-13 8-15 26l-3 40 13 2 9-34zM306 98q12 8 14 26l4 36-12 4-10-34z" />
        <path fill={W} d="M231 154l12 2-.6 4-12-2zM311 152l11-3 .6 4-11 3zM240 116l3-8-4 38-3 2z" />
        <path d="M246 96q22-12 50-2l10 8 4 52q-10 10-21 3-6 11-18 4-8 9-20 1l-9-4 2-46z" />
        <path
          fill={W}
          d="M251 102q20-9 44-1l4 4q-24-8-50 1zM254 112l2 40-5 3 1-40zm14-3 3 46-3-2-2-40zm16 1 4 40-4 4-2-42zm12 2 6 38-3 1-5-36z"
        />
        <path d="M262 94q10-9 24-1l-4 9q-8-4-17 0z" />
        <path
          fill={W}
          d="M268 92q7-3 13 1l-2 3q-5-3-10-1zM276 122a2.4 2.4 0 1 0 .1 0M277 136a2.4 2.4 0 1 0 .1 0"
        />
      </g>
      <path d="M190 184h250v5H0v-5z" />
      <path d={sea(0, 192, 440, 20, 4, 17, 1.2)} />
      <path className={s.rain} d={rain(206, 0, 236, 90, 46, 5)} />
      <path className={s.rain} d={rain(206, 70, 236, 90, 26, 12)} />
      <path d="M204 22q8-14 26-11 10-13 28-5 14-10 30 1 18-8 28 4 18-6 26 7 18-3 22 9-20 8-44 3-20 7-42 1-22 6-40-1-20 4-34-8z" />
      <path
        fill={W}
        d={
          cut(224, 18, 258, 14, 1.4) +
          cut(270, 22, 318, 18, 1.4) +
          cut(300, 12, 330, 14, 1) +
          cut(336, 24, 372, 20, 1.2)
        }
      />
    </>
  );
}
/** The rack has to be emptied. Something clinks. */
export function Rack() {
  return (
    <>
      <path d="M0 0h440v10H0z" />
      <path
        fill={W}
        d={grain(
          [
            [0, 1],
            [440, 1],
            [440, 9],
            [0, 9],
          ],
          2,
          4,
          1.2,
        )}
      />
      <path fill="none" stroke="#000" strokeWidth="6" d="M34 10v88q0 12 12 12M396 10v88q0 12-12 12" />
      <path d="M26 106h388v8H26z" />
      <path
        fill={W}
        d={cut(40, 110, 170, 109, 1.4) + cut(190, 110, 290, 110, 1.4) + cut(310, 109, 400, 110, 1.4)}
      />
      <path d="M58 114h4v18h-4zm90 0h4v18h-4zm90 0h4v18h-4zm90 0h4v18h-4zm50 0h4v18h-4zM26 130h388v5H26z" />
      {/* a suitcase, a roll, and yours */}
      <path d="M54 46h84q6 0 6 6v54H48V52q0-6 6-6z" />
      <path fill={W} d="M54 52h84v3H54zm0 44h84v3H54zm10-44h7v47h-7zm58 0h7v47h-7z" />
      <path fill="none" stroke="#000" strokeWidth="5" d="M82 46V35h28v11" />
      <path
        fill={W}
        d={grain(
          [
            [74, 58],
            [120, 58],
            [120, 94],
            [74, 94],
          ],
          6,
          9,
          1,
        )}
      />
      <path d="M154 84q0-22 22-22h56q18 0 18 22t-18 22h-56q-22 0-22-22z" />
      <path fill={W} d="M176 64q-15 2-15 20t15 20q-9-6-9-20t9-20zM190 63h5v42h-5zm30 0h5v42h-5z" />
      <path
        fill={W}
        d={
          cut(196, 72, 218, 71, 1) +
          cut(197, 84, 219, 85, 1) +
          cut(196, 96, 218, 95, 1) +
          cut(228, 72, 244, 78, 1) +
          cut(228, 92, 244, 90, 1)
        }
      />
      <path d="M262 106l7-46q18-11 56-8 38-1 52 10l8 44z" />
      <path fill={W} d="M275 63q44-12 96 2l-2 4q-50-12-95-2z" />
      <path
        fill={W}
        d={grain(
          [
            [272, 74],
            [374, 74],
            [380, 102],
            [268, 102],
          ],
          5,
          15,
          1.2,
        )}
      />
      <path fill="none" stroke="#000" strokeWidth="5" d="M296 56q4-26 26-26t27 26" />
      <path fill={W} stroke="#000" strokeWidth="2" d="M352 58V34q-4-4-4-9h18q0 5-4 9v25z" />
      <path d="M349 18h16v7h-16zM352 44h10v3h-10z" />
      <g fill="none" stroke="#000" strokeWidth="1.8">
        <path d="M376 20l10-7M378 30l13-1M372 12l5-9" />
      </g>
      {/* an empty one, and the steward's two hands */}
      <path d="M112 220q4-34 26-44l14-32 8 2-3 14 10-18 8 3-6 18 11-14 7 5-9 20 6 6q-4 26-30 40zM300 220q-12-26-32-36l-2-12 12 2-10-20 8-4 11 16-4-20 8-2 8 20 2-16 8 1 1 24q16 12 24 47z" />
      <path fill={W} d="M124 214q4-26 20-34l4 4q-14 10-18 30zM318 214q-8-20-22-30l4-4q14 10 24 34z" />
      <path fill={W} d="M112 206l30 8-3 6h-30zM338 204l-32 10 3 6h32z" />
    </>
  );
}
/** Water under the shed door, and the one who has the key. */
export function Key() {
  return (
    <>
      <path d="M232 26l92-18 98 22v10H232z" />
      <path
        fill={W}
        d={cut(244, 28, 322, 13, 1.4) + cut(330, 13, 412, 32, 1.4) + cut(260, 32, 390, 33, 1.2)}
      />
      <Board
        q={[
          [242, 38],
          [412, 38],
          [412, 184],
          [242, 184],
        ]}
        light
        rows={0}
      />
      <path
        d={grain(
          [
            [242, 38],
            [242, 184],
            [412, 184],
            [412, 38],
          ],
          15,
          12,
          1.3,
        )}
      />
      <path d="M286 66h82v118h-82z" />
      <path
        fill={W}
        d={grain(
          [
            [290, 70],
            [290, 180],
            [364, 180],
            [364, 70],
          ],
          8,
          6,
          1.4,
        )}
      />
      <path fill={W} d="M290 92h74v5h-74zm0 56h74v5h-74z" />
      <path d="M300 90h10v9h-10zm0 56h10v9h-10z" />
      <path fill={W} d="M352 120h7v12h-7z" />
      <path d="M354.500 123h2.500v6h-2.500z" />
      {/* the water */}
      <path d="M286 178q-40 4-70 12 30 6 64 4 50 8 110 0 30-2 48-8-30-6-70-8z" />
      <path fill={W} d={sea(236, 183, 180, 12, 4, 21, 1.3)} />
      <path d={sea(170, 198, 260, 14, 4, 13, 1.2)} />
      {/* the key */}
      <path d="M60 14h10v18H60z" />
      <circle cx="65" cy="14" r="5" />
      <g className={s.sway}>
        <path
          fillRule="evenodd"
          d="M65 24c-26 0-38 17-38 34 0 18 14 31 30 33v84h16V91c18-3 31-16 31-33 0-18-14-34-39-34zm0 14c14 0 23 10 23 20s-9 20-23 20-23-10-23-20 9-20 23-20z"
        />
        <path d="M73 130h24v12h-7v7h9v12H73z" />
        <path fill={W} d="M61 96l3-1-1 76h-2zM36 50q6-18 24-20-16 6-19 22zM79 135h12v2H79zm0 19h14v2H79z" />
        <path fill="none" stroke="#000" strokeWidth="1.8" d="M88 70q24 8 40 34" />
        <Board
          q={[
            [112, 106],
            [146, 96],
            [168, 158],
            [132, 170],
          ]}
          light
          rows={0}
        />
        <path
          d={cut(124, 118, 146, 111, 1.4) + cut(127, 128, 150, 121, 1.4) + cut(131, 139, 148, 133, 1.4)}
        />
        <circle cx="130" cy="107" r="3" fill={W} stroke="#000" strokeWidth="1.6" />
      </g>
    </>
  );
}
/** The clerk is waiting. The earlier boat is behind the glass. */
export function Booth({ tr }: { tr?: boolean }) {
  return (
    <>
      <Birds at="translate(330 34)" />
      <Coast at="translate(268 112) scale(.74)" />
      <Ferry at="translate(262 150) scale(.66)" />
      <Sea y={156} h={30} x={232} w={208} rows={5} seed={19} />
      <path d="M34 34h184l16 20H18z" />
      <path
        fill={W}
        d={grain(
          [
            [36, 36],
            [216, 36],
            [230, 52],
            [22, 52],
          ],
          4,
          3,
          1.3,
        )}
      />
      <Board
        q={[
          [32, 54],
          [220, 54],
          [220, 190],
          [32, 190],
        ]}
        light
        rows={0}
      />
      <path
        d={grain(
          [
            [32, 152],
            [220, 152],
            [220, 188],
            [32, 188],
          ],
          6,
          8,
          1.4,
        )}
      />
      <path d="M74 12h104v24H74z" />
      <text
        x="126"
        y="30"
        textAnchor="middle"
        fill={W}
        fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
        fontWeight="700"
        fontSize="17"
        letterSpacing="2"
      >
        {tr ? 'BİLET' : 'TICKETS'}
      </text>
      <path d="M54 66h144v76H54z" />
      <path fill={W} d="M60 72h132v64H60z" />
      {/* the clerk */}
      <path d="M78 136q2-28 24-33l-1-6q-9-4-8-16 2-12 14-12 13 1 13 13l4 5-4 1q0 8-7 8l-1 7q22 5 24 33z" />
      <path fill={W} d="M94 81q8-5 18 0l8 1-1-4H94zM98 112l10 7 8-7 2 5-10 8-12-8zM110 90l5-1-4 3z" />
      <path d="M89 77q4-11 18-11 12 1 14 11l7 3H90z" />
      {/* the clock and the ticket */}
      <circle cx="168" cy="92" r="14" fill={W} stroke="#000" strokeWidth="2.6" />
      <path stroke="#000" strokeWidth="2" d="M168 92v-9M168 92l7 4" />
      <path fill="none" stroke="#000" strokeWidth="1" d="M168 80v2M168 102v2M156 92h2M178 92h2" />
      <path d="M48 136h156v8H48z" />
      <g transform="translate(126 130) rotate(-6)">
        <path fill={W} stroke="#000" strokeWidth="1.8" d="M0 0h42v15H0z" />
        <path d="M5 4h18v2H5zm0 5h12v2H5zM31 0h1.600v15H31z" />
      </g>
      <path d="M22 190h210l8 5H14z" />
      <path d={sea(6, 198, 420, 12, 3, 4, 1.2)} />
      <path d="M244 160h5v34h-5zM262 160h5v34h-5zM240 158h32v4h-32z" />
    </>
  );
}
/** A bigger cabin. Perhaps near the engine. */
export function Cabin() {
  return (
    <>
      <path d="M0 0h440v188H0z" />
      <path
        fill={W}
        d={grain(
          [
            [4, 4],
            [436, 4],
            [436, 120],
            [4, 120],
          ],
          15,
          44,
          1.1,
          0.1,
        )}
      />
      <circle cx="122" cy="72" r="54" />
      <circle cx="122" cy="72" r="50" fill={W} />
      <circle cx="122" cy="72" r="42" />
      <circle cx="122" cy="72" r="39.500" fill={W} />
      <path d="M84 84q18-5 38-3 22-3 38 2-4 26-38 28-32-2-38-27z" />
      <path
        fill={W}
        d={
          cut(90, 89, 116, 87, 1.2) +
          cut(124, 91, 152, 89, 1.2) +
          cut(96, 98, 130, 96, 1.2) +
          cut(112, 105, 140, 102, 1.2)
        }
      />
      <path d="M140 44a12 12 0 1 0 8 20 14 14 0 0 1-8-20z" />
      <path d={cut(92, 56, 112, 55, 1) + cut(98, 62, 110, 61, 0.8)} />
      {[
        [122, 25],
        [155, 39],
        [169, 72],
        [155, 105],
        [122, 119],
        [89, 105],
        [75, 72],
        [89, 39],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="2.3" />
      ))}
      {/* the bunk */}
      <path fill={W} stroke="#000" strokeWidth="2" d="M206 116q2-16 22-18l34 1q12 2 12 14v10h150v46H206z" />
      <path d="M268 124h156v42H214v-8q36 6 54-34z" />
      <path
        fill={W}
        d={grain(
          [
            [276, 130],
            [418, 130],
            [418, 160],
            [256, 160],
          ],
          5,
          12,
          1.5,
        )}
      />
      <path d={cut(216, 112, 250, 106, 1.2) + cut(222, 118, 258, 114, 1)} />
      <path fill={W} d="M200 168h230v7H200z" />
      {/* the key on the counter */}
      <Board
        q={[
          [0, 168],
          [186, 168],
          [196, 190],
          [0, 190],
        ]}
        light
        rows={3}
        seed={3}
      />
      <g transform="translate(60 176) rotate(-5)">
        <path
          fillRule="evenodd"
          d="M0 0a13 8 0 1 0 25 3h34v5h6v-5h5v6h6v-9H25A13 8 0 0 0 0 0zm7 1a6 3.500 0 1 1 12 0 6 3.500 0 1 1-12 0z"
        />
      </g>
      <g transform="translate(22 170) rotate(8)">
        <path d="M0-14h30v22H0z" />
        <text
          x="15"
          y="3"
          textAnchor="middle"
          fill={W}
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
          fontWeight="700"
          fontSize="15"
        >
          14
        </text>
      </g>
      <path d={sea(0, 198, 440, 16, 3, 8, 1.3)} />
    </>
  );
}
/** Cloth that is cut stays cut. */
export function Sail({ pins }: { pins?: boolean }) {
  return (
    <>
      <path
        d={grain(
          [
            [0, 150],
            [440, 140],
            [440, 206],
            [0, 214],
          ],
          9,
          15,
          1.6,
          0.05,
        )}
      />
      <path d="M0 146l440-12v6L0 153z" />
      <path fill={W} stroke="#000" strokeWidth="2.4" d="M26 162Q90 70 214 12q22 70 168 108-96 52-356 42z" />
      <path d="M214 12q-4 70 24 142l-5 1q-30-72-24-138z" />
      <path
        d={
          cut(60, 140, 190, 46, 1) +
          cut(92, 148, 204, 78, 1) +
          cut(134, 152, 214, 112, 1) +
          cut(232, 62, 330, 112, 1) +
          cut(236, 92, 316, 124, 1) +
          cut(242, 122, 300, 138, 1)
        }
      />
      <path d={cut(40, 158, 230, 162, 1.6) + cut(230, 162, 372, 124, 1.6)} />
      <path
        fill="none"
        stroke="#000"
        strokeWidth="1.5"
        strokeDasharray="6 5"
        d="M46 150q98 8 186 0 78-8 124-30"
      />
      {pins ? (
        <g>
          {[
            [120, 152, -20],
            [184, 152, 8],
            [250, 146, 22],
            [312, 134, -14],
          ].map(([x, y, a]) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}>
              <path d="M-1 0h2l-1 34z" />
              <circle cy="-4" r="6" />
              <circle cx="-2" cy="-6" r="1.600" fill={W} />
            </g>
          ))}
        </g>
      ) : (
        <g transform="translate(296 150) rotate(-24)">
          <path d="M0-3l-118-16q-6 0-5 5l116 23zM-4 5l-112 14q-6 2-3 6l116-9z" />
          <path fill={W} d="M-8-1l-100-14 98 18zM-10 9l-94 12 94-7z" />
          <circle r="4.500" />
          <circle r="1.800" fill={W} />
          <path
            fillRule="evenodd"
            d="M0-5q24-26 48-20 18 8 10 23-10 12-30 9L0 5zm34-10q-10 1-14 9 12 8 22 4 8-4 5-9-4-5-13-4zM0 5q22 30 48 30 20-4 15-20-6-13-28-13L0-3zm34 10q-9-2-14 1 8 11 22 11 10-2 8-7-4-5-16-5z"
          />
        </g>
      )}
      <g transform="translate(44 182)">
        <path d="M-16-12h32v5h-32zm0 24h32v5h-32zM-12-7h24v19h-24z" />
        <path
          fill={W}
          d={cut(-11, -3, 11, -4, 1) + cut(-11, 1, 11, 0, 1) + cut(-11, 5, 11, 4, 1) + cut(-11, 9, 11, 8, 1)}
        />
        <path fill="none" stroke="#000" strokeWidth="1.500" d="M12 4q30 12 52-4t40 4" />
      </g>
    </>
  );
}
/** The post bag, and one honest letter on its way in. */
export function Envelope({ open }: { open?: boolean }) {
  return (
    <>
      <Coast at="translate(-30 92) scale(.72)" />
      <Birds at="translate(120 36)" />
      <Ferry at="translate(14 124) scale(.5)" />
      <Sea y={130} h={30} x={0} w={220} rows={6} seed={22} />
      <Bollard at="translate(40 190) scale(.8)" />
      <path d="M204 196q-12-62 16-96l124-2q30 42 18 98-80 12-158 0z" />
      <path
        fill={W}
        d={
          cut(224, 112, 216, 190, 2) +
          cut(250, 114, 244, 198, 1.4) +
          cut(322, 112, 340, 192, 2) +
          cut(300, 120, 306, 198, 1.2) +
          cut(270, 128, 268, 200, 1.2)
        }
      />
      <path fill={W} stroke="#000" strokeWidth="2.400" d="M212 102q70-18 140-3-4 14-68 16-62 0-72-13z" />
      <path d="M222 102q62-12 120-2-10 9-58 10-48 0-62-8z" />
      <path fill={W} d="M256 140h58l6 34h-70z" />
      <path d="M264 146h42v2.400h-42zm4 8q16 9 34 0v12h-34z" />
      {open ? (
        <path fill="none" stroke="#000" strokeWidth="2.600" d="M206 112q-20 20-12 40M358 108q22 18 14 42" />
      ) : (
        <path fill="none" stroke="#000" strokeWidth="2.600" strokeDasharray="5 3" d="M208 110q70 22 148-2" />
      )}
      <path d="M228 98l44-15 8 16zM286 98l16-20 34 14-4 8z" />
      <path fill={W} d="M236 96l34-11 5 12zM292 96l11-14 26 11-3 5z" />
      <g className={s.drift}>
        <g transform="translate(276 30) rotate(-13)">
          <path d="M4 5h94v54H4z" />
          <path fill={W} stroke="#000" strokeWidth="2.200" d="M0 0h92v54H0z" />
          <path
            d={
              cut(1, 1, 47, 30, 1.8) +
              cut(91, 1, 45, 30, 1.8) +
              cut(1, 53, 32, 25, 0.9) +
              cut(91, 53, 60, 25, 0.9)
            }
          />
          <circle cx="46" cy="28" r="8" />
          <circle cx="46" cy="28" r="4.500" fill="none" stroke={W} strokeWidth="1.200" />
        </g>
      </g>
      <path d={cut(384, 40, 398, 30, 1.3) + cut(390, 56, 408, 54, 1.3) + cut(264, 70, 250, 78, 1.3)} />
      <path d={cut(180, 200, 392, 201, 4) + sea(8, 200, 424, 12, 3, 31, 1.2)} />
    </>
  );
}
