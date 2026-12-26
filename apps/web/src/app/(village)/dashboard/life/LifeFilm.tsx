'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, X } from 'lucide-react';
import type { Film, LifeWorld } from './world';
import { chapters, dateAt, longDate } from './story';
import { Verdict, type Result } from './Verdict';

const PACES = [
  { id: 'oku', label: 'Okuyarak', s: 8 },
  { id: 'uc', label: '3 dakikada', s: 0 },
  { id: 'bir', label: '1 dakikada', s: 0 },
] as const;
const DAYS = 1826;

/** Five years of somebody's life as the desk came to know it, played back (C142). */
export default function LifeFilm() {
  const host = useRef<HTMLDivElement>(null), world = useRef<LifeWorld | null>(null);
  const [film, setFilm] = useState<Film | null>(null), [result, setResult] = useState<Result | null>(null), [failed, fail] = useState(false), [ready, drawn] = useState(false);
  const [i, go] = useState(0), [playing, play] = useState(false), [pace, setPace] = useState<(typeof PACES)[number]['id']>('uc'), [verdict, showVerdict] = useState(false), [met, meet] = useState(false);
  const jump = useRef(true);
  const n = film?.frames.length ?? 0, seconds = pace === 'oku' ? 8 : (pace === 'uc' ? 180 : 60) / Math.max(1, n), reading = pace === 'oku' || !playing;
  const marks = useMemo(() => (film ? chapters(film) : []), [film]);

  useEffect(() => {
    const stop = new AbortController();
    Promise.all(['/life/kerem.json', '/life/sonuc.json'].map((u) => fetch(u, { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject(Error(u))))))
      .then(([f, s]) => { setFilm(f); setResult(s); })
      .catch(() => { if (!stop.signal.aborted) fail(true); });
    return () => stop.abort();
  }, []);
  useEffect(() => {
    if (!film || !host.current) return;
    let gone = false, w: LifeWorld | null = null;
    void import('./world').then(({ LifeWorld }) => {
      if (gone || !host.current) return;
      try { w = world.current = new LifeWorld(host.current, film); } catch { fail(true); return; }
      w.onFirst = () => drawn(true); w.shift(innerWidth > 860 ? 190 : 0, innerWidth > 860 ? 0 : -90, true); w.show(0, 1, true);
      if (process.env.NODE_ENV !== 'production' || location.hash === '#test') (window as unknown as { __life?: unknown }).__life = w;
    });
    return () => { gone = true; w?.dispose(); world.current = null; };
  }, [film]);
  useEffect(() => { world.current?.show(i, playing ? seconds : 3, jump.current); jump.current = false; }, [i, ready]);
  useEffect(() => { if (met) world.current?.shift(0, innerWidth > 860 ? -20 : 0); }, [met]);
  useEffect(() => {
    if (!playing || !n) return;
    if (i >= n - 1) { play(false); showVerdict(true); return; }
    const t = setTimeout(() => go((x) => Math.min(n - 1, x + 1)), seconds * 1000);
    return () => clearTimeout(t);
  }, [playing, i, seconds, n]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'BUTTON' && e.key === ' ') return;
      if (e.key === ' ') { e.preventDefault(); meet(true); play((p) => !p); } else if (e.key === 'Escape') showVerdict(false);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if ((e.target as HTMLElement).tagName === 'INPUT') return; play(false); meet(true); go((x) => Math.min(n - 1, Math.max(0, x + (e.key === 'ArrowRight' ? 1 : -1)))); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [n]);

  if (failed) return <main className="lifeFilm"><p className="lifeWait">Bu hayat açılamadı. <a href="/dashboard">Panele dön</a></p></main>;
  const f = film?.frames[i], day = f?.d ?? 0, gap = f && i ? day - film!.frames[i - 1].d : 0;
  // While it runs, a turning point stays up long enough to be read.
  const hold = Math.ceil(2.4 / Math.max(0.05, seconds)), lately = marks.filter((m) => m.i <= i && m.i > i - (reading ? 1 : hold)).sort((a, b) => Number(b.big) - Number(a.big) || b.i - a.i).slice(0, 2);
  const asking = film && !reading ? film.frames.slice(Math.max(0, i - hold + 1), i + 1).findLast((x) => x.q)?.q : f?.q;
  const span = film ? film.frames.slice(Math.max(0, i - 29), i + 1).filter((x) => x.g) : [], told = span.reduce((s, x) => s + x.g![1], 0) / Math.max(1, span.reduce((s, x) => s + x.g![2], 0));
  const past = film ? film.frames.slice(Math.max(0, i - 29), i + 1).filter((x) => x.o) : [], fits = past.filter((x) => x.o!.fit).length;
  const seek = (x: number, soft = false) => { jump.current = !soft || Math.abs(x - i) > 2; go(x); };
  const atDay = (d: number) => { let k = 0; film!.frames.forEach((x, j) => { if (x.d <= d) k = j; }); return k; };
  const curve = film ? film.frames.map((x, j) => { const near = film.frames.slice(Math.max(0, j - 5), j + 6), m = near.reduce((s, y) => s + y.m, 0) / near.length; return `${((x.d / DAYS) * 1000).toFixed(1)},${(46 - ((m - 1.6) / 3.2) * 42).toFixed(1)}`; }).join(' ') : '';

  return (
    <main className={'lifeFilm' + (reading ? ' slow' : '')}>
      <div className="lifeStage" ref={host} aria-hidden="true" />
      {!ready && <p className="lifeWait">Dünya kuruluyor…</p>}
      <header className="lifeTop">
        <a href="/dashboard"><ArrowLeft /> Panel</a>
        <strong>{film ? film.name + '’in beş yılı' : ' '}</strong>
        <button onClick={() => { play(false); showVerdict(true); }} disabled={!result}>Tanıdı mı?</button>
      </header>
      {film && f && met && (
        <>
          <section className="lifeSay" aria-live={reading ? 'polite' : 'off'}>
            <h1>{longDate(dateAt(film, day))}</h1>
            {gap > 11 && <small>{gap} gün hiç yazmadı</small>}
            {lately.length > 0 && <ul>{lately.map((m) => <li key={m.text + m.day}>{m.text}</li>)}</ul>}
            {reading && <p>{f.t}</p>}
          </section>
          <section className="lifeTip">
            {asking && (
              <div className="lifeAsked">
                <small>Forenod sordu</small>
                <h2>{asking.l}</h2>
                {reading && <p>{asking.y}</p>}
                <q>{asking.a ?? 'Cevap vermedi.'}</q>
              </div>
            )}
            {reading && f.o ? (
              <>
                <small>Forenod’un önerisi</small>
                <h2>{f.o.l}</h2>
                <p>{f.o.y}</p>
                <b className={f.o.fit && f.o.did ? 'good' : ''}>{f.o.bad ? 'Yanlış öneri: ' + f.o.bad : f.o.did ? (f.o.fit ? 'Yaptı, iyi geldi.' : 'Yaptı, pek işe yaramadı.') : f.o.fit ? 'Yerindeydi ama yapmadı.' : 'Ona göre değildi, yapmadı.'}</b>
                {f.h && <p className="lifeAsk">{f.h.l} <i>{f.h.y}</i></p>}
              </>
            ) : null}
            {reading && f.g && <p className="lifeGuess"><small>Bu yazıda bekledikleri</small>{f.g[0].map(([name, came]) => <span key={name} className={came ? 'came' : ''}>{name}</span>)}</p>}
            {span.length > 4 && <p className="lifeKnow"><b>%{Math.round(told * 100)}</b> <small>hareketlerini tahmin</small></p>}
            <div className="lifeDots" role="img" aria-label={`Son ${past.length} önerinin ${fits} tanesi yerindeydi`}>{past.map((x) => <i key={x.d} className={x.o!.bad ? 'bad' : x.o!.fit ? 'fit' : ''} />)}</div>
            <small>Son {past.length} önerinin {fits} tanesi yerindeydi</small>
          </section>
        </>
      )}
      {film && !met && ready && (
        <section className="lifeOpen">
          <h1>{film.name}, {film.age} yaşında</h1>
          <p>Hiç yaşamamış biri. İlk gün kendini anlattı, sonra beş yıl boyunca canı istedikçe günlük bıraktı. Gördüğün dünya yalnız yazdıklarından kuruldu.</p>
          <button onClick={() => { meet(true); play(true); }}><Play /> Beş yılı izle</button>
          <details><summary>İlk gün ne yazdı?</summary><p>{film.intro}</p></details>
        </section>
      )}
      {film && (
        <footer className="lifeTime">
          <button className="lifeGo" onClick={() => { meet(true); if (i >= n - 1) seek(0); play(!playing); }} aria-label={playing ? 'Durdur' : 'Oynat'}>{playing ? <Pause /> : <Play />}</button>
          <div className="lifeTrack">
            <svg viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={curve} />
              <line x1={(day / DAYS) * 1000} x2={(day / DAYS) * 1000} y1="0" y2="50" />
            </svg>
            {marks.filter((m) => m.big).map((m) => <i key={m.i + m.text} title={m.text} style={{ left: (m.day / DAYS) * 100 + '%' }} />)}
            <input type="range" min={0} max={DAYS} value={day} aria-label="Zaman" aria-valuetext={longDate(dateAt(film, day))} onChange={(e) => { meet(true); play(false); seek(atDay(Number(e.target.value)), true); }} />
            <div className="lifeYears">{[1, 2, 3, 4, 5].map((y) => <span key={y}>{y}. yıl</span>)}</div>
          </div>
          <div className="lifePace" role="group" aria-label="Hız">{PACES.map((x) => <button key={x.id} className={pace === x.id ? 'on' : ''} aria-pressed={pace === x.id} onClick={() => { setPace(x.id); meet(true); play(true); }}>{x.label}</button>)}</div>
        </footer>
      )}
      {verdict && result && film && (
        <div className="lifeVerdict" role="dialog" aria-modal="true" aria-label="Tanıdı mı?">
          <button className="lifeClose" onClick={() => showVerdict(false)} aria-label="Kapat" autoFocus><X /></button>
          <Verdict r={result} name={film.name} />
        </div>
      )}
    </main>
  );
}
