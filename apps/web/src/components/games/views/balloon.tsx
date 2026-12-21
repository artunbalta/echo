'use client';

/**
 * The balloon, drawn (C138): a balloon on a pump at the left, the jar at the right. Hold the pump (or the space bar) and
 * it pumps, a coin a pump, about eight a second; let go and it waits. Tap the jar (or Enter) to bank. A striped balloon
 * is the fragile kind, and nothing says so but the bursts.
 */
import { useEffect, useId, useRef } from 'react';
import { sayIn } from '@/lib/say';
import { Hit, Stage, type ViewProps } from '../ink';
import { MOST, type Balloon } from '../rules/balloon';
import s from '../Games.module.css';

/** Milliseconds between pumps while the pump is held. */
export const PUMP_MS = 125;

const CX = 170,
  CY = 128;
/** The balloon's radius after `n` pumps of a balloon that can go to `most`: it fills the same room either way. */
const radius = (n: number, most: number) => 20 + (n / most) * 78;

export default function BalloonView({ st, live, give, lang, thumb }: ViewProps<Balloon>) {
  const t = sayIn(lang),
    id = useId().replace(/:/g, '');
  const held = useRef<ReturnType<typeof setInterval> | null>(null);
  const b = st.balloons[st.b] ?? st.balloons[st.balloons.length - 1]!;
  const pumping = live && st.phase === 'pump';

  const stop = () => {
    if (held.current) clearInterval(held.current);
    held.current = null;
  };
  const go = () => {
    if (!pumping || held.current) return;
    give(0);
    held.current = setInterval(() => give(0), PUMP_MS);
  };
  // a burst or a bank lets go of the pump, whatever the hand is doing
  useEffect(() => {
    if (st.phase !== 'pump') stop();
  }, [st.phase, st.b]);
  useEffect(() => stop, []);
  // the space bar is the pump's handle, held as the pointer is
  useEffect(() => {
    if (thumb) return;
    const down = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, a, button')) return;
      e.preventDefault();
      go();
    };
    const up = (e: KeyboardEvent) => e.key === ' ' && stop();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
    };
  });

  const most = MOST[b.kind],
    burst = st.phase === 'burst',
    r = radius(st.n, most);
  const striped = b.kind === 'striped';
  return (
    <Stage label={t('A balloon on a pump, and a jar', 'Bir pompaya bağlı balon ve bir kumbara')}>
      <defs>
        <clipPath id={`c${id}`}>
          <circle cx={CX} cy={CY} r={r} />
        </clipPath>
      </defs>
      {/* the pump: a barrel and a handle that goes down as it is pressed */}
      <line x1={CX} y1={CY + r} x2={CX} y2={252} className={s.thin} />
      <rect x={CX - 16} y={252} width={32} height={34} className={s.paper} />
      <path
        d={`M${CX - 30} ${246 - (st.n % 2) * 6} H${CX + 30} M${CX} ${246 - (st.n % 2) * 6} V252`}
        className={s.line}
      />
      {burst ? (
        <g>
          <path
            d={
              Array.from({ length: 16 }, (_, k) => {
                const a = (k / 16) * Math.PI * 2,
                  q = k % 2 ? 0.45 : 1;
                return `${k ? 'L' : 'M'}${CX + Math.cos(a) * r * 0.9 * q} ${CY + Math.sin(a) * r * 0.9 * q}`;
              }).join(' ') + ' Z'
            }
            className={s.paper}
          />
          <text x={CX} y={CY} fontSize={30} textAnchor="middle" dominantBaseline="central" className={s.num}>
            −{st.n}
          </text>
        </g>
      ) : (
        <g className={s.grow}>
          <circle cx={CX} cy={CY} r={r} className={striped ? s.paper : s.ink} />
          {striped ? (
            <g clipPath={`url(#c${id})`}>
              {Array.from({ length: 16 }, (_, k) => (
                <line
                  key={k}
                  x1={CX - 110 + k * 16}
                  y1={CY - 110}
                  x2={CX + 10 + k * 16}
                  y2={CY + 110}
                  className={s.thin}
                />
              ))}
            </g>
          ) : null}
          <path
            d={`M${CX - 6} ${CY + r + 7} L${CX} ${CY + r - 1} L${CX + 6} ${CY + r + 7} Z`}
            className={s.ink}
          />
          {st.n > 0 ? (
            <g>
              <rect x={CX - 24} y={CY - 16} width={48} height={32} rx={4} className={s.paper} />
              <text
                x={CX}
                y={CY}
                fontSize={22}
                textAnchor="middle"
                dominantBaseline="central"
                className={s.num}
              >
                {st.n}
              </text>
            </g>
          ) : null}
        </g>
      )}
      {/* the jar */}
      <path d="M352 118 V262 Q352 276 366 276 H434 Q448 276 448 262 V118" className={s.line} />
      <line x1={344} y1={118} x2={456} y2={118} className={s.line} />
      {Array.from({ length: Math.min(40, Math.ceil(st.jar / 4)) }, (_, k) => (
        <rect
          key={k}
          x={362 + (k % 5) * 16}
          y={262 - Math.floor(k / 5) * 17}
          width={12}
          height={12}
          rx={6}
          className={s.ink}
        />
      ))}
      <text x={400} y={96} fontSize={30} textAnchor="middle" dominantBaseline="central" className={s.num}>
        {st.jar}
      </text>
      {st.phase === 'banked' ? (
        <text x={400} y={64} fontSize={20} textAnchor="middle" dominantBaseline="central" className={s.num}>
          +{st.done[st.done.length - 1]?.n ?? 0}
        </text>
      ) : null}
      {thumb ? null : (
        <g>
          <rect
            x={0}
            y={0}
            width={330}
            height={300}
            className={pumping ? s.hit : s.none}
            role="button"
            aria-label={t('Pump', 'Şişir')}
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.preventDefault();
              (e.target as Element).setPointerCapture?.(e.pointerId);
              go();
            }}
            onPointerUp={stop}
            onPointerCancel={stop}
            onLostPointerCapture={stop}
          />
          <Hit
            x={330}
            y={40}
            w={150}
            h={260}
            label={t('Bank', 'Kumbaraya at')}
            on={pumping && st.n > 0 ? () => (stop(), give(1)) : undefined}
          />
        </g>
      )}
    </Stage>
  );
}
