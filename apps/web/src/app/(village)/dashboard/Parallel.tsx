import { useEffect, useMemo, useRef, useState } from 'react';
import { Footprints, Lock, Pause, Play, Scale, Trash2, X } from 'lucide-react';
import TouchControls from '@/components/world/TouchControls';
import { createTouchControls } from '@/game/world/touchInput';
import { coarsePointer } from '@/lib/pointerKind';
import { dir, gap, turn as turned, villagesOf, type V } from './land';
import { me, type Item, type Profile } from './memory';
import { around, doorOf, LAST, shot, wanted, YEAR, type Build, type Shot } from './scenes';
import type { Stage, Village, Window } from './stage';
import { useAgain } from './ways';
import { times, type Bundle } from './weigh';
import { nameOf, NONE, TURNS, Walk, type Dealt, type Dilemma, type Fork, type Spot, type Step } from './worlds';
import type { Told } from './worlds.worker';

const pc = (x: number) => '%' + (x < 0.095 ? (Math.round(x * 1000) / 10).toLocaleString('tr-TR') : Math.round(x * 100));
/** The one they are walking themselves. `up` is how far each place has risen. */
type Game = { id: string; walk: Walk; up: Map<string, Build>; q: Dilemma | null; since: number; /** Where they stood when they were asked. */ from: V | null; item: string; before: Record<Fork, number>; hour: number; land: 0 | 1 };

/**
 * Their world while they are not in it (C145): twenty lives going on at once in the village, each with the echo making its own
 * choices, the likeliest first. Any of them can be stepped into. What is chosen there is kept, and the echo leans the way
 * they leaned.
 */
export default function Parallel({ profile, sample, place, wish, save, forget, village, more, most = 20, enterAll = true, upgrade }: { /** How many of the twenty their plan opens, whether any of them can be stepped into, and where more of them is told of. */ most?: number; enterAll?: boolean; upgrade?: () => void; profile: Profile; sample: boolean; place: Village; /** The one of their plans to be shown come true first. */ wish?: string; save: (n: Item) => boolean; forget: (id: string) => void; village: () => void; /** All of it in numbers. */ more: () => void }) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), tiles = useRef(new Map<string, HTMLElement>()), show = useRef<Stage | null>(null), clock = useRef(0), going = useRef(true), told = useRef<Told | null>(null), marks = useRef<(HTMLElement | null)[]>([]), tags = useRef<(HTMLElement | null)[]>([]), names = useRef<(HTMLElement | null)[]>([]), curtain = useRef<HTMLDivElement>(null);
  const [dealt, deal] = useState<Dealt | null>(null), [bundle, setBundle] = useState<Bundle | null>(null), [failed, fail] = useState<'' | 'hesap' | 'resim'>(''), [ready, drawn] = useState(false), [pick, choose] = useState(''), [held, hold] = useState(false), [year, turn] = useState(0), [playing, play] = useState(true), [touch] = useState(() => (coarsePointer() ? createTouchControls() : undefined));
  const again = useAgain(() => fail('resim'));
  const game = useRef<Game | null>(null), [mode, setMode] = useState<'watch' | 'play' | 'end'>('watch'), [q, ask] = useState<Dilemma | null>(null), [step, tell] = useState<Step | null>(null);
  const opened = dealt?.worlds.slice(0, most), shut = (id: string) => !opened?.some((w) => w.id === id);
  const world = opened?.find((w) => w.id === pick) ?? opened?.find((w) => wish && w.events.some((e) => e.d === wish && e.yes)) ?? opened?.[0], current = useRef(world), worlds = useRef(opened ?? []); current.current = world; worlds.current = opened ?? []; going.current = playing;
  // Lived again whenever something is written or played.
  useEffect(() => {
    const w = new Worker(new URL('./worlds.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = ({ data }: MessageEvent<Told>) => { if ('failed' in data) return fail('hesap'); told.current = data; deal(data.dealt); }; w.onerror = () => fail('hesap');
    w.postMessage({ p: profile, now: Date.now() }); return () => w.terminate();
  }, [profile.items, profile.deaf, sample]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let gone = false; void fetch('/life/yol.json').then((r) => (r.ok ? r.json() : Promise.reject(Error('yol')))).then((b) => { if (!gone) setBundle(b); }).catch(() => { /* they go on; none can be stepped into until it is there */ }); return () => { gone = true; }; }, []);
  // The village they live in, and the one for the city they may move to.
  const cells = dealt ? villagesOf(dealt.home, dealt.away).join() + (dealt.worlds.some((w) => w.moved < NONE) || dealt.away ? '' : ',') : '', pals = told.current && !('failed' in told.current) ? [...new Set([...told.current.listened.state.close.map((c) => c.name), ...profile.items.filter((n) => n.kind === 'people' && n.id !== me).sort((a, b) => b.links.length - a.links.length).map((n) => n.title)].map((n) => n.split(' ')[0]))].slice(0, 3) : [], friends = useRef(pals); friends.current = pals;
  useEffect(() => {
    if (!cells || !host.current) return; let gone = false, m: Stage | null = null; const el = host.current, stir = () => m?.stir(), [here, there, only] = cells.split(',');
    void import('./stage').then(({ Stage }) => {
      if (gone) return; try { m = show.current = new Stage(el, place, [here, only === undefined ? there : null], friends.current, touch); } catch { fail('resim'); return; } m.onFirst = () => drawn(true); m.onFail = again.failed; let shown = 0;
      m.tick = (dt) => {
        if (game.current) return walkOn(game.current, m!, dt); if (!going.current || !worlds.current.length) return; clock.current += dt / YEAR;
        if (clock.current >= LAST + 0.98) { clock.current = 0; if (!holdRef.current) { const L = worlds.current, i = L.findIndex((w) => w.id === current.current?.id); choose(L[(i + 1) % L.length].id); } } const h = Math.min(LAST, Math.floor(clock.current)); if (h !== shown) turn((shown = h));
      };
      m.onMain = (put) => {
        const g = game.current, s = last.current, box = stage.current!, W = box.clientWidth, H = box.clientHeight, move = (e: HTMLElement | null | undefined, p: V | null, up: number, keep = false) => {
          if (!e) return; let on = !!p, x = 0, y = 0, way = ''; if (p) { const c = put(p, up); x = c.ahead ? c.x : W - c.x; y = c.y; const m = e.offsetWidth / 2 + 10, out = !c.ahead || x < m || x > W - m; if (keep) { if (out) way = (c.ahead ? x < W / 2 : x < W / 2) ? '‹' : '›'; if (!c.ahead) x = way === '‹' ? 0 : W; x = Math.min(W - m, Math.max(m, x)); y = Math.min(H - 190, Math.max(touch ? 205 : 120, c.ahead ? y : H * 0.45)); } else on = c.ahead && x > 0 && x < W && y > 0 && y < H; }
          e.style.opacity = on ? '1' : '0'; if (keep) e.dataset.way = way; if (on) e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
        };
        const who = s?.cast.filter((a) => a.tag) ?? [], own = m!.body(), tall = (a: { seat?: number; on?: number }) => (a.seat ? 1.55 : 2.05) + (a.on ?? 0); const me = who.find((a) => a.who === 'me'); move(names.current[0], g ? own?.at ?? null : me?.at ?? null, g ? 2.15 : me ? tall(me) : 2); [0, 1, 2].forEach((i) => { const a = who.find((x) => x.who === 'p' + i); move(names.current[i + 1], a?.at ?? null, a ? tall(a) : 2); });
        [0, 1].forEach((i) => { const e = marks.current[i], x = g ? null : s?.signs[i]; if (e && x && e.textContent !== x.text) e.textContent = x.text; if (e) e.classList.toggle('on', !!x?.on); move(e, x?.at ?? null, x?.up ?? 0); }); if (g?.q) { const land = m!.lands[g.land] ?? m!.lands[0]; [g.q.yes.at, g.q.no.at].forEach((k, i) => move(tags.current[i], doorOf(land, k), 3, true)); }
      };
      m.show(panes()); if (process.env.NODE_ENV !== 'production' || location.hash === '#test') Object.assign(window, { __worlds: { stage: m, clock, game, turn, last } });
    }).catch(() => { if (!gone) fail('resim'); });
    const box = el.parentElement!; box.addEventListener('scroll', stir, true); return () => { gone = true; box.removeEventListener('scroll', stir, true); m?.dispose(); show.current = null; drawn(false); };
  }, [cells, again.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const holdRef = useRef(held); holdRef.current = held;
  const list = useMemo(() => (dealt?.worlds ?? []).map((w) => w.id).join('|'), [dealt]), last = useRef<Shot | null>(null);
  /** Every world is at its own hour of the year, so that twenty different things are going on; the one that is looked at sets the time. */
  const own = (id: string) => { const L = worlds.current, i = L.findIndex((w) => w.id === id), k = L.findIndex((w) => w.id === current.current?.id); return Math.max(0, clock.current + (((i - k) * 0.618034) % 1 + 1) % 1 - (clock.current > LAST ? 1 : 0)); };
  function panes(): Window[] {
    const s = show.current!, small: Window[] = mode === 'watch' ? worlds.current.flatMap((w) => { const el = tiles.current.get(w.id); return el ? [{ el, read: () => (s.ready ? shot(w, own(w.id), s.lands) : null) }] : []; }) : [];
    return [...small, { el: stage.current!, main: true, read: () => (last.current = !s.ready ? null : game.current ? scene(game.current, s) : current.current ? shot(current.current, clock.current, s.lands) : null) }];
  }
  useEffect(() => { if (show.current && stage.current) show.current.show(panes()); }, [list, mode, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── playing ─────────────────────────────────────────────────────────────────────────
  function enter() {
    const t = told.current, m = show.current; if (!bundle || !t || 'failed' in t || !world || !m?.ready) return; const from = clock.current > 7 ? 0 : clock.current, h = Math.floor(from), walk = new Walk(bundle, t.listened, t.dealt.lean, world, h, 1 + Math.floor(Math.random() * 1e6), Date.now()), at = shot(world, from, m.lands), me0 = at.cast.find((a) => a.who === 'me')!, land = walk.moved < NONE && m.lands[1] ? 1 : 0;
    game.current = { id: world.id, walk, up: new Map(at.build.map((b) => [b.form + b.site.key, b])), q: walk.next(), since: 0, from: null, item: 'u-' + crypto.randomUUID(), before: t.dealt.lean.p, hour: at.hour, land }; tell(null); setMode('play'); ask(game.current.q);
    // In from wherever this life stood when it was stepped into, if that was on the green.
    if (at.cut === 'karar' && at.land === land) m.enter(land, me0.at, me0.to); else put(game.current, m);
  }
  /** On the green, with both ways in front of them. */
  function put(g: Game, m: Stage) { const L = m.lands[g.land] ?? m.lands[0], [a, b] = g.q ? [doorOf(L, g.q.yes.at), doorOf(L, g.q.no.at)] : [L.door(L.site('ev')), L.door(L.site('kafe'))], at = L.stand(a, b), u = dir(at, a), v = turned(dir(at, b) - u); m.enter(g.land, at, u + v / 2); }
  function next() {
    const g = game.current; if (!g) return; tell(null); if (g.walk.over) { ask(null); dark(() => { if (game.current !== g) return; if (show.current) put(g, show.current); setMode('end'); }); return; }
    dark(() => { if (game.current !== g) return; g.q = g.walk.next(); g.since = 0; g.from = null; g.hour = 0.35; if (show.current) put(g, show.current); ask(g.q); });
  }
  function decide(yes: boolean) {
    const g = game.current, m = show.current; if (!g?.q || !m) return; const away = g.q.d === 'tasinma' && yes, s = g.walk.choose(g.q, yes, Date.now()); g.q = null; ask(null); tell(s); m.go(null);
    if (away && m.lands[1]) dark(() => { const L = m.lands[1]!, l = L.leave(); g.land = 1; g.hour = 0.35; g.up.clear(); m.enter(1, l.in, l.facing + Math.PI); });
    save({ id: g.item, kind: 'plays', src: 'Oyun', at: new Date().toISOString(), title: 'Dünyanda oynadın', text: g.walk.log.map((x) => x.ask + ' → ' + x.did).join('\n'), links: [me], picks: [...g.walk.picks] });
  }
  /** A year goes by with the eyes shut. */
  function dark(f: () => void) { const c = curtain.current; if (!c) return f(); c.classList.add('shut'); setTimeout(() => { f(); setTimeout(() => c.classList.remove('shut'), 220); }, 420); }
  function leave() { game.current = null; show.current?.leave(); ask(null); tell(null); setMode('watch'); clock.current = 0; turn(0); hold(false); choose(''); }
  useEffect(() => { if (!step) return; const t = setTimeout(next, 5200); return () => clearTimeout(t); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const decideRef = useRef(decide); decideRef.current = decide;
  function walkOn(g: Game, m: Stage, dt: number) {
    const b = m.body(), L = m.lands[g.land] ?? m.lands[0]; g.since += dt; g.hour = Math.min(0.7, g.hour + dt * 0.0045); if (!b) return;
    // What a life needs stands up, and what it has no use for any more goes.
    const want = new Set<string>(); for (const w of wanted(L, g.walk, g.q ? [g.q.yes.at, g.q.no.at] : [])) { const k = w.form + w.site.key; want.add(k); if (!g.up.has(k)) g.up.set(k, { ...w, g: 0 }); } for (const [k, x] of g.up) { const to = want.has(k) ? 1 : 0; x.g += (to - x.g) * (1 - Math.exp(-dt * 4)); if (!to && x.g < 0.02) g.up.delete(k); }
    if (g.q) g.from ??= b.at; if (g.q && g.since > 0.9 && gap(b.at, g.from!) > 0.8) for (const yes of [true, false]) if (gap(b.at, doorOf(L, (yes ? g.q.yes : g.q.no).at)) < 2.1) { decideRef.current(yes); break; }
  }
  useEffect(() => { if (mode === 'play' && (!ready || failed)) leave(); }, [ready, failed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mode === 'watch') return; const down = (e: KeyboardEvent) => { if (e.code === 'Escape') leave(); }; addEventListener('keydown', down); return () => removeEventListener('keydown', down); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const born = dealt?.born ?? 0, g = game.current, h = mode === 'watch' ? year : (step?.h ?? g?.walk.h ?? 0), when = born ? born + h + ' yaş' : h === 0 ? 'Bugün' : h + ' yıl sonra', rank = world && dealt ? dealt.worlds.indexOf(world) + 1 : 0, now = world?.events.filter((e) => e.h === year) ?? [];
  const walk = g?.walk, moved = mode === 'end' && g && dealt ? [...new Set(walk!.picks.map((x) => x.d as Fork))].map((d) => ({ d, from: g.before[d], to: dealt.lean.p[d] })).filter((x) => Math.abs(x.to - x.from) >= 0.015).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)).slice(0, 4) : [], hit = walk?.picks.filter((x) => x.p >= 0.5 === x.yes).length ?? 0;
  return (
    <div className={'worlds ' + mode + (touch ? ' touch' : '')}>
      <div className="worldsCanvas" ref={host} aria-hidden="true" />
      <div className="worldMain" ref={stage}>
        {failed === 'resim' && world && <p className="worldWait" role="status">Dünyan bu tarayıcıda açılamadı. Hepsi yazıyla burada.</p>}
        {ready && !failed && world && (
          <>
            {[mode === 'watch' ? 'Ekon' : 'Sen', ...pals].map((n, i) => <span key={i} className={'worldMe' + (i ? ' pal' : '')} ref={(el) => { names.current[i] = el; }} aria-hidden="true">{n}</span>)}
            {mode === 'watch' && [0, 1].map((i) => <span key={i} className="worldSign" ref={(el) => { marks.current[i] = el; }} aria-hidden="true" />)}
          </>
        )}
        {mode === 'watch' && world && dealt && (
          <>
            <header className="worldHead"><small>{rank === 1 ? 'En olası dünyan' : rank + '. olası dünyan'} · 100 hayatından {Math.max(1, Math.round(world.p * 100))}’{ending(Math.max(1, Math.round(world.p * 100)))} böyle</small><strong>{world.says}</strong></header>
            <div className="worldYear"><strong>{when}</strong><span>{times(world.pay[year]).replace('sıfıra yakın', '0')} kazanç</span><span>{Math.round(world.mood[year])} keyif</span></div>
            <p className="worldNow" aria-live="off">{now.map((e) => <span key={e.text}>{e.text}</span>)}</p>
            <footer className="worldFoot">
              <button className="lifeGo" disabled={!!failed} onClick={() => play(!playing)} aria-label={playing ? 'Durdur' : 'Oynat'}>{playing ? <Pause /> : <Play />}</button>
              <input type="range" min={0} max={LAST} value={year} aria-label="Yıl" aria-valuetext={when} onChange={(e) => { clock.current = Number(e.target.value) + 0.02; turn(Number(e.target.value)); }} />
              {enterAll || rank === 1 ? <button className="solid" disabled={!bundle || !ready || !!failed} onClick={enter}><Footprints /> Buradan sen oyna</button> : <button className="subtle" onClick={upgrade}><Lock /> Buradan oynamak Pro’da</button>}
            </footer>
          </>
        )}
        {mode === 'play' && walk && (
          <>
            <header className="worldHead"><small>Karar {Math.min(TURNS, walk.turn + (step ? 0 : 1))} / {TURNS}</small><strong>{when}</strong></header>
            <button className="worldOut subtle" onClick={leave}><X /> Çık</button>
            {q && [q.yes, q.no].map((c, i) => <button key={q.d + i} className="worldGoal" ref={(el) => { tags.current[i] = el; }} onPointerDown={(e) => e.preventDefault()} onClick={() => { const m = show.current; if (!m || !g) return; const to = doorOf(m.lands[g.land] ?? m.lands[0], c.at); if (gap(m.body()?.at ?? to, to) < 2.1) decide(!i); else m.go(to); }}>{c.label}</button>)}
            {touch && q && <TouchControls handle={touch} />}
            {q && <div className="worldAsk" role="status"><strong>{q.ask}</strong><span>{touch ? 'Birine doğru yürü ya da üstüne bas.' : 'WASD ile yürü, Shift ile koş ya da birinin üstüne bas.'}</span></div>}
            {step && <div className="worldAsk told" role="status"><strong>{step.did}.</strong><span>{step.then.join(' ')}</span><span className="warm">{(step.p >= 0.5) === step.yes ? 'Ekon da bunu bekliyordu.' : 'Ekon ötekini bekliyordu, şimdi öğrendi.'}</span><button className="subtle" onClick={next}>Devam</button></div>}
          </>
        )}
        {mode === 'end' && walk && (
          <div className="worldAsk worldEnd" role="status">
            <strong>Ekon {TURNS} kararından {hit}’{ending(hit)} önceden bildi.</strong>
            {moved.length > 0 ? <dl>{moved.map((x) => <div key={x.d}><dt>{nameOf(x.d)}</dt><dd>{pc(x.from)} → {pc(x.to)}</dd></div>)}</dl> : <span>Kararların beklediği gibiydi.</span>}
            <span>Yirmi dünya bu kararlarla yeniden kuruldu.</span>
            <div className="flexLine"><button className="solid" onClick={leave}>Dünyalara dön</button><button className="subtle" onClick={() => { forget(g!.item); leave(); }}><Trash2 /> Bu oyunu unut</button></div>
          </div>
        )}
        <div className="worldDark" ref={curtain} aria-hidden="true" />
      </div>
      {mode === 'watch' && (
        <aside className="worldSide">
          <header><strong>{dealt ? dealt.worlds.length + ' dünya, aynı anda' : 'Dünyalar kuruluyor…'}</strong>{dealt && <span>{dealt.lives.toLocaleString('tr-TR')} hayatın {pc(1 - dealt.rest)}’{ending(Math.round((1 - dealt.rest) * 100))}. {dealt.lean.n ? 'Ekon ' + dealt.lean.n + ' kararından öğrendi.' : 'Ekon henüz senin bir kararını görmedi.'}</span>}<div><button className="subtle" onClick={more}><Scale /> Ne olur?</button><button className="subtle" onClick={village}>Köyde gez</button></div></header>
          <div className="worldTiles">
            {dealt?.worlds.map((w) => (
              <button key={w.id} ref={(el) => { if (el) tiles.current.set(w.id, el); else tiles.current.delete(w.id); }} className={shut(w.id) ? 'shut' : w.id === world?.id ? 'on' : ''} aria-pressed={w.id === world?.id} aria-label={pc(w.p) + '. ' + w.says + (shut(w.id) ? ' Pro’da açılır.' : '')} onClick={() => { if (shut(w.id)) return upgrade?.(); clock.current = own(w.id); turn(Math.floor(clock.current)); choose(w.id); hold(true); }}><i>{pc(w.p)}</i>{shut(w.id) && <em><Lock /> Pro</em>}<b>{w.name}</b><span>{w.sub}</span></button>
            ))}
          </div>
        </aside>
      )}
      {failed === 'hesap' ? <p className="worldWait">Dünyalar bu tarayıcıda açılamadı. <button className="subtle" onClick={village}>Köyde gez</button></p> : !(failed ? world : ready) && <p className="worldWait">Dünyalar kuruluyor…</p>}
    </div>
  );
}
/** The village while they are in it themselves. */
function scene(g: Game, m: Stage): Shot { const w = g.walk, L = m.lands[g.land] ?? m.lands[0], at = L.centre; return { id: g.id, land: g.land, cut: 'oyun', build: [...g.up.values()], cast: around(L, w, g.q?.d === 'yarisma', m.time), eye: { from: at, up: 5, aim: at, high: 1, half: [5, 3] }, slide: 0, hour: g.hour, mood: w.mood, signs: [] }; }
/** 9’u, 12’si, 70’i. */
const ending = (n: number) => (n % 10 ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n % 10] : n === 100 ? 'ü' : ['ı', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][n / 10]);
