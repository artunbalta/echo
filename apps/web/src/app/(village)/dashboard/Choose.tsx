import { useEffect, useMemo, useRef, useState } from 'react';
import { Footprints, Pause, Play, X } from 'lucide-react';
import TouchControls from '@/components/world/TouchControls';
import { createTouchControls } from '@/game/world/touchInput';
import { coarsePointer } from '@/lib/pointerKind';
import { choices, dayOf, ends, gap as short, most, news, spell, toWhom, upper, wayName, ways, withWhom, type Choice } from './choice';
import { course, legAt, LONG, outing, outingOf, stands, type Outing } from './course';
import { dir, from, gap, turn as turned, villagesOf, type V } from './land';
import { me, type Item, type Profile } from './memory';
import { seatAt, sits, turnOf, type Actor, type Shot } from './scenes';
import type { Stage, Village, Window } from './stage';

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' };

type Game = { spent: number; with: number; work: number; at: 'istek' | 'is' | ''; been: boolean; over: boolean; hour: number };
/**
 * A choice that hangs on time, lived in the village (C155): each way of spending the same hours in a window of its own, all of them at the
 * same minute. How it stood before a page changed it can be gone back to, somebody's word can be taken out of it, and they can walk it
 * themselves. What is walked here is a game: nothing of it is written in the diary.
 */
export default function Choose({ profile, id, place, home, close, show, save }: { profile: Profile; id: string; place: Village; /** The city they live in: by the sea, or not. */ home: string; close: () => void; show: (page: string) => void; save: (i: Item) => boolean }) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), tiles = useRef(new Map<number, HTMLElement>()), stageRef = useRef<Stage | null>(null), clock = useRef(0), going = useRef(true), marks = useRef<(HTMLElement | null)[]>([]), names = useRef<(HTMLElement | null)[]>([]), goals = useRef<(HTMLElement | null)[]>([]), last = useRef<Shot | null>(null), game = useRef<Game | null>(null);
  const [ready, drawn] = useState(false), [failed, fail] = useState(false), [pick, choose] = useState<number | null>(null), [then, back] = useState<number | null>(null), [sure, trust] = useState(true), [playing, play] = useState(true), [minute, tell] = useState(0), [mode, setMode] = useState<'watch' | 'play' | 'end'>('watch'), [, again] = useState(0), touch = useMemo(() => createTouchControls(), []), finger = useMemo(() => coarsePointer(), []);
  const latest = useMemo(() => choices(profile, Date.now()).find((c) => c.id === id), [profile, id]), c = useMemo(() => (then === null ? latest : choices(profile, then).find((x) => x.id === id)) ?? latest, [profile, id, then, latest]);
  const hang = c?.hangs.reduce((s, f) => s + f.min, 0) ?? 0, w = useMemo(() => (c ? (sure ? c.now : { ...c.now, taken: Math.max(0, c.now.taken - hang) }) : null), [c, sure, hang]), all = c && w ? ways(c) : [], fits = w ? most(w) : 0, first = all.includes(fits) ? fits : (all.find((m) => m === (c?.want ?? 60)) ?? all[0] ?? 0), on = pick !== null && all.includes(pick) ? pick : first;
  const outs = useRef(new Map<number, Outing>()); outs.current = new Map(c && w ? all.map((m) => [m, outingOf(c.id, w, m, c.facts, sure)]) : []); const cur = useRef(on), win = useRef(w), ch = useRef(c); cur.current = on; win.current = w; ch.current = c; going.current = playing;
  const mate = c?.who[0] ?? '', helper = c?.facts.find((f) => f.part === 'taken')?.who ?? '', pals = useRef([mate, helper]); pals.current = [mate ? upper(mate) : 'Arkadaşın', helper ? upper(helper) : 'Yardımcı'];

  useEffect(() => {
    if (!host.current || !id) return; let gone = false, m: Stage | null = null; const el = host.current;
    void import('./stage').then(({ Stage }) => {
      if (gone) return; try { m = stageRef.current = new Stage(el, place, [villagesOf(home, '')[0], null], pals.current, touch); } catch { fail(true); return; } m.onFirst = () => drawn(true); m.onFail = () => fail(true); let shown = -1;
      m.tick = (dt) => { if (game.current) return live(game.current, m!, dt); const x = win.current; if (!going.current || !x) return; clock.current += (dt / LONG) * x.capacity; if (clock.current > x.capacity * 1.16) clock.current = 0; const n = Math.min(x.capacity, Math.floor(clock.current / 5) * 5); if (n !== shown) tell((shown = n)); };
      m.onMain = (put) => {
        const g = game.current, s = last.current, box = stage.current!, W = box.clientWidth, H = box.clientHeight, tags: [number, number, number][] = [], move = (e: HTMLElement | null | undefined, p: V | null, up: number, keep = false) => {
          if (!e) return; let shows = !!p, x = 0, y = 0, way = ''; if (p) { const q = put(p, up); x = q.ahead ? q.x : W - q.x; y = q.y; const half = e.offsetWidth / 2 + 10, out = !q.ahead || x < half || x > W - half; if (keep) { if (out) way = x < W / 2 ? '‹' : '›'; x = Math.min(W - half, Math.max(half, x)); y = Math.min(H - 60, Math.max(finger ? 176 : 70, y)); } else { shows = q.ahead && x > 0 && x < W && y > 0 && y < H; /* Two names never stand on each other. */ if (shows) { for (const [X, Y, other] of tags) if (Math.abs(X - x) < half + other - 14 && Math.abs(Y - y) < 20) y = Y - 21; tags.push([x, y, half]); } } }
          e.style.opacity = shows ? '1' : '0'; if (keep) e.dataset.way = way; if (shows) e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
        };
        const own = g && m!.body(), at = (who: string) => s?.cast.find((a) => a.who === who && a.tag), tall = (a?: Actor) => (a?.seat ? 1.55 : 2.05) + (a?.on ?? 0); move(names.current[0], own ? own.at : (at('me')?.at ?? null), own ? 2.15 : tall(at('me'))); ['p0', 'p1'].forEach((k, i) => move(names.current[i + 1], at(k)?.at ?? null, tall(at(k))));
        const sign = s?.signs[0], e = marks.current[0]; if (e && sign && e.textContent !== sign.text) e.textContent = sign.text; e?.classList.toggle('on', !!sign?.on); move(e, g ? null : (sign?.at ?? null), sign?.up ?? 0); if (g && !g.over) { const L = m!.lands[0], p = spots(L); move(goals.current[0], p.istek, 3.4, true); move(goals.current[1], p.is, 3.4, true); }
      };
      m.show(panes()); if (process.env.NODE_ENV !== 'production' || location.hash === '#test') Object.assign(window, { __choose: { stage: m, clock, game, last } });
    }).catch(() => { if (!gone) fail(true); });
    return () => { gone = true; m?.dispose(); stageRef.current = null; drawn(false); };
  }, [id, home]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = all.join();
  function panes(): Window[] {
    const s = stageRef.current!, small: Window[] = mode === 'watch' ? [...outs.current.keys()].flatMap((k) => { const el = tiles.current.get(k); return el ? [{ el, read: () => { const o = outs.current.get(k); return s.ready && o ? outing(o, clock.current, s.lands[0]) : null; } }] : []; }) : [];
    return [...small, { el: stage.current!, main: true, read: () => { const o = outs.current.get(cur.current); return (last.current = !s.ready || !o ? null : game.current ? scene(game.current, o, s) : outing(o, clock.current, s.lands[0])); } }];
  }
  useEffect(() => { if (stageRef.current && stage.current) stageRef.current.show(panes()); }, [list, mode, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── walking it themselves ───────────────────────────────────────────────────────────────
  const where = () => outs.current.get(cur.current)?.where ?? 'yol';
  /** Where each of the two is done. */
  function spots(L: Stage['lands'][0]) { const k = L.site(where() === 'sahne' ? 'sahne' : where() === 'kapi' ? 'ev' : 'kafe'), i = L.site('is'); return { istek: where() === 'yol' ? L.leave().in : from(k, k.depthM / 2 + 1.7, 0), is: from(i, i.depthM / 2 + 1.7, 0) }; }
  function enter() { const m = stageRef.current; if (!m?.ready || !w) return; const L = m.lands[0], { istek, is } = spots(L), at = L.stand(istek, is), u = dir(at, istek), v = turned(dir(at, is) - u); game.current = { spent: 0, with: 0, work: 0, at: '', been: false, over: false, hour: 0.4 }; tell(0); setMode('play'); m.enter(0, at, u + v / 2); }
  function live(g: Game, m: Stage, dt: number) {
    const b = m.body(), x = win.current; if (!b || !x || g.over) return; const p = spots(m.lands[0]), at = gap(b.at, p.istek) < 3.4 ? 'istek' : gap(b.at, p.is) < 3.4 ? 'is' : '', step = (dt / LONG) * x.capacity * 1.4, half = (x.travel ?? 0) / 2, room = () => Math.max(0, x.capacity - g.spent);
    // The hours run only where they are spent; the way there and back is counted once each time it is gone.
    if (at === 'istek' && g.at !== 'istek') { g.spent += Math.min(room(), half); g.been = true; } if (g.been && g.at === 'istek' && at !== 'istek') g.spent += Math.min(room(), half);
    g.at = at; if (at) { const t = Math.min(step, room(), at === 'is' ? Math.max(0, x.need - x.taken - g.work) : Infinity); g.spent += t; if (at === 'is') g.work += t; else g.with += t; } g.hour = 0.4 + 0.26 * (g.spent / x.capacity); tell(Math.floor(g.spent)); if (room() <= 0.01) finish();
  }
  function finish() {
    const g = game.current, x = win.current, k = ch.current; if (!g || g.over || !x || !k) return; g.over = true; stageRef.current?.go(null); setMode('end');
    save({ id: 'u-' + crypto.randomUUID(), kind: 'plays', src: 'Oyun', at: new Date().toISOString(), title: (dayOf(k) ? dayOf(k) + ' gününü' : 'Bu kararı') + ' oynadın', text: told(g).join(' '), links: [me] });
  }
  const told = (g: Game): string[] => { const x = win.current!, rest = Math.max(0, Math.round(x.need - x.taken - g.work)); return [g.with >= 1 ? `${mate ? upper(withWhom(mate)) + ' ' : 'Ona '}${spell(Math.round(g.with))} ayırdın.` : 'Bütün vaktini işe ayırdın.', rest ? `${upper(spell(rest))} iş kaldı.` : 'İş bitti.']; };
  function leave() { game.current = null; stageRef.current?.leave(); setMode('watch'); clock.current = 0; again((n) => n + 1); }
  useEffect(() => { if (mode === 'watch') return; const down = (e: KeyboardEvent) => { if (e.code === 'Escape') leave(); }; addEventListener('keydown', down); return () => removeEventListener('keydown', down); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!latest || !c || !w) return <p className="worldWait">Bu karar artık açık değil. <button className="subtle" onClick={close}>Dünyana dön</button></p>;
  const own = Math.max(0, w.need - w.taken), leg = legAt(course(w, on), Math.min(minute, w.capacity)), doing = { gidis: 'Yolda', orada: mate ? upper(withWhom(mate)) : 'Orada', donus: 'Dönüş yolu', is: 'İş', bos: 'Boş vakit' }[leg.doing], g = game.current, work = c.what ? upper(c.what) : 'İş';
  return (
    <div className={'worlds choose ' + mode + (finger ? ' touch' : '')}>
      <div className="worldsCanvas" ref={host} aria-hidden="true" />
      <div className="worldMain" ref={stage}>
        {ready && (
          <>
            {[mode === 'watch' ? 'Ekon' : 'Sen', ...pals.current].map((n, i) => <span key={i} className={'worldMe' + (i ? ' pal' : '')} ref={(el) => { names.current[i] = el; }} aria-hidden="true">{n}</span>)}
            {mode === 'watch' && <span className="worldSign" ref={(el) => { marks.current[0] = el; }} aria-hidden="true" />}
          </>
        )}
        {mode === 'watch' && (
          <>
            <header className="worldHead"><small>{dayOf(c) || 'Bu karar'}{then !== null ? ', ' + new Date(then).toLocaleDateString('tr-TR', DATE) + ' akşamı bildiğimle' : ''}{!sure ? ', ' + upper(helper) + ' yapamazsa' : ''}</small><strong>{wayName(c, on)}: {ends(w, on).toLocaleLowerCase('tr-TR')}</strong></header>
            <div className="worldYear"><strong>{spell(Math.min(minute, w.capacity))}</strong><span>{doing}</span></div>
            <footer className="worldFoot">
              <button className="lifeGo" onClick={() => play(!playing)} aria-label={playing ? 'Durdur' : 'Oynat'}>{playing ? <Pause /> : <Play />}</button>
              <input type="range" min={0} max={w.capacity} step={5} value={Math.min(minute, w.capacity)} aria-label="Dakika" aria-valuetext={spell(Math.min(minute, w.capacity)) + ', ' + doing} onChange={(e) => { clock.current = Number(e.target.value); tell(Number(e.target.value)); play(false); }} />
              <button className="solid" disabled={!ready} onClick={enter}><Footprints /> Buradan sen oyna</button>
            </footer>
          </>
        )}
        {mode === 'play' && g && (
          <>
            <header className="worldHead"><small>{spell(Math.max(0, Math.ceil(w.capacity - g.spent)))} vaktin var</small><strong>{g.at === 'is' ? 'İş yapıyorsun' : g.at ? (mate ? upper(withWhom(mate)) + 'sın' : 'Oradasın').replace(/([ae])sın$/, (_, v) => v + (v === 'a' ? 'sın' : 'sin')) : 'Nereye?'}</strong></header>
            <button className="worldOut subtle" onClick={leave}><X /> Çık</button>
            {[mate ? upper(toWhom(mate)) + ' git' : 'Oraya git', work].map((label, i) => <button key={i} className="worldGoal" ref={(el) => { goals.current[i] = el; }} onPointerDown={(e) => e.preventDefault()} onClick={() => { const m = stageRef.current; if (m) { const p = spots(m.lands[0]); m.go(i ? p.is : p.istek); } }}>{label}</button>)}
            {finger && <TouchControls handle={touch} />}
            <div className="worldAsk" role="status"><strong>{g.work >= own - 0.5 && own > 0 ? 'İş bitti.' : `${upper(spell(Math.max(0, Math.round(own - g.work))))} iş var.`}</strong>{!g.spent && <span>Vakit, vardığın yerde işler. İstediğin an ötekine geç.</span>}{g.work >= own - 0.5 && <button className="subtle" onClick={finish}>Bitir</button>}</div>
          </>
        )}
        {mode === 'end' && g && <div className="worldAsk worldEnd" role="status"><strong>{told(g).join(' ')}</strong><span>Bu bir oyundu. Günlüğüne yazılmadı.</span><div className="flexLine"><button className="solid" onClick={leave}>Geri dön</button></div></div>}
      </div>
      {mode === 'watch' && (
        <aside className="worldSide">
          <header><strong>{dayOf(c) ? dayOf(c) + ', ' : ''}{spell(w.capacity)} vaktin var</strong><span>{work} {spell(w.need)}.{helper && sure && w.taken ? ` ${spell(w.taken)}${w.taken >= w.need ? ', hepsi' : ''} ${upper(helper)} üstünde.` : ''}</span><div><button className="subtle" onClick={close}><X /> Kapat</button></div></header>
          <div className="worldTiles">
            {all.map((m) => <button key={m} ref={(el) => { if (el) tiles.current.set(m, el); else tiles.current.delete(m); }} className={m === on ? 'on' : ''} aria-pressed={m === on} onClick={() => choose(m)}><b>{wayName(c, m)}</b><span>{ends(w, m)}{!short(w, m) && w.capacity - own - m - (m ? (w.travel ?? 0) : 0) >= 5 ? ', ' + spell(w.capacity - own - m - (m ? (w.travel ?? 0) : 0)) + ' boş' : ''}</span></button>)}
          </div>
          <div className="chooseWhy">
            {(c.hangs.length > 0 || w.travel === undefined) && <h3>Neyi varsaydım?</h3>}
            {c.hangs.length > 0 && <button className="subtle" aria-pressed={!sure} onClick={() => trust(!sure)}>{sure ? `${upper(helper)} sözünü tutacak. Tutamazsa?` : `${upper(helper)} sözünü tutarsa`}</button>}
            {w.travel === undefined ? <p>Yolu söylemedin, saymadım.</p> : null}
            {latest.steps.length > 1 && <><h3>Ne zaman ne biliyordum?</h3><ol>{latest.steps.map((s, i) => { const now = i === latest.steps.length - 1, is = now ? then === null : then === s.at; return <li key={s.page}><button aria-pressed={is} onClick={() => { back(now ? null : s.at); trust(true); }}><time>{new Date(s.at).toLocaleDateString('tr-TR', DATE)}</time><span>{most(s.now) >= 15 ? 'En çok ' + spell(most(s.now)) + ' ' : 'Hiç '}{most(s.now) >= 15 ? (now ? 'sığıyor' : 'sığıyordu') : now ? 'sığmıyor' : 'sığmıyordu'}</span></button></li>; })}</ol></>}
            <h3>Neye dayanıyor?</h3>
            <ul>{c.facts.filter((f, i, l) => l.findIndex((x) => x.quote === f.quote) === i).map((f) => <li key={f.page + f.quote}><button onClick={() => show(f.page)}>{news([f])[0]}<small>{new Date(f.at).toLocaleDateString('tr-TR', DATE)}</small></button></li>)}</ul>
          </div>
        </aside>
      )}
      {failed ? <p className="worldWait">Dünyan bu tarayıcıda açılamadı. <button className="subtle" onClick={close}>Kapat</button></p> : !ready && <p className="worldWait">Dünyan kuruluyor…</p>}
    </div>
  );
}
/** The village while they are in it themselves: whoever asked waits where it is to be done, whoever helps is at the work. */
function scene(g: Game, o: Outing, m: Stage): Shot {
  const L = m.lands[0], f = m.time / 3.7, is = L.site('is'), k = L.site(o.where === 'sahne' ? 'sahne' : o.where === 'kapi' ? 'ev' : 'kafe'), sea = L.leave(), cast: Actor[] = [], at = L.centre;
  if (o.mate) cast.push(o.where === 'masa' ? sits('p0', seatAt(k, 0), g.at === 'istek' ? turnOf(0, 2, f) : 0) : o.where === 'yol' ? { who: 'p0', at: { x: sea.in.x - Math.sin(sea.facing) * 1.1, y: sea.in.y + Math.cos(sea.facing) * 1.1 }, to: sea.facing + Math.PI, act: 'stand', wave: g.at === 'istek' ? 0 : 0.5 + 0.5 * Math.sin(m.time * 1.7), talk: g.at === 'istek' ? turnOf(0, 2, f) : 0, tag: true } : { who: 'p0', at: from(k, k.depthM / 2 + 2.4, 0.8), to: k.facing + Math.PI, act: 'stand', tag: true });
  if (o.help) cast.push(sits('p1', seatAt(is, 0), g.at === 'is' ? turnOf(1, 2, f) : 0));
  return { id: o.id, land: 0, cut: 'oyun', build: stands(L, o), cast, eye: { from: at, up: 5, aim: at, high: 1, half: [5, 3] }, slide: 0, hour: g.hour, mood: 70, signs: [] };
}
