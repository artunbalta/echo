'use client';

/**
 * One game, played (C134). Its rules are `rules.ts`, its picture `draw.tsx`, and what it teaches goes where the village's
 * acts go (`learning.ts`): before each of its questions the network's guess is sealed, and after the answer it is opened
 * beside what was done, in one line. Never before: a guess seen first would change the answer (C95).
 */
import { useEffect, useRef, useState } from 'react';
import { chances, gameMoment, kindNo, verbIndex, type GameMoment } from '@echo/brain';
import { commit, short } from '@forenod/record';
import { t as word } from '@/lib/i18n';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { seat } from '@/lib/ten/seat';
import { sayIn, type Lang } from '@/lib/say';
import type { Weighed } from '@/lib/brain/games';
import { Stage } from './draw';
import { useLearning } from './learning';
import { GAMES, answerOf, type Ask, type GameId } from './rules';
import s from './Games.module.css';

const Arrow = () => (
  <svg data-arrow="" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M2 12h19M13 4l8 8-8 8" stroke="currentColor" strokeWidth="1.7" />
  </svg>
);
const random = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const hex = (n: number) =>
  [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

interface Seal {
  step: number;
  hash: string;
  guess: string;
}

/** The answer the network would give, among those this question offers ('' for nothing begun). */
export function guessOf(
  ask: Ask,
  w: Weighed,
  moment: GameMoment,
  verbs: readonly string[],
  within = 0,
): string {
  const p = chances(w.rate, w.total, within),
    by = new Map<string, number>();
  if (within) by.set('', p[0]!);
  w.acts.forEach((act, k) => {
    const v = verbs[moment.acts.indexOf(act)];
    if (v !== undefined) by.set(v, p[(within ? 1 : 0) + k]!);
  });
  const offered = [...new Set(ask.answers.map((x) => x.verb ?? ''))];
  return offered.reduce((best, v) => ((by.get(v) ?? 0) > (by.get(best) ?? 0) ? v : best), offered[0]!);
}

export default function Play({
  id,
  lang,
  back,
  seed: given,
}: {
  id: GameId;
  lang: Lang;
  back: string | null;
  seed?: number;
}) {
  const g = GAMES[id],
    t = sayIn(lang),
    learning = useLearning();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [st, setSt] = useState<any>(null);
  const [step, setStep] = useState(0);
  const [seal, setSeal] = useState<Seal | null>(null);
  const [said, setSaid] = useState('');
  const [count, setCount] = useState({ sealed: 0, called: 0 });
  const [moment, setMoment] = useState<GameMoment | null>(null);
  const askedAt = useRef(0);
  const shown = useRef<Ask | null>(null);

  const ask: Ask | null = st === null ? null : g.ask(st);
  const over = st !== null && ask === null;
  if (ask?.answers.length) shown.current = ask;
  // what an answer reads off: a key's listener is made once, and a clock a step before, so never their own render's
  const now = useRef({ st, ask, step, seal, learning, moment });
  now.current = { st, ask, step, seal, learning, moment };

  const begin = (seed: number) => {
    setSt(g.start(seed));
    setStep(0);
    setSeal(null);
    setSaid('');
    setCount({ sealed: 0, called: 0 });
    shown.current = null;
  };
  useEffect(() => {
    // the hour of the day, as the village's ticks carry it: it is the only thing of when in a game's moment
    setMoment(gameMoment(g.kind, g.verbs, new Date().getHours()));
    begin(given ?? random());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const give = (i: number, at: number) => {
    const { st, ask, step, seal, learning, moment } = now.current;
    if (!st || !ask || at !== step) return;
    if (ask.answers.length && !ask.answers[i]) return;
    const x = ask.answers[i];
    if (x && ask.asks) {
      if (learning.on && moment && (x.verb !== null || g.within)) {
        const thing = kindNo(g.kind);
        void learning.chose(moment.text, thing, x.verb ? verbIndex(thing, x.verb) : -1, g.within ?? 0);
      }
      if (seal?.step === step) {
        const did = x.verb ?? '',
          hit = did === seal.guess;
        const name = (v: string) => (g.said[v] ?? ['', ''])[lang === 'tr' ? 1 : 0];
        setCount((c) => ({ sealed: c.sealed + 1, called: c.called + (hit ? 1 : 0) }));
        setSaid(
          g.quiet
            ? hit
              ? t('It called it.', 'Bildi.')
              : t('It missed.', 'Bilemedi.')
            : `${t('Guessed', 'Tahmin')}: ${name(seal.guess)} · ${t('You', 'Sen')}: ${name(did)}`,
        );
      }
    }
    setSt(g.answer(st, i, performance.now() - askedAt.current));
    setStep(step + 1);
  };

  // a new question: its clock
  useEffect(() => {
    if (!ask) return;
    askedAt.current = performance.now();
    if (ask.ms === undefined) return;
    const clock = setTimeout(() => give(ask.timeout ?? -1, step), ask.ms);
    return () => clearTimeout(clock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, st === null]);
  // and the network's guess, sealed before it can be answered
  useEffect(() => {
    if (!ask?.asks || !learning.on || !moment) return;
    let gone = false;
    void learning.weigh(moment.text).then((w) => {
      if (gone || !w || now.current.step !== step) return;
      const guess = guessOf(ask, w, moment, g.verbs, g.within);
      setSeal({ step, guess, hash: commit({ game: id, step, guess }, hex(16)) });
    });
    return () => void (gone = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, st === null, learning.on, moment]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const { ask, step } = now.current;
      if (!ask || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        (e.target as HTMLElement | null)?.closest?.('input, textarea, select, a, button:not([data-answer])')
      )
        return;
      const i = answerOf(ask, e.key);
      if (i < 0) return;
      e.preventDefault();
      give(i, step);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = (ask?.answers.length ? ask : shown.current)?.answers ?? [];
  const live = !!ask?.answers.length;
  const buttons = list.map((x, i) => [x, i] as const).filter(([x]) => !x.hide);
  const pts = st === null ? null : g.points(st);
  const [done, of] = st === null ? [0, 1] : g.progress(st);
  const name = g.name[lang === 'tr' ? 1 : 0];
  const home = back ?? OPEN_VILLAGE_PATH;
  const all = `/games${back ? `?back=${encodeURIComponent(back)}` : ''}`;

  return (
    <div className={s.play}>
      <div className={s.head}>
        <h1>{name}</h1>
        <a href={all}>{t('All games', 'Bütün oyunlar')}</a>
      </div>
      <div className={s.board}>
        <div
          className={s.frame}
          onPointerDown={(e) => {
            // one thing to do, as in Stop! and the presses of Hard or easy: anywhere on the picture does it
            if (live && buttons.length === 1 && e.isPrimary) give(buttons[0]![1], now.current.step);
          }}
        >
          <Stage id={id} st={st ?? g.start(1)} ms={ask?.ms} label={name} />
          {pts !== null && st !== null ? <span className={s.score}>{pts}</span> : null}
          <span className={s.progress} style={{ width: `${(100 * done) / of}%` }} />
        </div>
        <div className={s.said} aria-live="polite">
          <em>{said}</em>
          {seal ? (
            <span className={s.seal} title={t('Sealed before you answered', 'Sen cevaplamadan mühürlendi')}>
              {t('sealed', 'mühür')} {short(seal.hash)}
            </span>
          ) : null}
        </div>
      </div>
      <div className={s.side}>
        {over ? (
          <div className={s.end}>
            {pts !== null ? (
              <span className={s.big}>
                {pts} <span className={s.quiet}>{t('points', 'puan')}</span>
              </span>
            ) : null}
            {count.sealed ? (
              <p>
                {t(
                  `It called ${count.called} of ${count.sealed}.`,
                  `${count.sealed} tahminin ${count.called} tanesi tuttu.`,
                )}
              </p>
            ) : null}
            <nav>
              <a className="btn" href={home}>
                {t('Back to the world', 'Dünyaya dön')} <Arrow />
              </a>
              <button type="button" className="btn plain" onClick={() => begin(random())}>
                {t('Again', 'Bir daha')}
              </button>
              <a className="link" href={all}>
                {t('Another game', 'Başka bir oyun')}
              </a>
            </nav>
          </div>
        ) : (
          <>
            <p className={s.from}>{g.from[lang === 'tr' ? 1 : 0]}</p>
            <p className={s.lead}>{g.line[lang === 'tr' ? 1 : 0]}</p>
            <div className={s.answers} data-n={buttons.length}>
              {buttons.map(([x, i], k) => (
                <button
                  key={`${i}-${x.say[0]}`}
                  type="button"
                  data-answer=""
                  className={s.answer}
                  disabled={!live}
                  onClick={() => give(i, now.current.step)}
                >
                  {x.say[lang === 'tr' ? 1 : 0]}
                  <kbd>{k + 1}</kbd>
                </button>
              ))}
            </div>
          </>
        )}
        {learning.said === 'unset' ? (
          <div className={s.consent} role="region" aria-label={word(lang, 'consent.title')}>
            <b>{word(lang, 'consent.title')}</b>
            <p>
              {word(lang, 'consent.body')} {word(lang, 'consent.never')}
              {/* what the village's older measuring sends after a yes; a game sends nothing, and at the table nothing goes (C127) */}
              {seat() ? null : ` ${word(lang, 'consent.server')}`}
            </p>
            <div>
              <button type="button" className="btn small" data-consent-yes onClick={learning.accept}>
                {word(lang, 'consent.yes')}
              </button>
              <button type="button" className="btn small plain" data-consent-no onClick={learning.decline}>
                {word(lang, 'consent.no')}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
