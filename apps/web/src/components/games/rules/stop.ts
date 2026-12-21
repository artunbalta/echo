/**
 * Stop! (C138): the stop-signal task (Logan & Cowan, 1984), run as the consensus guide says it should be (Verbruggen et
 * al., 2019). A fish jumps on the left or the right: tap that side, as fast as you can, within a second. On a quarter of
 * the turns a bell rings a moment after the fish: then do not tap.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Speed and stopping pull against each other, and the game sees to it that they
 * always do: the bell's delay follows the hand, 50 ms later after a stop held and 50 ms sooner after one missed, so
 * whoever stops well gets a bell that comes later and later, until about half are held. Waiting for the bell does not
 * help: the second runs out, and a fish not tapped is a fish missed. Forty-eight turns, twelve bells, rolled from the
 * seed: never two bells running, none in the first three turns, each side as often.
 *
 * A turn: a pause of half a second or a little more (rolled), the fish, and on a bell turn the bell, for what is left
 * of the second. A tap that comes after the bell's time, before the bell was drawn, is a tap after the bell: the clock
 * would have rung it first.
 *
 * THE VILLAGE'S QUESTION is the well's queue: wait, or cut in. It is asked on the bell turns only, and only when the
 * bell is drawn: a guess sealed at the start of a turn would say which turns have a bell. Held back is waiting, a tap
 * is cutting in. Only whether the guess was right is said, never what it was: the answer is the game.
 *
 * WHAT IT SAYS AT THE END is the bells held, the usual time to tap, and the task's own measure, how long it takes to
 * stop once the bell rings (the stop-signal reaction time), by the guide's integration method: the go times in order,
 * a miss as the slowest, the one as far along as the share of bells tapped, less the bell's mean delay. Only where
 * between 15% and 85% of the bells were tapped; otherwise it says why not.
 */
import { clamp, dice, int, mean, say1, shuffle, tr1, wait, type Answer, type Rules, type Two } from '../core';

export const TURNS = 48;
export const BELLS = 12;
/** Go turns before the first bell can come. */
export const CALM = 3;
/** The time a tap has, from the fish. */
export const WINDOW = 1000;
/**
 * Below this, a time to stop is not a person's: twelve bells are few, and a hand that waits for the bell makes the
 * method's number small. It is not said.
 */
export const LEAST_SSRT = 50;
/** The bell's delay after the fish: where it starts, its step, its least and most. */
export const DELAY = { start: 250, step: 50, min: 50, max: 900 } as const;

export type Side = 0 | 1;
export interface Turn {
  side: Side;
  bell: boolean;
  /** The pause before the fish, ms. */
  fix: number;
}
export interface Done {
  side: Side;
  bell: boolean;
  /** The bell's delay, on a bell turn. */
  delay: number | null;
  /** The side tapped, or null for none; and ms from the fish to the tap. */
  tap: Side | null;
  rt: number | null;
}
export interface State {
  turns: readonly Turn[];
  t: number;
  /** The pause, the fish, the bell (on a bell turn), and a moment on how the turn went. */
  phase: 'fix' | 'fish' | 'bell' | 'shown';
  /** The bell's delay now. */
  delay: number;
  /** A tap that came at or after the bell's time, still on the fish: it is the bell's, and the bell rings at once. */
  late: { tap: Side; rt: number } | null;
  done: Done[];
}

/** How a turn went: a tap on the right side in time, or a bell held; too slow; the wrong side; a tap past the bell. */
export function outcome(d: Done): 'right' | 'slow' | 'side' | 'rang' {
  if (d.bell) return d.tap === null ? 'right' : 'rang';
  return d.tap === null ? 'slow' : d.tap === d.side ? 'right' : 'side';
}

/**
 * The stop-signal reaction time by the integration method, go misses counted as the slowest (Verbruggen et al., 2019):
 * the go times in order, the one as far along as the share of bells tapped, less the bell's mean delay. `p` is that
 * share; `ms` is null where there is no go time or no bell.
 */
export function ssrt(done: readonly Done[]): { p: number; ms: number | null } {
  const bells = done.filter((d) => d.bell),
    goes = done.filter((d) => !d.bell);
  const p = bells.length ? bells.filter((d) => d.tap !== null).length / bells.length : NaN;
  const rts = goes.filter((d) => d.rt !== null).map((d) => d.rt!);
  if (!rts.length || !bells.length) return { p, ms: null };
  const slowest = Math.max(...rts),
    all = goes.map((d) => d.rt ?? slowest).sort((a, b) => a - b);
  const n = clamp(Math.ceil(p * all.length), 1, all.length);
  return { p, ms: all[n - 1]! - mean(bells.map((d) => d.delay!)) };
}

const SIDES: readonly Answer[] = [
  { say: ['Left', 'Sol'], key: 'ArrowLeft' },
  { say: ['Right', 'Sağ'], key: 'ArrowRight' },
  // the second, run out
  { say: ['', ''], hide: true },
];

/** The turn ends: what was done, and the bell's next delay. */
function end(s: State, tap: Side | null, rt: number | null): State {
  const turn = s.turns[s.t]!;
  const delay = turn.bell
    ? clamp(s.delay + (tap === null ? DELAY.step : -DELAY.step), DELAY.min, DELAY.max)
    : s.delay;
  return {
    ...s,
    phase: 'shown',
    delay,
    late: null,
    done: [...s.done, { side: turn.side, bell: turn.bell, delay: turn.bell ? s.delay : null, tap, rt }],
  };
}

const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<State> = {
  id: 'stop',
  family: 'mind',
  name: ['Stop!', 'Dur!'],
  line: [
    'Tap the side the fish jumps on. If the bell rings, do not.',
    'Balığın sıçradığı tarafa dokun. Zil çalarsa dokunma.',
  ],
  from: ['Stop-signal task · Logan & Cowan, 1984', 'Dur-sinyali görevi · Logan ve Cowan, 1984'],
  looks: [
    'How fast somebody can stop an action already begun: this is the standard measure of it (Verbruggen et al., 2019).',
    'Başlamış bir hareketi ne kadar hızlı durdurabildiğin: bunun standart ölçüsü budur (Verbruggen ve ark., 2019).',
  ],
  keys: [
    'Tap that half of the picture, or press ← or →, as fast as you can.',
    'Resmin o yarısına dokun ya da ← veya → tuşuna bas; olabildiğince hızlı.',
  ],
  scoreDrawn: true,
  moments: [
    {
      kind: 'well-queue',
      verbs: ['wait', 'cut'],
      said: { wait: ['held back', 'durdu'], cut: ['tapped', 'dokundu'] },
    },
  ],
  quiet: true,
  start: (seed) => {
    const r = dice(seed);
    // twelve bells among the turns after the first three, never two running: twelve of 34 places, spread by one each
    const spots = shuffle(
      r,
      Array.from({ length: TURNS - CALM - (BELLS - 1) }, (_, k) => k),
    )
      .slice(0, BELLS)
      .sort((a, b) => a - b)
      .map((x, k) => CALM + x + k);
    const half = (n: number): Side[] => shuffle(r, [...Array(n / 2).fill(0), ...Array(n / 2).fill(1)]);
    const bellSides = half(BELLS),
      goSides = half(TURNS - BELLS);
    const turns: Turn[] = Array.from({ length: TURNS }, (_, t) => {
      const bell = spots.includes(t);
      return { side: (bell ? bellSides : goSides).shift()!, bell, fix: int(r, 500, 900) };
    });
    return { turns, t: 0, phase: 'fix', delay: DELAY.start, late: null, done: [] };
  },
  ask: (s) => {
    if (s.t >= TURNS) return null;
    const turn = s.turns[s.t]!;
    switch (s.phase) {
      case 'fix':
        return wait(turn.fix);
      // the same on every turn until the bell: its clock runs to the bell's time, or to the end of the second
      case 'fish':
        return { answers: SIDES, board: true, ms: turn.bell ? s.delay : WINDOW, timeout: 2 };
      // the bell: the well's queue is asked now, and the rest of the second is the answer's
      case 'bell':
        return {
          answers: SIDES,
          board: true,
          ms: s.late ? 0 : WINDOW - s.delay,
          timeout: 2,
          asks: true,
        };
      case 'shown':
        return wait(outcome(s.done[s.done.length - 1]!) === 'right' ? 550 : 900);
    }
  },
  answer: (s, i, ms = 0) => {
    const turn = s.turns[s.t]!,
      tap: Side | null = i === 0 || i === 1 ? i : null;
    switch (s.phase) {
      case 'fix':
        return { ...s, phase: 'fish' };
      case 'fish':
        // the second run out: too slow, or, on a bell turn, the bell
        if (tap === null) return turn.bell ? { ...s, phase: 'bell' } : end(s, null, null);
        // a tap at or after the bell's time is a tap after the bell; one after the second, none (the clocks were first)
        if (turn.bell && ms >= s.delay) return { ...s, phase: 'bell', late: { tap, rt: ms } };
        return ms >= WINDOW ? end(s, null, null) : end(s, tap, ms);
      case 'bell':
        if (s.late) return end(s, s.late.tap, s.late.rt);
        return tap === null || s.delay + ms >= WINDOW ? end(s, null, null) : end(s, tap, s.delay + ms);
      case 'shown':
        return { ...s, t: s.t + 1, phase: 'fix' };
    }
  },
  decided: (before, after) => {
    if (before.phase !== 'bell' || after.phase !== 'shown') return undefined;
    return after.done[after.done.length - 1]!.tap === null ? 'wait' : 'cut';
  },
  points: (s) => s.done.filter((d) => outcome(d) === 'right').length,
  progress: (s) => [s.done.length, TURNS],
  saw: (s) => {
    const bells = s.done.filter((d) => d.bell),
      held = bells.filter((d) => d.tap === null).length,
      quick = s.done.filter((d) => !d.bell && d.tap === d.side).map((d) => d.rt!),
      out: Two[] = [];
    out.push(
      held
        ? t2(
            `You held back at ${held} of the ${bells.length} bells.`,
            `${bells.length} zilin ${held} tanesinde durdun.`,
          )
        : t2(
            `You held back at none of the ${bells.length} bells.`,
            `${bells.length} zilin hiçbirinde durmadın.`,
          ),
    );
    out.push(
      quick.length
        ? t2(
            `Your usual time to tap the right side was ${say1(mean(quick))} ms.`,
            `Doğru tarafa dokunman genelde ${tr1(mean(quick))} ms sürdü.`,
          )
        : t2('You never tapped the right side in time.', 'Hiçbir turda doğru tarafa zamanında dokunmadın.'),
    );
    if (!bells.length) return out;
    const { p, ms } = ssrt(s.done);
    out.push(
      p >= 0.85
        ? t2(
            'You tapped at almost every bell, so how long you take to stop cannot be worked out: it needs some bells held.',
            'Neredeyse her zilde dokundun; bu yüzden durmanın ne kadar sürdüğü hesaplanamıyor: bunun için bazı zillerde durmak gerekir.',
          )
        : p <= 0.15
          ? t2(
              'You held back at almost every bell, so how long you take to stop cannot be worked out: it needs some bells missed.',
              'Neredeyse her zilde durdun; bu yüzden durmanın ne kadar sürdüğü hesaplanamıyor: bunun için bazı zillerin kaçması gerekir.',
            )
          : ms === null || ms < LEAST_SSRT
            ? t2(
                'This time twelve bells were too few to tell how long you take to stop.',
                'Bu sefer on iki zil, durmanın ne kadar sürdüğünü anlamaya yetmedi.',
              )
            : t2(
                `Once the bell rang, you took about ${say1(ms)} ms to stop.`,
                `Zil çaldıktan sonra durman yaklaşık ${tr1(ms)} ms sürdü.`,
              ),
    );
    return out;
  },
  poster: () => ({
    turns: [{ side: 0, bell: true, fix: 600 }],
    t: 0,
    phase: 'bell',
    delay: 250,
    late: null,
    done: [],
  }),
};
