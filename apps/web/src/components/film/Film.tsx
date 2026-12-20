'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { sayIn, type Lang } from '@/lib/say';
import { tell } from '@/lib/tell';
import { frame, LENGTH } from './frames';
import s from './Film.module.css';

type Mode = 'poster' | 'playing' | 'paused' | 'ended';
const stamp = (x: number) => `0:${String(Math.floor(x)).padStart(2, '0')}`;

/** Half a minute, drawn as it plays. It says the same with the sound off. */
export default function Film({ lang }: { lang: Lang }) {
  const t = sayIn(lang); const screen = useRef<HTMLDivElement>(null), art = useRef<HTMLCanvasElement>(null), audio = useRef<HTMLAudioElement>(null), scrub = useRef<HTMLInputElement>(null), clock = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<Mode>('poster'); const [sound, setSound] = useState(true); const [full, setFull] = useState(false); const [fallback, setFallback] = useState(false); const [silent, setSilent] = useState(false);
  const api = useRef<{ toggle(): void; seek(x: number): void; mute(): void; pause(): void } | null>(null);
  const label = mode === 'playing' ? t('Pause', 'Duraklat') : mode === 'ended' ? t('Replay', 'Yeniden oynat') : mode === 'poster' ? t('Play the film', 'Filmi oynat') : t('Resume', 'Devam et');

  useEffect(() => {
    const canvas = art.current!, music = audio.current!, input = scrub.current!; const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let point = 0, origin = 0, id = 0, last = -1, state: Mode = 'poster', gone = false;
    const draw = () => { if (!canvas.width || !canvas.height) return; frame(canvas, lang, point, state === 'poster', reduce.matches); input.value = String(point); input.style.setProperty('--position', `${(point / LENGTH) * 100}%`); const at = stamp(point); input.setAttribute('aria-valuetext', at); clock.current!.textContent = at; };
    const resize = () => { const d = Math.min(2.5, devicePixelRatio || 1, 2900 / Math.max(1, canvas.clientWidth)); canvas.width = Math.round(canvas.clientWidth * d); canvas.height = Math.round(canvas.clientHeight * d); draw(); };
    const become = (m: Mode) => { state = m; setMode(m); }; const stop = (m: Mode) => { cancelAnimationFrame(id); music.pause(); become(m); draw(); };
    const align = () => { if (music.readyState && Math.abs(music.currentTime - point) > 0.12) music.currentTime = point; };
    const fail = () => { if (!gone) { setSilent(true); setSound(false); } };
    const hear = () => { if (music.muted || music.error) return; align(); void music.play().catch((e: unknown) => { if (!(e instanceof DOMException && e.name === 'AbortError')) fail(); }); };
    const tick = (now: number) => { if (gone || state !== 'playing') return; point = Math.max(0, Math.min(LENGTH, (now - origin) / 1000)); if (point >= LENGTH) { stop('ended'); return; } if (now - last >= (reduce.matches ? 66 : 1000 / 60 - 1)) { last = now; draw(); if (!music.paused && Math.abs(music.currentTime - point) > 0.5) align(); } id = requestAnimationFrame(tick); };
    const pause = () => { if (state === 'playing') stop('paused'); };
    const toggle = () => { if (state === 'playing') { pause(); return; } if (point === LENGTH) point = 0; tell('film_played'); become('playing'); origin = performance.now() - point * 1000; hear(); draw(); id = requestAnimationFrame(tick); };
    const seek = (x: number) => { point = Math.max(0, Math.min(LENGTH, x)); origin = performance.now() - point * 1000; if (point === LENGTH) { stop('ended'); return; } if (state !== 'playing') become('paused'); align(); draw(); };
    const mute = () => { music.muted = !music.muted; setSound(!music.muted); if (music.muted) music.pause(); else if (state === 'playing') hear(); };
    api.current = { toggle, seek, mute, pause };
    const hide = () => { if (document.hidden) pause(); }; const change = () => setFull(document.fullscreenElement === screen.current);
    const size = new ResizeObserver(resize); size.observe(canvas); const seen = new IntersectionObserver(([e]) => { if (!e?.isIntersecting) pause(); }); seen.observe(canvas); resize();
    reduce.addEventListener('change', draw); document.addEventListener('visibilitychange', hide); document.addEventListener('fullscreenchange', change); music.addEventListener('error', fail); music.addEventListener('playing', align);
    return () => { gone = true; api.current = null; cancelAnimationFrame(id); size.disconnect(); seen.disconnect(); music.pause(); music.removeEventListener('error', fail); music.removeEventListener('playing', align); document.removeEventListener('visibilitychange', hide); document.removeEventListener('fullscreenchange', change); reduce.removeEventListener('change', draw); };
  }, [lang]);
  const expand = async () => { if (fallback) { setFallback(false); return; } if (full) { await document.exitFullscreen(); return; } try { await screen.current!.requestFullscreen(); } catch { setFallback(true); } };
  const big = full || fallback;
  return (
    <section id="film" aria-labelledby="film-title" className={s.film}>
      <h2 id="film-title" className="hush">{t('A short film: It nods before you do.', 'Kısa bir film: Senden önce baş sallar.')}</h2>
      <div
        className={s.player} ref={screen} data-film={mode} data-expanded={big || undefined}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && fallback) setFallback(false);
          if (e.key === ' ' && e.target === scrub.current) { e.preventDefault(); api.current?.toggle(); }
          if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target !== scrub.current) { e.preventDefault(); api.current?.seek(Number(scrub.current?.value) + (e.key === 'ArrowLeft' ? -5 : 5)); }
        }}
      >
        <audio preload="none" ref={audio} src="/film/nod.m4a" />
        <div className={s.stage}>
          <button type="button" className={s.picture} onClick={() => api.current?.toggle()} aria-label={label}><canvas ref={art} aria-hidden="true" /></button>
          {mode === 'ended' && <Link className={s.next} href={OPEN_VILLAGE_PATH} prefetch={false}>{t('Your turn', 'Şimdi sıra sende')} <span aria-hidden="true">→</span></Link>}
        </div>
        <div className={s.controls}>
          <button type="button" onClick={() => api.current?.toggle()} aria-label={label} data-film-toggle="">
            <svg viewBox="0 0 24 24" aria-hidden="true">{mode === 'playing' ? <path d="M5 3H10V21H5ZM14 3H19V21H14Z" /> : mode === 'ended' ? <path fill="none" stroke="currentColor" strokeWidth="2" d="M5 10A8 8 0 1 1 5 16M5 3V10H12" /> : <path d="M5 2L21 12L5 22Z" />}</svg>
            <span>{label}</span>
          </button>
          <span ref={clock}>0:00</span>
          <input type="range" ref={scrub} min={0} max={LENGTH} step={0.1} defaultValue={0} aria-label={t('Place in the film', 'Film konumu')} onInput={(e) => api.current?.seek(e.currentTarget.valueAsNumber)} />
          <span>{stamp(LENGTH)}</span>
          <button type="button" onClick={() => api.current?.mute()} disabled={silent} aria-label={silent ? t('No sound', 'Ses yüklenemedi') : sound ? t('Sound off', 'Sesi kapat') : t('Sound on', 'Sesi aç')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9H6L13 3V21L6 15H2Z" /><path d={sound ? 'M16 7Q21 12 16 17M18.5 3Q27 12 18.5 21' : 'M16 8L23 16M16 16L23 8'} fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          </button>
          <button type="button" aria-label={big ? t('Leave full screen', 'Tam ekrandan çık') : t('Full screen', 'Tam ekran')} onClick={() => void expand()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" d={big ? 'M2 8H8V2M16 2V8H22M22 16H16V22M2 16H8V22' : 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15'} /></svg>
          </button>
        </div>
      </div>
      <details className={s.transcript} onToggle={(e) => { if (e.currentTarget.open) api.current?.pause(); }}>
        <summary>{t('The film in words', 'Film metni')}</summary>
        <p>{t('Knock knock. An agent at the door: “May I run the tests?” You nod. It knocks again, and again. You said yes 41 times. Someone was counting. It sealed a guess before every yes. When it kept being right, you let it nod first.', 'Tak tak. Kapıda bir ajan: “Testleri çalıştırayım mı?” Baş sallıyorsun. Kapı yeniden çalıyor, yeniden. 41 kez evet dedin. Biri sayıyordu. Her evetten önce bir tahmin mühürledi. Doğru bildikçe işi ona bıraktın.')}</p>
        <p>{t('Then a heavier knock: “May I delete the folder?” It doesn’t nod. It looks at you. That one is yours. Forenod. It nods before you do.', 'Sonra daha ağır bir tak tak: “Klasörü sileyim mi?” Baş sallamıyor, sana bakıyor. Bu karar senin. Forenod. Senden önce baş sallar.')}</p>
      </details>
    </section>
  );
}
