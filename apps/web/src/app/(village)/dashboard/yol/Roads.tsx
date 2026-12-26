'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, Scale, X } from 'lucide-react';
import type { Road } from '../crossroads';
import type { Ahead } from '../ahead';
import type { Wish } from '../hear';
import { empty, example, type Profile } from '../memory';
import { advise, ROAD_NAMES, story, times, type Bundle, type Crowd, type Weighed } from '../weigh';
import { stored } from '../stored';
import { Which } from './Which';
import type { RoadsWorld } from './world';

type Lived = { ahead: Ahead; W: Weighed[]; who: Crowd };
const NAMES: Record<Road, string> = { ...ROAD_NAMES, is: 'Böyle devam' };
/** What they have been turning over, lived ten years down each way (C143, C144). Nothing is filled in here: the roads are the ones their own pages were already full of. */
export default function Roads() {
  const host = useRef<HTMLDivElement>(null), world = useRef<RoadsWorld | null>(null), [ready, drawn] = useState(false), [failed, fail] = useState(false);
  const [bundle, setBundle] = useState<Bundle | null>(null), [me, setMe] = useState<{ p: Profile; name: string } | null>(null), [lived, setLived] = useState<Lived | null>(null);
  const [road, setRoad] = useState<Road>('is'), [h, setH] = useState(-1), [playing, play] = useState(false), [chosen, choose] = useState(-1), [which, showWhich] = useState(false), seen = useRef(false);

  useEffect(() => {
    const stop = new AbortController(); let w: Worker | null = null;
    fetch('/life/yol.json', { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject(Error('yol')))).then(setBundle).catch(() => { if (!stop.signal.aborted) fail(true); });
    // The same reading as on the desk, of the same pages, in the same browser.
    const { profile, sample } = stored(); const p = profile ?? (sample ? example() : empty('Ben')); setMe({ p, name: sample ? p.name.split(' ')[0] : 'Sen' });
    try { w = new Worker(new URL('../ahead.worker.ts', import.meta.url), { type: 'module' }); } catch { fail(true); return () => stop.abort(); }
    w.onmessage = ({ data }: MessageEvent<Lived & { failed?: boolean }>) => {
      if (data.failed || !data.W) return fail(true); const wish = decodeURIComponent(location.hash.slice(1)) as Wish, want = data.ahead.cards.find((c) => c.wish === wish && c.road)?.road ?? data.ahead.cards.find((c) => c.road)?.road ?? 'is';
      setRoad(location.hash.length > 1 || data.ahead.cards.some((c) => c.road) ? want : 'is'); setLived(data);
    };
    w.postMessage({ p, now: Date.now(), whole: true });
    return () => { stop.abort(); w?.terminate(); };
  }, []);
  useEffect(() => {
    if (!host.current) return; let gone = false, w: RoadsWorld | null = null;
    void import('./world').then(({ RoadsWorld }) => { if (gone || !host.current) return; try { w = world.current = new RoadsWorld(host.current, ['İş', 'Yüksek lisans', 'Doktora', 'Kendi işin', 'Boşta']); } catch { fail(true); return; } w.onFirst = () => drawn(true); w.onPick = (i) => { choose(i); }; if (process.env.NODE_ENV !== 'production' || location.hash === '#test') (window as unknown as { __roads?: unknown }).__roads = w; });
    return () => { gone = true; w?.dispose(); world.current = null; };
  }, []);
  const wide = () => innerWidth > 860, W = lived?.W, current = W?.find((w) => w.road === road), one = lived && !Array.isArray(lived.who) ? lived.who : null, born = one?.who.age ?? 0;
  /** Where their age is not known, the years are only counted. */
  const label = (k: number) => (born ? String(born + k) : k === 0 ? 'bugün' : String(k)), title = (k: number) => (born ? born + k + ' yaş' : k + ' yıl sonra');
  useEffect(() => { const w = wide(); world.current?.shift(w ? -120 : 0, w ? -24 : 40, w ? 1.14 : 1.42, false); }, [ready, lived]);
  useEffect(() => { const w = world.current; if (!w || !current || !me) return; w.load(current.lives, me.name); w.year(-1, 1.7, true); choose(-1); setH(-1); play(true); }, [current, ready, me]);
  useEffect(() => { world.current?.year(h, playing ? 1.7 : 0.8); }, [h]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { world.current?.pick(chosen); }, [chosen, current]);
  useEffect(() => {
    if (!playing || !current) return; if (h >= 10) { play(false); if (!seen.current) { seen.current = true; const t = setTimeout(() => showWhich(true), 1600); return () => clearTimeout(t); } return; }
    const t = setTimeout(() => setH((x) => x + 1), h < 0 ? 900 : 1700); return () => clearTimeout(t);
  }, [playing, h, current]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') showWhich(false); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);

  const y = Math.max(0, h), told = current && chosen >= 0 ? story(current.lives, chosen, born, Math.max(0, h)) : null, card = lived?.ahead.cards.find((c) => c.road === road);
  if (failed) return <main className="lifeFilm"><p className="lifeWait">Yollar açılamadı. <a href="/dashboard">Panele dön</a></p></main>;
  return (
    <main className="lifeFilm roads">
      <div className="lifeStage" ref={host} aria-hidden="true" />
      <header className="lifeTop">
        <a href="/dashboard"><ArrowLeft /> Panel</a>
        <strong>{me ? me.name + (born ? ', ' + born : '') : ''}</strong>
        <button disabled={!lived || !bundle} onClick={() => { play(false); showWhich(true); }}><Scale /> Ne olur?</button>
      </header>
      {lived && current && W && me && (
        <>
          <section className="lifeTip roadNow" aria-live="off">
            {W.length > 1 && <div className="roadTabs" role="tablist">{W.map((w) => <button key={w.road} role="tab" aria-selected={w.road === road} onClick={() => setRoad(w.road)}>{NAMES[w.road]}</button>)}</div>}
            <h2>{h < 0 ? 'Bugün' : title(y)}</h2>
            <dl>
              <div><dt>Kazanç, bugünkünün</dt><dd>{times(current.pay[y][1])}</dd><small>on kişiden sekizi {times(current.pay[y][0]).replace(' katı', '')} ile {times(current.pay[y][2])} arasında</small></div>
              <div><dt>Keyif, 100 üzerinden</dt><dd>{Math.round(current.mood[y])}</dd></div>
              <div><dt>Biriyle yaşıyor</dt><dd>%{Math.round(current.pair[y] * 100)}</dd></div>
              {road === 'doktora' && <div><dt>Bitirdi / bıraktı</dt><dd>%{pct(current, 'done', y)} / %{pct(current, 'left', y)}</dd></div>}
              {road === 'yukseklisans' && <div><dt>Bitirdi</dt><dd>%{pct(current, 'master', y)}</dd></div>}
              {road === 'kendi' && <div><dt>Hâlâ kendi işinde</dt><dd>%{Math.round(current.at[y][3] * 100)}</dd></div>}
            </dl>
          </section>
          <section className="lifeSay roadLife">
            {told ? (<><small>Hayatlardan biri</small><ol>{told.map((s) => <li key={s.age}><b>{label(s.age - born)}</b> {s.text}</li>)}</ol>{h >= 0 && <p>Kazancı bugünkünün {times(current.lives.pay[chosen * 11 + y] / current.unit)}, keyfi {Math.round(current.lives.mood[chosen * 11 + y])}.</p>}</>) : (
              <>{card ? <><small>Günlüğünden</small><p className="roadQuote">{card.quote.slice(0, 180)}</p></> : <p>{lived.ahead.cards.length ? 'Hiçbir şeyi değiştirmediğin hayatlar.' : 'Günlüğünde bir niyet geçince onun yolu da burada açılacak.'}</p>}<p className="roadTouch">Turunculuların hepsi {me.name === 'Sen' ? 'sensin' : me.name}. Birine dokun, hayatını oku.</p></>
            )}
          </section>
          <footer className="lifeTime">
            <button className="lifeGo" onClick={() => { if (h >= 10) { world.current?.year(-1, 1, true); setH(-1); play(true); } else play(!playing); }} aria-label={playing ? 'Durdur' : 'Oynat'}>{playing ? <Pause /> : <Play />}</button>
            <div className="roadTrack"><input type="range" min={0} max={10} value={y} aria-label="Yıl" aria-valuetext={title(y)} onChange={(e) => { play(false); setH(Number(e.target.value)); }} /><div aria-hidden="true">{[...Array(11).keys()].map((k) => <span key={k} className={k === y ? 'on' : ''}>{label(k)}</span>)}</div></div>
          </footer>
        </>
      )}
      {which && lived && bundle && me && (
        <div className="lifeVerdict" role="dialog" aria-modal="true" aria-label="Ne olur?">
          <button className="lifeClose" onClick={() => showWhich(false)} aria-label="Kapat" autoFocus><X /></button>
          <Which b={bundle} who={lived.who} W={lived.W} ahead={lived.ahead} advice={lived.W.length > 1 ? advise(bundle, lived.who, lived.W) : null} />
        </div>
      )}
      {(!ready || !lived) && <p className="lifeWait">Yazdıkların okunuyor, hayatlar yaşatılıyor…</p>}
    </main>
  );
}
function pct(w: Weighed, k: 'done' | 'left' | 'master', y: number) { const l = w.lives; let s = 0; for (let i = 0; i < l.n; i++) s += l[k][i * l.years + y]; return Math.round((s / l.n) * 100); }
