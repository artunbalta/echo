'use client';

/**
 * One game, played (C134, C138). Its rules are `rules/<id>.ts`, its picture `views/<id>.tsx`, and what it teaches goes
 * where the village's acts go (`learning.ts`): when one of the village's questions begins, the network's guess is
 * sealed; when the choice has been made (one answer, or the last of several, as a balloon is pumped and then banked) it
 * is opened beside what was done, in one line. Never before: a guess seen first would change the answer (C95).
 *
 * At the end, what was done: the game's own facts, read off how it was played, never a trait.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { chances, gameMoment, kindNo, verbIndex, type GameMoment } from '@echo/brain';
import { commit, short } from '@forenod/record';
import { t as word } from '@/lib/i18n';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { seat } from '@/lib/ten/seat';
import { sayIn, type Lang } from '@/lib/say';
import type { Weighed } from '@/lib/brain/games';
import { answerOf, type Ask, type GameId, type Moment } from './core';
import { GAMES } from './list';
import { VIEWS } from './views';
import { useLearning } from './learning';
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
  /** The step the choice began at. */
  step: number;
  hash: string;
  guess: string;
}

/** The choice the network would make at a moment: one of its verbs, or '' for nothing begun where that is a choice. */
export function guessOf(w: Weighed, at: GameMoment, m: Moment): string {
  const within = m.within ?? 0,
    p = chances(w.rate, w.total, within),
    by = new Map<string, number>();
  if (within) by.set('', p[0]!);
  w.acts.forEach((act, k) => {
    const v = m.verbs[at.acts.indexOf(act)];
    if (v !== undefined) by.set(v, p[(within ? 1 : 0) + k]!);
  });
  const offered = within ? ['', ...m.verbs] : [...m.verbs];
  return offered.reduce((best, v) => ((by.get(v) ?? 0) > (by.get(best) ?? 0) ? v : best), offered[0]!);
}

/** Points as they are: quarters as the orchard's basket writes them (71¼), other parts to one decimal, which
 * Turkish writes with a comma. */
const QUARTERS = ['', '¼', '½', '¾'] as const;
const pointsIn = (x: number, tr: number) => {
  const sign = x < 0 ? '-' : '',
    a = Math.abs(x);
  if (Number.isInteger(a * 4)) {
    const whole = Math.floor(a),
      q = Math.round((a - whole) * 4);
    return sign + (q ? `${whole || ''}${QUARTERS[q]}` : String(whole));
  }
  const s = x.toFixed(1);
  return tr ? s.replace('.', ',') : s;
};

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
    View = VIEWS[id],
    t = sayIn(lang),
    tr = lang === 'tr' ? 1 : 0,
    learning = useLearning();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [st, setSt] = useState<any>(null);
  const [step, setStep] = useState(0);
  const [seal, setSeal] = useState<Seal | null>(null);
  const [said, setSaid] = useState('');
  const [count, setCount] = useState({ sealed: 0, called: 0 });
  const [hour, setHour] = useState<number | null>(null);
  const askedAt = useRef(0);
  /** The choice now being made: the step it began at, and which of the game's moments it asks. */
  const open = useRef<{ step: number; m: number } | null>(null);

  // the hour of the day, as the village's ticks carry it: it is the only thing of when in a game's moment
  const moments: GameMoment[] = useMemo(
    () => (hour === null ? [] : g.moments.map((m) => gameMoment(m.kind, m.verbs, hour))),
    [g, hour],
  );
  const ask: Ask | null = st === null ? null : g.ask(st);
  const over = st !== null && ask === null;
  // what an answer reads off: a key's listener is made once, and a clock a step before, so never their own render's
  const now = useRef({ st, ask, step, seal, learning, moments });
  now.current = { st, ask, step, seal, learning, moments };

  const begin = (seed: number) => {
    setSt(g.start(seed));
    setStep(0);
    setSeal(null);
    setSaid('');
    setCount({ sealed: 0, called: 0 });
    open.current = null;
  };
  useEffect(() => {
    setHour(new Date().getHours());
    begin(given ?? random());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const give = (i: number, at: number) => {
    const { st, ask, step, seal, learning, moments } = now.current;
    if (!st || !ask || at !== step) return;
    if (ask.answers.length ? !ask.answers[i] : i !== (ask.timeout ?? -1)) return;
    const x = ask.answers[i];
    if (ask.asks) open.current = { step, m: ask.moment ?? 0 };
    const next = g.answer(st, i, performance.now() - askedAt.current);
    const verb = g.decided ? g.decided(st, next, i) : ask.asks ? (x?.verb ?? null) : undefined;
    const choice = open.current;
    if (verb !== undefined && choice) {
      open.current = null;
      const m = g.moments[choice.m],
        at = moments[choice.m];
      // nothing begun is a choice only where the moment gives a time to begin in
      const v = verb === '' && !m?.within ? null : verb;
      if (m && at && v !== null) {
        const thing = kindNo(m.kind);
        if (learning.on) void learning.chose(at.text, thing, v ? verbIndex(thing, v) : -1, m.within ?? 0);
        if (seal?.step === choice.step) {
          const hit = v === seal.guess,
            name = (w: string) => (m.said[w] ?? ['', ''])[tr];
          setCount((c) => ({ sealed: c.sealed + 1, called: c.called + (hit ? 1 : 0) }));
          setSaid(
            g.quiet
              ? hit
                ? t('It called it.', 'Bildi.')
                : t('It missed.', 'Bilemedi.')
              : `${t('Guessed', 'Tahmin')}: ${name(seal.guess)} · ${t('You', 'Sen')}: ${name(v)}`,
          );
        }
      }
    }
    setSt(next);
    setStep(step + 1);
    // a key or a held pump that comes before the page has drawn this answer goes to what comes next, not to this
    // again; a button belongs to the question it was drawn for, so a click on one already answered is let go
    now.current = { ...now.current, st: next, ask: g.ask(next), step: step + 1 };
    askedAt.current = performance.now();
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
    if (!ask?.asks || !learning.on) return;
    const k = ask.moment ?? 0,
      m = g.moments[k],
      at = moments[k];
    if (!m || !at) return;
    let gone = false;
    void learning.weigh(at.text).then((w) => {
      if (gone || !w || now.current.step !== step) return;
      const guess = guessOf(w, at, m);
      setSeal({ step, guess, hash: commit({ game: id, step, guess }, hex(16)) });
    });
    return () => void (gone = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, st === null, learning.on, moments]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const { ask, step } = now.current;
      // a tap target in the picture that has the focus answers Enter and Space itself, and says so
      if (!ask || e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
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

  const live = !!ask?.answers.length;
  const buttons =
    ask && !ask.board ? ask.answers.map((x, i) => [x, i] as const).filter(([x]) => !x.hide) : [];
  const pts = st === null ? null : g.points(st);
  const [done, of] = st === null ? [0, 1] : g.progress(st);
  const name = g.name[tr];
  const home = back ?? OPEN_VILLAGE_PATH;
  const all = `/games${back ? `?back=${encodeURIComponent(back)}` : ''}`;
  const facts = over ? g.saw(st) : [];

  return (
    <div className={s.play} data-game={id} data-over={over ? '' : undefined}>
      <div className={s.head}>
        <h1>{name}</h1>
        <a href={all}>{t('All games', 'Bütün oyunlar')}</a>
      </div>
      <div className={s.board}>
        <div className={s.frame}>
          {st !== null ? (
            <View
              st={st}
              ask={ask}
              live={live}
              give={(i: number, on?: unknown) =>
                on === undefined || on === now.current.st ? give(i, now.current.step) : undefined
              }
              lang={lang}
            />
          ) : (
            <svg viewBox="0 0 480 300" className={s.stage} aria-hidden="true" />
          )}
          {pts !== null && st !== null && !g.scoreDrawn ? (
            <span className={s.score}>{pointsIn(pts, tr)}</span>
          ) : null}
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
          <div className={s.end} data-end="">
            {pts !== null ? (
              <span className={s.big}>
                {pointsIn(pts, tr)} <span className={s.quiet}>{t('points', 'puan')}</span>
              </span>
            ) : null}
            {facts.length ? (
              <ul className={s.facts} data-facts="">
                {facts.map((f, k) => (
                  <li key={k}>{f[tr]}</li>
                ))}
              </ul>
            ) : null}
            {count.sealed ? (
              <p>
                {t(
                  `Your echo called ${count.called} of ${count.sealed}.`,
                  `Yankın ${count.sealed} tahminin ${count.called} tanesini tuttu.`,
                )}
              </p>
            ) : null}
            <p className={s.looks}>
              {g.looks[tr]} <span className={s.quiet}>{g.from[tr]}</span>
            </p>
            <nav>
              <a className="btn" href={home}>
                {back ? t('Back to the world', 'Dünyaya dön') : t('Walk into the village', 'Köye gir')}{' '}
                <Arrow />
              </a>
              <button type="button" className="btn plain" data-again onClick={() => begin(random())}>
                {t('Again', 'Bir daha')}
              </button>
              <a className="link" href={all}>
                {t('Another game', 'Başka bir oyun')}
              </a>
            </nav>
          </div>
        ) : (
          <>
            <p className={s.from}>{g.from[tr]}</p>
            <p className={s.lead}>{g.line[tr]}</p>
            {g.keys ? <p className={s.looks}>{g.keys[tr]}</p> : null}
            {buttons.length ? (
              <div className={s.answers} data-n={buttons.length}>
                {buttons.map(([x, i], k) => (
                  <button
                    key={`${i}-${x.say[0]}`}
                    type="button"
                    data-answer=""
                    className={s.answer}
                    disabled={!live}
                    onClick={() => give(i, step)}
                  >
                    {x.say[tr]}
                    <kbd>{x.key ? keyName(x.key) : k + 1}</kbd>
                  </button>
                ))}
              </div>
            ) : null}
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

/** A key as it is written on it. */
function keyName(key: string): string {
  return key === ' '
    ? 'Space'
    : key === 'ArrowLeft'
      ? '←'
      : key === 'ArrowRight'
        ? '→'
        : key === 'ArrowUp'
          ? '↑'
          : key === 'ArrowDown'
            ? '↓'
            : key;
}
