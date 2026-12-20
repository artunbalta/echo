'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { sayIn, type Lang } from '@/lib/say';
import { Language } from '../Language';
import type { Mark } from './types';
import s from './Game.module.css';

const PATHS = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  check: 'm4 12 5 5L20 6',
  close: 'm5 5 14 14M19 5 5 19',
  down: 'M12 3v18m-6-6 6 6 6-6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  sound: 'M3 9h4l5-5v16l-5-5H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
};
export const Icon = ({ name = 'arrow' }: { name?: keyof typeof PATHS }) => (
  <svg
    aria-hidden="true"
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={PATHS[name]} />
  </svg>
);

/** A sheet of paper over the page. */
export function Sheet({
  title,
  close,
  lang,
  children,
}: {
  title: string;
  close: () => void;
  lang: Lang;
  children: ReactNode;
}) {
  const t = sayIn(lang);
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={el}
      className={s.modal}
      aria-labelledby="sheet"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div>
        <button type="button" className={s.exit} onClick={close} aria-label={t('Close', 'Kapat')}>
          <Icon name="close" />
        </button>
        <h2 id="sheet">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

/** The crossing so far. A black mark is a choice I called; an empty one surprised me. */
export function Crossing({
  marks,
  of,
  lang,
  over,
}: {
  marks: Mark[];
  of: number;
  lang: Lang;
  over?: boolean;
}) {
  const t = sayIn(lang);
  const W = 240,
    at = over ? 1 : Math.min(1, marks.length / of);
  const step = (W - 12) / of;
  const right = marks.filter((m) => m).length;
  return (
    <svg
      className={s.track}
      viewBox={`0 0 ${W} 30`}
      role="img"
      aria-label={
        over
          ? t('The crossing is over', 'Yolculuk bitti')
          : t(
              `${marks.length} choices made, up to ${of}. I called ${right}.`,
              `${marks.length} seçim yapıldı, en fazla ${of}. ${right} tanesini bildim.`,
            )
      }
    >
      <path d={`M0 18.5H${W}`} stroke="#000" />
      <path d={`M${W - 2} 19V9h-4v10M${W - 9} 9h11`} fill="none" stroke="#000" strokeWidth="1.6" />
      <g className={s.boat} style={{ transform: `translateX(${(at * (W - 37)).toFixed(1)}px)` }}>
        <path d="M0 11.5h25l-3.6 7H3.4ZM5 11V7h13v4ZM9.6 6.6V2h3.8v4.6Z" />
        <path d="M7 9h9" stroke="#fff" strokeDasharray="1.6 1.6" />
      </g>
      {marks.map((m, i) => (
        <rect
          key={i}
          x={i * step + 1.5}
          y="23.5"
          width="5"
          height="5"
          fill={m === false ? '#fff' : '#000'}
          stroke="#000"
        />
      ))}
    </svg>
  );
}

/** The sea, for whoever wants to hear it. Silent until asked. */
function Tide({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const [on, setOn] = useState(false);
  const el = useRef<HTMLAudioElement>(null);
  const press = () => {
    const a = el.current;
    if (!a) return;
    if (on) {
      a.pause();
      setOn(false);
    } else {
      a.volume = 0.5;
      a.play().then(
        () => setOn(true),
        () => setOn(false),
      );
    }
  };
  return (
    <>
      <audio ref={el} src="/first/tide.m4a" loop preload="none" />
      <button
        type="button"
        onClick={press}
        aria-pressed={on}
        aria-label={on ? t('Sound off', 'Sesi kapat') : t('Sound on', 'Sesi aç')}
      >
        <Icon name={on ? 'sound' : 'mute'} />
      </button>
    </>
  );
}

/** One page that never scrolls away from what is being asked: where you are, the question, and the way out. */
export function Shell({
  lang,
  home,
  marks = [],
  of = 0,
  over,
  opened,
  kept,
  ashore,
  children,
}: {
  lang: Lang;
  home: string;
  marks?: Mark[];
  of?: number;
  over?: boolean;
  opened?: boolean;
  kept?: () => void;
  /** this one is not about the ferry */ ashore?: boolean;
  children: ReactNode;
}) {
  const t = sayIn(lang);
  return (
    <div className={s.page} data-opened={opened || undefined}>
      <header className={s.header}>
        <Link className={s.logo} href={home} prefetch={false}>
          Forenod
        </Link>
        {of > 0 && <Crossing marks={marks} of={of} lang={lang} over={over} />}
        <nav aria-label={t('This page', 'Bu sayfa')}>
          <Language lang={lang} />
          <Tide lang={lang} />
        </nav>
      </header>
      <main className={s.scroll} id="deck">
        {children}
      </main>
      <footer className={s.footer}>
        {kept ? (
          <button type="button" onClick={kept}>
            <Icon name="lock" />
            {t('What is kept', 'Ne saklanıyor')}
          </button>
        ) : (
          <Link href="/privacy" prefetch={false}>
            {t('Privacy', 'Gizlilik')}
          </Link>
        )}
        <Link href={home} prefetch={false}>
          {over || ashore ? t('Leave', 'Çık') : t('Leave the ferry', 'Vapurdan in')}
        </Link>
      </footer>
    </div>
  );
}
