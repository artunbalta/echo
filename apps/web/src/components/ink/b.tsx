import { Birds, Board, Bollard, Box, Coast, Ferry, Sea, Someone, Under, cut, grain, rain, sea } from './kit';
import s from './Ink.module.css';

const W = '#fff';
/** The rope could last another week, or snap tonight. */
export function Rope({ ring }: { ring?: boolean }) {
  return (
    <>
      <Coast at="translate(60 70) scale(.9)" />
      <Birds at="translate(238 28)" />
      <Sea y={76} h={56} rows={8} seed={14} x={96} w={344} />
      <path d="M0 108h92v112H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 112],
            [90, 112],
            [90, 216],
            [2, 216],
          ],
          8,
          4,
          1.5,
        )}
      />
      <Bollard at="translate(58 112) scale(1.5)" />
      <path fill="none" stroke="#000" strokeWidth="11" d="M32 70q28 14 56 0" />
      <path fill="none" stroke={W} strokeWidth="1.600" strokeDasharray="5 5" d="M32 69q28 14 56 0" />
      {/* tight, then nearly nothing, then tight */}
      <g className={s.bob}>
        <path d="M80 66q60 22 112 34l-2 9Q134 98 78 78zM246 110q60 8 108 4l1 12q-54 4-110-7z" />
        <path
          fill={W}
          d={
            cut(90, 72, 102, 80, 1.6) +
            cut(108, 78, 120, 87, 1.6) +
            cut(126, 85, 138, 93, 1.6) +
            cut(144, 91, 156, 99, 1.6) +
            cut(162, 96, 174, 104, 1.6) +
            cut(258, 112, 268, 121, 1.6) +
            cut(278, 115, 288, 124, 1.6) +
            cut(298, 117, 308, 126, 1.6) +
            cut(318, 117, 328, 126, 1.6) +
            cut(338, 116, 348, 125, 1.6)
          }
        />
        <path
          d={
            cut(188, 103, 250, 115, 1.5) +
            cut(190, 106, 248, 113, 1) +
            cut(186, 100, 212, 82, 1.5) +
            cut(188, 102, 220, 96, 1.3) +
            cut(188, 106, 208, 124, 1.5) +
            cut(190, 106, 222, 118, 1.2) +
            cut(250, 112, 228, 92, 1.5) +
            cut(250, 114, 224, 108, 1.2) +
            cut(250, 118, 230, 136, 1.5) +
            cut(250, 116, 218, 128, 1.2)
          }
        />
      </g>
      {ring && (
        <g transform="translate(120 108)">
          <circle r="13" cy="10" fill="none" stroke="#000" strokeWidth="5" />
          <path fill={W} d={cut(-9, 4, -2, -1, 1.2)} />
        </g>
      )}
      <g className={s.bob}>
        <path d="M336 92q50 12 104 6v84q-52 4-84-22-18-28-20-68z" />
        <path
          fill={W}
          d="M342 99q48 11 98 6v5q-50 5-97-5zM352 130q36 14 88 10v4q-54 4-86-10zM362 148q30 14 78 12v4q-50 2-74-12z"
        />
        <path fill={W} d={cut(380, 118, 430, 120, 1.2) + cut(390, 170, 434, 172, 1.2)} />
        <path d="M332 88h26v12h-26z" />
        <circle cx="352" cy="118" r="6.500" fill={W} />
        <circle cx="352" cy="118" r="3" />
      </g>
      <Sea y={168} h={36} x={92} w={348} rows={6} seed={9} t={1.2} />
    </>
  );
}
/** One plain loaf, and a shelf that remembers the others. */
export function Loaf() {
  const round = (x: number, seeds: boolean) => (
    <g transform={`translate(${x} 0)`}>
      <path d="M0 92q0-34 46-36 48 0 50 34 0 10-12 10H12Q0 100 0 92z" />
      <path
        fill={W}
        d={
          seeds
            ? 'M14 74q14-13 32-13-20 5-28 16z'
            : 'M10 84q8-20 34-23-20 7-28 25zM34 64l10 22 5-1-9-22zm20-3 8 24 5-1-7-22zm18 3 6 20 4-2-5-17z'
        }
      />
      {seeds && (
        <path
          fill={W}
          d="M30 72l4-2 1 3-4 2zm14-3 4-1 0 3-4 1zm14 2 4 1-1 3-4-1zm12 6 4 2-2 2-3-2zM24 84l4-1 0 3-4 1zm16-3 4-1 1 3-4 1zm16 1 4 0 0 3-4 0zm16 6 4 1-1 3-4-1zm-38 5 4-1 0 3-4 0zm18 0 4 0-1 3-3 0zm-36-2 3-1 1 3-4 1z"
        />
      )}
    </g>
  );
  return (
    <>
      <path d="M0 0h440v26H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 2],
            [438, 2],
            [438, 24],
            [2, 24],
          ],
          4,
          7,
          1.4,
        )}
      />
      <Board
        q={[
          [16, 100],
          [424, 100],
          [424, 110],
          [16, 110],
        ]}
        rows={2}
        seed={3}
      />
      <Board
        q={[
          [16, 192],
          [424, 192],
          [424, 203],
          [16, 203],
        ]}
        rows={2}
        seed={8}
      />
      <path d="M34 26h6v166h-6zM400 26h6v166h-6z" />
      {round(170, false)}
      {/* where the others were */}
      <g fill="none" stroke="#000" strokeWidth="1.400" strokeDasharray="3 5">
        <path d="M56 98q-4-38 44-40 46 2 46 40M288 98q-4-38 44-40 46 2 46 40" />
      </g>
      <path d="M70 97l4-2 3 3zm22 1 3-3 5 2zm226-1 3-2 4 3zm26 1 4-3 3 3zm-232-2 2-2 3 2z" />
      <g transform="translate(0 92)">
        {round(64, true)}
        {round(176, true)}
        {round(288, true)}
      </g>
      <g className={s.sway}>
        <path d="M214 26h4v14h-4z" />
        <path fill={W} stroke="#000" strokeWidth="1.800" d="M196 40h40v14h-40z" />
        <path d="M202 45h28v1.800h-28zm4 4h20v1.500h-20z" />
      </g>
    </>
  );
}
/** Out of the sun, under the fig tree, with two strong people until noon. */
export function Bench() {
  return (
    <>
      <g transform="translate(64 44)">
        <circle r="15" />
        <circle r="11.500" fill={W} />
        <path
          d={[0, 45, 90, 135, 180, 225, 270, 315]
            .map((a) => {
              const r = (a * Math.PI) / 180;
              return cut(Math.cos(r) * 20, Math.sin(r) * 20, Math.cos(r) * 33, Math.sin(r) * 33, 2);
            })
            .join('')}
        />
      </g>
      <Coast at="translate(150 98) scale(.62)" />
      <Sea y={102} h={18} x={0} w={300} rows={4} seed={6} />
      <Birds at="translate(190 46) scale(.8)" />
      <path d="M0 184q120-24 250-12t190-16v64H0z" />
      <path fill={W} d={sea(8, 184, 420, 32, 5, 23, 1.5)} />
      {/* the fig tree */}
      <path d="M334 176q14-44 6-84l-20-22 5-4 20 18 2-26h7l1 28 22-20 5 4-21 26q-4 40 12 80z" />
      <path fill={W} d={cut(350, 82, 350, 164, 2) + cut(344, 104, 342, 170, 1.2)} />
      <path d="M270 62q-8-18 12-24 0-18 22-16 8-18 30-10 16-12 32 2 22-6 28 12 22 0 20 20 16 12-2 24-6 12-22 6-10 14-28 4-14 12-32 2-18 10-28-4-24 4-32-16z" />
      <path
        fill={W}
        d={[
          [288, 44],
          [306, 34],
          [326, 24],
          [346, 22],
          [366, 30],
          [386, 36],
          [400, 50],
          [296, 60],
          [314, 52],
          [334, 44],
          [354, 42],
          [374, 50],
          [392, 64],
          [318, 68],
          [340, 62],
          [362, 64],
          [380, 72],
        ]
          .map(([x, y], i) => `M${x} ${y}q${i % 2 ? 6 : 8}-6 12 0-2 3-6 2 0 4-4 4-2-3-2-6z`)
          .join('')}
      />
      <path d="M302 76q4 4 1 9-6-1-4-8zM378 76q4 4 1 9-6-1-4-8z" />
      {/* the bench, still in the sun */}
      <path fill={W} stroke="#000" strokeWidth="2.400" d="M98 102h130v11H98zm0 14h130v11H98z" />
      <path
        d={
          grain(
            [
              [100, 105],
              [226, 105],
              [226, 112],
              [100, 112],
            ],
            2,
            3,
            1,
          ) +
          grain(
            [
              [100, 118],
              [226, 118],
              [226, 125],
              [100, 125],
            ],
            2,
            5,
            1,
          )
        }
      />
      <path d="M88 138h150l6 9H82z" />
      <path fill={W} d={cut(94, 143, 232, 142, 1.6)} />
      <path d="M108 100h7v40h-7zm104 0h7v40h-7zM94 146h8v32h-8zm130 0h8v32h-8zM108 146h6v24h-6zm104 0h6v24h-6z" />
    </>
  );
}
/** Twelve on the list. Probably twelve on the quay. */
export function Crates({ late }: { late?: boolean }) {
  return (
    <>
      <Coast at="translate(240 88) scale(.8)" />
      <Birds at="translate(336 30)" />
      <Ferry at={late ? 'translate(308 134) scale(.42)' : 'translate(246 142) scale(.7)'} />
      <Sea y={144} h={22} x={220} w={220} rows={5} seed={3} />
      <path d="M0 178h440v42H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 180],
            [438, 180],
            [438, 216],
            [2, 216],
          ],
          6,
          16,
          1.6,
        )}
      />
      <Box x={20} y={137} w={44} h={40} d={12} slats={3} seed={2} light />
      <Box x={68} y={137} w={44} h={40} d={12} slats={3} seed={11} light />
      <Box x={116} y={137} w={44} h={40} d={12} slats={3} seed={20} light />
      <Box x={164} y={137} w={44} h={40} d={12} slats={3} seed={29} light />
      <Box x={26} y={95} w={44} h={40} d={12} slats={3} seed={31} light />
      <Box x={74} y={95} w={44} h={40} d={12} slats={3} seed={40} light />
      <Box x={122} y={95} w={44} h={40} d={12} slats={3} seed={49} light />
      <Box x={170} y={95} w={44} h={40} d={12} slats={3} seed={58} />
      <Box x={34} y={53} w={44} h={40} d={12} slats={3} seed={61} light />
      <Box x={82} y={53} w={44} h={40} d={12} slats={3} seed={70} light />
      <Box x={130} y={53} w={44} h={40} d={12} slats={3} seed={79} light />
      <Box x={54} y={13} w={40} h={38} d={12} slats={3} seed={97} light />
      <g transform="translate(312 160) rotate(6)">
        <path d="M3 4h46v56H3z" />
        <path fill={W} stroke="#000" strokeWidth="2" d="M0 0h46v56H0z" />
        <path d="M14-5h18v8H14zM6 12h22v2H6zm0 8h28v2H6zm0 8h20v2H6zm0 8h26v2H6z" />
        <text
          x="38"
          y="52"
          textAnchor="end"
          fontFamily="Times New Roman, Times, serif"
          fontStyle="italic"
          fontSize="17"
        >
          12
        </text>
      </g>
    </>
  );
}
/** Supper is at the top. The knot is at the bottom. */
export function Knot() {
  return (
    <>
      <path d="M330 30a20 20 0 1 0 15 33 24 24 0 0 1-15-33z" />
      <path d="M96 36l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1zm94-20 1.500 4 4 .6-3 2.800.8 4-3.300-2-3.500 2 .7-4-3-2.800 4.200-.6z" />
      <path d="M440 62q-74 4-118 46-38 34-110 42l-14 70h242z" />
      <path fill={W} d={sea(236, 136, 200, 76, 9, 27, 1.4)} />
      <path
        fill={W}
        d="M262 214q4-30 46-44 44-12 40-32-6-14 26-24l12-4-4 8q-24 10-16 24 6 26-38 40-32 14-30 32z"
      />
      <g transform="translate(364 46)">
        <path d="M0 24l27-22 28 20v4H0zM5 26h45v36H5z" />
        <path fill={W} d="M14 34h12v12H14zM34 36h10v24H34z" />
        <path d="M19 34h2v12h-2zM14 39h12v2H14z" />
        <path fill={W} d={cut(6, 22, 26, 6, 1.2) + cut(30, 6, 50, 21, 1.2)} />
        <path d="M38-6h7v16h-7z" />
      </g>
      <g className={s.smoke}>
        <path d="M405 36q-4-8 4-12 6-6 0-12 12 4 6 14-6 4-4 10z" />
      </g>
      <Sea y={128} h={74} x={0} w={222} rows={9} seed={18} t={1.1} />
      <g className={s.bob}>
        <path d="M8 118q50 14 112 2l-12 26q-44 12-86-2z" />
        <path fill={W} d="M14 125q50 12 100 1l-3 5q-48 9-94-1z" />
        <path d="M60 122V52l3-1v71zM66 60q32 24 34 56-18 5-34 4z" />
        <path fill={W} d={cut(70, 76, 88, 108, 1.2) + cut(69, 92, 78, 114, 1)} />
      </g>
      <path fill="none" stroke="#000" strokeWidth="3" d="M112 132q34 18 56 22" />
      {/* large, in the foreground, and in no hurry to be pictured */}
      <g transform="translate(184 176)">
        <Bollard at="scale(1.300)" />
        <g fill="none" stroke="#000" strokeWidth="9">
          <path d="M-30-20q30 16 62-2M-30-8q30 16 60 0M-28-14q-20 12-6 20 22 6 48-14 18-14 26-2 4 14-24 14-30-2-46-16" />
        </g>
        <g fill="none" stroke={W} strokeWidth="1.500" strokeDasharray="4 4">
          <path d="M-30-20q30 16 62-2M-30-8q30 16 60 0M-28-14q-20 12-6 20 22 6 48-14 18-14 26-2 4 14-24 14-30-2-46-16" />
        </g>
      </g>
    </>
  );
}
/** Four years old, and very sure of itself. */
export function Map() {
  return (
    <>
      <Coast at="translate(250 60) scale(.84)" />
      <Birds at="translate(60 30)" />
      <Sea y={64} h={16} rows={3} seed={5} x={0} w={440} />
      <g transform="translate(40 58) rotate(-3)">
        <path d="M8 20l88-14 90 18 88-14 92 16-6 124-90-12-86 14-92-16-88 10z" />
        {(
          [
            [0, 12, 88, 0],
            [88, 0, 180, 16],
            [180, 16, 268, 2],
            [268, 2, 360, 18],
          ] as const
        ).map(([x1, y1, x2, y2], i) => (
          <path
            key={i}
            fill={W}
            stroke="#000"
            strokeWidth="2.200"
            d={`M${x1} ${y1}L${x2} ${y2}V${y2 + 122}L${x1} ${y1 + 122}z`}
          />
        ))}
        <path
          d={
            grain(
              [
                [90, 2],
                [90, 120],
                [112, 124],
                [112, 6],
              ],
              5,
              4,
              1,
            ) +
            grain(
              [
                [270, 4],
                [270, 122],
                [292, 126],
                [292, 8],
              ],
              5,
              9,
              1,
            )
          }
        />
        <path d="M16 58q30-26 70-14 40 16 84-2 46-16 88 4 46 14 88-4v10q-46 14-90 2-44-16-84-2-46 18-88 2-36-10-66 16z" />
        <path d={sea(14, 22, 330, 20, 3, 8, 0.9)} />
        <path
          fill="none"
          stroke="#000"
          strokeWidth="2.600"
          strokeDasharray="7 6"
          d="M30 104q30-24 72-12t80-6 84 6 62-22"
        />
        <path d="M322 62l6 5 6-5 3 3-5 6 5 6-3 3-6-5-6 5-3-3 5-6-5-6z" />
        <circle cx="30" cy="104" r="5" />
        <g transform="translate(214 106)">
          <path d="M0-17l4 13 13 4-13 4-4 13-4-13-13-4 13-4z" />
          <path fill={W} d="M0-14V0h-3zM14 0H0v3zM0 14V0h3zM-14 0H0v-3z" />
        </g>
        <path d="M126 64l6-12 6 12zm12 2 5-9 5 9zM236 70l7-14 7 14z" />
      </g>
      <path d="M0 220q10-40 44-42l20-12 8 4-10 12 18-3 4 7-22 12q-12 18-36 22zM440 220q-8-34-40-40l-18-14-8 5 8 12-18-4-4 7 20 12q12 18 34 22z" />
      <path fill={W} d="M12 214q10-24 34-28l3 4q-20 6-28 24zM428 214q-8-22-30-28l-3 4q18 6 26 24z" />
    </>
  );
}
/** The letters are right. The edges are rough. */
export function Sign({ tr }: { tr?: boolean }) {
  return (
    <>
      <path d="M30 0h380v18H30z" />
      <path
        fill={W}
        d={grain(
          [
            [32, 1],
            [408, 1],
            [408, 17],
            [32, 17],
          ],
          3,
          6,
          1.4,
        )}
      />
      <g className={s.sway}>
        <g transform="translate(16 2) scale(.928)">
          <g fill="none" stroke="#000" strokeWidth="3.400" strokeDasharray="8 3">
            <path d="M92 16l-8 46M348 16l8 46" />
          </g>
          <path d="M46 66l12-6 18 3 22-5 26 4 30-3 34 2 28-3 32 4 30-2 26 3 24-3 22 4 20-3 14 6 4 18-3 20 3 22-5 18 2 12-14 7-22-3-20 4-28-3-30 4-34-3-30 2-34 3-26-4-28 4-26-4-24 3-16-6 3-20-4-18 3-22z" />
          <path
            fill={W}
            d={grain(
              [
                [52, 66],
                [392, 66],
                [392, 148],
                [52, 148],
              ],
              11,
              5,
              1,
            )}
          />
          <path d="M60 74h324v66H60z" />
          <text
            x="222"
            y="125"
            textAnchor="middle"
            fill={W}
            fontFamily="Times New Roman, Times, serif"
            fontSize="60"
            letterSpacing={tr ? '9' : '14'}
          >
            {tr ? 'VAPUR' : 'FERRY'}
          </text>
        </g>
      </g>
      <path d="M0 192h440v28H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 194],
            [438, 194],
            [438, 218],
            [2, 218],
          ],
          4,
          17,
          1.5,
        )}
      />
      {/* a plane and what it took off */}
      <g transform="translate(318 192) scale(.72)">
        <path d="M0-18h92q10 2 12 18H-6zM18-18q-4-18 8-22 8 4 6 22zM58-18l12-20 8 4-6 16z" />
        <path fill={W} d={cut(6, -10, 92, -11, 1.6)} />
      </g>
      <g fill="none" stroke="#000" strokeWidth="2">
        <path d="M60 188q4-14 14-10 8 8-2 10-6-2-3-7M104 190q6-12 15-8 6 8-3 9-5-2-2-6M150 188q2-10 10-8 6 6-1 8M246 189q6-13 16-9 6 8-3 10" />
      </g>
    </>
  );
}
/** The first bar has already started. */
export function Accordion() {
  return (
    <>
      <path d="M0 186h440v34H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 188],
            [438, 188],
            [438, 218],
            [2, 218],
          ],
          5,
          13,
          1.5,
        )}
      />
      <g transform="translate(110 40)">
        <path d="M0 10l46-10 8 138-46 10zM176 0l48 10-10 138-46-10z" />
        <path
          fill={W}
          d="M9 22l28-6 1 12-28 6zm1 20 28-6 1 12-28 6zm1 20 28-6 1 12-28 6zm1 20 28-6 1 12-28 6zm2 20 27-6 1 12-27 6z"
        />
        <path
          d={
            cut(14, 27, 34, 23, 1) + cut(15, 47, 35, 43, 1) + cut(16, 67, 36, 63, 1) + cut(17, 87, 37, 83, 1)
          }
        />
        {Array.from({ length: 12 }, (_, i) => (
          <circle
            key={i}
            cx={190 + (i % 3) * 10 + (i > 5 ? -2 : 0)}
            cy={26 + Math.floor(i / 3) * 24 + (i % 3) * 2}
            r="3.400"
            fill={W}
          />
        ))}
        <path
          fill={W}
          stroke="#000"
          strokeWidth="2.200"
          d="M54 6l12 8 12-10 12 10 12-10 13 10 12-10 12 10 12-10 13 10 14-10-6 132-12-8-11 10-12-10-12 10-11-10-12 10-11-10-12 10-11-10-9 8z"
        />
        <path d="M66 14l10 122-8-8zm24 0 8 124-9-8zm25 0 5 124-9-8zm24 0 2 124-9-8zm25 0-1 122-9-8z" />
        <path fill="none" stroke="#000" strokeWidth="4" d="M6 12q-26 50 4 132M220 12q24 50-8 132" />
      </g>
      <g className={s.drift}>
        <g transform="translate(26 40) rotate(-14)">
          <path fill={W} stroke="#000" strokeWidth="2" d="M0 0h56v72H0z" />
          <path d="M6 12h44v1H6zm0 4h44v1H6zm0 4h44v1H6zm0 22h44v1H6zm0 4h44v1H6zm0 4h44v1H6z" />
          <path d="M14 22a4 3 0 1 0 4-2V8h-1.600v12M30 19a4 3 0 1 0 4-2V6h-1.600v12M16 53a4 3 0 1 0 4-2V39h-1.600v12M36 50a4 3 0 1 0 4-2V36h-1.600v12" />
        </g>
      </g>
      <g className={s.bob}>
        <path d="M366 78a7 5 0 1 0 7-4V46l18-5v24a7 5 0 1 0 4-3V30l-26 8v40z" />
        <path d="M420 82a6 4.500 0 1 0 5-3V54l8 6v-5l-11-9v36z" />
      </g>
      <Someone at="translate(398 200) scale(.8)" flip />
    </>
  );
}
/** Forty now, or the auction. */
export function Mussels({ many }: { many?: boolean }) {
  const shell = (x: number, y: number, a: number, k = 1) => (
    <g key={`${x}.${y}`} transform={`translate(${x} ${y}) rotate(${a}) scale(${k})`}>
      <path d="M-13 3Q-10-9 6-9q11 2 8 8Q6 9-8 8z" stroke={W} strokeWidth="1.200" />
      <path fill={W} d="M-8 2Q-3-6 7-6-2-3-6 4zM-4 5q8-1 14-7-4 7-13 8z" />
    </g>
  );
  const heap = [
    [62, 92, -12],
    [86, 84, 18],
    [112, 80, -24],
    [138, 80, 8],
    [164, 84, -14],
    [188, 92, 22],
    [74, 100, 30],
    [100, 96, -8],
    [126, 94, 24],
    [150, 96, -30],
    [176, 100, 6],
    [96, 72, -18],
    [124, 66, 14],
    [150, 70, -6],
  ] as const;
  return (
    <>
      <Birds at="translate(250 34)" />
      {!many && <Sea y={150} h={20} x={236} w={204} rows={3} seed={4} />}
      {many && (
        <g transform="translate(-6 0)">
          <Box x={238} y={140} w={46} h={36} d={10} slats={3} seed={5} light />
          <Box x={240} y={102} w={46} h={36} d={10} slats={3} seed={15} light />
          <Box x={236} y={64} w={46} h={36} d={10} slats={3} seed={25} light />
        </g>
      )}
      <path d="M40 100q86-20 170 0v20H40z" />
      <g>{heap.map(([x, y, a]) => shell(x, y, a))}</g>
      <Box x={34} y={110} w={176} h={66} d={22} slats={3} seed={11} light />
      <path d="M0 178h440v5H0z" />
      <path d={sea(6, 188, 428, 22, 4, 33, 1.3)} />
      {/* a scale that will not say */}
      <g transform={many ? 'translate(366 14) scale(.9)' : 'translate(336 0)'}>
        <path d="M-3 58h6v112h-6zM-30 170h60l8 8h-76z" />
        <g className={s.bob}>
          <path d="M-62 66l124-14 1 6-124 14z" />
          <g fill="none" stroke="#000" strokeWidth="1.500">
            <path d="M-58 70l-18 46M-58 70l18 46M58 58l-18 46M58 58l18 46" />
          </g>
          <path d="M-82 116h48q-4 16-24 16t-24-16zM34 104h48q-4 16-24 16t-24-16z" />
          <path fill={W} d="M-72 120h28l-6 5h-16zM44 108h28l-6 5H50z" />
          {shell(-58, 110, 10, 0.9)}
          <g>
            <path d="M48 94h20v9H48z" />
            <path fill={W} d="M51 97h14v1.500H51zm0 3h14v1.500H51z" />
          </g>
        </g>
        <circle cy="58" r="6" />
      </g>
      {shell(250, 196, 20, 0.9)}
      {shell(120, 200, -14, 0.9)}
    </>
  );
}
/** Half of it, in a summer that could go either way. */
export function Boat({ tr }: { tr?: boolean }) {
  return (
    <>
      <g transform="translate(84 40)">
        <circle r="17" />
        <circle r="13" fill={W} />
        <path
          d={[0, 45, 90, 135, 180, 225, 270, 315]
            .map((a) => {
              const r = (a * Math.PI) / 180;
              return cut(Math.cos(r) * 22, Math.sin(r) * 22, Math.cos(r) * 35, Math.sin(r) * 35, 2);
            })
            .join('')}
        />
      </g>
      <path d="M262 46q4-22 30-18 10-20 36-10 24-12 36 8 28-4 28 18-18 12-60 8-46 6-70-6z" />
      <path
        fill={W}
        d={cut(284, 38, 320, 34, 1.5) + cut(330, 42, 376, 38, 1.5) + cut(316, 26, 344, 24, 1.2)}
      />
      <path className={s.rain} d={rain(270, 54, 130, 60, 30, 8)} />
      <path className={s.rain} d={rain(270, 60, 130, 50, 16, 18)} />
      <path d="M219 8h2v12h-2zm0 22h2v12h-2zm0 22h2v12h-2zm0 22h2v10h-2z" />
      <Sea y={150} h={54} rows={8} seed={8} t={1.2} />
      <g className={s.bob}>
        <path
          fill={W}
          stroke="#000"
          strokeWidth="2.400"
          d="M56 108q80-22 162-18v76q-88 2-118-18-30-16-44-40z"
        />
        <path d="M66 112q76-18 152-14v7q-76-4-144 14zM84 130q60-12 134-9v5q-72-3-126 10zM106 148q50-8 112-6v5q-56-2-98 8z" />
        <path d={cut(120, 112, 170, 108, 1) + cut(130, 138, 190, 134, 1) + cut(140, 156, 200, 155, 1)} />
        <path d="M222 90q84 0 160 24-22 34-60 46-46 8-100 6z" />
        <path
          fill={W}
          d="M222 98q78 1 146 22l-4 6q-72-20-142-20zM222 121q64 1 122 18l-6 5q-60-16-116-17zM222 142q50 1 96 12l-8 4q-44-10-88-10z"
        />
        <path d="M146 92h10v-14h-10zM280 98h10V82h-10z" />
        <path d="M100 102l28-5v9l-24 5zM318 104l26 6-2 9-25-7z" />
      </g>
      <path d="M214 84h12v86h-12z" fill={W} />
      <path d="M219 84h2v12h-2zm0 20h2v12h-2zm0 20h2v12h-2zm0 20h2v12h-2z" />
      <g transform="translate(26 152) rotate(-4)">
        <path d="M28 0h5v56h-5z" />
        <path fill={W} stroke="#000" strokeWidth="2" d="M-10-22h82V4h-82z" />
        <text
          x="31"
          y="-4"
          textAnchor="middle"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
          fontWeight="700"
          fontSize="14"
        >
          {tr ? 'KİRALIK' : 'TO LET'}
        </text>
      </g>
    </>
  );
}
