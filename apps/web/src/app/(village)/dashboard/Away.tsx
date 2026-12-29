import { useMemo, useRef, useState } from 'react';
import { ExternalLink, Pause, Play, X } from 'lucide-react';
import { createTouchControls } from '@/game/world/touchInput';
import { coarsePointer } from '@/lib/pointerKind';
import type { Profile } from './memory';
import { chain, dated, doubt, heading, known, review, type Source, type Version } from './outside';
import { NoPicture } from './NoPicture';
import type { Village } from './stage';
import { ADAY, NAMES, WEEK, week, type Week } from './week';
import { useWays } from './ways';
import { either, locale } from './tongue';

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }, cut = (s: string) => '“' + (s.length > 110 ? s.slice(0, 108).replace(/\s\S*$/, '') + '…' : s.replace(/[.]$/, '')) + '”', asks = (v: Version) => (v.fields.status === 'withdrawn' ? either('Withdrawn', 'Geri çekildi') : v.fields.onsiteDays === undefined ? either('Says nothing of days', 'Gün yazmıyor') : v.fields.onsiteDays ? either(`${v.fields.onsiteDays} days a week`, `Haftada ${v.fields.onsiteDays} gün`) : either('Remote', 'Uzaktan'));
/** Something out there that changed what is open to them, and a week of it beside a week without it (C156). */
export default function Away({ profile, source, place, home, close, show }: { profile: Profile; source: Source; place: Village; home: string; close: () => void; show: (page: string) => void }) {
  const [then, back] = useState<number | null>(null), [pick, choose] = useState(''), [playing, play] = useState(true), [day, tell] = useState(0), clock = useRef(0), shown = useRef(-1), touch = useMemo(() => createTouchControls(), []), finger = useMemo(() => coarsePointer(), []), now = Date.now();
  const latest = useMemo(() => review(profile, source, Date.now()), [profile, source]), r = (then === null ? latest : review(profile, source, then)) ?? latest, days = r?.now.fields.onsiteDays, open = r?.now.fields.status === 'open' && days !== undefined;
  const all: [string, string, string, Week][] = !r ? [] : [...(open ? [['orada', r.source.entity.name, days ? either(`${days} days a week there`, `Haftada ${days} gün orada`) : either('Remote', 'Uzaktan'), { id: 'orada', days, ...(r.days !== undefined ? { most: r.days } : {}) }] as [string, string, string, Week]] : []), ['evden', r.instead ? either('Remote project', 'Uzaktan proje') : either('Going on like this', 'Böyle devam'), either('Every day from home', 'Her gün evden'), { id: 'evden', days: 0 }]], on = all.find(([k]) => k === pick) ?? all[0];
  const cur = useRef(on), list = useRef(all), going = useRef(playing); cur.current = on; list.current = all; going.current = playing;
  const v = useWays({
    key: source.policy.sourceId, place, home, pals: [], touch, finger, test: () => ({ clock }), main: (m) => (cur.current ? week(cur.current[3], clock.current, m.lands[0]) : null), small: () => all.map(([k]) => [k, (m) => { const x = list.current.find(([y]) => y === k); return x ? week(x[3], clock.current, m.lands[0]) : null; }]),
    tick: (_, dt) => { if (!going.current) return; clock.current = (clock.current + dt / ADAY) % WEEK; const n = Math.floor(clock.current * 4); if (n !== shown.current) { shown.current = n; tell(clock.current); } },
  });
  if (!r || !latest || !on) return <p className="worldWait">{either('Nothing is left here that changed. ', 'Burada değişen bir şey kalmadı. ')}<button className="subtle" onClick={close}>{either('Back to your world', 'Dünyana dön')}</button></p>;
  const past = known(source, now), name = NAMES[Math.min(6, Math.floor(day))];
  return (
    <div className={'worlds choose watch' + (finger ? ' touch' : '')}>
      <div className="worldsCanvas" ref={v.host} aria-hidden="true" />
      <div className="worldMain" ref={v.stage}>
        {v.failed && <NoPicture again={v.retry} />}
        {v.ready && !v.failed && <><span className="worldMe" ref={v.name(0)} aria-hidden="true">{either('You', 'Sen')}</span><span className="worldSign" ref={v.sign} aria-hidden="true" /></>}
        <header className="worldHead"><small>{on[0] === 'orada' ? (r.road.state === 'girdi' ? either('A week of yours', 'Bir haftan') : either('A week of yours if you get in', 'Kabul edilirsen bir haftan')) : either('A week of yours', 'Bir haftan')}{then !== null ? either(', with what I knew on ' + new Date(then).toLocaleDateString(locale(), DATE), ', ' + new Date(then).toLocaleDateString('tr-TR', DATE) + ' günü bildiğimle') : ''}</small><strong>{on[1]}</strong></header>
        <div className="worldYear"><strong>{name}</strong><span>{on[2]}</span></div>
        <footer className="worldFoot">
          <button className="lifeGo" disabled={v.failed} onClick={() => play(!playing)} aria-label={playing ? either('Pause', 'Durdur') : either('Play', 'Oynat')}>{playing ? <Pause /> : <Play />}</button>
          <input type="range" min={0} max={WEEK - 0.01} step={0.25} value={day} aria-label={either('Day', "Gün")} aria-valuetext={name} onChange={(e) => { clock.current = Number(e.target.value); tell(clock.current); play(false); }} />
        </footer>
      </div>
      <aside className="worldSide">
        <header><strong>{heading(r)}</strong><span>{r.source.entity.name}</span><div><button className="subtle" onClick={close}><X />{either(' Close', ' Kapat')}</button></div></header>
        <div className="worldTiles">{all.map(([k, title, says]) => <button key={k} ref={v.tile(k)} className={k === on[0] ? 'on' : ''} aria-pressed={k === on[0]} onClick={() => choose(k)}><b>{title}</b><span>{says}</span></button>)}</div>
        <div className="chooseWhy">
          <h3>{either('What is it based on?', 'Neye dayanıyor?')}</h3>
          <p>{chain(r, now).join(' ')}</p>
          <ul>{[r.limit, r.road].filter((q) => !!q).map((q) => <li key={q!.quote}><button onClick={() => show(q!.page)}>{cut(q!.quote)}<small>{new Date(q!.at).toLocaleDateString(locale(), DATE)}</small></button></li>)}</ul>
          <p><a href={r.source.policy.url} target="_blank" rel="noreferrer noopener">{r.source.policy.publisher} <ExternalLink aria-hidden="true" /></a> {doubt(r, now)}</p>
          {r.source.policy.notice && <p>{r.source.policy.notice}</p>}
          {past.length > 1 && <><h3>{either('What did I know, and when?', 'Ne zaman ne biliyordum?')}</h3><ol>{past.map((x, i) => { const end = i === past.length - 1, at = end ? null : Date.parse(x.knownAt), is = then === at; return <li key={x.n}><button aria-pressed={is} disabled={!end && !review(profile, source, at!)} onClick={() => back(at)}><time>{new Date(x.knownAt).toLocaleDateString(locale(), DATE)}</time><span>{asks(x)}</span></button></li>; })}</ol></>}
          <h3>{either('What do I not know?', 'Neyi bilmiyorum?')}</h3>
          <p>{r.road.state === 'girdi' ? '' : either('Whether they will take you. ', 'Seni kabul edip etmeyeceklerini. ')}{open && days ? either('Which days they are; I spread them over the week.', 'Hangi günler olduğunu; haftaya yaydım.') : ''}{r.now.fields.deadlineAt && open ? either(` The last day to apply is ${dated(r.now.fields.deadlineAt)}.`, ` Son başvuru ${dated(r.now.fields.deadlineAt)}.`) : ''}</p>
        </div>
      </aside>
      {!v.ready && !v.failed && <p className="worldWait">{either('Your world is being built…', 'Dünyan kuruluyor…')}</p>}
    </div>
  );
}
