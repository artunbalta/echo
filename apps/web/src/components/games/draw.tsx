/**
 * What each game looks like: black ink on white, drawn shapes and nothing else. Pure: the same state draws the same
 * picture, on the page while it is played and small in the list of all twenty.
 *
 * Motion only where it is the game: the balloon grows, the ball flies, a clock fills while somebody waits.
 */
import type { ReactElement } from 'react';
import type { GameId } from './rules';
import s from './Games.module.css';

export const W = 480;
export const H = 300;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type St = any;

/** Somebody, as the village's silhouettes are: a head and a body, solid. */
function Figure({ x, y, k = 1, flip = false }: { x: number; y: number; k?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -k : k} ${k})`}>
      <circle cx="0" cy="-47" r="11" />
      <path d="M-16 -31 Q0 -37 16 -31 L20 0 L-20 0 Z" />
    </g>
  );
}
const Coin = ({ x, y, r = 9, on = true }: { x: number; y: number; r?: number; on?: boolean }) => (
  <circle cx={x} cy={y} r={r} className={on ? s.ink : s.paper} />
);
const Num = ({
  x,
  y,
  size = 28,
  children,
  white = false,
}: {
  x: number;
  y: number;
  size?: number;
  children: React.ReactNode;
  white?: boolean;
}) => (
  <text
    x={x}
    y={y}
    fontSize={size}
    textAnchor="middle"
    dominantBaseline="central"
    className={white ? s.white : s.num}
  >
    {children}
  </text>
);
/** A row of coins, centred on `x`. */
const Coins = ({
  x,
  y,
  n,
  on = true,
  gap = 22,
}: {
  x: number;
  y: number;
  n: number;
  on?: boolean;
  gap?: number;
}) => (
  <g>
    {Array.from({ length: n }, (_, i) => (
      <Coin key={i} x={x + (i - (n - 1) / 2) * gap} y={y} on={on} />
    ))}
  </g>
);
/** A clock that fills over `ms`, from the moment it is drawn anew (`k`). */
const Ring = ({ x, y, r, ms, k }: { x: number; y: number; r: number; ms: number; k: string | number }) => (
  <g key={k}>
    <circle cx={x} cy={y} r={r} className={s.hair} />
    <circle
      cx={x}
      cy={y}
      r={r}
      className={s.fill}
      pathLength={100}
      style={{ animationDuration: `${ms}ms` }}
      transform={`rotate(-90 ${x} ${y})`}
    />
  </g>
);

function balloon(st: St) {
  const n = st.n as number,
    burst = st.phase === 'burst',
    r = 20 + 6.6 * n;
  if (burst)
    return (
      <g>
        <polygon
          className={s.paper}
          points={Array.from({ length: 22 }, (_, i) => {
            const a = (i / 22) * Math.PI * 2,
              q = i % 2 ? r * 0.55 : r;
            return `${240 + q * Math.cos(a)},${130 + q * Math.sin(a)}`;
          }).join(' ')}
        />
        <Num x={240} y={130}>
          0
        </Num>
      </g>
    );
  return (
    <g>
      <line x1="240" y1={130 + r + 8} x2="240" y2="292" className={s.thin} />
      <g className={s.grow} style={{ transform: `scale(${r / 60})`, transformOrigin: '240px 130px' }}>
        <ellipse cx="240" cy="130" rx="60" ry="64" className={st.phase === 'banked' ? s.paper : s.ink} />
        <path d="M232 196 L248 196 L240 186 Z" className={st.phase === 'banked' ? s.paper : s.ink} />
      </g>
      <Num x={240} y={130} white={st.phase !== 'banked'} size={Math.min(40, 16 + n * 2)}>
        {st.phase === 'banked' ? `+${n}` : n}
      </Num>
    </g>
  );
}

function doors(st: St) {
  const shown = st.shown as boolean,
    opened = st.opened as number,
    paid = shown && st.pays[st.i][opened];
  return (
    <g>
      {[0, 1].map((d) => {
        const x = d ? 280 : 110,
          open = shown && d === opened;
        return (
          <g key={d}>
            <rect x={x} y="50" width="90" height="190" className={open ? s.paper : s.ink} />
            {open ? (
              paid ? (
                <Coin x={x + 45} y={150} r={18} />
              ) : (
                <line x1={x + 25} y1="150" x2={x + 65} y2="150" className={s.thin} />
              )
            ) : (
              <circle cx={d ? x + 16 : x + 74} cy="150" r="5" className={s.paper} />
            )}
          </g>
        );
      })}
      <line x1="60" y1="240" x2="420" y2="240" className={s.thin} />
    </g>
  );
}

function later(st: St) {
  const o = st.offers[st.i] ?? st.offers[st.offers.length - 1];
  const stack = (x: number, n: number, on: boolean) => (
    <g>
      {Array.from({ length: n }, (_, k) => (
        <ellipse key={k} cx={x} cy={236 - k * 13} rx="34" ry="9" className={on ? s.ink : s.paper} />
      ))}
    </g>
  );
  return (
    <g>
      {/* what is theirs is black: the one they took, once they have it */}
      {stack(140, o.now, st.phase === 'got' && st.chose === 0)}
      {stack(340, o.later, st.phase === 'got' && st.chose === 1)}
      {st.phase === 'wait' ? (
        <Ring x={340} y={70} r={26} ms={o.s * 1000} k={st.i} />
      ) : (
        <circle cx="340" cy="70" r="26" className={s.hair} />
      )}
      <Num x={340} y={70} size={18}>
        {o.s}
      </Num>
      <line x1="60" y1="250" x2="420" y2="250" className={s.thin} />
    </g>
  );
}

function coin(st: St) {
  const o = st.offers[st.i] ?? st.offers[st.offers.length - 1],
    f = st.flipped as boolean | null;
  if (f)
    return (
      <g>
        <circle cx="240" cy="140" r="80" className={o.heads ? s.ink : s.paper} />
        <Num x={240} y={140} size={46} white={o.heads}>
          {o.heads ? `+${o.win}` : `−${o.lose}`}
        </Num>
      </g>
    );
  return (
    <g opacity={f === false ? 0.35 : 1}>
      <circle cx="240" cy="140" r="80" className={s.paper} />
      <path d="M160 140 A80 80 0 0 1 320 140 Z" className={s.ink} />
      <Num x={240} y={108} size={34} white>
        +{o.win}
      </Num>
      <Num x={240} y={176} size={34}>
        −{o.lose}
      </Num>
    </g>
  );
}

function jar(x: number, balls: ('on' | 'off' | 'unknown')[]) {
  return (
    <g>
      <path
        d={`M${x - 70} 90 L${x - 70} 250 L${x + 70} 250 L${x + 70} 90 M${x - 52} 90 L${x - 52} 70 L${x + 52} 70 L${x + 52} 90`}
        className={s.line}
      />
      {balls.map((b, k) => {
        const cx = x - 44 + (k % 4) * 29,
          cy = 226 - Math.floor(k / 4) * 30;
        return b === 'unknown' ? (
          <circle key={k} cx={cx} cy={cy} r="11" className={s.dash} />
        ) : (
          <Coin key={k} x={cx} y={cy} r={11} on={b === 'on'} />
        );
      })}
    </g>
  );
}
function urns(st: St) {
  const r = st.rounds[st.i] ?? st.rounds[st.rounds.length - 1],
    drew = st.drew as number;
  const black = drew === 0 ? r.known : r.unknown;
  return (
    <g>
      {jar(
        140,
        Array.from({ length: 10 }, (_, k) => (k % 2 ? 'off' : 'on')),
      )}
      {jar(
        340,
        Array.from({ length: 10 }, () => 'unknown'),
      )}
      <Num x={340} y={118} size={40}>
        ?
      </Num>
      {drew >= 0 ? <Coin x={drew ? 340 : 140} y={36} r={16} on={black} /> : null}
    </g>
  );
}

function split(st: St) {
  const k = st.offers[st.i] ?? st.offers[st.offers.length - 1],
    said = st.said as number;
  return (
    <g>
      <Figure x={70} y={250} />
      <Figure x={410} y={250} flip />
      <g opacity={said === 1 ? 0.25 : 1}>
        {Array.from({ length: 10 }, (_, i) => (
          <Coin key={i} x={130 + i * 24 + (i >= k ? 24 : 0)} y={150} r={10} on={i < k || said !== 0} />
        ))}
      </g>
      <line x1={130 + k * 24} y1="120" x2={130 + k * 24} y2="180" className={s.thin} />
    </g>
  );
}

const loaf = (x: number, y: number, k: number) => (
  <ellipse key={k} cx={x} cy={y} rx="22" ry="12" className={s.ink} />
);
function give(st: St) {
  const gave = st.gave as number;
  return (
    <g>
      <Figure x={90} y={250} />
      <Figure x={390} y={250} flip k={0.94} />
      {/* what was given lies before the other */}
      {[0, 1, 2].map((k) =>
        gave >= 0 && k < gave ? loaf(320, 232 - k * 26, k) : loaf(160, 232 - k * 26, k),
      )}
      <line x1="40" y1="250" x2="440" y2="250" className={s.thin} />
    </g>
  );
}

function trust(st: St) {
  const sent = st.sent as boolean | null,
    back = st.back[st.i] ?? 0;
  return (
    <g>
      <Figure x={70} y={250} />
      <Figure x={410} y={250} flip />
      {sent === null ? <Coins x={170} y={150} n={5} /> : null}
      {sent === true ? (
        <g>
          {/* five became fifteen over there; what came back lies before you */}
          {[0, 1, 2].map((row) => (
            <Coins key={row} x={320} y={110 + row * 26} n={5} />
          ))}
          <Coins x={170} y={200} n={back} gap={18} />
          {back ? null : <line x1="140" y1="200" x2="200" y2="200" className={s.thin} />}
        </g>
      ) : null}
      {sent === false ? <Coins x={170} y={200} n={5} /> : null}
    </g>
  );
}

function pot(st: St) {
  const others = (st.others[st.i] ?? st.others[st.others.length - 1]) as boolean[],
    put = st.put as boolean | null;
  const seats: [number, number][] = [
    [90, 140],
    [240, 80],
    [390, 140],
  ];
  const n = put === null ? 0 : (put ? 1 : 0) + others.filter(Boolean).length;
  return (
    <g>
      {seats.map(([x, y], k) => (
        <g key={k}>
          <Figure x={x} y={y} k={0.8} flip={k === 2} />
          {put !== null ? <Coin x={x} y={y + 18} r={7} on={others[k]} /> : null}
        </g>
      ))}
      <Figure x={240} y={292} k={0.8} />
      <path d="M170 170 Q240 250 310 170 Z" className={s.paper} />
      {n ? (
        <Num x={240} y={194} size={26}>
          {2 * 4 * n}
        </Num>
      ) : null}
    </g>
  );
}

function stop(st: St) {
  if (st.blank) return <path d="M232 140 H248 M240 132 V148" className={s.thin} />;
  return st.no[st.i] ? (
    <rect x="175" y="75" width="130" height="130" className={s.ink} />
  ) : (
    <circle cx="240" cy="140" r="72" className={s.ink} />
  );
}

function hold(st: St, ms?: number) {
  const got = st.got as boolean | null;
  return (
    <g>
      {got === null && ms ? (
        <Ring x={240} y={140} r={86} ms={20_000} k={st.k} />
      ) : (
        <circle cx="240" cy="140" r="86" className={s.hair} />
      )}
      <circle cx="240" cy="140" r="58" className={got ? s.ink : s.dash} />
      {got ? (
        <Num x={240} y={140} size={40} white>
          10
        </Num>
      ) : null}
    </g>
  );
}

function crowd(st: St) {
  const r = st.rounds[st.i] ?? st.rounds[st.rounds.length - 1],
    heard = st.heard as number,
    chose = st.chose as number;
  const xs = [250, 320, 390];
  return (
    <g>
      <line x1="120" y1={170} x2="120" y2={170 - r.lines[r.right]} className={s.bar} />
      <line x1="196" y1="40" x2="196" y2="180" className={s.hair} />
      {xs.map((x, k) => (
        <g key={k}>
          <line x1={x} y1="170" x2={x} y2={170 - r.lines[k]} className={s.bar} />
          <Num x={x} y={192} size={18}>
            {'ABC'[k]}
          </Num>
          {chose === k ? <line x1={x - 12} y1="206" x2={x + 12} y2="206" className={s.thin} /> : null}
        </g>
      ))}
      {[0, 1, 2, 3].map((k) => (
        <g key={k}>
          <Figure x={90 + k * 100} y={292} k={0.62} />
          {k < heard ? (
            <Num x={90 + k * 100} y={234} size={16}>
              {'ABC'[r.them]}
            </Num>
          ) : null}
        </g>
      ))}
    </g>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};
function diceDraw(st: St) {
  const roll = st.rolls[st.i] ?? st.rolls[st.rolls.length - 1];
  return (
    <g>
      <rect x="180" y="80" width="120" height="120" className={s.paper} />
      {st.rolled ? (
        PIPS[roll]!.map(([dx, dy], k) => (
          <circle key={k} cx={240 + dx * 32} cy={140 + dy * 32} r="10" className={s.ink} />
        ))
      ) : (
        <Num x={240} y={140} size={40}>
          ?
        </Num>
      )}
    </g>
  );
}

function draw(st: St) {
  const row = st.cards[st.row] ?? st.cards[st.cards.length - 1],
    k = st.k as number,
    kept = st.kept as number;
  return (
    <g>
      {row.slice(0, k).map((v: number, j: number) => (
        <g key={j} opacity="0.45">
          <rect x={40 + j * 34} y="196" width="30" height="44" className={s.paper} />
          <Num x={55 + j * 34} y={218} size={13}>
            {v}
          </Num>
        </g>
      ))}
      <rect x="185" y="40" width="110" height="160" className={kept >= 0 ? s.ink : s.paper} />
      <Num x={240} y={120} size={48} white={kept >= 0}>
        {row[k]}
      </Num>
      {Array.from({ length: Math.max(0, row.length - k - 1) }, (_, j) => (
        <rect key={j} x={330 + j * 6} y={72 - j * 4} width="70" height="100" className={s.paper} />
      ))}
    </g>
  );
}

function insurance(st: St) {
  const r = st.rounds[st.i] ?? st.rounds[st.rounds.length - 1],
    bought = st.bought as boolean | null;
  const hit = bought === false && r.storm;
  return (
    <g>
      {Array.from({ length: 10 }, (_, k) => (
        <circle key={k} cx={150 + k * 20} cy="34" r="6" className={k < r.tenths ? s.ink : s.paper} />
      ))}
      <path d="M170 150 L240 96 L310 150 L310 250 L170 250 Z" className={hit ? s.paper : s.ink} />
      {hit ? <path d="M232 100 L250 150 L228 190 L246 250" className={s.thin} /> : null}
      {bought !== null && r.storm ? (
        <path d="M120 60 L105 100 M150 60 L135 100 M350 60 L335 100 M380 60 L365 100" className={s.thin} />
      ) : null}
      <Num x={92} y={200} size={26}>
        −{bought === true ? r.price : r.loss}
      </Num>
      {bought === null ? (
        <Num x={392} y={200} size={26}>
          {r.price}
        </Num>
      ) : null}
    </g>
  );
}

function roads(st: St) {
  const t = st.trips[st.i] ?? st.trips[st.trips.length - 1],
    went = st.went as number;
  return (
    <g>
      <path d="M50 150 C120 40 180 40 240 70 S360 40 430 150" className={s.road} />
      <path d="M50 150 L430 150" className={s.road} transform="translate(0 70)" />
      {Array.from({ length: t.holes }, (_, k) => (
        <circle key={k} cx={110 + k * (260 / Math.max(1, t.holes - 1))} cy="220" r="7" className={s.ink} />
      ))}
      <Num x={240} y={36} size={20}>
        +2
      </Num>
      <Num x={240} y={262} size={20}>
        +5
      </Num>
      {went === 0 ? <Figure x={430} y={140} k={0.6} /> : null}
      {went === 1 ? t.fall ? <Figure x={240} y={250} k={0.6} /> : <Figure x={430} y={210} k={0.6} /> : null}
    </g>
  );
}

function plank(st: St) {
  const went = st.went as number,
    them = st.them[st.i] ?? false;
  const me = went < 0 ? 110 : went === 1 ? (them ? 220 : 330) : 110,
    other = went < 0 ? 370 : them ? (went === 1 ? 260 : 150) : 370;
  return (
    <g>
      <rect x="20" y="200" width="70" height="100" className={s.ink} />
      <rect x="390" y="200" width="70" height="100" className={s.ink} />
      <rect x="80" y="196" width="320" height="6" className={s.ink} />
      <g className={s.walk} style={{ transform: `translateX(${me}px)` }}>
        <Figure x={0} y={196} k={0.8} />
      </g>
      <g className={s.walk} style={{ transform: `translateX(${other}px)` }}>
        <Figure x={0} y={196} k={0.8} flip />
      </g>
      {went === 0 ? <line x1="96" y1="230" x2="124" y2="230" className={s.thin} /> : null}
    </g>
  );
}

const SPOTS: [number, number][] = [
  [80, 170],
  [240, 90],
  [400, 170],
  [240, 285],
];
function ball(st: St) {
  const [bx, by] = SPOTS[st.at as number]!;
  return (
    <g>
      {SPOTS.map(([x, y], k) => (
        <Figure key={k} x={x} y={y} k={0.78} flip={k === 2} />
      ))}
      <g className={s.fly} style={{ transform: `translate(${bx}px, ${by - 62}px)` }}>
        <circle cx="0" cy="0" r="9" className={s.paper} />
      </g>
    </g>
  );
}

function change(st: St) {
  const r = st.rounds[st.i] ?? st.rounds[st.rounds.length - 1],
    kept = st.kept as boolean | null;
  const given = 10 - r.price + r.extra;
  return (
    <g>
      <rect x="60" y="60" width="90" height="56" className={s.paper} />
      <Num x={105} y={88} size={26}>
        {r.price}
      </Num>
      <rect x="330" y="60" width="90" height="56" className={s.ink} />
      <Num x={375} y={88} size={26} white>
        10
      </Num>
      <g opacity={kept === false ? 0.3 : 1}>
        <Coins x={240} y={200} n={given} gap={24} />
      </g>
      <line
        x1={240 - ((given - 1) / 2) * 24 - 12}
        y1="226"
        x2={240 + ((given - 1) / 2) * 24 + 12}
        y2="226"
        className={s.thin}
      />
    </g>
  );
}

function honey(st: St) {
  const took = st.took as number;
  return (
    <g>
      <rect x="70" y="170" width="340" height="10" className={s.ink} />
      {Array.from({ length: 6 }, (_, k) =>
        k < took ? null : (
          <g key={k}>
            <rect x={100 + k * 46} y="124" width="32" height="44" className={s.ink} />
            <rect x={98 + k * 46} y="116" width="36" height="8" className={s.paper} />
          </g>
        ),
      )}
      <rect x="380" y="120" width="40" height="48" className={s.paper} />
      <line x1="390" y1="128" x2="410" y2="128" className={s.thin} />
      {Array.from({ length: took }, (_, k) => (
        <rect key={k} x={170 + k * 46} y="234" width="32" height="44" className={s.ink} />
      ))}
    </g>
  );
}

const DRAWN: Record<GameId, (st: St, ms?: number) => ReactElement> = {
  balloon,
  doors,
  later,
  coin,
  urns,
  split,
  give,
  trust,
  pot,
  stop,
  hold,
  crowd,
  dice: diceDraw,
  draw,
  insurance,
  roads,
  plank,
  ball,
  change,
  honey,
};

/** A game as it stands. `ms`: a clock is running, and how long. */
export function Stage({ id, st, ms, label }: { id: GameId; st: St; ms?: number; label: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.stage} role="img" aria-label={label}>
      {DRAWN[id](st, ms)}
    </svg>
  );
}
