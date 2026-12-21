'use client';

/**
 * Stop!, drawn (C138): water across the bottom, a small cross to look at while waiting. The fish leaps out on the left
 * or the right, all at once (a leap that took time would add it to every tap's). The bell, when it rings, is a bell at
 * the top and a ring round the whole picture, so that it is seen wherever the eye is. Each half of the picture is the
 * tap for its side. After a turn, for a moment: a tick, "too slow", "wrong side" or "the bell rang". The score sits at
 * the top left, out of the ring's way.
 */
import { sayIn } from '@/lib/say';
import { Hit, Num, Stage, type ViewProps } from '../ink';
import { outcome, type State } from '../rules/stop';
import s from '../Games.module.css';

/** The water line, where each side's fish leaps, and where the eye rests between. */
const WATER = 204;
const FX = [110, 370] as const;
const FY = 132;
const MID = [240, 132] as const;

/** A fish leaping, nose up and outward, on side `side`. */
function Leap({ side }: { side: 0 | 1 }) {
  const x = FX[side];
  return (
    <g>
      <g transform={`translate(${x} ${FY}) scale(${side ? 1 : -1} 1) rotate(-32)`}>
        <path
          d="M38 0 C27 -15 -8 -19 -27 -4 L-42 -17 L-37 0 L-42 17 L-27 4 C-8 19 27 15 38 0 Z"
          className={s.ink}
        />
        <circle cx={25} cy={-4} r={3} className={s.white} />
      </g>
      {/* where it left the water */}
      <ellipse cx={x - (side ? 22 : -22)} cy={WATER} rx={26} ry={5} className={s.thin} />
      <circle cx={x - (side ? 40 : -40)} cy={WATER - 16} r={3} className={s.ink} />
      <circle cx={x - (side ? 26 : -26)} cy={WATER - 24} r={2.5} className={s.ink} />
      <circle cx={x - (side ? 8 : -8)} cy={WATER - 15} r={2.5} className={s.ink} />
    </g>
  );
}

/** The bell, ringing, at the top; and the ring round the picture (not on the sheet of all games, whose card is one). */
function Bell({ ring }: { ring: boolean }) {
  return (
    <g>
      {ring ? (
        <g>
          <rect x={6} y={6} width={468} height={288} rx={10} className={s.line} />
          <rect x={13} y={13} width={454} height={274} rx={6} className={s.thin} />
        </g>
      ) : null}
      <g transform="translate(240 66)">
        <circle cx={0} cy={-30} r={4.5} className={s.ink} />
        <path d="M-25 18 C-25 -6 -17 -26 0 -26 C17 -26 25 -6 25 18 Z" className={s.ink} />
        <line x1={-31} y1={19} x2={31} y2={19} className={s.line} />
        <circle cx={0} cy={27} r={5.5} className={s.ink} />
        <path
          d="M-38 -14 Q-47 0 -38 14 M38 -14 Q47 0 38 14 M-48 -20 Q-59 0 -48 20 M48 -20 Q59 0 48 20"
          className={s.line}
        />
      </g>
    </g>
  );
}

export default function StopView({ st, live, give, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang);
  const turn = st.turns[st.t] ?? st.turns[st.turns.length - 1]!,
    last = st.done[st.done.length - 1],
    shown = st.phase === 'shown' && last ? last : null,
    // the bell is drawn from the moment it rings to the end of the turn's moment
    bell = st.phase === 'bell' || (shown !== null && shown.bell),
    fish = st.phase === 'fish' || st.phase === 'bell' || shown !== null,
    tapping = live && (st.phase === 'fish' || st.phase === 'bell');
  const said = shown ? outcome(shown) : null;
  const points = st.done.filter((d) => outcome(d) === 'right').length;
  return (
    <Stage
      label={t(
        'Water; a fish leaps on the left or the right, and sometimes a bell rings',
        'Su; bir balık solda ya da sağda sıçrıyor, bazen bir zil çalıyor',
      )}
    >
      {/* the water */}
      <path
        d={`M0 ${WATER} ${Array.from({ length: 16 }, (_, k) => `Q${k * 30 + 15} ${WATER - 6} ${k * 30 + 30} ${WATER}`).join(' ')}`}
        className={s.line}
      />
      <path
        d={`M40 ${WATER + 30} H150 M300 ${WATER + 30} H430 M110 ${WATER + 60} H250 M330 ${WATER + 60} H400`}
        className={s.hair}
      />
      {st.phase === 'fix' && st.t < st.turns.length && !thumb ? (
        <path
          d={`M${MID[0] - 8} ${MID[1]} H${MID[0] + 8} M${MID[0]} ${MID[1] - 8} V${MID[1] + 8}`}
          className={s.thin}
        />
      ) : null}
      {fish ? <Leap side={turn.side} /> : null}
      {bell ? <Bell ring={!thumb} /> : null}
      {said === 'right' ? (
        <path d={`M${MID[0] - 16} ${MID[1]} l11 11 l22 -24`} className={s.line} />
      ) : said ? (
        <Num x={MID[0]} y={MID[1]} size={20}>
          {said === 'slow'
            ? t('too slow', 'geç kaldın')
            : said === 'side'
              ? t('wrong side', 'yanlış taraf')
              : t('the bell rang', 'zil çaldı')}
        </Num>
      ) : null}
      {thumb ? null : (
        <Num x={26} y={32} size={16} anchor="start">
          {points}
        </Num>
      )}
      {thumb ? null : (
        <g>
          <Hit
            x={0}
            y={0}
            w={240}
            h={300}
            label={t('Left', 'Sol')}
            on={tapping ? () => give(0) : undefined}
          />
          <Hit
            x={240}
            y={0}
            w={240}
            h={300}
            label={t('Right', 'Sağ')}
            on={tapping ? () => give(1) : undefined}
          />
        </g>
      )}
    </Stage>
  );
}
