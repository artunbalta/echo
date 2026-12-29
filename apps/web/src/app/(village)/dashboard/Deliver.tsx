import { useMemo, useRef, useState } from 'react';
import { Copy, Pause, Play, X } from 'lucide-react';
import { createTouchControls } from '@/game/world/touchInput';
import { coarsePointer } from '@/lib/pointerKind';
import { seen, type Company } from '@/lib/desk/people';
import { crew, DAY, lastOf, type Crew } from './crew';
import { ledger, nth, story, view, type Way } from './deals';
import { asks, covered, date, decision, draft, granted, heard, onDay, sources, stands, tight, unsure, wayName, who } from './dealsays';
import { Words } from './Firm';
import { Unsure } from './FirmDeals';
import type { Village } from './stage';
import { NoPicture } from './NoPicture';
import { useWays } from './ways';
import { either, locale } from './tongue';
import { worded } from './words';

/**
 * A delivery, lived in the village (C163): each way it could go in a window of its own, all of them on the same working day. Whoever looks
 * sees only what may be counted from what they may hear. Nothing is sent, booked or decided here: what they choose stands ready in the
 * company's box, and is said by their own press.
 */
export default function Deliver({ c: all, own, id, place, home, now, sample, close, say }: { c: Company; own: string; id: string; place: Village; home: string; now: number; sample: boolean; close: () => void; /** Lays a sentence ready for the company. */ say: (text: string) => void }) {
  const clock = useRef(1), going = useRef(true), [pick, choose] = useState<Way['id'] | null>(null), [then, back] = useState<number | null>(null), [playing, play] = useState(true), [n, tell] = useState(1), [copied, copy] = useState(false), touch = useMemo(() => createTouchControls(), []), finger = useMemo(() => coarsePointer(), []);
  const c = useMemo(() => seen(all, own), [all, own]), L = useMemo(() => ledger(c, then ?? now), [c, then, now]), v = useMemo(() => view(L, c, id, then ?? now), [L, c, id, then, now]), steps = useMemo(() => story(all, own, id, now), [all, own, id, now]);
  const ways = v?.ways ?? [], w = ways.find((x) => x.id === pick) ?? ways[0], name = (x?: string | null) => who(L, c, x, own), long = Math.max(1, ...ways.map((x) => (v ? lastOf(v, x) : 1))), run = useRef(long); run.current = long; going.current = playing;
  // Whoever has a part in any of the ways has a place in all of them.
  const cast = [...new Set(ways.flatMap((x) => x.plan.jobs.filter((j) => j.deal.startsWith(id) && !j.off).flatMap((j) => j.hands)))], pals = useRef<string[]>([]); pals.current = cast.filter((h) => h !== own).slice(0, 5).map((h) => who(L, c, h));
  const as = Object.fromEntries(cast.filter((h) => h !== own).slice(0, 5).map((h, i): [string, string] => [h, 'p' + i]).concat(cast.includes(own) ? [[own, 'me']] : []));
  const crews = useRef(new Map<string, Crew>()); crews.current = new Map(v ? ways.map((x) => [x.id, { id: id + x.id, w: x, v, as, sign: (d: number, over: boolean) => { const at = nth(v.plan, d), late = v.deal.due && at > v.deal.due.day; return over ? { text: either('Ready to deliver', 'Teslime hazır'), on: true } : late ? { text: either('The promised day has passed', 'Söz verilen gün geçti'), on: true } : { text: onDay(L, v, x, d, name).hands.length ? '' : onDay(L, v, x, d, name).text }; } }]) : []); const cur = useRef(''); cur.current = w?.id ?? '';
  const last = useRef(-1), { host, stage, ready, failed, retry, name: tag, sign, tile } = useWays({
    key: id, place, home, pals: pals.current, touch, finger, test: () => ({ clock }),
    tick: (_, dt) => { if (going.current) { clock.current += dt / DAY; if (clock.current > run.current + 1.6) clock.current = 1; } const d = Math.min(run.current, Math.floor(clock.current)); if (d !== last.current) tell((last.current = d)); },
    main: (m) => { const x = crews.current.get(cur.current); return x ? crew(x, clock.current, m.lands[0]) : null; },
    small: () => [...crews.current.keys()].map((k) => [k, (m) => { const x = crews.current.get(k); return x ? crew(x, clock.current, m.lands[0]) : null; }]),
  });
  if (!v || !w) return <p className="worldWait">{either('This delivery is no longer open. ', 'Bu teslim artık açık değil. ')}<button className="subtle" onClick={close}>{either('Go back', 'Geri dön')}</button></p>;
  const day = nth(v.plan, n), here = onDay(L, v, w, n, name), note = draft(L, c, v, w, own), done = decision(v, w), words = sources(c, v.deal), off = unsure(L, c, v.deal, own), hang = tight(v), days = Array.from({ length: Math.min(long, 15) }, (_, i) => i + 1), rows = cast.map((h) => ({ h, cells: days.map((d) => w.run.used.filter((u) => u.n === d && u.hand === h)) })).filter((r) => r.cells.some((x) => x.length));
  const go = (d: number) => { clock.current = d + 0.5; tell((last.current = d)); play(false); };
  return (
    <div className={'worlds choose deliver' + (finger ? ' touch' : '')}>
      <div className="worldsCanvas" ref={host} aria-hidden="true" />
      <div className="worldMain" ref={stage}>
        {failed && <NoPicture what={either('The village', 'Köy')} again={retry} />}
        {ready && !failed && <>{[either('You', 'Sen'), ...pals.current].map((x, i) => <span key={i} className={'worldMe' + (i ? ' pal' : '')} ref={tag(i)} aria-hidden="true">{x}</span>)}<span className="worldSign" ref={sign} aria-hidden="true" /></>}
        <header className="worldHead"><small>{v.deal.name}{v.deal.due ? either(', promised for ', ', söz ') + date(v.deal.due.day, true) : ''}{then !== null ? either('. With what was known on ' + new Date(then).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }), '. ' + new Date(then).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' günü bilinenle') : ''}</small><strong>{wayName(v, w, name)}: {stands(v, w)}</strong></header>
        <div className="worldYear"><strong>{date(day, true)}</strong><span>{here.text}</span></div>
        <footer className="worldFoot"><button className="lifeGo" disabled={failed} onClick={() => play(!playing)} aria-label={playing ? either('Pause', 'Durdur') : either('Play', 'Oynat')}>{playing ? <Pause /> : <Play />}</button><input type="range" min={1} max={long} value={n} aria-label={either('Day', "Gün")} aria-valuetext={date(day, true) + ', ' + here.text} onChange={(e) => go(Number(e.target.value))} /></footer>
      </div>
      <aside className="worldSide">
        <header><strong>{v.deal.name}</strong><span>{v.deal.due ? either('Promised for ' + date(v.deal.due.day, true), date(v.deal.due.day, true) + ' için söz verildi') : either('No promised day was told', 'Söz verilen gün söylenmedi')}</span><div><button className="subtle" onClick={close}><X />{either(' Close', ' Kapat')}</button></div></header>
        <div className="worldTiles">{ways.map((x) => <button key={x.id} ref={tile(x.id)} className={x === w ? 'on' : ''} aria-pressed={x === w} onClick={() => choose(x.id)}><b>{wayName(v, x, name)}</b><span>{stands(v, x)}</span></button>)}</div>
        <div className="chooseWhy">
          <table className="crewDays"><thead><tr><th />{days.map((d) => { const at = nth(v.plan, d); return <th key={d} className={(d === n ? 'on' : '') + (at === v.deal.due?.day ? ' due' : '')}><button onClick={() => go(d)} aria-label={date(at, true)}>{Number(at.slice(8))}</button></th>; })}</tr></thead><tbody>{rows.map((r) => <tr key={r.h}><th scope="row">{name(r.h)}</th>{r.cells.map((x, i) => { const mine = x.filter((u) => u.deal.startsWith(id)).reduce((s, u) => s + u.min, 0), more = x.reduce((s, u) => s + u.min, 0) - mine, most = Math.max(60, w.plan.hands.find((h) => h.id === r.h)?.min ?? 0, mine + more); return <td key={i} title={mine ? `${name(r.h)}, ${date(nth(v.plan, i + 1))}: ${Math.round(mine / 6) / 10} ${either('hours', 'saat')}` : undefined}>{mine > 0 && <i style={{ height: (100 * mine) / most + '%' }} />}{more > 0 && <u style={{ height: (100 * more) / most + '%' }} />}</td>; })}</tr>)}</tbody></table>
          {v.gaps.filter((g) => !covered(g, off)).map((g, i) => <p key={i}>{asks(L, c, v.deal, g, own)}</p>)}
          {hang && w.id === 'simdi' && <p>{hang}</p>}
          {done && !sample && then === null && <button className="solid" onClick={() => say(done.text)}>{done.label}</button>}
          {note && <><h3>{either('A message for ' + note.to, note.to + ' için mesaj')}</h3><p className="crewNote">{note.text}</p><button className="subtle" onClick={() => void navigator.clipboard.writeText(note.text).then(() => { copy(true); setTimeout(() => copy(false), 2500); }, () => {})}><Copy /> {copied ? either('Copied', 'Kopyalandı') : either('Copy it, you send it', 'Kopyala, sen gönder')}</button></>}
          {off.length > 0 && !sample && then === null && <><h3>{either('I am not sure', 'Emin değilim')}</h3><Unsure L={L} c={c} d={v.deal} own={own} say={say} /></>}
          <h3>{either('How did I hear it?', 'Nasıl duydum?')}</h3>
          <ul className="crewTaken crewHeard">{heard(L, c, v.deal, own).map((x) => <li key={x.id}><span>{x.text}</span>{!sample && then === null && <button className="subtle" onClick={() => say(x.fix)}>{either('Wrong', 'Yanlış')}</button>}</li>)}</ul>
          <h3>{either('What did I assume?', 'Neyi varsaydım?')}</h3>
          <ul className="crewTaken">{granted(L, c, v, w, own, then ?? now).map((s) => <li key={s}>{s}</li>)}</ul>
          {steps.length > 1 && <><h3>{either('What did I know, and when?', 'Ne zaman ne biliyordum?')}</h3><ol>{steps.map((s, i) => { const now_ = i === steps.length - 1, is = now_ ? then === null : then === s.at; return <li key={s.told}><button aria-pressed={is} onClick={() => { back(now_ ? null : s.at); choose(null); }}><time>{new Date(s.at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}</time><span>{s.day ? either('I said ' + date(s.day), date(s.day) + ' diyordum') : either('It could not be counted yet', 'Henüz sayılamıyordu')}</span></button></li>; })}</ol></>}
          <h3>{either('What is it based on?', 'Neye dayanıyor?')}</h3>
          <Words words={words.slice(0, 12)} c={c} now={now} />
          <p className="crewMoney">{either(Math.round(w.end.min / 6) / 10 + ' hours of work', Math.round(w.end.min / 6) / 10 + ' saat iş')}{w.end.hours !== undefined ? ', ' + Math.round(w.end.hours).toLocaleString(locale()) + ' ' + worded(L.rates[0]?.money ?? '') : ''}{w.end.spent ? either('; and expenses of ' + w.end.spent.toLocaleString(locale()) + ' ' + worded(v.deal.spend[0]?.money ?? ''), '; ayrıca ' + w.end.spent.toLocaleString('tr-TR') + ' ' + (v.deal.spend[0]?.money ?? '') + ' masraf') : ''}.</p>
        </div>
      </aside>
      {!ready && !failed && <p className="worldWait">{either('The village is being built…', 'Köy kuruluyor…')}</p>}
    </div>
  );
}
