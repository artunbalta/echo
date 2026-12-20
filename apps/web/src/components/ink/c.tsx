import { Birds, Board, Bollard, Box, Coast, Ferry, Sea, Someone, Under, cut, grain, rain, sea } from './kit';
import s from './Ink.module.css';

const W = '#fff';
const wheel = (x: number, y: number, r: number) => (
  <g key={x} transform={`translate(${x} ${y})`}>
    <circle r={r} fill="none" stroke="#000" strokeWidth="5" />
    <circle r={r + 0.8} fill="none" stroke={W} strokeWidth="1" strokeDasharray="30 3 12 3 46 4" />
    <path
      stroke="#000"
      strokeWidth="1.100"
      d={[0, 30, 60, 90, 120, 150]
        .map((a) => {
          const k = (a * Math.PI) / 180;
          return `M${(Math.cos(k) * r).toFixed(1)} ${(Math.sin(k) * r).toFixed(1)}L${(-Math.cos(k) * r).toFixed(1)} ${(-Math.sin(k) * r).toFixed(1)}`;
        })
        .join('')}
    />
    <circle r="4.500" />
  </g>
);
/** The good one, tied up next to a piano. */
export function Bicycle() {
  return (
    <>
      <Birds at="translate(52 30)" />
      <Sea y={70} h={26} x={0} w={440} rows={5} seed={12} />
      <path d="M0 92h440v6H0zM0 112h440v3H0zM40 94h5v84h-5zM404 94h5v84h-5z" />
      <path d="M0 180h440v40H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 182],
            [438, 182],
            [438, 218],
            [2, 218],
          ],
          5,
          8,
          1.6,
        )}
      />
      {/* the piano, which has not noticed */}
      <path d="M262 40h150l6 10v130H256V50z" />
      <path fill={W} d="M264 46h146v3H264zm4 12h138v34H268z" />
      <path d="M271 61h132v28H271z" />
      <path
        fill={W}
        d={grain(
          [
            [274, 64],
            [400, 64],
            [400, 87],
            [274, 87],
          ],
          4,
          19,
          1.2,
        )}
      />
      <path d="M244 98h182v16H244z" />
      <path fill={W} d="M250 101h170v9H250z" />
      <path
        d={
          Array.from({ length: 16 }, (_, i) => `M${258 + i * 10.2} 101h1.400v9h-1.400z`).join('') +
          [0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 14].map((i) => `M${256 + i * 10.2} 101h5v5.500h-5z`).join('')
        }
      />
      <path
        fill={W}
        d={grain(
          [
            [270, 120],
            [402, 120],
            [402, 174],
            [270, 174],
          ],
          7,
          4,
          1.3,
        )}
      />
      <path d="M250 114h10v66h-10zM410 114h10v66h-10z" />
      <g fill="none" stroke="#000" strokeWidth="2.200">
        <path d="M316 52V30h36v22M322 36h24M322 42h24" />
      </g>
      {/* the bicycle */}
      {wheel(78, 146, 33)}
      {wheel(186, 146, 33)}
      <path
        fill="none"
        stroke="#000"
        strokeWidth="5"
        strokeLinejoin="round"
        d="M78 146l28-52h62l-38 54zM106 94l24 54M168 94l18 52M168 94l-6-20h20q8 2 4 10M98 78h18M106 94l-5-16"
      />
      <path d="M90 72h32q2 8-10 8H94q-6-2-4-8z" />
      <circle cx="130" cy="148" r="9" />
      <circle cx="130" cy="148" r="5" fill={W} />
      <path stroke="#000" strokeWidth="3" d="M130 148l10 14h8" />
      <path fill="none" stroke={W} strokeWidth="1.100" d="M110 96h54M133 144l32-46" />
      {/* tied up */}
      <path fill="none" stroke="#000" strokeWidth="3.400" d="M168 94q40 34 78 28t14 8-44-4-30-20" />
      <path
        fill="none"
        stroke={W}
        strokeWidth="1"
        strokeDasharray="3 3"
        d="M168 94q40 34 78 28t14 8-44-4-30-20"
      />
    </>
  );
}
/** The great storm, at the captain's table. */
export function Glass({ alone }: { alone?: boolean }) {
  const small = (x: number, y: number, k: number) => (
    <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
      <path fill={W} stroke="#000" strokeWidth="2.200" d="M-18-70h36q2 34-18 38Q-20-36-18-70z" />
      <path d="M-16-52h32q-3 18-16 20-13-2-16-20zM-1.500-32h3V-4h-3zM-14-4h28l3 4h-34z" />
    </g>
  );
  return (
    <>
      <path d="M0 178h440v42H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 181],
            [438, 181],
            [438, 218],
            [2, 218],
          ],
          5,
          31,
          1.6,
        )}
      />
      {!alone &&
        [
          [46, 180, 0.8],
          [96, 180, 0.7],
          [344, 180, 0.7],
          [392, 180, 0.8],
        ].map(([x, y, k]) => small(x!, y!, k!))}
      {alone && (
        <>
          <path d="M0 118h132v6H0zM308 118h132v6H308zM30 124h5v54h-5zM100 124h5v54h-5zM336 124h5v54h-5zM406 124h5v54h-5z" />
          <Sea y={134} h={30} x={0} w={130} rows={4} seed={5} />
          <Sea y={134} h={30} x={310} w={130} rows={4} seed={7} />
          <path d="M66 40l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1zm308-14 1.500 4 4 .6-3 2.800.8 4-3.300-2-3.500 2 .7-4-3-2.800 4.200-.6z" />
        </>
      )}
      {/* a glass with weather in it */}
      <path
        fill={W}
        stroke="#000"
        strokeWidth="3"
        d="M148 10h144q14 96-62 118v36q0 6 34 12v5h-88v-5q34-6 34-12v-36q-76-22-62-118z"
      />
      <g className={s.bob}>
        <path d="M152 70q16 14 30 0t30 0 30 0 30 0 17-4q-4 44-60 58-56-12-77-54z" />
        <path
          fill={W}
          d={
            cut(162, 82, 196, 80, 1.6) +
            cut(206, 84, 246, 81, 1.8) +
            cut(254, 82, 280, 79, 1.4) +
            cut(174, 96, 214, 94, 1.6) +
            cut(224, 98, 264, 93, 1.6) +
            cut(196, 110, 240, 108, 1.6)
          }
        />
      </g>
      <g className={s.keel}>
        <path d="M190 62l60-12-6 18q-24 10-46 4z" />
        <path d="M216 58l-8-36 3-1 9 36zM212 26q22 6 24 26l-16 4z" />
        <path fill={W} d="M196 64l46-9-1 3-42 9z" />
      </g>
      <path d="M158 22q6-10 20-7 10-9 22 0 12-5 18 4-14 8-32 5-16 4-28-2zM244 18q8-8 20-4 12-6 20 4-2 8-18 7-14 2-22-7z" />
      <path d="M264 26l-10 17h8l-7 17 19-22h-9l7-12z" />
      <path d="M219 130h4v32h-4z" />
      <path fill="none" stroke="#000" strokeWidth="1.200" d="M156 34q0 30 12 52" />
    </>
  );
}
/** The coat, two rows ahead, down to the missing button. */
export function Coat() {
  return (
    <>
      <path d="M0 0h440v12H0z" />
      <path fill={W} stroke="#000" strokeWidth="2.400" d="M18 30h84v62H18zM338 30h84v62h-84z" />
      <path d={sea(22, 66, 76, 22, 4, 7, 0.9) + sea(342, 66, 76, 22, 4, 9, 0.9)} />
      <path d="M18 60h84v1.600H18zM338 60h84v1.600h-84z" />
      <path d="M0 116q4-12 18-12h62q14 0 16 12v104H0zM344 116q4-12 18-12h62q12 0 16 8v108h-96z" />
      <path
        fill={W}
        d={
          grain(
            [
              [6, 116],
              [92, 116],
              [92, 216],
              [6, 216],
            ],
            9,
            8,
            1.3,
          ) +
          grain(
            [
              [350, 116],
              [436, 116],
              [436, 216],
              [350, 216],
            ],
            9,
            18,
            1.3,
          )
        }
      />
      {/* whoever it is */}
      <path d="M198 62q-12-8-9-24 4-20 30-20 28 1 29 22 0 14-8 22l2 14h-44z" />
      <path d="M178 26q6-18 42-18 34 2 38 20l10 5-92 1z" />
      <path
        fill={W}
        d={cut(200, 46, 206, 60, 1.6) + cut(236, 40, 238, 58, 1.4) + cut(190, 20, 246, 18, 1.6)}
      />
      <path d="M126 220q2-98 26-122 18-18 44-24l24 10 24-10q30 6 44 26 22 28 26 120z" />
      <path fill={W} d="M196 78l22 30-14 12-18-38zM244 78l-22 30 14 12 18-38z" />
      <path d="M199 84l15 24-9 7-13-29zM241 84l-15 24 9 7 13-29z" />
      <path
        fill={W}
        d="M219 116h2.600v104H219zM152 118q-12 34-12 102h-4q0-70 14-104zM288 118q14 34 16 102h4q-2-70-18-104z"
      />
      <path
        fill={W}
        d={
          cut(166, 108, 158, 214, 1.8) +
          cut(178, 120, 176, 216, 1.2) +
          cut(274, 108, 284, 214, 1.8) +
          cut(262, 120, 266, 216, 1.2) +
          cut(192, 130, 194, 214, 1.2)
        }
      />
      <g fill={W}>
        {[132, 182].map((y) => (
          <g key={y}>
            <circle cx="234" cy={y} r="7.500" />
            <g fill="#000">
              <circle cx="231.500" cy={y - 2} r="1.200" />
              <circle cx="236.500" cy={y - 2} r="1.200" />
              <circle cx="231.500" cy={y + 2.5} r="1.200" />
              <circle cx="236.500" cy={y + 2.5} r="1.200" />
            </g>
          </g>
        ))}
        <path d="M230 155l5 5-2 1 7 8-9-6 2-1-6-5zM236 156l-3 8 5-1-4 9" stroke={W} strokeWidth="1.200" />
        <circle cx="234" cy="207" r="7.500" />
      </g>
      <circle cx="234" cy="158" r="13" fill="none" stroke={W} strokeWidth="1.300" strokeDasharray="3 4" />
    </>
  );
}
/** Soup is ready. Everybody says to wait for the crab. */
export function Bowl({ late }: { late?: boolean }) {
  return (
    <>
      <path d="M0 176h440v44H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 179],
            [438, 179],
            [438, 218],
            [2, 218],
          ],
          5,
          9,
          1.6,
        )}
      />
      {/* the soup */}
      <ellipse cx="128" cy="178" rx="92" ry="12" fill={W} stroke="#000" strokeWidth="2.400" />
      <path d="M46 112h164q-2 46-46 62H92q-44-16-46-62z" />
      <path
        fill={W}
        d={cut(62, 128, 84, 160, 2) + cut(76, 126, 100, 166, 1.3) + cut(196, 126, 172, 160, 1.6)}
      />
      <ellipse cx="128" cy="112" rx="82" ry="14" fill={W} stroke="#000" strokeWidth="2.600" />
      <path d="M54 112q10 8 74 9 62-1 74-9-12-9-74-9-64 0-74 9z" />
      <path
        fill={W}
        d={cut(80, 111, 116, 109, 1.5) + cut(128, 115, 168, 112, 1.5) + cut(104, 117, 128, 116, 1)}
      />
      <g className={s.steam} fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round">
        <path d="M100 90q-12-14 0-26t0-28M128 88q-12-14 0-28t0-30M156 90q-12-14 0-26t0-28" />
      </g>
      <path d="M204 104l48-54q10-8 14 0 2 6-8 12l-50 46z" />
      {/* the pot, with the lid not quite on */}
      <path d="M292 92h120v76q-4 10-16 10h-88q-12 0-16-10z" />
      <path
        fill={W}
        d={grain(
          [
            [298, 106],
            [406, 106],
            [404, 172],
            [300, 172],
          ],
          7,
          4,
          1.4,
        )}
      />
      <path d="M284 84h136v9H284zM276 104h16v8h-10v16h-6zM428 104h-16v8h10v16h6z" />
      <g className={s.sway}>
        <path d="M290 80l124-18 2 9-122 17z" />
        <path d="M344 70q0-12 10-13 10 1 10 10z" />
      </g>
      <path d="M402 86q10-22 26-18 4-18-8-30 20 2 20 24 0 20-14 28z" />
      <path fill={W} d={cut(414, 80, 428, 72, 1.5)} />
      <path d="M300 86q-16-12-12-30 10 6 10 14 8-6 6-16 12 12 4 30z" />
      {/* how long that is */}
      <g transform="translate(238 34)">
        <circle r="23" fill={W} stroke="#000" strokeWidth="4" />
        <path d="M0 0L0-19A19 19 0 0 1 16.400 9.500z" opacity={late ? 1 : 0} />
        <path d="M0 0L0-19A19 19 0 0 1 18 6z" transform="scale(.6)" opacity={late ? 0 : 1} />
        <path stroke="#000" strokeWidth="1.500" d="M0-20v3M0 17v3M-20 0h3M17 0h3" />
      </g>
    </>
  );
}
/** The window side empties out at the next island. Fifty minutes on your feet. */
export function Window() {
  const seat = (x: number, y = 0, empty = false) => (
    <g key={x} transform={`translate(${x} ${y})`}>
      <path
        fill={empty ? W : '#000'}
        stroke="#000"
        strokeWidth="2.200"
        d="M0 8q2-10 12-10h38q10 0 12 10v56H0zM-6 64h74v13H-6zM-2 77h7v28h-7zM57 77h7v28h-7z"
      />
      <path
        fill={empty ? '#000' : W}
        d={grain(
          [
            [4, 8],
            [58, 8],
            [58, 62],
            [4, 62],
          ],
          6,
          x + 3,
          1.1,
        )}
      />
    </g>
  );
  const head = (x: number, hat?: boolean) => (
    <g key={x} transform={`translate(${x} 0)`}>
      <path d="M-12 84q-9-8-6-20 4-12 19-12 17 1 17 14 1 12-8 18z" />
      {hat && <path d="M-23 62q4-16 24-16 20 0 22 15l6 3-54 1z" />}
      <path d="M-26 98q4-12 26-14 24 1 27 14v10h-53z" />
    </g>
  );
  return (
    <>
      <path d="M0 0h440v10H0zM0 190h440v30H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 192],
            [438, 192],
            [438, 218],
            [2, 218],
          ],
          4,
          5,
          1.5,
        )}
      />
      <path fill={W} stroke="#000" strokeWidth="5" d="M22 20h286v74H22z" />
      <path d="M115 20h5v74h-5zM212 20h5v74h-5z" />
      <Coast at="translate(100 62) scale(.62)" />
      <path d={sea(26, 64, 278, 26, 5, 12, 1)} />
      <Birds at="translate(64 38) scale(.8)" />
      <Birds at="translate(258 36) scale(.7)" />
      {seat(34, 84)}
      {seat(126, 84)}
      {seat(218, 84)}
      {head(66)}
      {head(158, true)}
      {head(250)}
      {/* the door, and what comes in with it */}
      <path d="M392 18h48v172h-48z" />
      <path fill={W} d="M400 30h40v60h-40z" />
      <path d={sea(400, 66, 40, 20, 3, 9, 1)} />
      <path
        fill={W}
        d={grain(
          [
            [398, 100],
            [438, 100],
            [438, 186],
            [398, 186],
          ],
          7,
          3,
          1.3,
        )}
      />
      <path fill={W} d="M396 106h4v18h-4z" />
      <path d="M374 14h18v176h-18l-5-3V18z" fill={W} stroke="#000" strokeWidth="2" />
      <path
        d={grain(
          [
            [374, 20],
            [390, 18],
            [390, 188],
            [374, 186],
          ],
          16,
          3,
          0.9,
        )}
      />
      {seat(316, 84, true)}
      <g className={s.drift} fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round">
        <path d="M368 58q-18-8-30 0t-28-2M366 72q-14 6-24 0t-22 2M364 44q-10-6-20-1" />
      </g>
    </>
  );
}
/** It can play by tonight. Thursday's part would last for years. */
export function Radio() {
  return (
    <>
      <path d="M0 178h440v42H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 181],
            [438, 181],
            [438, 218],
            [2, 218],
          ],
          5,
          41,
          1.6,
        )}
      />
      <path fill="none" stroke="#000" strokeWidth="3" d="M92 52L38 6" />
      <circle cx="38" cy="6" r="4" />
      <path d="M64 50h212q10 2 10 12v104q0 10-10 12H64q-10-2-10-12V62q0-10 10-12z" />
      <path fill={W} d="M68 58h108v110H68z" />
      <path d="M72 62h100v102H72z" />
      <g fill={W}>
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={cut(78, 72 + i * 12, 166, 71 + i * 12, 2.6)} />
        ))}
      </g>
      <path fill={W} d="M188 60h84v32h-84z" />
      <path d="M194 74h72v1.600h-72zM198 68h1.400v6H198zm10 2h1.400v4H208zm10-2h1.400v6H218zm10 2h1.400v4H228zm10-2h1.400v6H238zm10 2h1.400v4H248zm10-2h1.400v6H258z" />
      <path d="M240 63h2v26h-2z" />
      <g fill={W}>
        <circle cx="208" cy="126" r="15" />
        <circle cx="252" cy="126" r="15" />
      </g>
      <circle cx="208" cy="126" r="10" />
      <circle cx="252" cy="126" r="10" />
      <path fill={W} d="M207 115h2v9h-2zM258 118l2 1.500-6 7-2-1.500z" />
      <path fill={W} d="M190 152h80v8h-80z" />
      <path d="M66 178h18v6H66zm188 0h18v6h-18z" />
      {/* the part */}
      <path d="M262 50q8-16 24-10 14-4 20 12 12 10 22-2" fill="none" stroke="#000" strokeWidth="2.400" />
      <path fill={W} stroke="#000" strokeWidth="2.400" d="M330 124q0-22 20-22t20 22v36h-40z" />
      <path d="M324 158h52v12h-52zM332 170h4v10h-4zm12 0h4v10h-4zm12 0h4v10h-4zm9 0h4v10h-4zM346 92h8v12h-8z" />
      <path fill="none" stroke="#000" strokeWidth="1.800" d="M340 158v-24l8-10 4 18 8-14v30M338 140h24" />
      <path d={cut(335, 118, 336, 150, 1.6)} />
      <g transform="translate(290 204) rotate(-7)">
        <path fill={W} stroke="#000" strokeWidth="1.200" d="M0-3h62v4H0zM62-7h52q8 6 0 12H62z" />
        <path d={cut(66, -3, 110, -3, 1.5) + cut(66, 1, 110, 1, 1.5)} />
      </g>
      <path d="M300 190a5 4 0 1 0 .1 0M316 196a4 3 0 1 0 .1 0" />
      <path d={cut(388, 90, 402, 80, 1.5) + cut(392, 106, 410, 104, 1.5) + cut(382, 76, 388, 62, 1.5)} />
    </>
  );
}
/** The short way is over the wet planks. */
export function Cake({ theirs }: { theirs?: boolean }) {
  return (
    <>
      <Ferry at="translate(252 92) scale(.6)" />
      <Birds at="translate(206 26)" />
      <Coast at="translate(-30 92) scale(.6)" />
      <Sea y={98} h={112} rows={12} seed={21} t={1.1} />
      {/* planks with the sea between them */}
      {[0, 1, 2, 3, 4].map((i) => (
        <Board
          key={i}
          q={[
            [120 - i * 14, 128 + i * 19],
            [414 + i * 4, 120 + i * 19],
            [418 + i * 4, 129 + i * 20],
            [114 - i * 14, 138 + i * 20],
          ]}
          rows={3}
          seed={i * 7 + 2}
          t={1.2}
        />
      ))}
      <path
        fill={W}
        d={
          cut(260, 133, 320, 131, 2) +
          cut(190, 152, 236, 151, 2) +
          cut(330, 170, 388, 168, 2) +
          cut(150, 192, 214, 190, 2)
        }
      />
      {/* the cake, held level */}
      <path d="M-4 220q6-66 62-82l16-20 8 4-8 18q40 2 66 10l2 8q-32 8-58 2-22 22-24 60z" />
      <path fill={W} d="M14 216q8-48 54-64l3 4q-38 16-44 60zM78 148q30 0 54 6l-1 4q-28 2-52-4z" />
      <g className={s.bob}>
        <path fill={W} stroke="#000" strokeWidth="2.400" d="M58 138q60 14 128 0l8 8q-70 18-144 0z" />
        <path d="M70 92h106v46q-52 13-106 0z" />
        <path
          fill={W}
          d="M70 92q52 13 106 0v12q-7 9-13 1-8 9-15 2-8 9-16 1-8 8-15 1-8 8-16 0-8 7-15-1-9 6-16-2z"
        />
        <ellipse cx="123" cy="92" rx="53" ry="10" fill={W} stroke="#000" strokeWidth="2.400" />
        <path fill={W} d={cut(80, 124, 120, 130, 2) + cut(128, 131, 168, 125, 2)} />
        {theirs ? (
          <g>
            {[96, 114, 132, 150].map((x) => (
              <g key={x}>
                <path d={`M${x - 1.5} 68h3.400v22h-3.400z`} />
                <path d={`M${x} 52q6 8 0 13-6-5 0-13z`} />
              </g>
            ))}
          </g>
        ) : (
          <g>
            <path d="M112 88q0-12 11-12t11 12-11 6-11-6z" />
            <path fill="none" stroke="#000" strokeWidth="2" d="M124 78q2-10 10-13" />
          </g>
        )}
      </g>
    </>
  );
}
/** Somebody's dinghy, and a wall it has not seen yet. */
export function Dinghy() {
  return (
    <>
      <Coast at="translate(86 70) scale(.8)" />
      <Birds at="translate(80 30)" />
      <Sea y={76} h={130} rows={13} seed={29} x={0} w={330} t={1.1} />
      <path d="M326 46h114v174H300z" />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <path
          key={r}
          fill={W}
          d={[0, 1, 2, 3]
            .map((c) => {
              const x = 332 - r * 4 + c * 30 + (r % 2) * 12,
                y = 52 + r * 27;
              return `M${x} ${y}h24l2 3v16l-3 2h-23l-2-3v-15z`;
            })
            .join('')}
          opacity=".98"
        />
      ))}
      <path
        d={[0, 1, 2, 3, 4, 5]
          .map((r) =>
            [0, 1, 2, 3]
              .map((c) => {
                const x = 336 - r * 4 + c * 30 + (r % 2) * 12,
                  y = 57 + r * 27;
                return (
                  cut(x, y + (c % 2) * 6, x + 15, y + 1 + (c % 2) * 6, 1.2) +
                  cut(x + 4, y + 11, x + 18, y + 10, 1)
                );
              })
              .join(''),
          )
          .join('')}
      />
      <path d="M318 40h122v9H316z" />
      <g className={s.drift}>
        <g transform="translate(150 96) rotate(5)">
          <path fill={W} stroke="#000" strokeWidth="2.400" d="M0 4Q70-18 150 0l-18 20-60 8-52-5z" />
          <path d="M6 4Q72-13 142 1l-16 15H30z" />
          <path fill={W} d="M30 3l52-6 4 9-36 4zm68-7 28 4-4 9-22-3z" />
          <path d="M-4 1Q74 22 152 0l9-4q-6 24-20 32-64 14-116-3z" />
          <path fill={W} d="M4 7q74 18 148-2l-5 8Q84 26 14 13zm14 13q60 14 120 2l-4 4q-60 10-104-1z" />
        </g>
      </g>
      {/* the line that was holding it */}
      <path fill="none" stroke="#000" strokeWidth="2.600" d="M150 102q-30 12-46 2t-40 8-28-4" />
      <path d={cut(38, 108, 26, 100, 1.3) + cut(38, 108, 24, 108, 1.3) + cut(38, 108, 28, 116, 1.3)} />
      {/* your own bow */}
      <path d="M0 152q70 4 128 34l-34 34H0z" />
      <path fill={W} d="M0 162q62 4 108 26l-6 5Q60 172 0 170zM0 184q50 4 80 18l-6 5Q44 194 0 192z" />
      <g fill="none" stroke="#000" strokeWidth="4">
        <ellipse cx="40" cy="146" rx="30" ry="9" />
        <ellipse cx="40" cy="139" rx="26" ry="8" />
      </g>
      <g fill="none" stroke={W} strokeWidth="1.100" strokeDasharray="3 3">
        <ellipse cx="40" cy="146" rx="30" ry="9" />
        <ellipse cx="40" cy="139" rx="26" ry="8" />
      </g>
      <path d={cut(290, 118, 300, 112, 1.6) + cut(294, 128, 306, 126, 1.6) + cut(286, 106, 292, 98, 1.6)} />
    </>
  );
}
/** Good glasses, a polite child, a peach, and a lot of water. */
export function Binoculars() {
  return (
    <>
      <Coast at="translate(210 62) scale(.96)" />
      <Birds at="translate(140 28)" />
      <Sea y={68} h={78} rows={9} seed={35} />
      <path d="M0 152h440v15H0z" />
      <path fill={W} d={cut(10, 157, 210, 156, 2) + cut(230, 157, 430, 158, 2)} />
      <path d="M34 167h9v53h-9zM398 167h9v53h-9zM0 194h440v5H0z" />
      <Sea y={204} h={14} rows={2} seed={8} />
      <g transform="translate(196 150) rotate(-4)">
        <path d="M-92-30l12-40q4-10 16-10h18q10 0 12 10l6 40v20q0 10-12 10h-42q-12 0-12-10zM92-30l-12-40q-4-10-16-10H46q-10 0-12 10l-6 40v20q0 10 12 10h42q12 0 12-10z" />
        <path d="M-46-70h92v10H-46zM-44-52h88v10H-44z" />
        <path d="M-72-92h30v12h-30zM42-92h30v12H42z" />
        <path d="M-8-72H8v36H-8z" />
        <path
          fill={W}
          d="M-90-26h60v4h-60zm0 14h60v3h-60zM30-26h60v4H30zm0 14h60v3H30zM-70-88h26v3h-26zM44-88h26v3H44zM-5-68H5v2H-5zm0 5H5v2H-5zm0 5H5v2H-5zm0 5H5v2H-5zm0 5H5v2H-5z"
        />
        <path
          fill={W}
          d={
            cut(-78, -64, -86, -36, 2.4) +
            cut(-66, -72, -72, -36, 1.4) +
            cut(44, -72, 42, -36, 1.4) +
            cut(78, -64, 86, -36, 1.6)
          }
        />
        <g className={s.sway}>
          <path fill="none" stroke="#000" strokeWidth="3" d="M-92-16q-30 34-6 66t70 6M92-16q26 20 14 48" />
        </g>
      </g>
      {/* the peach, what is left of it */}
      <g transform="translate(346 138)">
        <circle r="18" cy="-4" />
        <path fill={W} d="M18-14q4 7 2 14-6 1-8 6-6-1-7 5-6-6 0-11-2-6 4-7 1-6 9-7z" />
        <path fill={W} d="M-6-21q-5 14 2 30-12-12-2-30z" />
        <path fill={W} d={cut(-14, -2, -8, 8, 1.6)} />
      </g>
      <path d="M352 168q0 8-4 8t-4-8z" />
      <path className={s.drip} d="M350 172q-4 7 0 10 4-3 0-10z" />
      <path d="M440 96q-26 2-40 22l-16 8-3 10 12 2-8 6 4 8 20-2 8 2h23z" />
      <path fill={W} d="M436 104q-20 4-32 20l-12 6 2 3 14-5q14-14 28-18zM392 144l18-4v3l-16 4z" />
    </>
  );
}
/** Closed until six. It is ten to. */
export function Gate({ tr, watched }: { tr?: boolean; watched?: boolean }) {
  const bars = (x: number) =>
    Array.from({ length: 7 }, (_, i) => (
      <path
        key={i}
        d={`M${x + i * 15} ${52 - Math.sin((i / 6) * Math.PI) * 16}h5v${134 + Math.sin((i / 6) * Math.PI) * 16}h-5zM${x + i * 15 + 2.5} ${42 - Math.sin((i / 6) * Math.PI) * 16}l5 8-5 5-5-5z`}
      />
    ));
  return (
    <>
      <Birds at="translate(170 26)" />
      <Sea y={104} h={26} rows={5} seed={16} />
      <Ferry at="translate(172 118) scale(.36)" />
      <path d="M196 118h56l150 102H38z" />
      <path
        fill={W}
        d={
          Array.from({ length: 9 }, (_, i) => {
            const t = (i + 1) / 10,
              y = 118 + 102 * t * t,
              w = 28 + 154 * t * t;
            return cut(224 - w, y, 224 + w, y, 1 + t * 2.4);
          }).join('') +
          cut(224, 120, 218, 218, 1) +
          cut(236, 120, 300, 218, 1) +
          cut(212, 120, 136, 218, 1)
        }
      />
      <path d="M84 30h20v160H84zM340 30h20v160h-20zM80 22h28v10H80zM336 22h28v10h-28zM94 8a8 8 0 1 0 .1 0M350 8a8 8 0 1 0 .1 0" />
      <path fill={W} d={cut(90, 38, 90, 184, 2) + cut(346, 38, 346, 184, 2)} />
      {bars(112)}
      {bars(230)}
      <path d="M104 70h114v6H104zM104 160h114v6H104zM226 70h114v6H226zM226 160h114v6H226z" />
      <g transform="translate(152 88)">
        <path d="M0 0h142v48H0z" />
        <path fill={W} d="M4 4h134v40H4z" />
        <text
          x="71"
          y="22"
          textAnchor="middle"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
          fontWeight="800"
          fontSize={tr ? '13.500' : '15'}
          letterSpacing=".5"
        >
          {tr ? 'SAAT ALTIYA' : 'CLOSED'}
        </text>
        <text
          x="71"
          y="38"
          textAnchor="middle"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
          fontWeight="800"
          fontSize={tr ? '13.500' : '15'}
          letterSpacing=".5"
        >
          {tr ? 'KADAR KAPALI' : 'UNTIL SIX'}
        </text>
      </g>
      <path d="M214 156h16v14h-16z" />
      <path fill="none" stroke="#000" strokeWidth="3" d="M217 156v-6q5-6 10 0v3" />
      <g transform="translate(40 62)">
        <path d="M-3 20h6v130h-6z" />
        <circle r="24" />
        <circle r="20" fill={W} />
        <path stroke="#000" strokeWidth="2.600" strokeLinecap="round" d="M0 0l-13.9-8M0 0l.9 10.500" />
        <circle r="2.600" />
        <path stroke="#000" strokeWidth="1.500" d="M0-18v3M0 15v3M-18 0h3M15 0h3" />
      </g>
      {watched && (
        <g transform="translate(398 0)">
          <path d="M-30 152h72v7h-72zM-26 159h6v34h-6zM30 159h6v34h-6z" />
          <path d="M-10 152l-2-34 8-18q8-8 18-4l14 10 4 46z" />
          <path d="M2 96q-8-4-6-14 4-10 14-8 10 2 9 12-2 10-9 12z" />
          <path d="M-10 78q6-12 20-10 12 2 11 11z" />
          <path fill={W} stroke="#000" strokeWidth="2" d="M-40 104l26-6 6 34-26 6zM-14 98l20 6-4 34-10-6z" />
          <path
            d={
              cut(-34, 110, -18, 106, 1.2) +
              cut(-33, 116, -17, 112, 1.2) +
              cut(-32, 122, -16, 118, 1.2) +
              cut(-10, 106, 2, 109, 1.2) +
              cut(-9, 113, 1, 116, 1.2)
            }
          />
          <path d="M-8 152h-12l-4 38h10l4-26 18-2z" />
        </g>
      )}
    </>
  );
}
/** Eleven questions. Question nine is about the weight. */
export function Form() {
  return (
    <>
      <path d="M0 176h440v44H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 179],
            [438, 179],
            [438, 218],
            [2, 218],
          ],
          5,
          25,
          1.6,
        )}
      />
      <g transform="translate(60 14) rotate(-4)">
        <path d="M6 8h154v178H6z" />
        <path fill={W} stroke="#000" strokeWidth="2.400" d="M0 0h152v178H0z" />
        <path d="M12 12h76v6H12z" />
        {Array.from({ length: 11 }, (_, i) => (
          <g key={i}>
            <text
              x="20"
              y={36 + i * 12.6}
              textAnchor="end"
              fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
              fontSize="8.500"
              fontWeight={i === 8 ? 800 : 400}
            >
              {i + 1}
            </text>
            <path
              d={`M26 ${32 + i * 12.6}h${[54, 40, 62, 46, 58, 36, 50, 44, 66, 42, 56][i]}v1.600h-${[54, 40, 62, 46, 58, 36, 50, 44, 66, 42, 56][i]}zM100 ${36 + i * 12.6}h42v.9h-42z`}
            />
          </g>
        ))}
        <path fill="none" stroke="#000" strokeWidth="1.800" d="M102 33q4-10 8-2t8-3 6 4 10-5" />
        <path fill="none" stroke="#000" strokeWidth="1.600" d="M8 127h138v13H8z" />
      </g>
      <g transform="translate(206 60) rotate(34)">
        <path d="M0 0h84l8 4v6l-8 4H0L-22 7z" />
        <path fill={W} d={cut(6, 4, 80, 4, 1.6)} />
        <path fill={W} d="M-14 7L0 3v8z" />
        <path d="M-22 7l8-2v4z" />
      </g>
      {/* the bag, and what would know its weight */}
      <path d="M286 178l10-18h104l10 18zM302 150h92v9h-92z" />
      <circle cx="348" cy="170" r="0" />
      <path fill={W} d="M330 163h36v12h-36z" />
      <path d="M347 164h2v10h-2z" transform="rotate(24 348 174)" />
      <path d="M300 150l8-58q18-10 42-9 26-1 40 9l8 58z" />
      <path fill={W} d="M313 98q36-10 74 0l-1 4q-36-9-74 0z" />
      <path
        fill={W}
        d={grain(
          [
            [314, 108],
            [384, 108],
            [390, 146],
            [306, 146],
          ],
          6,
          11,
          1.3,
        )}
      />
      <path fill="none" stroke="#000" strokeWidth="5" d="M326 86q2-26 24-26t24 26" />
      <g className={s.sway}>
        <path d="M374 88l14 4-4 18-13-4z" />
        <path fill={W} d="M376 92l8 2-2 11-8-2z" />
      </g>
    </>
  );
}
/** Two hours, says the book. It has been one. */
export function Dough() {
  return (
    <>
      <path d="M0 176h440v44H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 179],
            [438, 179],
            [438, 218],
            [2, 218],
          ],
          5,
          15,
          1.6,
        )}
      />
      <path d="M0 22h300v8H0zM20 30h6v16h-6zM270 30h6v16h-6z" />
      <path d="M40-2h26v24H40zM76 4h20v18H76zM106-4h30v26h-30zM150 2h20v20h-20z" />
      <path fill={W} d={cut(46, 6, 60, 6, 1.5) + cut(112, 4, 130, 4, 1.5) + cut(112, 12, 130, 12, 1.5)} />
      {/* it is trying to get out */}
      <g className={s.steam}>
        <path fill={W} stroke="#000" strokeWidth="2.600" d="M88 112q6-50 78-52 70 2 78 52z" />
        <path d={cut(108, 90, 150, 70, 1.4) + cut(180, 70, 222, 92, 1.4) + cut(120, 100, 170, 84, 1)} />
        <path d="M98 98q24-26 66-28 46 2 70 28 8 12-8 12-8-10-18-8-8 12-18 4-8-10-18-4-10 10-20 2-8-8-18 0-10 8-18-2-12-4-18 6-12-2 0-10z" />
        <path
          fill={W}
          d={[
            [128, 84],
            [152, 76],
            [180, 78],
            [204, 88],
            [140, 96],
            [168, 92],
            [194, 100],
          ]
            .map(([x, y]) => `M${x} ${y}h7v7h-7z`)
            .join('')}
        />
      </g>
      <path d="M76 110h180q-4 50-50 66h-80q-46-16-50-66z" />
      <path
        fill={W}
        d={
          cut(92, 122, 112, 158, 2.4) +
          cut(108, 122, 130, 166, 1.4) +
          cut(240, 122, 216, 160, 1.6) +
          cut(120, 118, 232, 118, 1.4)
        }
      />
      <path d="M70 104h192v9H70z" />
      <path fill={W} d={cut(80, 108, 252, 108, 1.8)} />
      {/* the glass */}
      <g transform="translate(334 62)">
        <path d="M-32-12h64v8h-64zM-32 104h64v10h-64zM-28-4h4v108h-4zM24-4h4v108h-4z" />
        <path
          fill={W}
          stroke="#000"
          strokeWidth="2.200"
          d="M-18-4h36q0 34-14 54Q18 68 18 104h-36q0-36 14-54Q-18 30-18-4z"
        />
        <path d="M-13 18h26Q11 36 0 49-11 36-13 18zM-15 100q2-24 15-26 13 2 15 26zM-.8 50h1.600v28h-1.600z" />
      </g>
      <g transform="translate(58 200) rotate(-3)">
        <path d="M0-6h120v13H0zM-22-3h22v7h-22zM120-3h22v7h-22z" />
        <path fill={W} d={cut(6, -2, 114, -2, 2)} />
      </g>
      <path fill={W} d={sea(240, 190, 180, 18, 4, 12, 1.4)} />
      <path d="M394 46h46v130h-46z" fill={W} stroke="#000" strokeWidth="2" />
      <path d="M400 52h40v124h-40z" />
      {[
        [410, 84],
        [412, 112],
      ].map(([x, y]) => (
        <g key={y} className={s.blink} fill={W}>
          <path d={`M${x} ${y}q6-6 12 0-6 6-12 0zM${x! + 16} ${y}q5-6 11 0-5 6-11 0z`} />
        </g>
      ))}
    </>
  );
}
/** The desk where the real questions come in, with the sea still going past. */
export function Mirror() {
  return (
    <>
      <path d="M0 178h440v42H0z" />
      <path
        fill={W}
        d={grain(
          [
            [2, 181],
            [438, 181],
            [438, 218],
            [2, 218],
          ],
          5,
          51,
          1.6,
        )}
      />
      <circle cx="84" cy="66" r="50" />
      <circle cx="84" cy="66" r="45" fill={W} />
      <circle cx="84" cy="66" r="37" />
      <circle cx="84" cy="66" r="34" fill={W} />
      <path d="M50 72q17-4 34-2 18-2 34 1-4 28-34 29-30-2-34-28z" />
      <path fill={W} d={cut(58, 78, 84, 76, 1.2) + cut(88, 80, 110, 78, 1.2) + cut(66, 88, 100, 86, 1.2)} />
      <Birds at="translate(78 52) scale(.6)" />
      {/* the machine */}
      <path d="M152 34h188q8 0 8 8v112H144V42q0-8 8-8z" />
      <path fill={W} d="M156 44h180v100H156z" />
      <path d="M118 156h256l16 14q0 8-8 8H110q-8 0-8-8z" />
      <path fill={W} d={cut(130, 162, 362, 162, 2) + cut(190, 170, 300, 170, 2)} />
      <g fontFamily="ui-monospace, Menlo, Consolas, monospace" fontWeight="700">
        <text x="170" y="70" fontSize="17">
          $ _
        </text>
      </g>
      <path d="M170 84h94v5h-94zm0 13h130v5H170zm0 13h70v5h-70z" />
      <path d="M170 124h46v13h-46z" />
      <path fill={W} stroke="#000" strokeWidth="1.800" d="M224 124h46v13h-46z" />
      <path fill={W} d="M180 129h26v3h-26z" />
      <path d="M234 129h26v3h-26z" />
      <g transform="translate(398 178)">
        <path d="M-16-40h34l-4 40h-26z" />
        <path fill="none" stroke="#000" strokeWidth="4" d="M16-32q16 0 12 12t-16 10" />
        <path fill={W} d={cut(-8, -34, -5, -6, 2)} />
        <g className={s.steam} fill="none" stroke="#000" strokeWidth="2.400" strokeLinecap="round">
          <path d="M-6-50q-6-8 0-15t0-14M8-50q-6-8 0-15t0-14" />
        </g>
      </g>
    </>
  );
}
/** What you wrote, still floating. */
export function Bottle() {
  return (
    <>
      <Coast at="translate(250 88) scale(.8)" />
      <Birds at="translate(96 36)" />
      <Sea y={94} h={110} rows={12} seed={39} t={1.15} />
      <g className={s.drift}>
        <g transform="translate(216 128) rotate(-16)">
          <path
            fill={W}
            stroke="#000"
            strokeWidth="3"
            d="M-86-26h96q20 2 28 14h34v24H38q-8 12-28 14h-96q-12-4-12-26t12-26z"
          />
          <path d="M72-14h20v28H72z" />
          <path fill={W} d={cut(76, -10, 76, 10, 1.6)} />
          <path d="M-70-12h74v28h-74z" />
          <path fill={W} d="M-67-9H1v22h-68z" />
          <path d="M-67-9l34 13L1-9v2L-33 7l-34-14z" />
          <circle cx="-33" cy="5" r="4.500" />
          <path d={cut(-84, -20, 0, -21, 1.8) + cut(-80, 22, -10, 22, 1.4)} />
        </g>
      </g>
      <path fill={W} d="M104 152q60 10 220-6l4 20q-120 16-226 2z" />
      <path d={sea(90, 150, 250, 22, 5, 12, 1.5)} />
    </>
  );
}
export function Crossing() {
  return (
    <>
      <Coast at="translate(24 112) scale(.79)" />
      <Coast at="translate(418 116) scale(-.53 .53)" />
      <Ferry at="translate(92 146)" />
      <Birds at="translate(78 36)" />
      <Sea y={150} h={54} rows={7} seed={2} t={1.1} />
    </>
  );
}
