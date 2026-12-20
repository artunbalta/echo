'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { sayIn, type Lang } from '@/lib/say';
import { ASKS } from './asks';
import { Envelope, PROFILE } from '../ink/Head';
import type { Locked, guesser } from './guesser';
import s from './Landing.module.css';

const Arrow = () => (
  <svg data-arrow="" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M2 12h19M13 4l8 8-8 8" stroke="currentColor" strokeWidth="1.7" />
  </svg>
);
type Move = 'yes' | 'no' | null;
/** Two heads. The one on the left is Forenod, and it always moves first. */
export function Faces({
  them,
  you,
  beat,
  className,
}: {
  them: Move;
  you: Move;
  beat: number;
  className?: string;
}) {
  const mark = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = mark.current;
    if (!el || !matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    let frame = 0;
    const look = ({ clientX, clientY }: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect();
        if (!box.width) return;
        el.querySelectorAll<SVGCircleElement>('[data-eye]').forEach((eye) => {
          const dx = ((clientX - box.left) / box.width) * 400 - eye.cx.baseVal.value,
            dy = ((clientY - box.top) / box.height) * 400 - eye.cy.baseVal.value;
          const k = 8 / Math.max(50, Math.hypot(dx, dy));
          eye.setAttribute('transform', `translate(${dx * k},${dy * k})`);
        });
      });
    };
    const rest = () => {
      cancelAnimationFrame(frame);
      el.querySelectorAll('[data-eye]').forEach((eye) => eye.removeAttribute('transform'));
    };
    window.addEventListener('pointermove', look);
    document.addEventListener('pointerleave', rest);
    return () => {
      rest();
      window.removeEventListener('pointermove', look);
      document.removeEventListener('pointerleave', rest);
    };
  }, []);
  const eye = (x: number) => (
    <>
      <circle cx={x} cy="158" r="23" fill="white" />
      <circle cx={x + (x < 200 ? 2 : -2)} cy="158" r="11.5" data-eye="" />
    </>
  );
  return (
    <svg className={className ?? s.faces} ref={mark} viewBox="0 0 400 400" aria-hidden="true">
      <g key={`a${beat}`} className={s.head} data-side="them" data-do={them ?? undefined}>
        <path d={PROFILE} transform="scale(.92 1)" />
        {eye(117)}
      </g>
      <g key={`b${beat}`} className={s.head} data-side="you" data-do={you ?? undefined}>
        <path d={PROFILE} transform="translate(400 0) scale(-.92 1)" />
        {eye(283)}
      </g>
    </svg>
  );
}

/** Somebody's agent asks, and the guess is locked before the visitor presses anything. */
export default function Hero({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const [i, setI] = useState(0);
  const [locked, setLocked] = useState<Locked | null>(null);
  const [said, setSaid] = useState<boolean | null>(null);
  const [hits, setHits] = useState<boolean[]>([]);
  const [beat, setBeat] = useState(0);
  const [faces, setFaces] = useState<{ them: Move; you: Move }>({ them: 'yes', you: 'yes' });
  const mind = useRef<ReturnType<typeof guesser> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const done = i >= ASKS.length;
  const a = ASKS[Math.min(i, ASKS.length - 1)]!;
  const box = useRef<HTMLDivElement>(null);
  const lock = useCallback(async (n: number) => {
    if (!mind.current) mind.current = (await import('./guesser')).guesser();
    const q = ASKS[n];
    if (q) setLocked(mind.current.lock(q));
  }, []);
  useEffect(() => {
    const idle = setTimeout(() => void lock(0), 120);
    return () => {
      clearTimeout(idle);
      clearTimeout(timer.current);
    };
  }, [lock]);
  const answer = (yes: boolean) => {
    if (said !== null || !locked) return;
    const hit = locked.yes === yes;
    setSaid(yes);
    setHits((h) => [...h, hit]);
    setFaces({ them: locked.yes ? 'yes' : 'no', you: yes ? 'yes' : 'no' });
    setBeat((b) => b + 1);
    mind.current!.learn(locked, yes);
    const had = box.current?.contains(document.activeElement);
    timer.current = setTimeout(
      () => {
        setLocked(null);
        setSaid(null);
        setI(i + 1);
        void lock(i + 1);
        if (had)
          requestAnimationFrame(() =>
            box.current?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }),
          );
      },
      i === ASKS.length - 1 ? 2100 : 1750,
    );
  };
  const right = hits.filter(Boolean).length;
  const last = hits.at(-1);
  return (
    <div className={s.duo} ref={box}>
      <Faces them={faces.them} you={faces.you} beat={beat} />
      <div className={s.askee}>
        <div className={s.who}>
          <span>{done ? 'Forenod' : 'Claude Code'}</span>
          <span className="num">{done ? '' : `${i + 1} / ${ASKS.length}`}</span>
        </div>
        <h2 className={s.question} key={`q${i}`}>
          {done
            ? t(
                `I called ${right} of your ${ASKS.length}.`,
                `${ASKS.length} cevabının ${right} tanesini bildim.`,
              )
            : a.q[lang]}
        </h2>
        <code className={s.command} key={`c${i}`}>
          {done
            ? t(
                'From five taps. Play, and I learn how you decide.',
                'Beş dokunuştan. Oyna, nasıl karar verdiğini öğreneyim.',
              )
            : a.kind === 'code'
              ? a.code
              : t('to: a customer', 'kime: bir müşteri')}
        </code>
      </div>
      <div className={s.pair} data-demo={done ? 'done' : a.id}>
        {done ? (
          <Link data-all="" href={OPEN_VILLAGE_PATH} prefetch={false}>
            {t('Enter the world', 'Dünyaya gir')} <Arrow />
          </Link>
        ) : (
          <>
            <button
              type="button"
              onClick={() => answer(true)}
              disabled={said !== null}
              data-chosen={said === true}
            >
              {t('Yes', 'Evet')}
            </button>
            <button
              type="button"
              onClick={() => answer(false)}
              disabled={said !== null}
              data-chosen={said === false}
            >
              {t('No', 'Hayır')}
            </button>
          </>
        )}
      </div>
      <p className={s.sealed} aria-live="polite" data-fresh={said !== null || undefined} key={`s${i}${said}`}>
        {done ? (
          t('Nothing from this page was kept.', 'Bu sayfadan hiçbir şey saklanmadı.')
        ) : said !== null && locked ? (
          <>
            <Envelope open />
            <span>
              {last
                ? locked.yes
                  ? t('I guessed yes, too.', 'Ben de evet demiştim.')
                  : t('I guessed no, too.', 'Ben de hayır demiştim.')
                : locked.yes
                  ? t('I guessed yes. Wrong.', 'Evet diyeceksin sanmıştım. Yanıldım.')
                  : t('I guessed no. Wrong.', 'Hayır diyeceksin sanmıştım. Yanıldım.')}
            </span>
          </>
        ) : locked ? (
          <>
            <Envelope />
            <span>
              {t('My guess is sealed.', 'Tahminim mühürlendi.')} <code>{locked.short}</code>
            </span>
          </>
        ) : (
          <span>&nbsp;</span>
        )}
      </p>
    </div>
  );
}
