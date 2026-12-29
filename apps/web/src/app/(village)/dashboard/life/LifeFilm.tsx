'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, X } from 'lucide-react';
import { villagesOf } from '../land';
import type { Shot } from '../scenes';
import type { Stage, Village } from '../stage';
import { above, best, citiesOf, named, scene } from './scene';
import { either, percent, tongue } from '../tongue';
import { called, chapters, dateAt, inEnglish, longDate, type Film } from './story';
import { Verdict, type Result } from './Verdict';

const PACES = [
  { id: 'oku', label: either('Reading', 'Okuyarak'), s: 8 },
  { id: 'uc', label: either('In 3 minutes', '3 dakikada'), s: 0 },
  { id: 'bir', label: either('In 1 minute', '1 dakikada'), s: 0 },
] as const;
const DAYS = 1826;
/** However fast the years go by, a picture stays this long. */
const LOOK = 2.7;

/** Five years of somebody's life as the desk came to know it, played back in the village (C142, C145). */
export default function LifeFilm({ place }: { place: Village }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), tags = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), now = useRef({ i: 0, at: 0, long: LOOK, above: true });
  const [film, setFilm] = useState<Film | null>(null), [result, setResult] = useState<Result | null>(null), [failed, fail] = useState(false), [ready, drawn] = useState(false);
  const [i, go] = useState(0), [playing, play] = useState(false), [pace, setPace] = useState<(typeof PACES)[number]['id']>('uc'), [verdict, showVerdict] = useState(false), [met, meet] = useState(false);
  const n = film?.frames.length ?? 0, seconds = pace === 'oku' ? 8 : (pace === 'uc' ? 180 : 60) / Math.max(1, n), reading = pace === 'oku' || !playing;
  const marks = useMemo(() => (film ? chapters(film) : []), [film]);

  useEffect(() => {
    const stop = new AbortController();
    Promise.all(['/life/kerem.json', '/life/sonuc.json', ...(tongue() === 'en' ? ['/life/kerem.en.json'] : [])].map((u) => fetch(u, { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject(Error(u))))))
      .then(([f, s, en]) => { setFilm(en ? inEnglish(f, en) : f); setResult(s); })
      .catch(() => { if (!stop.signal.aborted) fail(true); });
    return () => stop.abort();
  }, []);
  useEffect(() => {
    if (!film || !host.current || !view.current) return;
    let gone = false, m: Stage | null = null; const who = named(film), cities = citiesOf(film), cells = villagesOf(cities[0], cities[1] ?? '');
    void import('../stage').then(({ Stage }) => {
      if (gone || !host.current) return; let shot: Shot | null = null;
      try { m = new Stage(host.current, place, cells, who.map((name) => ({ name, sex: film.looks[name]?.[0] ?? 'm', age: film.looks[name]?.[2] === 'bebek' ? 3 : (film.looks[name]?.[1] ?? 28) }))); } catch { fail(true); return; }
      m.onFirst = () => drawn(true); m.onFail = () => fail(true);
      m.show([{ el: view.current!, main: true, read: () => { if (!m!.ready) return null; const c = now.current; return (shot = c.above ? above(film, who, m!.time, m!.lands, cities) : scene(film, who, c.i, Math.min(c.long + 1.5, m!.time - c.at), c.long, m!.lands, cities)); } }]);
      // A name over everybody who can be seen, the nearest first, and over every place they go.
      m.onMain = (put) => {
        const box = tags.current, el = view.current; if (!box || !el || !shot) return; const W = el.clientWidth, H = el.clientHeight, used: [number, number, number][] = [], e = shot.eye.from, all = [...shot.cast.filter((a) => a.tag).map((a) => ({ text: a.who === 'me' ? film.name : called(who[Number(a.who.slice(1))]), at: a.at, up: (a.seat !== undefined ? 1.55 : 2.05) + (a.on ?? 0), kind: a.who === 'me' ? 'personTag me' : 'personTag' })), ...shot.signs.map((x) => ({ ...x, kind: 'placeTag' }))].sort((a, b) => Number(b.kind.endsWith('me')) - Number(a.kind.endsWith('me')) || Math.hypot(a.at.x - e.x, a.at.y - e.y) - Math.hypot(b.at.x - e.x, b.at.y - e.y));
        while (box.children.length < all.length) box.append(document.createElement('div')); [...box.children].forEach((c, k) => { const t = c as HTMLElement, a = all[k]; if (!a) { t.style.opacity = '0'; return; } const p = put(a.at, a.up), half = 6 + a.text.length * 3.6, on = p.ahead && p.x > half && p.x < W - half && p.y > 60 && p.y < H - 100 && !used.some(([x, y, h]) => Math.abs(x - p.x) < h + half && Math.abs(y - p.y) < 20); if (on) used.push([p.x, p.y, half]); if (t.textContent !== a.text) t.textContent = a.text; if (t.className !== a.kind) t.className = a.kind; t.style.opacity = on ? '1' : '0'; t.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`; });
      };
      stage.current = m; if (process.env.NODE_ENV !== 'production' || location.hash === '#test') Object.assign(window, { __life: { stage: m, now, go, shot: () => shot } });
    }).catch(() => { if (!gone) fail(true); });
    return () => { gone = true; m?.dispose(); stage.current = null; };
  }, [film]); // eslint-disable-line react-hooks/exhaustive-deps
  // Reading, every entry is its own picture; running, a few of them share the one that says most.
  const run = Math.max(1, Math.round(LOOK / seconds)), pick = film ? (playing && run > 1 ? best(film, Math.floor(i / run) * run, (Math.floor(i / run) + 1) * run) : i) : 0, long = playing ? run * seconds : 9;
  useEffect(() => { now.current = { i: pick, at: stage.current?.time ?? 0, long, above: !met }; }, [pick, met, ready]); // eslint-disable-line react-hooks/exhaustive-deps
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

  if (failed) return <main className="lifeFilm"><p className="lifeWait">{either('This life did not open.', 'Bu hayat açılamadı.')} <a href="/dashboard">{either('Back to the desk', 'Panele dön')}</a></p></main>;
  const f = film?.frames[i], day = f?.d ?? 0, gap = f && i ? day - film!.frames[i - 1].d : 0;
  // While it runs, a turning point stays up long enough to be read.
  const hold = Math.ceil(2.4 / Math.max(0.05, seconds)), lately = marks.filter((m) => m.i <= i && m.i > i - (reading ? 1 : hold)).sort((a, b) => Number(b.big) - Number(a.big) || b.i - a.i).slice(0, 2);
  const asking = film && !reading ? film.frames.slice(Math.max(0, i - hold + 1), i + 1).findLast((x) => x.q)?.q : f?.q;
  const span = film ? film.frames.slice(Math.max(0, i - 29), i + 1).filter((x) => x.g) : [], told = span.reduce((s, x) => s + x.g![1], 0) / Math.max(1, span.reduce((s, x) => s + x.g![2], 0));
  const past = film ? film.frames.slice(Math.max(0, i - 29), i + 1).filter((x) => x.o) : [], fits = past.filter((x) => x.o!.fit).length;
  const seek = (x: number) => go(x);
  const atDay = (d: number) => { let k = 0; film!.frames.forEach((x, j) => { if (x.d <= d) k = j; }); return k; };
  const curve = film ? film.frames.map((x, j) => { const near = film.frames.slice(Math.max(0, j - 5), j + 6), m = near.reduce((s, y) => s + y.m, 0) / near.length; return `${((x.d / DAYS) * 1000).toFixed(1)},${(46 - ((m - 1.6) / 3.2) * 42).toFixed(1)}`; }).join(' ') : '';

  return (
    <main className={'lifeFilm' + (reading ? ' slow' : '')}>
      <div className="lifeStage" ref={host} aria-hidden="true" />
      <div className="lifeView" ref={view} aria-hidden="true"><div className="lifeLabels" ref={tags} /></div>
      {!ready && <p className="lifeWait">{either('The village is opening…', 'Köy açılıyor…')}</p>}
      <header className="lifeTop">
        <a href="/dashboard"><ArrowLeft /> {either('Desk', 'Panel')}</a>
        <strong>{film ? either(film.name + '’s five years', film.name + '’in beş yılı') : ' '}</strong>
        <button onClick={() => { play(false); showVerdict(true); }} disabled={!result}>{either('Did it know him?', 'Tanıdı mı?')}</button>
      </header>
      {film && f && met && (
        <>
          <section className="lifeSay" aria-live={reading ? 'polite' : 'off'}>
            <h1>{longDate(dateAt(film, day))}</h1>
            {gap > 11 && <small>{either(`Wrote nothing for ${gap} days`, `${gap} gün hiç yazmadı`)}</small>}
            {lately.length > 0 && <ul>{lately.map((m) => <li key={m.text + m.day}>{m.text}</li>)}</ul>}
            {reading && <p>{f.t}</p>}
          </section>
          <section className="lifeTip">
            {asking && (
              <div className="lifeAsked">
                <small>{either('Forenod asked', 'Forenod sordu')}</small>
                <h2>{asking.l}</h2>
                {reading && <p>{asking.y}</p>}
                <q>{asking.a ?? either('He did not answer.', 'Cevap vermedi.')}</q>
              </div>
            )}
            {reading && f.o ? (
              <>
                <small>{either('What Forenod suggested', 'Forenod’un önerisi')}</small>
                <h2>{f.o.l}</h2>
                <p>{f.o.y}</p>
                <b className={f.o.fit && f.o.did ? 'good' : ''}>{f.o.bad ? either('A wrong suggestion: ', 'Yanlış öneri: ') + f.o.bad : f.o.did ? (f.o.fit ? either('He did it, and it did him good.', 'Yaptı, iyi geldi.') : either('He did it, it was not much use.', 'Yaptı, pek işe yaramadı.')) : f.o.fit ? either('It suited him, but he did not do it.', 'Yerindeydi ama yapmadı.') : either('It was not for him, he did not do it.', 'Ona göre değildi, yapmadı.')}</b>
                {f.h && <p className="lifeAsk">{f.h.l} <i>{f.h.y}</i></p>}
              </>
            ) : null}
            {reading && f.g && <p className="lifeGuess"><small>{either('What it expected of this entry', 'Bu yazıda bekledikleri')}</small>{f.g[0].map(([name, came]) => <span key={name} className={came ? 'came' : ''}>{name}</span>)}</p>}
            {span.length > 4 && <p className="lifeKnow"><b>{percent(Math.round(told * 100))}</b> <small>{either('of what he does, foreseen', 'hareketlerini tahmin')}</small></p>}
            <div className="lifeDots" role="img" aria-label={either(`${fits} of the last ${past.length} suggestions suited him`, `Son ${past.length} önerinin ${fits} tanesi yerindeydi`)}>{past.map((x) => <i key={x.d} className={x.o!.bad ? 'bad' : x.o!.fit ? 'fit' : ''} />)}</div>
            <small>{either(`${fits} of the last ${past.length} suggestions suited him`, `Son ${past.length} önerinin ${fits} tanesi yerindeydi`)}</small>
          </section>
        </>
      )}
      {film && !met && ready && (
        <section className="lifeOpen">
          <h1>{either(`${film.name}, aged ${film.age}`, `${film.name}, ${film.age} yaşında`)}</h1>
          <p>{either('Somebody who never lived. On the first day he told of himself, then for five years he left a diary entry whenever he felt like it. The world you see was built from what he wrote and nothing else.', 'Hiç yaşamamış biri. İlk gün kendini anlattı, sonra beş yıl boyunca canı istedikçe günlük bıraktı. Gördüğün dünya yalnız yazdıklarından kuruldu.')}</p>
          <button onClick={() => { meet(true); play(true); }}><Play /> {either('Watch the five years', 'Beş yılı izle')}</button>
          <details><summary>{either('What did he write on the first day?', 'İlk gün ne yazdı?')}</summary><p>{film.intro}</p></details>
        </section>
      )}
      {film && (
        <footer className="lifeTime">
          <button className="lifeGo" onClick={() => { meet(true); if (i >= n - 1) seek(0); play(!playing); }} aria-label={playing ? either('Pause', 'Durdur') : either('Play', 'Oynat')}>{playing ? <Pause /> : <Play />}</button>
          <div className="lifeTrack">
            <svg viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={curve} />
              <line x1={(day / DAYS) * 1000} x2={(day / DAYS) * 1000} y1="0" y2="50" />
            </svg>
            {marks.filter((m) => m.big).map((m) => <i key={m.i + m.text} title={m.text} style={{ left: (m.day / DAYS) * 100 + '%' }} />)}
            <input type="range" min={0} max={DAYS} value={day} aria-label={either('Time', 'Zaman')} aria-valuetext={longDate(dateAt(film, day))} onChange={(e) => { meet(true); play(false); seek(atDay(Number(e.target.value))); }} />
            <div className="lifeYears">{[1, 2, 3, 4, 5].map((y) => <span key={y}>{either(`Year ${y}`, `${y}. yıl`)}</span>)}</div>
          </div>
          <div className="lifePace" role="group" aria-label={either('Speed', 'Hız')}>{PACES.map((x) => <button key={x.id} className={pace === x.id ? 'on' : ''} aria-pressed={pace === x.id} onClick={() => { setPace(x.id); meet(true); play(true); }}>{x.label}</button>)}</div>
        </footer>
      )}
      {verdict && result && film && (
        <div className="lifeVerdict" role="dialog" aria-modal="true" aria-label={either('Did it know him?', 'Tanıdı mı?')}>
          <button className="lifeClose" onClick={() => showVerdict(false)} aria-label={either('Close', 'Kapat')} autoFocus><X /></button>
          <Verdict r={result} name={film.name} />
        </div>
      )}
    </main>
  );
}
