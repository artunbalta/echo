import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Footprints, Pause, Play, X } from 'lucide-react';
import TouchControls from '@/components/world/TouchControls';
import { createTouchControls } from '@/game/world/touchInput';
import { coarsePointer } from '@/lib/pointerKind';
import { toWhom, upper, withWhom } from './choice';
import { later, local } from './climate';
import { along, dayOf, inWords, stateAt, stops, type Life, type Way } from './days';
import { dir, from, gap, type Land, type V } from './land';
import { me, type Item, type Profile } from './memory';
import { cash, dayIn, gaps, moveName, moves, nights, staying, supposed, type Fact } from './move';
import type { Shot } from './scenes';
import type { Stage, Village } from './stage';
import { lasts, street, streetAround, villageOf } from './street';
import { NoPicture } from './NoPicture';
import { useWays } from './ways';
import { either, locale } from './tongue';

const MIN = 6e4, HOUR = 36e5, DAY = 864e5, DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }, cut = (s: string) => '“' + (s.length > 110 ? s.slice(0, 108).replace(/\s\S*$/, '') + '…' : s.replace(/[.]$/, '')) + '”', SHOWN = 6;
/** How near is there: a table stands before every door. */
const REACH: Record<string, number> = { veda: 3.4, bekle: 2.6, cik: 2.4, gir: 4.8 };
type Step = 'git' | 'bekle' | 'gir' | 'gez';
type Game = { step: Step; at: number; bye: boolean; over: boolean; /** Where the film stood, to come back to. */ back: number };
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * A move, lived in the village before it happens (C159): the city one leaves is one village and the city one goes to is another, each at its own hour, in
 * its own season. The hours in between are in neither. What is seen at a moment is worked out from the pages and from that moment and from nothing else, so
 * going to it straight away and watching up to it show the same. Walking it oneself is a game, and nothing of it is written in the diary.
 */
export default function Moving({ profile, id, place, home, works, close, show, save }: { profile: Profile; id: string; place: Village; home: string; /** They said they work where they live now. */ works: boolean; close: () => void; show: (page: string) => void; save: (i: Item) => boolean }) {
  const now = useMemo(() => Date.now(), [profile, id]), plan = useMemo(() => moves(profile, now, home, zone()).find((p) => p.id === id), [profile, id, home, now]), friends = useMemo(() => (plan ? staying(profile, plan.from).slice(0, 3) : []), [profile, plan]);
  const [way, choose] = useState<Way>('tasin'), [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), [at, tell] = useState(now), [mode, setMode] = useState<'watch' | 'play' | 'end'>('watch'), [, again] = useState(0), touch = useMemo(() => createTouchControls(), []), finger = useMemo(() => coarsePointer(), []);
  const life = (w: Way): Life | null => (plan ? { plan, way: w, works, friends } : null), clock = useRef(now), going = useRef(playing), cur = useRef(way), lives = useRef(life), game = useRef<Game | null>(null), seen = useRef(0), press = useRef<HTMLButtonElement>(null); going.current = playing; cur.current = way; lives.current = life;
  const days = useMemo(() => (plan ? stops({ plan, way: 'tasin', works, friends }, now) : []), [plan, works, friends, now]), list = useRef(days); list.current = days;
  const go = (t: number, stop = false) => { clock.current = t; seen.current = 0; tell(t); if (stop) play(false); };

  /** The film: two things that they do, and on to the next day worth going to. */
  function film(m: Stage, dt: number) {
    const l = lives.current(cur.current); if (!going.current || !l) return; const t = clock.current, s = stateAt(l, t), g = s.leg, land = m.lands[villageOf(l, s)]; if (!land) return;
    const sec = lasts(l, t, land), span = g.to - g.from, head = SHOWN / sec; let to = Math.max(t + 1, t + (dt / sec) * span); const k = along(g, to); if (g.road && sec > SHOWN * 2.4 && k > head && k < 1 - head) to = g.from + (1 - head) * span;
    const next = list.current.find((x) => x.at > t + 1); if (next && to >= next.at) seen.current = 0; else if (to >= g.to) { to = g.to; seen.current++; if (seen.current > 1) { if (!next) { play(false); return; } to = next.at; seen.current = 0; } }
    clock.current = to; if (Math.floor(to / (5 * MIN)) !== Math.floor(t / (5 * MIN))) tell(to);
  }
  const { host, stage, village, ready, failed, retry, name, goal, sign, tile } = useWays({
    key: plan ? id : '', place, home: plan?.from.city ?? '', away: plan?.same ? undefined : plan?.to.city, seasons: true, pals: friends.map((f) => f.split(' ')[0]), touch, finger, test: () => ({ clock, game, go }),
    tick: (m, dt) => (game.current ? live(game.current, m) : film(m, dt)),
    main: (m) => { const l = lives.current(cur.current); return !l ? null : game.current ? around(game.current, l, m) : street(l, clock.current, m.lands); },
    small: () => (mode === 'watch' ? (['tasin', 'kal'] as const).map((w): [string, (m: Stage) => Shot | null] => [w, (m) => { const l = lives.current(w); return l && street(l, clock.current, m.lands); }]) : []),
    goals: (m) => { const g = game.current, l = lives.current(cur.current); if (!g || g.over || !l) return null; const L = m.lands[landOf(g, l)]; return L ? spots(g, l, L).map((x) => x.at) : null; },
  });

  // ── walking it themselves ───────────────────────────────────────────────────────────────
  const landOf = (g: Game, l: Life): 0 | 1 => (l.plan.same ? 0 : g.step === 'git' ? 0 : g.step === 'gez' ? villageOf(l, stateAt(l, g.at)) : 1);
  /** Where there is to go, and what each is called. */
  function spots(g: Game, l: Life, L: Land): { at: V; text: string; is: string }[] {
    const p = l.plan, out: { at: V; text: string; is: string }[] = [], newer = p.same ? 'yeni' : 'ev', green = L.plan.benches[0];
    if (g.step === 'git') { if (friends[0] && !g.bye) { const k = L.site('kafe'); out.push({ at: from(k, k.depthM / 2 + 1.7, 0), text: either('Say goodbye to ' + friends[0].split(' ')[0], upper(withWhom(friends[0].split(' ')[0])) + ' vedalaş'), is: 'veda' }); } out.push(p.same ? { at: L.door(L.site('yeni'), 1.1), text: either('Go to the new home', 'Yeni eve git'), is: 'cik' } : { at: L.leave().in, text: either('Set off', 'Yola çık'), is: 'cik' }); }
    if (g.step === 'bekle') out.push({ at: green ? { x: green.x, y: green.y } : L.centre, text: either('Wait for the keys', 'Anahtarı bekle'), is: 'bekle' }); if (g.step === 'gir') out.push({ at: L.door(L.site(newer), 1.1), text: either('Go into your new home', 'Yeni evine gir'), is: 'gir' });
    if (g.step === 'gez') { const s = stateAt(l, g.at); out.push({ at: L.door(L.site(s.home === 'yeni' && p.same ? 'yeni' : 'ev'), 1.1), text: either('Home', 'Ev'), is: '' }, { at: green ? { x: green.x, y: green.y } : L.centre, text: either('Square', 'Meydan'), is: '' }); if (friends[0] && s.clock.id === p.from.id) { const k = L.site('kafe'); out.push({ at: from(k, k.depthM / 2 + 1.7, 0), text: friends[0].split(' ')[0], is: '' }); } }
    return out;
  }
  function around(g: Game, l: Life, m: Stage): Shot | null { const s = streetAround(l, g.at, m.lands, m.time, g.step === 'git' || g.step === 'gez'); return s && { ...s, id: s.id + g.step }; }
  function enter() {
    const m = village.current, l = lives.current(way); if (!m?.ready || !l) return; const p = l.plan, t = clock.current, s = stateAt(l, t), road = t >= p.leave && t < p.arrive, step: Step = l.way === 'kal' || t >= p.key + 20 * MIN ? 'gez' : t < p.leave ? 'git' : t < p.key && !road && p.key > p.arrive ? 'bekle' : road ? (p.key > p.arrive ? 'bekle' : 'gir') : 'gir';
    const g: Game = { step, at: road ? p.arrive : t, bye: false, over: false, back: t }, n = landOf(g, l), L = m.lands[n]; if (!L) return; const me = road ? null : street(l, t, m.lands)?.cast.find((a) => a.who === 'me' && a.act !== 'sit'), to = spots(g, l, L), far = to[to.length - 1].at, at = me ? me.at : s.home ? L.stand(to[0].at, far) : L.leave().in;
    game.current = g; tell(g.at); setMode('play'); m.enter(n, at, me ? me.to : s.home ? dir(at, far) : L.leave().facing + Math.PI);
  }
  function live(g: Game, m: Stage) {
    const b = m.body(), l = lives.current(cur.current); if (!b || !l || g.over) return; const L = m.lands[landOf(g, l)], p = l.plan; if (!L) return; const near = spots(g, l, L).find((x) => x.is && gap(b.at, x.at) < REACH[x.is === 'cik' && p.same ? 'gir' : x.is]); if (!near) return;
    if (near.is === 'veda') g.bye = true; else if (near.is === 'cik' && !p.same) { if (!m.lands[1]) return; const o = m.lands[1].leave(); g.at = p.arrive; g.step = p.key > p.arrive ? 'bekle' : 'gir'; m.enter(1, o.in, o.facing + Math.PI); } else if (near.is === 'bekle') { g.at = p.key; g.step = 'gir'; m.go(null); } else if (near.is === 'cik' && p.key > p.arrive) { g.at = p.arrive; g.step = 'bekle'; } else return finish(g, m);
    tell(g.at); again((n) => n + 1);
  }
  const told = (g: Game): string => { const p = plan!, n = nights(p); return either(`${p.same ? 'You are in your new home.' : 'You are in ' + p.to.city + '.'}${n > 0 ? ` In between you were without keys for ${n} ${n === 1 ? 'night' : 'nights'}.` : ''}${g.bye ? ` You said goodbye to ${friends[0].split(' ')[0]}.` : ''}`, `${p.same ? 'Yeni evindesin.' : upper(where(p.to.city)) + 'sın.'}${n > 0 ? ` Arada ${n} gece anahtarsız kaldın.` : ''}${g.bye ? ` ${upper(withWhom(friends[0].split(' ')[0]))} vedalaştın.` : ''}`); };
  function finish(g: Game, m: Stage) { g.over = true; g.at = plan!.key + 25 * MIN; m.go(null); tell(g.at); setMode('end'); save({ id: 'u-' + crypto.randomUUID(), kind: 'plays', src: 'Oyun', at: new Date().toISOString(), title: either('You played: ' + moveName(plan!), upper(moveName(plan!)) + ' oynandı'), text: told(g), links: [me] }); }
  function leave() { const g = game.current; game.current = null; village.current?.leave(); setMode('watch'); if (g) go(g.back, true); setTimeout(() => press.current?.focus(), 0); }
  useEffect(() => { if (mode === 'play' && (!ready || failed)) leave(); }, [ready, failed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mode === 'watch') return; const down = (e: KeyboardEvent) => { if (e.code === 'Escape') leave(); }; addEventListener('keydown', down); return () => removeEventListener('keydown', down); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const l = life(way); if (!plan || !l) return <p className="worldWait">{either('This move is no longer open. ', 'Bu taşınma artık açık değil. ')}<button className="subtle" onClick={close}>{either('Back to your world', 'Dünyana dön')}</button></p>;
  const w = inWords(l, at), s = stateAt(l, at), [begin, end] = dayOf(l, at), m = village.current, g = game.current, there = !m?.ready || !!m.lands[villageOf(l, s)], on = days.filter((d) => d.at <= at + MIN).at(-1), off = local(plan.to.zone, plan.arrive).off - local(plan.from.zone, plan.arrive).off, ways = [supposed(plan), gaps(plan)], money: [string, Fact | undefined, string][] = [[either('Rent', 'Kira'), last(plan.facts, 'kira'), plan.rent ? either(cash(plan.rent) + ' a month', 'ayda ' + cash(plan.rent)) : ''], [either('Deposit', 'Depozito'), last(plan.facts, 'depozito'), plan.deposit ? cash(plan.deposit) : '']];
  const line = (t: number) => { const x = inWords(l, t); return [x.city, x.doing, x.sky].filter(Boolean).join(', '); };
  const stopList = <ol>{days.map((d) => <li key={d.name}><button aria-pressed={on === d} onClick={() => go(d.at, true)}><time>{dayIn(stateAt(l, d.at).clock, d.at)}</time><span>{d.name}{d.said === false ? either(' (a guess)', ' (tahmin)') : ''}{failed && <small>{line(d.at)}</small>}</span></button></li>)}</ol>;
  return (
    <div className={'worlds choose moving ' + mode + (finger ? ' touch' : '')}>
      <div className="worldsCanvas" ref={host} aria-hidden="true" />
      <div className="worldMain" ref={stage}>
        {failed && <NoPicture again={retry} />}
        {ready && !failed && <>{[either('You', 'Sen'), ...friends.map((f) => f.split(' ')[0])].map((n, i) => <span key={i} className={'worldMe' + (i ? ' pal' : '')} ref={name(i)} aria-hidden="true">{n}</span>)}{mode === 'watch' && <span className="worldSign" ref={sign} aria-hidden="true" />}</>}
        {mode === 'watch' && (
          <>
            <header className="worldHead"><small>{w.day}</small><strong>{w.doing}</strong></header>
            <div className="worldYear"><strong>{w.clock}</strong><span>{w.city}</span>{w.sky && <span>{w.sky}</span>}</div>
            {s.leg.doing === 'yolda' && <p className="roadCard"><strong>{plan.from.city} → {plan.to.city}</strong><span>{plan.km >= 20 ? either('About ' + (Math.round(plan.km / 10) * 10).toLocaleString(locale()) + ' km', 'Yaklaşık ' + (Math.round(plan.km / 10) * 10).toLocaleString('tr-TR') + ' km') : ''}{plan.guess.yol ? either(', how long it takes is a guess', ', süresi tahmin') : ''}</span></p>}
            {ready && !there && <p className="roadCard" role="status"><strong>{plan.to.city}{either(': being made…', ' kuruluyor…')}</strong></p>}
            <footer className="worldFoot">
              <button className="lifeGo" onClick={() => { if (!playing && at >= (days.at(-1)?.at ?? 0) + 6 * HOUR) go(days[0].at); play(!playing); }} disabled={failed} aria-label={playing ? either('Pause', 'Durdur') : either('Play', 'Oynat')}>{playing ? <Pause /> : <Play />}</button>
              <button className="lifeGo" onClick={() => go(later(s.clock.zone, at, -1), true)} disabled={at < days[0].at + DAY / 2} aria-label={either('Back one day', "Bir gün geri")}><ChevronLeft /></button>
              <input type="range" min={0} max={Math.round((end - begin) / MIN) - 5} step={5} value={Math.round((at - begin) / MIN)} aria-label={either('Hour', "Saat")} aria-valuetext={`${w.day} ${w.clock}, ${w.city}, ${w.doing}`} onChange={(e) => go(begin + Number(e.target.value) * MIN, true)} />
              <button className="lifeGo" onClick={() => go(later(s.clock.zone, at, 1), true)} disabled={at > plan.key + 400 * DAY} aria-label={either('On one day', "Bir gün ileri")}><ChevronRight /></button>
              <button className="solid" ref={press} disabled={!ready || !there || failed} onClick={enter}><Footprints />{either(' Play it yourself', ' Sen oyna')}</button>
            </footer>
          </>
        )}
        {mode === 'play' && g && (
          <>
            <header className="worldHead"><small>{w.day}, {w.clock}</small><strong>{g.step === 'bekle' ? (plan.same ? either('You have no keys', 'Anahtarın yok') : either('You have arrived, without keys', 'Vardın, anahtarın yok')) : g.step === 'gir' ? either('You have the keys', 'Anahtar sende') : g.step === 'git' ? either('You are moving', 'Taşınıyorsun') : w.city}</strong></header>
            <button className="worldOut subtle" onClick={leave}><X />{either(' Leave', ' Çık')}</button>
            {(m && m.lands[landOf(g, l)] ? spots(g, l, m.lands[landOf(g, l)]!) : []).map((x, i) => <button key={x.text} className="worldGoal" ref={goal(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => village.current?.go(x.at)}>{x.text}</button>)}
            {finger && <TouchControls handle={touch} />}
          </>
        )}
        {mode === 'end' && g && <div className="worldAsk worldEnd" role="status"><strong>{told(g)}</strong><span>{either('This was a game. It was not written in your diary.', 'Bu bir oyundu. Günlüğüne yazılmadı.')}</span><div className="flexLine"><button className="solid" autoFocus onClick={leave}>{either('Go back', 'Geri dön')}</button></div></div>}
      </div>
      {mode === 'watch' && (
        <aside className="worldSide">
          <header><strong>{moveName(plan)}</strong><span>{plan.sure ? '' : either('You are thinking about it. ', 'Düşünüyorsun. ')}{dayIn(plan.from, plan.leave, { year: 'numeric', weekday: 'long' })}</span><div><button className="subtle" onClick={close}><X />{either(' Close', ' Kapat')}</button></div></header>
          <div className="worldTiles">{(['tasin', 'kal'] as const).map((k) => { const x = inWords(life(k)!, at); return <button key={k} ref={tile(k)} className={k === way ? 'on' : ''} aria-pressed={k === way} onClick={() => { choose(k); seen.current = 0; }}><b>{k === 'tasin' ? either('If you move', 'Taşınırsan') : either('If you stay', 'Kalırsan')}</b><span>{x.city === either('On the way', 'Yolda') ? x.doing : x.city + ', ' + x.doing[0].toLocaleLowerCase(locale()) + x.doing.slice(1)}</span></button>; })}</div>
          <div className="chooseWhy">
            <h3>{either('Days', 'Günler')}</h3>
            {stopList}
            {ways[1].length > 0 && <><h3>{either('Watch out', 'Dikkat')}</h3>{ways[1].map((x) => <p key={x}>{x}</p>)}</>}
            {ways[0].length > 0 && <><h3>{either('What did I assume?', 'Neyi varsaydım?')}</h3><p>{ways[0].join(' ')}</p></>}
            {money.some(([, f]) => f) && <><h3>{either('Money', 'Para')}</h3><ul>{money.map(([n, f, x]) => f && x && <li key={n}><button onClick={() => show(f.page)}>{n}: {x}<small>{new Date(f.at).toLocaleDateString(locale(), DATE)}</small></button></li>)}</ul></>}
            {!plan.same && <><h3>{either('Distance', 'Uzaklık')}</h3><p>{plan.km >= 20 ? either(`About ${(Math.round(plan.km / 10) * 10).toLocaleString(locale())} km. `, `Yaklaşık ${(Math.round(plan.km / 10) * 10).toLocaleString('tr-TR')} km. `) : ''}{off ? either(`A time difference of ${(Math.abs(off) / 60).toLocaleString(locale())} ${Math.abs(off) === 60 ? 'hour' : 'hours'}. `, `Saat farkı ${Math.abs(off) / 60 % 1 ? (Math.abs(off) / 60).toLocaleString('tr-TR') : Math.abs(off) / 60} saat. `) : either('Same time. ', 'Saat aynı. ')}{friends.length ? either(`Staying in ${plan.from.city}: ${friends.map((f) => f.split(' ')[0]).join(', ')}.`, `${friends.map((f) => f.split(' ')[0]).join(', ')} ${where(plan.from.city)} kalıyor.`) : ''}</p></>}
            <h3>{either('What is it based on?', 'Neye dayanıyor?')}</h3>
            <ul>{plan.facts.filter((f, i, a) => a.findIndex((x) => x.quote === f.quote) === i).map((f) => <li key={f.page + f.quote}><button onClick={() => show(f.page)}>{cut(f.quote)}<small>{new Date(f.at).toLocaleDateString(locale(), DATE)}</small></button></li>)}</ul>
            <h3>{either('What do I not know?', 'Neyi bilmiyorum?')}</h3>
            <p>{either('I do not know the weather, I drew it by the season. ', 'Havayı bilmiyorum, mevsime göre canlandırdım. ')}{!plan.work && !plan.remote ? either('You did not say what you will do there. ', 'Orada ne yapacağını söylemedin. ') : ''}{either('I also do not know what your home and neighbourhood are like.', 'Evin ve mahallenin nasıl olduğunu da bilmiyorum.')}</p>
          </div>
        </aside>
      )}
      {!ready && !failed && <p className="worldWait">{either('Making your world…', 'Dünyan kuruluyor…')}</p>}
    </div>
  );
}
const last = (f: Fact[], part: Fact['part']) => f.filter((x) => x.part === part).at(-1);
/** "Londra’da", "Paris’te". */
const where = (n: string) => n + '’' + (/[fstkçşhp]$/iu.test(n) ? 't' : 'd') + toWhom(n).slice(-1);
