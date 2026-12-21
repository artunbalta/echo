/**
 * What each game looks like: black ink on white, drawn shapes and nothing else. Pure: the same state draws the same
 * picture, on the page while it is played and small in the list of all twenty.
 *
 * Motion only where it is the game: the balloon grows, the ball flies, a clock fills while somebody waits or presses.
 */
import type { ReactElement } from 'react';
import { EFFORT, FAVOUR_MS, SVO_ITEMS, type GameId } from './rules';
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

function beads(st: St) {
  const r = st.rounds[st.i] ?? st.rounds[st.rounds.length - 1],
    said = st.said as number,
    seen = (r.seq as boolean[]).slice(0, st.n as number);
  // twenty beads to a jar, of its own colour 17 or, in the harder pair, 12
  const most = Math.round(r.p * 20);
  const holder = (x: number, k: number) => {
    const black = k === 0;
    return (
      <g opacity={said >= 0 && black !== r.black ? 0.25 : 1}>
        <path d={`M${x - 64} 36 L${x - 64} 152 L${x + 64} 152 L${x + 64} 36`} className={s.line} />
        {Array.from({ length: 20 }, (_, j) => (
          <Coin
            key={j}
            x={x - 48 + (j % 5) * 24}
            y={138 - Math.floor(j / 5) * 24}
            r={8}
            on={black ? j < most : j >= most}
          />
        ))}
        {said === k ? <line x1={x - 34} y1="170" x2={x + 34} y2="170" className={s.thin} /> : null}
      </g>
    );
  };
  return (
    <g>
      {holder(120, 0)}
      {holder(360, 1)}
      {seen.map((b, j) => (
        <Coin key={j} x={240 + (j - (seen.length - 1) / 2) * 30} y={234} r={11} on={b} />
      ))}
    </g>
  );
}

/** A task as a column, as tall as its presses, filling as they are made. */
function column(x: number, need: number, made: number, pay: number, faded: boolean) {
  const h = need * 4,
    full = Math.min(h, (h * made) / need);
  return (
    <g opacity={faded ? 0.25 : 1}>
      <rect x={x - 28} y={250 - h} width="56" height={h} className={s.paper} />
      {full ? <rect x={x - 28} y={250 - full} width="56" height={full} className={s.ink} /> : null}
      <Num x={x} y={250 - h - 20} size={24}>
        {pay}
      </Num>
    </g>
  );
}
function effortDraw(st: St) {
  const t = st.trials[st.i] ?? st.trials[st.trials.length - 1],
    phase = st.phase as 'choose' | 'work' | 'done',
    hard = st.hard as boolean,
    [need, time] = hard ? EFFORT.hard : EFFORT.easy;
  const made = (mine: boolean) =>
    phase === 'choose' || !mine ? 0 : st.ok ? Infinity : (st.presses as number);
  return (
    <g>
      {column(110, EFFORT.easy[0], made(!hard), 1, phase !== 'choose' && hard)}
      {column(370, EFFORT.hard[0], made(hard), t.pay, phase !== 'choose' && !hard)}
      <line x1="40" y1="250" x2="440" y2="250" className={s.thin} />
      <Num x={240} y={44} size={30}>
        {Math.round(t.p * 100)}%
      </Num>
      {phase === 'work' ? (
        <g>
          <Ring x={240} y={140} r={34} ms={time} k={st.i} />
          <Num x={240} y={140} size={22}>
            {need - st.presses}
          </Num>
        </g>
      ) : null}
      {phase === 'done' ? (
        st.ok && t.paid ? (
          <g>
            <Coin x={240} y={140} r={34} />
            <Num x={240} y={140} size={24} white>
              +{hard ? t.pay : 1}
            </Num>
          </g>
        ) : (
          <circle cx="240" cy="140" r="34" className={s.dash} />
        )
      ) : null}
    </g>
  );
}

function dilemma(st: St) {
  const paid = st.paid as boolean | null,
    them = (st.them[st.i] ?? false) as boolean;
  const mine = (paid ? 0 : 1) + (them ? 3 : 0),
    theirs = (them ? 0 : 1) + (paid ? 3 : 0);
  return (
    <g>
      <Figure x={70} y={250} />
      <Figure x={410} y={250} flip />
      {paid === null ? (
        <g>
          <Coin x={150} y={160} r={12} />
          <Coin x={330} y={160} r={12} />
          <path d="M180 146 L300 146 M290 138 L300 146 L290 154" className={s.thin} />
          <path d="M300 176 L180 176 M190 168 L180 176 L190 184" className={s.thin} />
          <Num x={240} y={124} size={20}>
            ×3
          </Num>
        </g>
      ) : (
        <g>
          {/* before each, what they kept and three for every one paid to them */}
          <Coins x={150} y={200} n={mine} gap={20} />
          <Coins x={330} y={200} n={theirs} gap={20} />
          <Num x={150} y={160} size={24}>
            {mine}
          </Num>
          <Num x={330} y={160} size={24}>
            {theirs}
          </Num>
        </g>
      )}
    </g>
  );
}

function favour(st: St) {
  const t = st.trials[st.i] ?? st.trials[st.trials.length - 1],
    phase = st.phase as 'choose' | 'work' | 'done',
    work = st.work as boolean;
  const made = phase === 'choose' || !work ? 0 : st.ok ? Infinity : (st.presses as number);
  return (
    <g>
      <Figure x={420} y={250} k={0.85} flip />
      <Num x={420} y={164} size={26}>
        {st.theirs}
      </Num>
      <g opacity={phase !== 'choose' && work ? 0.25 : 1}>
        <rect x="82" y="244" width="56" height="6" className={s.paper} />
        <Num x={110} y={222} size={24}>
          1
        </Num>
      </g>
      {column(250, t.presses, made, t.pay, phase !== 'choose' && !work)}
      <line x1="40" y1="250" x2="460" y2="250" className={s.thin} />
      {phase === 'work' ? (
        <g>
          <Ring x={110} y={110} r={30} ms={FAVOUR_MS} k={st.i} />
          <Num x={110} y={110} size={20}>
            {t.presses - st.presses}
          </Num>
        </g>
      ) : null}
    </g>
  );
}

function share(st: St) {
  const [you, them] = SVO_ITEMS[st.order[st.i] ?? st.order[st.order.length - 1]]!,
    at = st.at as number;
  // nine stops: what is yours rises in black, what is theirs hangs below
  return (
    <g>
      <line x1="20" y1="150" x2="460" y2="150" className={s.hair} />
      {you.map((y, j) => {
        const x = 48 + j * 48,
          up = y * 1.1,
          down = them[j]! * 1.1;
        return (
          <g key={j} opacity={at >= 0 && at !== j ? 0.2 : 1}>
            <rect x={x - 9} y={150 - up} width="18" height={up} className={s.ink} />
            <rect x={x - 9} y={150} width="18" height={down} className={s.paper} />
            <Num x={x} y={150 - up - 12} size={13}>
              {y}
            </Num>
            <Num x={x} y={150 + down + 12} size={13}>
              {them[j]}
            </Num>
          </g>
        );
      })}
    </g>
  );
}

function unfair(st: St) {
  const keep = (st.keeps[st.i] ?? st.keeps[st.keeps.length - 1]) as number,
    did = st.did as number;
  const b = 10 - keep + (did === 2 ? 3 : 0);
  const stack = (x: number, n: number, gone: number) =>
    Array.from({ length: n }, (_, k) => (
      <ellipse key={k} cx={x} cy={238 - k * 9} rx="24" ry="6" className={k >= n - gone ? s.dash : s.ink} />
    ));
  return (
    <g>
      <Figure x={60} y={250} />
      <Figure x={420} y={250} flip />
      <Num x={60} y={276} size={18}>
        A
      </Num>
      <Num x={420} y={276} size={18}>
        B
      </Num>
      {stack(140, keep, did === 1 ? 3 : 0)}
      {stack(340, b, 0)}
      <Num x={140} y={238 - keep * 9 - 16} size={20}>
        {did === 1 ? keep - 3 : keep}
      </Num>
      <Num x={340} y={238 - b * 9 - 16} size={20}>
        {b}
      </Num>
      {/* you, between them, with the one coin in your hand */}
      <Figure x={240} y={250} k={0.7} />
      <Coin x={259} y={240} r={5} on={did <= 0} />
    </g>
  );
}

function sentBack(st: St) {
  const x = (st.sent[st.i] ?? st.sent[st.sent.length - 1]) as number,
    back = st.back as number,
    came = 3 * x;
  const rows = (cx: number, n: number) =>
    Array.from({ length: Math.ceil(n / 5) }, (_, k) => (
      <Coins key={k} x={cx} y={120 + k * 26} n={Math.min(5, n - k * 5)} gap={20} />
    ));
  return (
    <g>
      <Figure x={60} y={250} />
      <Figure x={420} y={250} flip />
      {back < 0 ? (
        <g>
          <Num x={150} y={146} size={30}>
            {x}
          </Num>
          <path d="M178 146 L262 146 M252 138 L262 146 L252 154" className={s.thin} />
          <Num x={220} y={124} size={18}>
            ×3
          </Num>
          {rows(330, came)}
        </g>
      ) : (
        <g>
          {back ? rows(150, back) : <line x1="130" y1="146" x2="170" y2="146" className={s.thin} />}
          {rows(330, came - back)}
        </g>
      )}
    </g>
  );
}

function payback(st: St) {
  const phase = st.phase as 'hit' | 'ask' | 'done',
    did = st.did as number;
  return (
    <g>
      <Figure x={110} y={250} />
      <Figure x={370} y={250} flip />
      <Num x={110} y={150} size={40}>
        {st.pts}
      </Num>
      <Num x={370} y={150} size={40}>
        {st.theirs}
      </Num>
      {phase === 'hit' ? (
        <g>
          <path d="M320 70 L160 70 M170 62 L160 70 L170 78" className={s.thin} />
          <Num x={110} y={102} size={22}>
            −1
          </Num>
        </g>
      ) : null}
      {phase === 'done' && did === 0 ? (
        <Num x={110} y={102} size={22}>
          +1
        </Num>
      ) : null}
      {phase === 'done' && did === 1 ? (
        <g>
          <path d="M160 70 L320 70 M310 62 L320 70 L310 78" className={s.thin} />
          <Num x={370} y={102} size={22}>
            −1
          </Num>
        </g>
      ) : null}
    </g>
  );
}

const DRAWN: Record<GameId, (st: St, ms?: number) => ReactElement> = {
  balloon,
  beads,
  later,
  coin,
  urns,
  split,
  give,
  trust,
  pot,
  stop,
  effort: effortDraw,
  crowd,
  dice: diceDraw,
  dilemma,
  favour,
  share,
  unfair,
  ball,
  return: sentBack,
  payback,
};

/** A game as it stands. `ms`: a clock is running, and how long. */
export function Stage({ id, st, ms, label }: { id: GameId; st: St; ms?: number; label: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.stage} role="img" aria-label={label}>
      {DRAWN[id](st, ms)}
    </svg>
  );
}
