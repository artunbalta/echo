import s from './Ink.module.css';

const STEP = 20,
  SIDE = 18;
// Far enough apart not to touch, and inside the part of the picture that a small phone still shows.
const SPOTS = [
  [6, 5],
  [14, 3],
  [10, 7],
  [3, 3],
  [18, 6],
  [10, 3],
  [14, 7],
] as const;

const SQUARES = Array.from(
  { length: 22 * 11 },
  (_, k) => `M${(k % 22) * STEP + 1} ${Math.floor(k / 22) * STEP + 1}h${SIDE}v${SIDE}h-${SIDE}Z`,
).join('');
/**
 * The same sheet as on /lookback: a black square for everything the agent did without asking. Each question that is put after all turns one
 * of them white. `i` of them have been, and the next one stands open.
 */
export default function Unasked({ i, over }: { i: number; over?: boolean }) {
  const [c, r] = SPOTS[i % SPOTS.length]!;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={s.ink}
      viewBox="0 0 440 220"
      preserveAspectRatio="xMidYMid slice"
    >
      <path d={SQUARES} />
      {SPOTS.slice(0, i).map(([x, y]) => (
        <rect
          key={`${x}.${y}`}
          x={x * STEP + 2}
          y={y * STEP + 2}
          width={SIDE - 2}
          height={SIDE - 2}
          fill="#fff"
          stroke="#000"
          strokeWidth="2"
        />
      ))}
      {!over && (
        <g key={i} className={s.asks}>
          <rect
            x={(c - 1) * STEP - 1}
            y={(r - 1) * STEP - 1}
            width={3 * STEP + 2}
            height={3 * STEP + 2}
            fill="#fff"
          />
          <rect
            x={(c - 1) * STEP + 3}
            y={(r - 1) * STEP + 3}
            width={3 * STEP - 6}
            height={3 * STEP - 6}
            fill="none"
            stroke="#000"
            strokeWidth="4"
          />
          <text
            x={(c + 0.5) * STEP}
            y={(r + 0.5) * STEP + 15}
            textAnchor="middle"
            fontFamily="'Times New Roman', Times, serif"
            fontSize="44"
          >
            ?
          </text>
        </g>
      )}
    </svg>
  );
}
