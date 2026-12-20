"use client";

import { useEffect, useRef, useState } from "react";
import { useServedLang } from "@/lib/servedLang";
import { setLang } from "@/lib/lang";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { frame, LENGTH } from "./filmFrames";
import s from "./Film.module.css";

type Mode = "poster" | "playing" | "paused" | "ended";
const stamp = (seconds: number) => "0:" + String(Math.floor(seconds)).padStart(2, "0");

/** The soundtrack is rendered from the original echo-calls-it.html
 * OfflineAudioContext score. The picture remains usable without audio. */
export default function Film() {
  const lang = useServedLang();
  const tr = lang === "tr";
  const screen = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<Mode>("poster");
  const [sound, setSound] = useState(true);
  const [full, setFull] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const api = useRef<{
    toggle: () => void;
    seek: (s: number) => void;
    mute: () => void;
    pause: () => void;
  } | null>(null);
  const player = mode === "playing";
  const ended = mode === "ended";
  const label = player
    ? tr
      ? "Duraklat"
      : "Pause"
    : ended
      ? tr
        ? "Yeniden oynat"
        : "Replay"
      : mode === "poster"
        ? tr
          ? "Filmi oynat"
          : "Play film"
        : tr
          ? "Devam et"
          : "Resume";
  const volumeLabel = sound ? (tr ? "Sesi kapat" : "Mute") : tr ? "Sesi aç" : "Unmute";

  useEffect(() => {
    const canvas = art.current!,
      music = audio.current!,
      input = scrub.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let point = 0,
      origin = 0,
      id = 0,
      last = -1;
    let state: Mode = "poster",
      disposed = false;
    const draw = () => {
      if (!canvas.width || !canvas.height) return;
      frame(canvas, lang, point, state === "poster", reduce.matches);
      input.value = String(point);
      input.style.setProperty("--position", (point / LENGTH) * 100 + "%");
      const time = stamp(point);
      input.setAttribute("aria-valuetext", time);
      clock.current!.textContent = time;
    };
    const resize = () => {
      const d = Math.min(2.5, window.devicePixelRatio || 1, 2900 / Math.max(1, canvas.clientWidth));
      canvas.width = Math.round(canvas.clientWidth * d);
      canvas.height = Math.round(canvas.clientHeight * d);
      draw();
    };
    const update = (newMode: Mode) => {
      state = newMode;
      setMode(newMode);
    };
    const stop = (newMode: Mode) => {
      cancelAnimationFrame(id);
      music.pause();
      update(newMode);
      draw();
    };
    const align = () => {
      if (music.readyState && Math.abs(music.currentTime - point) > 0.12) music.currentTime = point;
    };
    const failure = () => {
      if (!disposed) {
        setUnavailable(true);
        setSound(false);
      }
    };
    const startAudio = () => {
      if (music.muted || music.error) return;
      align();
      void music.play().catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === "AbortError")) failure();
      });
    };
    const tick = (now: number) => {
      if (disposed || state !== "playing") return;
      point = Math.max(0, Math.min(LENGTH, (now - origin) / 1000));
      if (point >= LENGTH) {
        stop("ended");
        return;
      }
      if (now - last >= (reduce.matches ? 66 : 1000 / 60 - 1)) {
        last = now;
        draw();
        if (!music.paused && Math.abs(music.currentTime - point) > 0.5) align();
      }
      id = requestAnimationFrame(tick);
    };
    const pause = () => {
      if (state === "playing") stop("paused");
    };
    const toggle = () => {
      if (state === "playing") {
        pause();
        return;
      }
      if (point === LENGTH) point = 0;
      update("playing");
      origin = performance.now() - point * 1000;
      startAudio();
      draw();
      id = requestAnimationFrame(tick);
    };
    const seek = (seconds: number) => {
      point = Math.max(0, Math.min(LENGTH, seconds));
      origin = performance.now() - point * 1000;
      if (point === LENGTH) {
        stop("ended");
        return;
      }
      if (state !== "playing") update("paused");
      align();
      draw();
    };
    const mute = () => {
      music.muted = !music.muted;
      setSound(!music.muted);
      if (music.muted) music.pause();
      else if (state === "playing") startAudio();
    };
    api.current = { toggle, seek, mute, pause };
    const hide = () => {
      if (document.hidden) pause();
    };
    const change = () => setFull(document.fullscreenElement === screen.current);
    const ob = new ResizeObserver(resize);
    ob.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) pause();
    });
    visibility.observe(canvas);
    resize();
    reduce.addEventListener("change", draw);
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("fullscreenchange", change);
    music.addEventListener("error", failure);
    music.addEventListener("playing", align);
    return () => {
      disposed = true;
      api.current = null;
      cancelAnimationFrame(id);
      ob.disconnect();
      visibility.disconnect();
      music.pause();
      music.removeEventListener("error", failure);
      music.removeEventListener("playing", align);
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("fullscreenchange", change);
      reduce.removeEventListener("change", draw);
    };
  }, [lang]);

  const expand = async () => {
    if (fallback) {
      setFallback(false);
      return;
    }
    if (full) {
      await document.exitFullscreen();
      return;
    }
    try {
      await screen.current!.requestFullscreen();
    } catch {
      setFallback(true);
    }
  };
  const big = full || fallback;
  const fullLabel = big ? (tr ? "Tam ekrandan çık" : "Exit fullscreen") : tr ? "Tam ekran" : "Fullscreen";
  const filmName = tr ? "Noktaya bakma." : "Don’t look at the dot.";
  return (
    <section id="film" aria-labelledby="film-title" className={s.film}>
      <h2 id="film-title" className={s.hidden}>
        {tr ? "ECHO kısa filmi" : "ECHO short film"} — {filmName}
      </h2>
      <div
        className={s.player}
        ref={screen}
        data-film={mode}
        data-expanded={big || undefined}
        onKeyDown={(event) => {
          if (event.key === "Escape" && fallback) setFallback(false);
          if (event.key === " " && event.target === scrub.current) {
            event.preventDefault();
            api.current?.toggle();
          }
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            if (event.target !== scrub.current) {
              event.preventDefault();
              api.current?.seek(Number(scrub.current?.value) + (event.key === "ArrowLeft" ? -5 : 5));
            }
          }
        }}
      >
        <audio preload="none" ref={audio} src="/film/the-dot.m4a" />
        <div className={s.stage}>
          <button
            type="button"
            className={s.picture}
            onClick={() => api.current?.toggle()}
            aria-label={label}
            data-film-play=""
          >
            <canvas ref={art} aria-hidden="true" />
          </button>
          {ended && (
            <a className={s.next} href={OPEN_VILLAGE_PATH} onClick={() => setLang(lang)}>
              {tr ? "Dünyaya gir" : "Enter the world"} <span aria-hidden="true">→</span>
            </a>
          )}
        </div>
        <div className={s.controls}>
          <button type="button" onClick={() => api.current?.toggle()} aria-label={label} data-film-toggle="">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {player ? (
                <path d="M5 3H10V21H5ZM14 3H19V21H14Z" />
              ) : ended ? (
                <path fill="none" stroke="currentColor" strokeWidth="2" d="M5 10A8 8 0 1 1 5 16M5 3V10H12" />
              ) : (
                <path d="M5 2L21 12L5 22Z" />
              )}
            </svg>
            <span>{label}</span>
          </button>
          <span ref={clock}>0:00</span>
          <input
            data-film-seek=""
            type="range"
            ref={scrub}
            min={0}
            max={LENGTH}
            step={0.1}
            defaultValue={0}
            aria-label={tr ? "Film konumu" : "Seek film"}
            onInput={(e) => api.current?.seek(e.currentTarget.valueAsNumber)}
          />
          <span>0:28</span>
          <button
            type="button"
            data-film-sound=""
            onClick={() => api.current?.mute()}
            aria-label={unavailable ? (tr ? "Ses yüklenemedi" : "Sound unavailable") : volumeLabel}
            disabled={unavailable}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 9H6L13 3V21L6 15H2Z" />
              <path
                d={sound ? "M16 7Q21 12 16 17M18.5 3Q27 12 18.5 21" : "M16 8L23 16M16 16L23 8"}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          </button>
          <button type="button" data-film-fullscreen="" aria-label={fullLabel} onClick={() => void expand()}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                d={
                  big ? "M2 8H8V2M16 2V8H22M22 16H16V22M2 16H8V22" : "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"
                }
              />
            </svg>
          </button>
        </div>
      </div>
      <details
        className={s.transcript}
        onToggle={(e) => {
          if (e.currentTarget.open) api.current?.pause();
        }}
      >
        <summary>{tr ? "Film metni" : "Film transcript"}</summary>
        <p>
          {tr
            ? "Noktaya bakma. Baktın mı? Peki ya şimdi? Çimlerde bir kese altın. Kimse bakmıyor. Ne yaparsın? Alırım. Bırakırım. Sahibini ararım."
            : "Don’t look at the dot. Did you look? Now for a harder choice. A pouch of gold in the grass. No one is watching. What do you do? Take it. Leave it. Find the owner."}
        </p>
        <p>
          {tr
            ? "Her karar bir ipucu. ECHO önce seçimlerine bakar. Bir sonraki kararın için bir tahmin yazar. Bu film için tahminimiz… Sonuna kadar izleyeceksin. ECHO. Şimdi sıra sende."
            : "Every choice is a clue. ECHO learns from your choices. It seals a guess before you choose again. Our guess for this film? You’ll stay until the end. ECHO. Your turn."}
        </p>
      </details>
    </section>
  );
}
