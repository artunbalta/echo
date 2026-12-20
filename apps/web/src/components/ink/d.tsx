import {
  Birds,
  Board,
  Bollard,
  Box,
  Coast,
  Ferry,
  Sea,
  Someone,
  Under,
  cut,
  grain,
  sea,
  type Quad,
} from './kit';
import s from './Ink.module.css';

const W = '#fff';
/** a dark floor or table top, with its grain */
const Floor = ({ y, seed = 9, rows = 5 }: { y: number; seed?: number; rows?: number }) => (
  <>
    <path d={`M0 ${y}h440v${220 - y}H0z`} />
    <path
      fill={W}
      d={grain(
        [
          [2, y + 3],
          [438, y + 3],
          [438, 218],
          [2, 218],
        ],
        rows,
        seed,
        1.6,
      )}
    />
  </>
);
const ring = (n: number, f: (a: number) => string): string =>
  Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2)).join('');
const f1 = (x: number): string => x.toFixed(1);

/** The ramp has jammed. Between the stone and the deck there is water. */
export function Gap({ wide }: { wide?: boolean }) {
  const deck = wide ? 300 : 208;
  return (
    <>
      <Birds at="translate(206 26)" />
      <Coast at="translate(150 74) scale(.62)" />
      <Sea y={78} h={30} x={120} w={200} rows={4} seed={21} />
      {/* the pier */}
      <path d="M0 132h158v88H0z" />
      <path d="M0 124h166v12H0z" />
      <path
        fill={W}
        d={
          grain(
            [
              [2, 142],
              [154, 142],
              [154, 216],
              [2, 216],
            ],
            7,
            5,
            1.5,
          ) +
          cut(4, 128, 92, 127.5, 1.2) +
          cut(100, 129, 160, 128, 1)
        }
      />
      <Bollard at="translate(34 124) scale(.8)" />
      {/* the deck of the ferry, and the rail one could take hold of */}
      <path d={`M${deck} 120h${440 - deck}v100H${deck + 16}q-14-40-16-100z`} />
      <path d={`M${deck - 6} 112h${446 - deck}v12H${deck - 6}z`} />
      <path
        fill={W}
        d={
          grain(
            [
              [deck + 8, 132],
              [436, 132],
              [436, 214],
              [deck + 18, 214],
            ],
            7,
            11,
            1.6,
          ) + cut(deck + 2, 116, deck + 110, 115.5, 1.2)
        }
      />
      <path
        fill="none"
        stroke="#000"
        strokeWidth="4"
        d={`M${deck + 44} 112V58H440M${deck + 44} 84H440M${deck + 108} 112V58`}
      />
      <circle cx={deck + 76} cy="92" r="14" fill={W} stroke="#000" strokeWidth="5" />
      {/* the dark water in between */}
      <path d={`M166 172h${deck - 152}v48H166z`} />
      <path d={sea(160, 160, deck - 154, 12, 3, 33, 1.8)} />
      <path fill={W} d={sea(168, 182, deck - 160, 32, 5, 35, 1.3)} />
      {/* the ramp, stuck halfway */}
      <g className={s.sway}>
        <path d={`M${deck + 10} 112L${deck - 30} 26l10-5 44 88z`} />
        <path fill={W} d={cut(deck - 20, 34, deck + 12, 102, 1.6) + cut(deck - 14, 30, deck + 6, 72, 1)} />
      </g>
      <path
        fill="none"
        stroke="#000"
        strokeWidth="1.6"
        strokeDasharray="5 3"
        d={`M${deck - 24} 24L${deck + 46} 60`}
      />
      {/* you, with the good bag */}
      <Someone
        at="translate(124 125) scale(.86)"
        hold={
          <g>
            <path d="M12-42l22 2 3 22-28 1z" />
            <path fill="none" stroke="#000" strokeWidth="2" d="M16-42q4-11 13-1" />
            <path fill={W} d="M14-34l19 1v2l-19-.6z" />
          </g>
        }
      />
    </>
  );
}

/** Yours for ten minutes. */
export function Wheel({ seen }: { seen?: boolean }) {
  const R = 58,
    x = 220,
    y = 112;
  return (
    <>
      {/* the windows of the bridge */}
      <path d="M0 0h440v16H0zM0 104h440v8H0zM132 0h10v108h-10zM298 0h10v108h-10z" />
      <Coast at="translate(318 78) scale(.56)" />
      <Sea y={80} h={20} x={2} w={128} rows={4} seed={3} />
      <Sea y={80} h={20} x={144} w={152} rows={4} seed={13} />
      <Sea y={80} h={20} x={310} w={128} rows={4} seed={23} />
      <Birds at="translate(62 46)" />
      <Floor y={186} seed={14} rows={4} />
      {seen &&
        [
          [16, 1],
          [46, 0.92],
          [76, 1],
          [106, 0.9],
          [366, 1],
          [396, 0.92],
          [426, 1],
        ].map(([at, k], i) => (
          <g key={at} transform={`translate(${at} 112) scale(${k})`}>
            <path d="M-17 2q0-26 11-30-6-5-5-14 2-11 12-11 11 1 12 12 0 8-5 13 12 5 12 30z" />
            <path fill={W} d={i % 2 ? 'M-5-42l4-1-1 3zM3-43l4 1-3 2z' : 'M-6-43l4 1-3 2zM3-42l4-1-1 3z'} />
          </g>
        ))}
      {/* the post it stands on */}
      <path d="M196 112h48l10 80h-68z" />
      <path
        fill={W}
        d={grain(
          [
            [200, 150],
            [240, 150],
            [246, 188],
            [194, 188],
          ],
          5,
          6,
          1.2,
        )}
      />
      <g className={s.sway} style={{ transformOrigin: 'center' }}>
        <path
          stroke="#000"
          strokeWidth="6"
          strokeLinecap="round"
          d={ring(
            8,
            (a) =>
              `M${x} ${y}L${f1(x + Math.cos(a + 0.39) * (R + 20))} ${f1(y + Math.sin(a + 0.39) * (R + 20))}`,
          )}
        />
        <path
          stroke="#000"
          strokeWidth="9"
          strokeLinecap="round"
          d={ring(
            8,
            (a) =>
              `M${f1(x + Math.cos(a + 0.39) * (R + 10))} ${f1(y + Math.sin(a + 0.39) * (R + 10))}L${f1(x + Math.cos(a + 0.39) * (R + 19))} ${f1(y + Math.sin(a + 0.39) * (R + 19))}`,
          )}
        />
        <circle cx={x} cy={y} r={R} fill="none" stroke="#000" strokeWidth="15" />
        <circle
          cx={x}
          cy={y}
          r={R + 2.5}
          fill="none"
          stroke={W}
          strokeWidth="1.500"
          strokeDasharray="40 4 70 5 24 3"
        />
        <circle
          cx={x}
          cy={y}
          r={R - 3.5}
          fill="none"
          stroke={W}
          strokeWidth="1.100"
          strokeDasharray="22 5 52 4"
        />
        <circle cx={x} cy={y} r="16" />
        <circle cx={x} cy={y} r="10" fill="none" stroke={W} strokeWidth="1.600" />
        <circle cx={x} cy={y} r="3.500" fill={W} />
      </g>
      {/* the captain, who has stepped back */}
      <Someone at={seen ? 'translate(322 208) scale(1.08)' : 'translate(340 206) scale(1.1)'} hat flip />
      <g transform="translate(92 168)">
        <path d="M-26 18l6-18h40l6 18z" />
        <ellipse cy="0" rx="20" ry="6" fill={W} stroke="#000" strokeWidth="2.400" />
        <path d="M-1-3l9 5-8-2-9 2z" />
      </g>
    </>
  );
}

/** Far inside, a small light is moving. */
export function Cave() {
  return (
    <>
      <path d="M0 0h440v150l-34 18-46-6-38 12-30-8-24 6H128l-22-8-34 10-34-14-38 8z" />
      <path
        fill={W}
        d={
          grain(
            [
              [6, 8],
              [130, 8],
              [96, 150],
              [6, 150],
            ],
            13,
            3,
            1.7,
          ) +
          grain(
            [
              [318, 8],
              [434, 8],
              [434, 146],
              [352, 150],
            ],
            13,
            7,
            1.7,
          ) +
          grain(
            [
              [140, 6],
              [306, 6],
              [290, 26],
              [158, 26],
            ],
            4,
            17,
            1.5,
          )
        }
      />
      {/* the mouth */}
      <path fill={W} d="M112 176q-12-52 8-90 14-40 58-48 62-12 106 14 40 24 46 66 6 34-4 62z" />
      <path d="M126 176q-10-48 8-84 14-34 52-42 52-10 92 12 34 22 38 58 4 30-4 56z" />
      <path
        fill={W}
        d={
          cut(140, 92, 152, 150, 1.6) +
          cut(150, 80, 160, 116, 1.2) +
          cut(300, 92, 296, 156, 1.6) +
          cut(288, 80, 286, 118, 1.2) +
          cut(176, 60, 214, 54, 1.3) +
          cut(226, 56, 262, 62, 1.1)
        }
      />
      {/* the light, and what it falls on */}
      <g className={s.drift}>
        <path
          fill={W}
          d={ring(14, (a) =>
            cut(
              226 + Math.cos(a) * 15,
              112 + Math.sin(a) * 15,
              226 + Math.cos(a) * (a % 0.9 > 0.45 ? 30 : 23),
              112 + Math.sin(a) * (a % 0.9 > 0.45 ? 30 : 23),
              1,
            ),
          )}
        />
        <path fill={W} d="M219 104q7-7 14 0l3 14h-20zM222 101q4-9 8 0l-1.500.8q-2.500-5-5 0z" />
        <path d="M225 107q4 5 1 9-5-2-1-9z" />
      </g>
      <path
        fill={W}
        d={cut(196, 160, 258, 158, 2.2) + cut(206, 152, 246, 151, 1.6) + cut(184, 168, 270, 167, 2.4)}
      />
      {/* the way in, while the tide is out */}
      <path d={sea(0, 180, 440, 34, 6, 42, 1.6)} />
      <path
        d={[
          [266, 209],
          [254, 204],
          [258, 198],
          [246, 194],
          [249, 189],
          [240, 186],
        ]
          .map(([x, y], i) => cut(x! - 5 + i * 0.5, y!, x! + 4 - i * 0.5, y! - 1, 2.6 - i * 0.25))
          .join('')}
      />
      <path d="M50 198q10-10 26-8 12 4 12 10zM352 204q8-12 30-10 16 4 18 12z" />
      <path fill={W} d={cut(58, 196, 78, 193, 1.2) + cut(360, 202, 388, 198, 1.4)} />
      <Someone at="translate(298 206) scale(.5)" cap flip />
    </>
  );
}

/** Next at the ticket window, until a newspaper went by. */
export function Queue({ last, tr }: { last?: boolean; tr?: boolean }) {
  const paper = (
    <g>
      <path fill={W} stroke="#000" strokeWidth="1.800" d="M8-84l30-8 4 34-30 8z" />
      <path d="M12-79l22-6 .6 4-22 6zM13-70l9-2.400v1.400l-9 2.400zm.6 5 9-2.400v1.400l-9 2.400zm.6 5 9-2.400v1.400l-9 2.400zM26-74l10-2.600 1.200 9-10 2.600z" />
    </g>
  );
  return (
    <>
      {/* the booth */}
      <path d="M262 18h178v182H262z" />
      <path d="M250 8h190v14H250z" />
      <path
        fill={W}
        d={grain(
          [
            [266, 130],
            [438, 130],
            [438, 196],
            [266, 196],
          ],
          7,
          12,
          1.6,
        )}
      />
      <path fill={W} d="M286 42h122v70H286z" />
      <path d="M278 112h138v8H278z" />
      <path d="M332 112q-2-30 18-32-9-5-8-15 2-11 13-11 12 1 12 12 0 9-7 14 20 3 20 32z" />
      <path d="M338 58q2-10 17-10 14 1 15 9l8 3-40-1z" />
      <path fill={W} d="M348 68l4-1-1 3zm10-1 4 1-3 2z" />
      <path fill={W} d="M296 22h104v13H296z" />
      <text
        x="348"
        y="32.500"
        textAnchor="middle"
        fontFamily="Helvetica, Arial, sans-serif"
        fontWeight="700"
        fontSize="11"
        letterSpacing=".6"
      >
        {last ? (tr ? 'SON BİLET' : 'ONE LEFT') : tr ? 'BİLETLER' : 'TICKETS'}
      </text>
      {/* what is left on the roll */}
      {(last ? [0] : [0, 1, 2, 3, 4]).map((i) => (
        <g key={i} transform={`translate(${298 + i * 3.4} ${104 - i * 5.4})`}>
          <path fill={W} stroke="#000" strokeWidth="1.600" d="M0 0h24v5.500H0z" />
          <path d="M5 2h12v1.400H5z" />
        </g>
      ))}
      <Floor y={198} seed={18} rows={3} />
      <path d={cut(0, 199, 440, 198, 1.2)} />
      <Someone at="translate(44 200) scale(1.1)" />
      <Someone at="translate(96 201) scale(1.16)" cap />
      {/* you, with a gap that was there a moment ago */}
      <Someone at="translate(156 202) scale(1.2)" />
      <Someone at="translate(226 204) scale(1.3)" hat hold={paper} />
      <path
        fill="none"
        stroke="#000"
        strokeWidth="1.600"
        strokeDasharray="4 4"
        d="M176 44q22-22 42-10M212 26l8 8-11 3"
      />
    </>
  );
}

/** A seat by the window, taken by a bag. */
export function Seat() {
  const back = (x: number, light?: boolean) => {
    const q: Quad = [
      [x, 108],
      [x + 82, 108],
      [x + 82, 168],
      [x, 168],
    ];
    return (
      <g key={x}>
        <path
          fill={light ? W : '#000'}
          stroke="#000"
          strokeWidth="3"
          d={`M${x} 172v-58q2-14 16-14h50q14 0 16 14v58z`}
        />
        <path fill={light ? '#000' : W} d={grain(q, 5, x + 3, 1.2)} />
        <path d={`M${x - 8} 168h98v13h-98zM${x} 180h9v24h-9zM${x + 73} 180h9v24h-9z`} />
        <path fill={W} d={cut(x, 173, x + 80, 172.5, 1.2)} />
      </g>
    );
  };
  return (
    <>
      <path d="M0 0h440v14H0z" />
      <path fill={W} stroke="#000" strokeWidth="6" d="M70 24h300v68H70z" />
      <path d="M217 24h6v68h-6z" />
      <path d="M74 78h292v10H74z" />
      <Sea y={72} h={12} x={76} w={138} rows={3} seed={5} />
      <Sea y={72} h={12} x={226} w={138} rows={3} seed={15} />
      <Floor y={202} seed={24} rows={3} />
      {back(62)}
      {back(179, true)}
      {back(296)}
      {/* the owner, looking out at nothing with great interest */}
      <g>
        <path d="M300 168q-4-46 18-54 6-3 12-4l-1-10q-11-7-9-22 4-18 24-18 21 2 22 22 0 12-9 18l1 10q22 4 26 30l2 28z" />
        <path d="M318 70q4-18 26-18 22 2 24 18l2 5q-26 5-52 1z" />
        <path
          fill={W}
          d={
            cut(312, 124, 308, 160, 1.5) +
            cut(324, 118, 322, 160, 1.1) +
            cut(372, 122, 378, 160, 1.5) +
            cut(358, 118, 362, 160, 1.1) +
            cut(330, 64, 358, 64, 1.3)
          }
        />
      </g>
      {/* the bag */}
      <g>
        <path d="M184 168q-5-44 8-56 12-8 28-8t28 8q13 12 8 56z" />
        <path fill="none" stroke="#000" strokeWidth="5.500" d="M200 108q2-28 20-28t20 28" />
        <path
          fill={W}
          d={
            grain(
              [
                [192, 130],
                [248, 130],
                [250, 164],
                [190, 164],
              ],
              5,
              8,
              1.4,
            ) + 'M191 119q29-8 58 0v3q-29-8-58 0z'
          }
        />
        <path fill={W} d="M214 114h12v13h-12z" />
        <path d="M218 118h4v5h-4z" />
        <path fill="none" stroke={W} strokeWidth="1.300" strokeDasharray="3 3" d="M191 124q29-8 58 0" />
      </g>
      {/* everybody else */}
      <Someone at="translate(28 206) scale(1.42)" />
      <Someone at="translate(420 206) scale(1.36)" cap flip />
    </>
  );
}

/** Ninety steps, and a trunk on the third. */
export function Stairs({ late }: { late?: boolean }) {
  const n = 11,
    w = 27,
    h = 13.2;
  const step = (i: number): [number, number] => [142 + i * w, 208 - i * h];
  return (
    <>
      {late ? (
        <Ferry at="translate(-34 124) scale(.62)" />
      ) : (
        <>
          <Coast at="translate(0 118) scale(.6)" />
          <path d="M44 40a14 14 0 1 0 20 12 11 11 0 0 1-20-12z" />
        </>
      )}
      <Birds at="translate(150 34)" />
      <Sea y={124} h={76} x={0} w={170} rows={8} seed={6} />
      <path
        d={`M${step(0)[0]} 220${Array.from({ length: n }, (_, i) => {
          const [x, y] = step(i);
          return `L${f1(x)} ${f1(y)}h${w}`;
        }).join('')}V220z`}
      />
      <path
        fill={W}
        d={
          Array.from({ length: n }, (_, i) => {
            const [x, y] = step(i);
            return cut(x + 2, y + 3, x + w - 2, y + 3, 1.1);
          }).join('') +
          grain(
            [
              [210, 196],
              [436, 110],
              [436, 216],
              [184, 216],
            ],
            7,
            16,
            1.6,
          )
        }
      />
      {/* the rail */}
      <path
        fill="none"
        stroke="#000"
        strokeWidth="3"
        d={`M${step(2)[0] + 96} ${f1(step(5)[1] - 44)}L440 ${f1(step(10)[1] - 50)}M${step(6)[0] + 12} ${f1(step(6)[1])}v-46M${step(8)[0] + 12} ${f1(step(8)[1])}v-46`}
      />
      {/* the trunk, and whoever it belongs to */}
      <g transform={`translate(${step(1)[0] + 6} ${step(1)[1]}) rotate(-26)`}>
        <Box x={0} y={-40} w={72} h={38} d={12} seed={4} rows={5} />
        <path fill={W} d="M14-40h5v38h-5zM53-40h5v38h-5zM31-28h10v9H31z" />
        <path d="M34-25h4v4h-4z" />
      </g>
      <g transform={`translate(${step(5)[0] - 8} ${step(4)[1]})`}>
        <path d="M-26-20q-4-30 18-44 16-8 27-3 9 8 5 24L14-6l6 6H2l1-18-8 18h-16l8-8z" />
        <path d="M14-66q-9-5-8-15 3-11 14-11 11 2 11 13-1 10-9 13z" />
        <path d="M4-82q3-13 17-12 11 3 11 12l5 4z" />
        <path stroke="#000" strokeWidth="7" strokeLinecap="round" d="M-4-52L-30-28" />
        <path
          fill={W}
          d={cut(-14, -50, -16, -22, 1.6) + cut(2, -56, 4, -24, 1.3) + cut(14, -58, 14, -34, 1)}
        />
      </g>
      {/* you, on the way down */}
      <Someone at={`translate(${step(8)[0] + 14} ${f1(step(8)[1])}) scale(.8)`} flip />
    </>
  );
}

/** He has decided that you look like somebody who knows things. */
export function Dog() {
  return (
    <>
      <Birds at="translate(66 34)" />
      <Ferry at="translate(272 92) scale(.62)" />
      <Sea y={92} h={62} x={0} w={440} rows={7} seed={9} />
      <path d="M0 160h440v60H0z" />
      <path
        fill={W}
        d={
          [0, 1, 2].map((i) => `M0 ${f1(176 + i * 17)}h440v1.600H0z`).join('') +
          [38, 122, 214, 300, 388]
            .map((x, i) => `M${x} ${f1(161 + (i % 3) * 17)}h1.600v${i % 3 === 2 ? 26 : 15}h-1.600z`)
            .join('') +
          grain(
            [
              [2, 162],
              [438, 162],
              [438, 218],
              [2, 218],
            ],
            7,
            27,
            1,
          )
        }
      />
      <Bollard at="translate(52 160)" />
      {/* the dog */}
      <g>
        <path d="M196 196q-14-4-12-18 4-34 22-58 8-14 10-36l44-6q8 10 10 26 20 34 18 70l4 18 10 6h-34l-4-8-6 8h-40l2-6z" />
        <path d="M288 190q26 2 30-20 1-8-5-10 0 18-24 16z" className={s.flap} />
        <path d="M206 84q-8-22 2-36 12-14 34-13 22 2 30 18 5 14-2 30-6 12-18 15l-24 1q-15-2-22-15z" />
        {/* ears: one up, one that could not be bothered */}
        <path d="M214 46q-6-18-16-22-3 20 4 38zM262 42q14-8 24 2 8 12 2 30-10-4-16-14z" />
        <path
          fill={W}
          d="M224 58q4-4 8 0 1 5-4 5.500-5-.5-4-5.500zM248 57q4-4 8 0 1 5-4 5.500-5-.5-4-5.500zM220 50l9-4 1 2zM248 46l10 2-1 2z"
        />
        <circle cx="229" cy="59.500" r="1.800" />
        <circle cx="251" cy="58.500" r="1.800" />
        <path fill={W} d="M230 72q9-6 18 0 6 8 2 16-11 8-22 0-4-8 2-16z" />
        <path d="M233 72q6-4 12 0 0 6-6 7.500-6-1.500-6-7.500z" />
        <path
          fill={W}
          d={
            cut(214, 124, 204, 170, 1.7) +
            cut(226, 120, 220, 182, 1.2) +
            cut(240, 116, 240, 186, 1.6) +
            cut(254, 118, 260, 180, 1.2) +
            cut(266, 118, 278, 168, 1.7) +
            'M232 188h1.400v8H232zM250 188h1.400v8H250z'
          }
        />
        <path fill={W} d="M214 104q24 10 52-2l1 5q-28 12-53 2z" />
        <circle cx="240" cy="112" r="4" fill={W} stroke="#000" strokeWidth="1.400" />
      </g>
      {/* the lead, with nobody at the other end */}
      <path fill="none" stroke="#000" strokeWidth="4.600" strokeLinecap="round" d="M216 87q24 6 48-1" />
      <path
        fill="none"
        stroke="#000"
        strokeWidth="4"
        strokeLinecap="round"
        d="M262 86q22 12 26 44t34 44 48-4"
      />
      <path
        fill="none"
        stroke={W}
        strokeWidth="1.200"
        strokeDasharray="4 4"
        d="M262 86q22 12 26 44t34 44 48-4"
      />
      <path fill="none" stroke={W} strokeWidth="8" d="M372 168q18-16 30-4 6 14-12 18-16 0-18-14z" />
      <path fill="none" stroke="#000" strokeWidth="4.600" d="M372 168q18-16 30-4 6 14-12 18-16 0-18-14z" />
      <path fill={W} d="M356 171l14-5 1 5-13 4z" />
    </>
  );
}

/** Back after a week. He is rather round now. */
export function Cat() {
  return (
    <>
      {/* her door */}
      <path d="M196 0h128v178H196z" />
      <path
        fill="none"
        stroke={W}
        strokeWidth="2.400"
        d="M208 14h46v62h-46zM266 14h46v62h-46zM208 92h46v70h-46zM266 92h46v70h-46z"
      />
      <path
        fill={W}
        d={
          grain(
            [
              [212, 18],
              [250, 18],
              [250, 72],
              [212, 72],
            ],
            5,
            4,
            1,
          ) +
          grain(
            [
              [270, 18],
              [308, 18],
              [308, 72],
              [270, 72],
            ],
            5,
            8,
            1,
          ) +
          grain(
            [
              [212, 96],
              [250, 96],
              [250, 158],
              [212, 158],
            ],
            6,
            12,
            1,
          ) +
          grain(
            [
              [270, 96],
              [308, 96],
              [308, 158],
              [270, 158],
            ],
            6,
            16,
            1,
          )
        }
      />
      <circle cx="260" cy="88" r="4.500" fill={W} />
      <path d="M180 0h8v178h-8zM332 0h8v178h-8z" />
      <path fill={W} stroke="#000" strokeWidth="2.400" d="M362 44h50v62h-50z" />
      <path d="M386 44h2.400v62H386zM362 72h50v2.400h-50z" />
      {/* the step, with the note on it */}
      <path d="M160 178h200v20H160z" />
      <path
        fill={W}
        d={grain(
          [
            [164, 182],
            [356, 182],
            [356, 196],
            [164, 196],
          ],
          3,
          7,
          1.5,
        )}
      />
      <Floor y={198} seed={31} rows={3} />
      <g transform="translate(292 180) rotate(-7)">
        <path fill={W} stroke="#000" strokeWidth="2" d="M-22-26h46l0 26h-46z" />
        <path d={cut(-16, -19, 16, -19, 0.9) + cut(-16, -13, 18, -13, 0.9) + cut(-16, -7, 4, -7, 0.9)} />
      </g>
      {/* the cat: mostly middle */}
      <g className={s.bob}>
        <path d="M24 198q-16-22-8-52 10-34 46-46l4-2h40q50 10 58 56 6 28-12 44z" />
        <path d="M56 108q-14-10-14-28l-1-26 15 12q12-6 26-1l16-10-2 28q-2 16-14 26z" />
        <path
          fill={W}
          d="M55 78q6-6 12 0-6 7-12 0zM77 77q6-6 11 0-5 7-11 0zM69 87l7-.5-3.400 4zM46 62l7 6-6 3zM92 61l-6 6 5 3z"
        />
        <path d="M60 75h2v6h-2zM82 74.500h2v6h-2z" />
        <path
          stroke={W}
          strokeWidth="1.200"
          fill="none"
          d="M67 93q3 4 6 0 3 4 6 0M52 88l-22-3M52 92l-21 4M93 87l22-4M93 91l21 3"
        />
        <path
          fill={W}
          d={
            cut(36, 130, 28, 178, 1.9) +
            cut(54, 122, 46, 184, 1.4) +
            cut(140, 130, 148, 178, 1.9) +
            cut(122, 120, 132, 182, 1.4) +
            cut(72, 118, 106, 117, 1.2)
          }
        />
        <path fill={W} d="M66 198q0-12 12-12t12 12zM96 198q0-12 12-12t12 12z" />
        <path d="M73 192h1.300v6H73zM81 192h1.300v6H81zM103 192h1.300v6H103zM111 192h1.300v6H111z" />
      </g>
      <path
        className={s.flap}
        d="M154 190q34 8 34-14 0-12-10-14 2 16-24 14z"
        style={{ transformOrigin: '0 100%' }}
      />
      {/* the dish, which is clean */}
      <path d="M368 190h48l-6 12h-36z" />
      <ellipse cx="392" cy="190" rx="24" ry="4.500" fill={W} stroke="#000" strokeWidth="2" />
    </>
  );
}

/** A page somebody is waiting to hear about: a poem, or a letter from a stranger. */
export function Page({ poem }: { poem?: boolean }) {
  const line = (y: number, w: number, x = 162) => cut(x, y, x + w, y - 0.6, 1.5);
  return (
    <>
      {poem ? (
        <>
          <path d="M0 0h440v10H0zM8 10h74q-6 74-38 128-14 18-36 22zM432 10h-74q6 74 38 128 14 18 36 22z" />
          <path
            fill={W}
            d={
              cut(26, 14, 22, 138, 2.2) +
              cut(46, 14, 36, 124, 1.8) +
              cut(64, 14, 50, 96, 1.6) +
              cut(414, 14, 418, 138, 2.2) +
              cut(394, 14, 404, 124, 1.8) +
              cut(376, 14, 390, 96, 1.6)
            }
          />
        </>
      ) : (
        <>
          <path fill={W} stroke="#000" strokeWidth="5" d="M30 18h84v88H30z" />
          <path d="M70 18h4v88h-4zM30 60h84v4H30z" />
          <path d="M88 30a10 10 0 1 0 13 12 8 8 0 0 1-13-12zM46 42l1.600 4 4.400.3-3.400 2.800 1.100 4.300-3.700-2.400-3.700 2.400 1.100-4.300-3.400-2.800 4.400-.3z" />
        </>
      )}
      <Floor y={176} seed={22} rows={4} />
      {/* the page */}
      <g transform="rotate(-3 220 110)">
        <path d="M148 20h152v172H148z" transform="translate(7 5)" />
        <path fill={W} stroke="#000" strokeWidth="2.600" d="M148 18h152v172H148z" />
        {poem ? (
          <>
            <path
              d={[40, 51, 62, 73, 90, 101].map((y, i) => line(y, [78, 96, 64, 88, 92, 70][i]!)).join('')}
            />
            {/* the half that is not there yet */}
            <path
              fill="none"
              stroke="#000"
              strokeWidth="1.500"
              strokeLinecap="round"
              d="M162 124h74m-70-5 40 9m-44 9h92m-84 4 52-9m-60 20h50m-46-5 30 10"
            />
            <path
              fill="none"
              stroke="#000"
              strokeWidth="2"
              strokeLinecap="round"
              d="M276 116q12 2 9 10-6 4-6 10m0 7v.6"
            />
          </>
        ) : (
          <>
            <path
              d={[38, 49, 60, 71, 82, 93, 110, 121, 132]
                .map((y, i) => line(y, [60, 118, 108, 120, 114, 72, 116, 110, 50][i]!))
                .join('')}
            />
            <path fill="none" stroke="#000" strokeWidth="1.800" d="M236 162q8-14 12-2t8-4 6 6 12-8 10 2" />
            <path
              fill="none"
              stroke="#000"
              strokeWidth="2.600"
              strokeLinecap="round"
              d="M160 151q9-8 14 0 1 6-6 9v4m0 6v.4"
            />
          </>
        )}
      </g>
      {poem ? (
        <g transform="translate(372 176)">
          {/* the hour */}
          <path d="M-30 0h60v8h-60zM-24-74h48v8h-48z" />
          <path
            fill={W}
            stroke="#000"
            strokeWidth="3"
            d="M-18-66h36q0 22-13 33Q18-22 18 0h-36q0-22 13-33Q-18-44-18-66z"
          />
          <path d="M-9-50H9q-3 9-9 15-6-6-9-15zM-13-1q2-12 13-14 11 2 13 14zM-.7-36h1.400v22H-.7z" />
        </g>
      ) : (
        <g transform="translate(366 176)">
          {/* a lamp, late */}
          <path d="M-28 0h56v8h-56zM-3-62h6V2h-6z" />
          <path d="M-18-96h36l18 38h-72z" />
          <path
            fill={W}
            d={cut(-14, -90, -26, -62, 1.8) + cut(-3, -92, -6, -62, 1.3) + cut(8, -92, 14, -62, 1.3)}
          />
          <path d="M-44-50l-9 14 2 1zM-22-48l-4 16 2 .4zM22-48l4 16-2 .4zM44-50l9 14-2 1z" />
        </g>
      )}
    </>
  );
}

/** Somebody has written, and is waiting. */
export function Phone({ deal }: { deal?: boolean }) {
  return (
    <>
      <Floor y={186} seed={12} rows={4} />
      <g transform="rotate(5 176 110)">
        <rect x="122" y="8" width="112" height="196" rx="15" />
        <rect x="130" y="22" width="96" height="164" rx="3" fill={W} />
        <path fill={W} d="M162 13.500h32v2.600h-32z" />
        <circle cx="178" cy="195" r="4.600" fill={W} />
        {/* what they say */}
        {(deal
          ? [[32, 22]]
          : [
              [30, 14],
              [50, 14],
              [70, 24],
            ]
        ).map(([y, h]) => (
          <g key={y}>
            <path d={`M140 ${y}h60q5 0 5 5v${h! - 10}q0 5-5 5h-52l-9 6v-6q-4-1-4-5v-${h! - 10}q0-5 5-5z`} />
            <path
              fill={W}
              d={
                cut(143, y! + 6, 194, y! + 5.6, 1) +
                (h! > 14 ? cut(143, y! + 11.5, 188, y! + 11.2, 1) + cut(143, y! + 17, 170, y! + 16.8, 1) : '')
              }
            />
          </g>
        ))}
        {deal && (
          <g transform="translate(178 92)">
            <path d="M-34-22h52l17 22-17 22h-52z" />
            <circle cx="22" cy="0" r="4.400" fill={W} />
            <path
              fill="none"
              stroke={W}
              strokeWidth="3.200"
              d="M-24-7a4.600 4.600 0 1 0 .1 0zM-2-1a4.600 4.600 0 1 0 .1 0zM2-12l-22 24"
            />
          </g>
        )}
        {/* the answer, which is not there yet */}
        <path
          fill={W}
          stroke="#000"
          strokeWidth="2"
          d="M158 138h52q6 0 6 6v12q0 6-6 6v6l-9-6h-43q-6 0-6-6v-12q0-6 6-6z"
        />
        <g className={s.blink}>
          <circle cx="172" cy="150" r="3" />
          <circle cx="184" cy="150" r="3" />
          <circle cx="196" cy="150" r="3" />
        </g>
      </g>
      {/* what it is about */}
      <g transform="translate(332 186)">
        <Box x={-46} y={-68} w={84} h={66} d={16} seed={7} rows={6} />
        <path fill={W} d="M-10-68h12v66h-12z" />
        {deal ? (
          <path d="M-9-40h10v10h-10z" />
        ) : (
          <>
            <path d="M44-112l4 22 14-12-6 18 20-2-18 10 14 12-20-2 2 20-12-16-12 14 4-20-18 4 14-14-14-12 18 4z" />
            <path fill={W} d="M48-82l3 5 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z" />
          </>
        )}
      </g>
      <g transform="translate(66 186)">
        <path d="M-22-46h44l-4 46h-36z" />
        <path fill="none" stroke="#000" strokeWidth="5" d="M20-38q18-2 14 12-3 12-17 12" />
        <path fill={W} d={cut(-14, -40, -11, -6, 1.8) + cut(-4, -40, -3, -6, 1.2)} />
        <g className={s.steam} fill="none" stroke="#000" strokeWidth="2.600" strokeLinecap="round">
          <path d="M-8-56q-7-9 0-17t0-17M8-56q-7-9 0-17t0-17" />
        </g>
      </g>
    </>
  );
}

/** Ten to six on a Friday, or the middle of the job. */
export function Clock({ wait }: { wait?: boolean }) {
  const hand = (deg: number, r: number, t: number): string => {
    const a = ((deg - 90) * Math.PI) / 180,
      c = Math.cos(a),
      d = Math.sin(a);
    return `M${f1(-d * t - c * 10)} ${f1(c * t - d * 10)}L${f1(c * r)} ${f1(d * r)}L${f1(d * t - c * 10)} ${f1(-c * t - d * 10)}z`;
  };
  return (
    <>
      <Floor y={196} seed={19} rows={3} />
      <g transform="translate(150 98)">
        <circle r="88" />
        <circle r="78" fill={W} />
        <circle r="83" fill="none" stroke={W} strokeWidth="1.400" strokeDasharray="60 6 24 4 90 7" />
        <path
          d={ring(12, (a) => {
            const big = Math.abs(Math.sin(a * 2)) < 0.01;
            const c = Math.cos(a),
              d = Math.sin(a),
              t = big ? 3 : 1.6,
              r = big ? 58 : 64;
            return `M${f1(c * 73 - d * t)} ${f1(d * 73 + c * t)}L${f1(c * 73 + d * t)} ${f1(d * 73 - c * t)}L${f1(c * r + d * t)} ${f1(d * r - c * t)}L${f1(c * r - d * t)} ${f1(d * r + c * t)}z`;
          })}
        />
        {wait ? (
          <>
            {/* a limit, reached in the middle of it */}
            <path d="M0 0V-50A50 50 0 1 1-35.400 35.400z" />
            <path
              fill={W}
              d={ring(9, (a) =>
                a < 3.6
                  ? cut(
                      Math.sin(a + 0.2) * 12,
                      -Math.cos(a + 0.2) * 12,
                      Math.sin(a + 0.2) * 46,
                      -Math.cos(a + 0.2) * 46,
                      1.2,
                    )
                  : '',
              )}
            />
            <circle r="6" />
          </>
        ) : (
          <>
            <path d={hand(175, 40, 5)} />
            <path d={hand(300, 60, 3.6)} />
            <circle r="7" />
            <g className={s.tick}>
              <path d="M-.8-62h1.600V0h-1.600z" />
            </g>
          </>
        )}
      </g>
      {wait ? (
        <>
          {/* the till: eleven a month */}
          <g transform="translate(336 196)">
            <path d="M-62 0v-58h14l8-40h80l8 40h14V0z" />
            <path fill={W} d="M-30-90h60v20h-60z" />
            <text
              textAnchor="middle"
              y="-74.500"
              fontFamily="Helvetica, Arial, sans-serif"
              fontWeight="700"
              fontSize="15"
            >
              11.00
            </text>
            <path
              fill={W}
              d={grain(
                [
                  [-58, -22],
                  [58, -22],
                  [58, -3],
                  [-58, -3],
                ],
                3,
                8,
                1.3,
              )}
            />
            <path
              fill={W}
              d={[-34, -18, -2, 14, 30]
                .map((x) => [-56, -44].map((y) => `M${x - 4} ${y}h9v7h-9z`).join(''))
                .join('')}
            />
            <path fill={W} d="M-10-18h20v4h-20z" />
            <path d="M62-44h14v-6h6v20h-6v-6H62z" />
          </g>
        </>
      ) : (
        <>
          {/* the coats have already half gone */}
          <path d="M268 34h160v8H268z" />
          <path d="M286 40h5v12h-5zM340 40h5v12h-5zM398 40h5v12h-5z" />
          <path d="M288 48q16 4 20 20l12 78q-30 10-62 0l10-78q4-16 20-20z" />
          <path
            fill={W}
            d={cut(276, 74, 268, 142, 1.8) + cut(288, 60, 288, 146, 1.1) + cut(302, 74, 310, 142, 1.8)}
          />
          <path fill="none" stroke="#000" strokeWidth="2.600" d="M342 50q0 10-12 14h24q-12-4-12-14" />
          <Someone at="translate(398 200) scale(1.24)" hat flip />
          <path fill={W} d="M286 34h1.200v8H286z" />
          <path d="M320 196l8-36h30l8 36z" />
          <path fill="none" stroke="#000" strokeWidth="3" d="M332 160q11-18 22 0" />
        </>
      )}
    </>
  );
}

/** A meeting of nine, and a picture on the wall. */
export function Meeting({ idea }: { idea?: boolean }) {
  const head = (x: number, i: number) => (
    <g key={x} transform={`translate(${x} 220) scale(${i % 2 ? 1.04 : 1.12})`}>
      <path d="M-25 0q-1-34 16-39l3-1v-5q-9-5-8-17 2-14 14-14 14 1 15 15 0 11-8 16v5l3 1q17 5 17 39z" />
      {i % 3 === 1 && <path d="M-13-62q0-14 13-15 13 1 15 14 5 6 1 16l-5-9-18-1-4 6z" />}
      <path fill={W} d={cut(-16, -26, -18, -3, 1.4) + cut(16, -26, 19, -3, 1.4) + cut(-5, -72, 5, -72, 1)} />
    </g>
  );
  return (
    <>
      <path d="M0 0h440v8H0z" />
      {/* the screen */}
      <path d="M122 14h196v8H122z" />
      <path fill={W} stroke="#000" strokeWidth="3" d="M130 22h180v98H130z" />
      {idea ? (
        <g transform="translate(220 72)">
          <path d="M-22-8q0-26 22-26t22 26q0 12-9 20-3 4-3 9h-20q0-5-3-9-9-8-9-20z" />
          <path fill="none" stroke={W} strokeWidth="2.400" d="M-7 18l-3-20 5 4 5-5 5 5 5-4-3 20" />
          <path d="M-9 24H9v4H-9zM-7 31H7v4H-7z" />
          <path
            d={ring(11, (a) =>
              Math.sin(a) > 0.75
                ? ''
                : cut(Math.cos(a) * 31, -8 + Math.sin(a) * 31, Math.cos(a) * 43, -8 + Math.sin(a) * 41, 1.4),
            )}
          />
        </g>
      ) : (
        <g>
          {/* the bridge */}
          <path d="M136 92h168v7H136z" />
          <path d="M172 40h6v62h-6zM262 40h6v62h-6z" />
          <path
            fill="none"
            stroke="#000"
            strokeWidth="2.600"
            d="M136 78q24-6 39-36 20 46 45 46t45-46q15 30 39 36"
          />
          <path
            stroke="#000"
            strokeWidth="1.200"
            d="M150 73v20M162 63v30M186 62v30M197 76v16M208 85v8M220 88v5M232 85v8M243 76v16M254 62v30M278 63v30M290 73v20"
          />
          <Sea y={104} h={12} x={136} w={168} rows={3} seed={5} />
        </g>
      )}
      {/* whoever is at the front */}
      <Someone
        at="translate(348 168) scale(1.12)"
        flip
        hold={<path stroke="#000" strokeWidth="6" strokeLinecap="round" d="M8-66l22-16" />}
      />
      <path fill="none" stroke="#000" strokeWidth="2" d="M60 34a17 17 0 1 0 .1 0M60 38v13l9 6" />
      {/* the table, seen from behind everybody */}
      <path d="M46 150h348l22 22H24z" />
      <path
        fill={W}
        d={grain(
          [
            [50, 152],
            [390, 152],
            [408, 170],
            [32, 170],
          ],
          4,
          14,
          1.5,
        )}
      />
      {[26, 80, 134, 188, 242, 296, 350, 404].map(head)}
    </>
  );
}

/** A desk of one's own, with somebody else's question on it. */
export function Desk({ fork, tool }: { fork?: boolean; tool?: boolean }) {
  return (
    <>
      <path fill={W} stroke="#000" strokeWidth="4" d="M28 16h112v84H28z" />
      <path d="M82 16h4v84h-4z" />
      <Coast at="translate(34 82) scale(.46)" />
      <Sea y={84} h={12} x={32} w={104} rows={3} seed={4} />
      <Floor y={172} seed={26} rows={5} />
      {/* the screen */}
      <path d="M170 28h168v114H170z" />
      <path fill={W} d="M178 36h152v92H178z" />
      <path d="M240 142h28l6 26h-40zM220 166h68v7h-68z" />
      {fork ? (
        <>
          {/* one line that becomes two */}
          <path
            fill="none"
            stroke="#000"
            strokeWidth="5"
            d="M186 82h44q12 0 20-12t20-12h34M230 82q12 0 20 12t20 12h34"
          />
          <path d="M300 49l16 9-16 9zM300 97l16 9-16 9z" />
          <circle cx="232" cy="82" r="8.500" />
          <circle cx="232" cy="82" r="3.800" fill={W} />
          <path
            fill="none"
            stroke="#000"
            strokeWidth="1.400"
            strokeDasharray="3 3"
            d="M186 106h30M186 112h20"
          />
        </>
      ) : tool ? (
        <>
          {/* something new, still with its ribbon on */}
          <path d="M214 62h80v52h-80z" />
          <path fill={W} d="M249 62h10v52h-10zM214 84h80v8h-80z" />
          <path d="M254 62q-24-4-22-16 12-8 22 16 10-24 22-16 2 12-22 16z" />
          <path fill={W} d="M250 58q-12-2-12-8 6-3 12 8zM258 58q12-2 12-8-6-3-12 8z" />
          <path d="M194 50l1.700 5 5 .3-4 3.200 1.400 5-4.100-2.800-4.100 2.800 1.400-5-4-3.200 5-.3zM314 98l1.700 5 5 .3-4 3.200 1.400 5-4.100-2.800-4.100 2.800 1.400-5-4-3.200 5-.3z" />
        </>
      ) : (
        <path
          d={[46, 56, 66, 80, 90, 100, 114]
            .map((y, i) => cut(188, y, 188 + [70, 118, 96, 124, 84, 110, 40][i]!, y - 0.4, 1.6))
            .join('')}
        />
      )}
      {/* the work */}
      <g transform="translate(112 172)">
        <path
          fill={W}
          stroke="#000"
          strokeWidth="2"
          d="M-52-8h84l4 8h-92zM-46-16h84l3 8h-90zM-50-23h82l4 7h-88z"
        />
      </g>
      <g transform="translate(378 172)">
        <path d="M-18-34h36l-3 34h-30z" />
        <path fill={W} d={cut(-11, -30, -9, -4, 1.4)} />
        <path stroke="#000" strokeWidth="4" strokeLinecap="round" d="M-8-34l-6-34M2-34l2-44M10-34l10-30" />
        <path d="M2-84l4 0 1 12h-6z" />
      </g>
      {!fork && !tool && (
        <>
          {/* the new colleague, at the edge of it */}
          <path d="M392 220q-4-70 18-84l10-5v-9q-13-8-12-26 4-21 24-22 8 0 8 2v144z" />
          <path d="M404 96q0-28 28-30l8 1v22q-14-2-20 3-8 10-10 20-6-6-6-16z" />
          <path fill={W} d={cut(408, 150, 402, 212, 1.8) + cut(422, 142, 420, 214, 1.3)} />
        </>
      )}
      <g transform="translate(60 172)">
        <path d="M-16-30h32l-3 30h-26z" />
        <path fill="none" stroke="#000" strokeWidth="4" d="M14-24q13-1 10 9-2 8-12 8" />
        <path fill={W} d={cut(-10, -26, -8, -4, 1.4)} />
      </g>
    </>
  );
}

/** Numbers that went round last week, or are due today. */
export function Chart({ wrong, sure }: { wrong?: boolean; sure?: boolean }) {
  const bars = [38, 56, 48, 74, 62, 92, 110];
  return (
    <>
      <Floor y={186} seed={29} rows={4} />
      <g transform="rotate(-2 170 110)">
        <path d="M44 14h252v182H44z" transform="translate(7 6)" />
        <path fill={W} stroke="#000" strokeWidth="2.600" d="M44 12h252v182H44z" />
        <path d="M60 28h94v7H60z" />
        <path d={cut(60, 43, 190, 42.6, 1.2)} />
        {bars.map((h, i) => (
          <g key={i}>
            <path
              fill={wrong && i === 4 ? W : '#000'}
              stroke="#000"
              strokeWidth="2"
              strokeDasharray={wrong && i === 4 ? '4 3' : undefined}
              d={`M${66 + i * 31} ${168 - h}h21v${h}h-21z`}
            />
            {!(wrong && i === 4) && (
              <path
                fill={W}
                d={grain(
                  [
                    [67 + i * 31, 171 - h],
                    [86 + i * 31, 171 - h],
                    [86 + i * 31, 166],
                    [67 + i * 31, 166],
                  ],
                  Math.round(h / 11),
                  i + 3,
                  1,
                )}
              />
            )}
          </g>
        ))}
        <path d="M58 168h226v3H58zM58 178h60v2H58z" />
        {wrong && (
          <path
            fill="none"
            stroke="#000"
            strokeWidth="3"
            d="M200 92q26-18 44 8 10 40-8 76-24 18-42-6-14-46 6-78z"
          />
        )}
        {sure && (
          <path
            fill="none"
            stroke="#000"
            strokeWidth="5"
            strokeLinecap="round"
            d="M204 36l10 11 24-26M246 36l10 11 24-26"
          />
        )}
        {!wrong && !sure && (
          <path
            fill="none"
            stroke="#000"
            strokeWidth="1.600"
            strokeLinecap="round"
            d="M204 32q6-8 10 0t10 0 10 0 10 0 10 0 10 0M204 44q6-8 10 0t10 0 10 0 10 0"
          />
        )}
      </g>
      {sure ? (
        <>
          <Someone at="translate(352 206) scale(1.5)" hat flip />
          <Someone at="translate(416 206) scale(1.2)" flip />
        </>
      ) : (
        <>
          {/* the pen that has not been put down */}
          <g transform="translate(366 176) rotate(-58)">
            <path d="M-6-96H6v74L0-4l-6-18z" />
            <path fill={W} d="M-2.500-92h2v66h-2zM-4-22h8L0-10z" />
            <path d="M-1.800-14h3.600L0-4z" />
          </g>
          <path d="M328 186a18 5 0 1 0 .1 0" />
          <g transform="translate(394 186)">
            <path d="M-20-42h40l-4 42h-32z" />
            <path fill="none" stroke="#000" strokeWidth="5" d="M18-34q17-2 13 11-3 11-15 11" />
            <path fill={W} d={cut(-12, -36, -10, -6, 1.6)} />
          </g>
        </>
      )}
    </>
  );
}

/** Forty boxes nobody has opened for two years. */
export function Shelf() {
  return (
    <>
      <path d="M40 4h10v204H40zM390 4h10v204h-10zM214 4h8v204h-8z" />
      {[60, 118, 176].map((y) => (
        <g key={y}>
          <path d={`M34 ${y}h372v9H34z`} />
          <path fill={W} d={cut(40, y + 4.5, 190, y + 4.2, 1.2) + cut(206, y + 4.6, 398, y + 4, 1.2)} />
        </g>
      ))}
      <Floor y={204} seed={33} rows={2} />
      {[60, 118, 176].flatMap((y, r) =>
        [54, 94, 134, 174, 226, 266, 306, 346].map((x, i) => {
          if ((r * 8 + i) % 11 === 6) return null;
          const h = 36 + ((i * 5 + r * 3) % 7),
            w = 34;
          const light = (i + r) % 4 === 1;
          return (
            <g key={`${x}${y}`}>
              <Board
                q={[
                  [x + 2, y - h],
                  [x + w, y - h],
                  [x + w, y - 1],
                  [x + 2, y - 1],
                ]}
                rows={4}
                seed={r * 9 + i + 2}
                light={light}
                t={1}
              />
              <path fill={light ? '#000' : W} d={`M${x + 9} ${y - h + 10}h16v10h-16z`} />
              <path
                fill={light ? W : '#000'}
                d={`M${x + 11} ${y - h + 13}h11v1.400h-11zM${x + 11} ${y - h + 16}h7v1.200h-7z`}
              />
            </g>
          );
        }),
      )}
      {/* the one that did not fit */}
      <Box x={120} y={172} w={56} h={34} d={14} seed={6} light rows={4} />
      <path
        fill="none"
        stroke="#000"
        strokeWidth="1.300"
        d="M50 10l26 22M50 22l14 12M50 10l-2 14M390 12l-18 16M390 22l-10 9"
      />
      <Someone at="translate(300 212) scale(1.16)" />
    </>
  );
}
