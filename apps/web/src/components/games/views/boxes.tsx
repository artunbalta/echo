'use client';

/**
 * Black or white, drawn (C138): the grid of covered boxes at the left, grey until opened, as the study's were; at the
 * right the round's kind in one word, what being right pays now (a costly round's prize goes down as each box is
 * opened), the two colours to say, and the points. A round's kind is shown over the grid before it starts. After
 * saying, every box is shown: those that were opened in their place, those that never were smaller inside theirs.
 */
import { useEffect } from 'react';
import { sayIn } from '@/lib/say';
import { Hit, Stage, type ViewProps } from '../ink';
import { LOSS, closed, prize, type State } from '../rules/boxes';
import s from '../Games.module.css';

/** A box's side, the gap between boxes, and the grid's corner. */
const B = 44,
  G = 6,
  X0 = 24,
  Y0 = 26;
const at = (j: number) => [X0 + (j % 5) * (B + G), Y0 + Math.floor(j / 5) * (B + G)] as const;
/** The right side's middle, and the two colours to say. */
const PX = 383;
const SAY = { y: 146, w: 78, h: 54, black: 300, white: 388 } as const;

/** A sum of points as it is written: a real minus sign, and a plus for a gain. */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export default function BoxesView({ st, ask, live, give, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang);
  const playing = !thumb && ask !== null;
  // the space bar is the game's while it is played, between rounds too: it never scrolls the page away from the grid
  useEffect(() => {
    if (!playing) return;
    const hold = (e: KeyboardEvent) => {
      if (e.key !== ' ' || (e.target as HTMLElement | null)?.closest?.('input, textarea, select, a, button'))
        return;
      e.preventDefault();
    };
    window.addEventListener('keydown', hold);
    return () => window.removeEventListener('keydown', hold);
  }, [playing]);
  const round = st.rounds[st.r]!,
    told = st.phase === 'shown' || st.phase === 'over',
    intro = st.phase === 'intro',
    shut = closed(st),
    last = told ? st.said[st.said.length - 1] : undefined,
    blacks = round.black.filter(Boolean).length;
  const kind = round.kind === 'free' ? t('Free', 'Ücretsiz') : t('Costly', 'Ücretli');
  const can = live && st.phase === 'open';
  /** How a colour's button is drawn: as it is while there is a choice; after, the one said stays. */
  const shade = (black: boolean) => (can || thumb ? 1 : last ? (last.black === black ? 1 : 0.25) : 0.3);

  return (
    <Stage
      label={t(
        'A grid of twenty-five covered boxes, each black or white underneath',
        'Altında siyah ya da beyaz olan yirmi beş kapalı kutudan bir ızgara',
      )}
    >
      {/* the grid: grey while covered, its colour once opened; after saying, the never-opened shown smaller */}
      {round.black.map((black, j) => {
        const [x, y] = at(j);
        if (st.open.includes(j))
          return <rect key={j} x={x} y={y} width={B} height={B} rx={5} className={black ? s.ink : s.paper} />;
        if (told)
          return (
            <g key={j}>
              <rect x={x + 1} y={y + 1} width={B - 2} height={B - 2} rx={5} className={s.hair} />
              <rect
                x={x + 11}
                y={y + 11}
                width={B - 22}
                height={B - 22}
                rx={3}
                className={black ? s.ink : s.paper}
              />
            </g>
          );
        return <rect key={j} x={x} y={y} width={B} height={B} rx={5} className={s.gray} />;
      })}
      {intro ? (
        <g>
          <rect x={X0 + 32} y={Y0 + 84} width={5 * B + 4 * G - 64} height={76} rx={6} className={s.paper} />
          <text
            x={X0 + (5 * B + 4 * G) / 2}
            y={Y0 + 122}
            fontSize={32}
            textAnchor="middle"
            dominantBaseline="central"
            className={s.num}
          >
            {kind}
          </text>
        </g>
      ) : null}

      {/* the round: its kind and what being right pays now; after saying, how it went and how many of each there were */}
      <text x={PX} y={34} fontSize={20} textAnchor="middle" dominantBaseline="central" className={s.num}>
        {last ? (last.right ? t('Right', 'Doğru') : t('Wrong', 'Yanlış')) : kind}
      </text>
      <text x={PX} y={76} fontSize={40} textAnchor="middle" dominantBaseline="central" className={s.num}>
        {last ? signed(last.won) : `+${prize(st)}`}
      </text>
      {last ? (
        <g>
          <rect x={PX - 47} y={104} width={14} height={14} rx={2} className={s.ink} />
          <text x={PX - 27} y={111} fontSize={16} dominantBaseline="central" className={s.num}>
            {blacks}
          </text>
          <rect x={PX + 11} y={104} width={14} height={14} rx={2} className={s.paper} />
          <text x={PX + 31} y={111} fontSize={16} dominantBaseline="central" className={s.num}>
            {round.black.length - blacks}
          </text>
        </g>
      ) : (
        <text x={PX} y={111} fontSize={16} textAnchor="middle" dominantBaseline="central" className={s.small}>
          {t(`wrong ${signed(-LOSS)}`, `yanlışsa ${signed(-LOSS)}`)}
        </text>
      )}

      {/* the two colours to say */}
      <g opacity={shade(true)}>
        <rect x={SAY.black} y={SAY.y} width={SAY.w} height={SAY.h} rx={6} className={s.ink} />
        <text
          x={SAY.black + SAY.w / 2}
          y={SAY.y + SAY.h / 2}
          fontSize={17}
          textAnchor="middle"
          dominantBaseline="central"
          className={s.white}
        >
          {t('Black', 'Siyah')}
        </text>
      </g>
      <g opacity={shade(false)}>
        <rect x={SAY.white} y={SAY.y} width={SAY.w} height={SAY.h} rx={6} className={s.paper} />
        <text
          x={SAY.white + SAY.w / 2}
          y={SAY.y + SAY.h / 2}
          fontSize={17}
          textAnchor="middle"
          dominantBaseline="central"
          className={s.num}
        >
          {t('White', 'Beyaz')}
        </text>
      </g>

      {/* the points so far */}
      <text x={PX} y={236} fontSize={15} textAnchor="middle" dominantBaseline="central" className={s.small}>
        {t('points', 'puan')}
      </text>
      <text x={PX} y={264} fontSize={28} textAnchor="middle" dominantBaseline="central" className={s.num}>
        {signed(st.points).replace('+', '')}
      </text>

      {thumb ? null : (
        // a target pressed with a key is answered by the target alone: the space bar is also the page's key for the
        // first covered box, and must not open one too when it presses a colour
        <g
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
          }}
        >
          {shut.map((j, k) => {
            const [x, y] = at(j);
            return (
              <Hit
                key={j}
                x={x}
                y={y}
                w={B}
                h={B}
                r={5}
                label={t(`Open box ${j + 1}`, `${j + 1}. kutuyu aç`)}
                on={can ? () => give(2 + k, st) : undefined}
              />
            );
          })}
          <Hit
            x={SAY.black}
            y={SAY.y}
            w={SAY.w}
            h={SAY.h}
            r={6}
            label={t('Say black', 'Siyah de')}
            on={can ? () => give(0) : undefined}
          />
          <Hit
            x={SAY.white}
            y={SAY.y}
            w={SAY.w}
            h={SAY.h}
            r={6}
            label={t('Say white', 'Beyaz de')}
            on={can ? () => give(1) : undefined}
          />
        </g>
      )}
    </Stage>
  );
}
