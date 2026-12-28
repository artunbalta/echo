import { useEffect, useMemo, useRef, useState } from 'react';
import { Footprints, Lock, Mic, Pause, Play, RefreshCw, Scale, Trash2, X } from 'lucide-react';
import TouchControls from '@/components/world/TouchControls';
import { createTouchControls } from '@/game/world/touchInput';
import { coarsePointer } from '@/lib/pointerKind';
import type { Spot } from './hinges';
import { dir, gap, turn as turned, villagesOf, type V } from './land';
import { me, type Item, type Profile } from './memory';
import { NoPicture } from './NoPicture';
import { Opens } from './Opens';
import { alone, around, doorOf, LAST, shot, wanted, type Build, type Shot } from './scenes';
import type { Stage, Village, Window } from './stage';
import type { Reading } from './useHinges';
import { useAgain } from './ways';
import { beatAt, known, lasts, monthName, NONE, plan as planOf, Walk, whenOf, type Dilemma, type Plan, type Step, type Weighed, type World } from './worlds';

/** The one they are walking themselves. `up` is how far each place has risen. */
type Game = { world: string; walk: Walk; up: Map<string, Build>; q: Dilemma | null; since: number; /** Where they stood when they were asked. */ from: V | null; item: string; before: Weighed[]; hour: number; land: 0 | 1 };
const DAYS: Record<Spot, string> = { ev: 'evde', is: 'işte', yeni: 'yeni işte', kampus: 'okulda', dukkan: 'kendi işinde', kafe: '', iskele: '', sahne: '' };

/**
 * Their world while they are not in it (C145, C174): the ways their own next months can go, all at once in the village, the likeliest
 * first. They are made of what they told and of nothing else; whoever has told nothing sees the village, themselves in it, and no
 * future. Any of them can be stepped into. What is chosen there is kept, and the echo leans the way they leaned.
 */
export default function Parallel({ profile, sample, home, reading, again: reread, tell, place, wish, save, forget, village, more, dear = false, show: open, deaf, most = 20, enterAll = true, upgrade }: {
  /** How many of them their plan opens, whether any can be stepped into, and where more of them is told of. */
  most?: number; enterAll?: boolean; upgrade?: () => void; profile: Profile; sample: boolean; home: string; place: Village; /** How far the reading of what they told has come, and once more where it failed. */ reading: Reading; again: () => void; /** They want to tell. */ tell?: () => void;
  /** What of theirs is to be shown come true first. */ wish?: string; save: (n: Item) => boolean; forget: (id: string) => void; village: () => void; /** The page of numbers, and whether their plan has it. */ more: () => void; dear?: boolean; show: (page: string) => void; deaf: (hinge: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), curtain = useRef<HTMLDivElement>(null), tiles = useRef(new Map<string, HTMLElement>()), show = useRef<Stage | null>(null), clock = useRef(0), idle = useRef(0), going = useRef(true), last = useRef<Shot | null>(null);
  const marks = useRef<(HTMLElement | null)[]>([]), tags = useRef<(HTMLElement | null)[]>([]), names = useRef<(HTMLElement | null)[]>([]);
  const [failed, fail] = useState(false), [ready, drawn] = useState(false), [pick, choose] = useState(''), [held, hold] = useState(false), [month, turn] = useState(0), [at, beat] = useState(0), [playing, play] = useState(true), [touch] = useState(() => (coarsePointer() ? createTouchControls() : undefined)), [day] = useState(() => Date.now());
  const again = useAgain(() => fail(true)), game = useRef<Game | null>(null), [mode, setMode] = useState<'watch' | 'play' | 'end'>('watch'), [q, ask] = useState<Dilemma | null>(null), [step, say] = useState<Step | null>(null), [late, after] = useState<string[]>([]);
  // Made again whenever something was read, removed or played.
  const all = useMemo(() => planOf(profile, day, home), [profile.hinges, profile.items, profile.deaf, day, home]), opened = all?.worlds.slice(0, most), shut = (id: string) => !opened?.some((w) => w.id === id);
  const world = opened?.find((w) => w.id === pick) ?? opened?.find((w) => wish && w.turns.some((t) => t.id + '=' + t.side === wish || (t.id === wish && !t.side))) ?? opened?.[0];
  const plan = useRef(all), current = useRef(world), worlds = useRef(opened ?? []); plan.current = all; current.current = world; worlds.current = opened ?? []; going.current = playing;
  const holdRef = useRef(held); holdRef.current = held;

  // The village they live in, and the one for the city they may move to.
  const pals = all?.pals ?? [], live = all?.home ?? home, cells = villagesOf(live, all?.away ?? '').join() + (all?.away ? '' : ','), cast = pals.map((x) => [x.name, x.age, x.woman].join('/')).join('|');
  useEffect(() => {
    if (!host.current) return; let gone = false, m: Stage | null = null; const el = host.current, stir = () => m?.stir(), [here, there, only] = cells.split(',');
    void import('./stage').then(({ Stage }) => {
      if (gone) return;
      try { m = show.current = new Stage(el, place, [here, only === undefined ? there : null], (plan.current?.pals ?? []).map((x) => ({ name: x.name, age: x.age, ...(x.woman === undefined ? {} : { sex: x.woman ? ('f' as const) : ('m' as const) }) })), touch, true); } catch { fail(true); return; }
      m.onFirst = () => drawn(true); m.onFail = again.failed; let shown = '';
      m.tick = (dt) => {
        idle.current += dt; if (game.current) return walkOn(game.current, m!, dt); const w = current.current; if (!w) return;
        if (going.current) clock.current += dt / lasts(w, Math.min(LAST, Math.floor(clock.current)));
        if (clock.current >= LAST + 0.999) { clock.current = 0; if (!holdRef.current) { const L = worlds.current, i = L.findIndex((x) => x.id === w.id); choose(L[(i + 1) % L.length].id); } }
        const h = Math.min(LAST, Math.floor(clock.current)), i = beatAt(w, h, clock.current - h).i; if (h + '.' + i !== shown) { shown = h + '.' + i; turn(h); beat(i); }
      };
      m.onMain = (put) => {
        const g = game.current, s = last.current, box = stage.current!, W = box.clientWidth, H = box.clientHeight, over: [number, number, number][] = [], card = touch ? box.querySelector<HTMLElement>('.worldAsk') : null, asked = card ? card.offsetTop + card.offsetHeight : 205, heads = [...box.querySelectorAll<HTMLElement>('.worldHead, .worldYear, .worldEmpty')].map((x) => { const r = x.getBoundingClientRect(), b = box.getBoundingClientRect(); return [r.left - b.left, r.right - b.left, r.top - b.top, r.bottom - b.top]; });
        const move = (e: HTMLElement | null | undefined, p: V | null, up: number, keep = false) => {
          if (!e) return; let on = !!p, x = 0, y = 0, way = '';
          if (p) {
            const c = put(p, up), half = e.offsetWidth / 2 + 10; x = c.ahead ? c.x : W - c.x; y = c.y;
            if (keep) { if (!c.ahead || x < half || x > W - half) way = x < W / 2 ? '‹' : '›'; if (!c.ahead) x = way === '‹' ? 0 : W; x = Math.min(W - half, Math.max(half, x)); y = Math.min(H - 190, Math.max(touch ? asked + e.offsetHeight + 8 : 120, c.ahead ? y : H * 0.45)); }
            else {
              on = c.ahead && x > 0 && x < W && y > 0 && y < H;
              // What stands at the top is not written over, and two names never stand on each other.
              if (on) { for (const [l, r, t, b] of heads) if (x + half > l && x - half < r && y > t && y - e.offsetHeight < b + 4) y = b + 6 + e.offsetHeight; for (const [X, Y, other] of over) if (Math.abs(X - x) < half + other - 14 && Math.abs(Y - y) < 20) y = Y - 21; over.push([x, y, half]); }
            }
          }
          e.style.opacity = on ? '1' : '0'; if (keep) e.dataset.way = way; if (on) e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
        };
        const who = s?.cast.filter((a) => a.tag) ?? [], own = m!.body(), tall = (a?: { seat?: number; on?: number }) => (a?.seat ? 1.55 : 2.05) + (a?.on ?? 0), self = who.find((a) => a.who === 'me');
        move(names.current[0], g ? (own?.at ?? null) : (self?.at ?? null), g ? 2.15 : tall(self)); (plan.current?.pals ?? []).forEach((_, i) => { const a = who.find((x) => x.who === 'p' + i); move(names.current[i + 1], a?.at ?? null, tall(a)); });
        [0, 1].forEach((i) => { const e = marks.current[i], x = g ? null : s?.signs[i]; if (e && x && e.textContent !== x.text) e.textContent = x.text; e?.classList.toggle('on', !!x?.on); move(e, x?.at ?? null, x?.up ?? 0); });
        if (g?.q) { const land = m!.lands[g.land] ?? m!.lands[0]; [g.q.yes.at, g.q.no.at].forEach((k, i) => move(tags.current[i], doorOf(land, k), 3, true)); }
      };
      m.show(panes()); if (process.env.NODE_ENV !== 'production' || location.hash === '#test') Object.assign(window, { __worlds: { stage: m, clock, game, turn, last, plan } });
    }).catch(() => { if (!gone) fail(true); });
    const box = el.parentElement!; box.addEventListener('scroll', stir, true); return () => { gone = true; box.removeEventListener('scroll', stir, true); m?.dispose(); show.current = null; drawn(false); };
  }, [cells, cast, again.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = (all?.worlds ?? []).map((w) => w.id).join('|');
  /** Every world is at its own hour of the month, so that twenty different things are going on; the one that is looked at sets the time. */
  const own = (id: string) => { const L = worlds.current, i = L.findIndex((w) => w.id === id), k = L.findIndex((w) => w.id === current.current?.id); return Math.max(0, clock.current + (((((i - k) * 0.618034) % 1) + 1) % 1) - (clock.current > LAST ? 1 : 0)); };
  function panes(): Window[] {
    const s = show.current!, small: Window[] = mode === 'watch' && worlds.current.length > 1 ? worlds.current.flatMap((w) => { const el = tiles.current.get(w.id); return el ? [{ el, read: () => (s.ready && plan.current ? shot(w, own(w.id), s.lands, plan.current) : null) }] : []; }) : [];
    return [...small, { el: stage.current!, main: true, read: () => (last.current = !s.ready ? null : game.current ? scene(game.current, s) : current.current && plan.current ? shot(current.current, clock.current, s.lands, plan.current) : alone(s.lands[0], idle.current)) }];
  }
  useEffect(() => { if (show.current && stage.current) show.current.show(panes()); }, [list, mode, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── playing ─────────────────────────────────────────────────────────────────────────
  const mine = all?.hinges.some((h) => h.by === 'ben') ?? false;
  function enter() {
    const m = show.current; if (!world || !all || !m?.ready) return; const from = clock.current, walk = new Walk(all, world, Math.min(LAST, Math.floor(from)), 1 + Math.floor(Math.random() * 1e6)), seen = shot(world, from, m.lands, all), self = seen.cast.find((a) => a.who === 'me')!, first = walk.next(); if (!first) return;
    const land = walk.moved < NONE && m.lands[1] ? 1 : 0, g: Game = (game.current = { world: world.id, walk, up: new Map(seen.build.map((b) => [b.form + b.site.key, b])), q: first, since: 0, from: null, item: 'u-' + crypto.randomUUID(), before: all.hinges, hour: Math.min(0.6, seen.hour), land }); say(null); after([]); setMode('play'); ask(first);
    // In from wherever this life stood when it was stepped into, if that was on the green.
    if (seen.cut === 'karar' && seen.land === land) m.enter(land, self.at, self.to); else put(g, m);
  }
  /** On the green, with both ways in front of them. */
  function put(g: Game, m: Stage) { const L = m.lands[g.land] ?? m.lands[0], [a, b] = g.q ? [doorOf(L, g.q.yes.at), doorOf(L, g.q.no.at)] : [L.door(L.site('ev')), L.door(L.site('kafe'))], to = L.stand(a, b), u = dir(to, a), v = turned(dir(to, b) - u); m.enter(g.land, to, u + v / 2); }
  function next() {
    const g = game.current; if (!g) return; say(null); const then = g.walk.next();
    dark(() => { if (game.current !== g) return; g.q = then; g.since = 0; g.from = null; g.hour = 0.35; if (show.current) put(g, show.current); ask(then); if (!then) { after(g.walk.rest()); setMode('end'); } });
  }
  function decide(yes: boolean) {
    const g = game.current, m = show.current; if (!g?.q || !m) return; const was = g.walk.moved, s = g.walk.choose(g.q, yes, Date.now()); g.q = null; ask(null); say(s); m.go(null);
    if (g.walk.moved !== was && m.lands[1]) dark(() => { const L = m.lands[1]!, l = L.leave(); g.land = 1; g.hour = 0.35; g.up.clear(); m.enter(1, l.in, l.facing + Math.PI); });
    save({ id: g.item, kind: 'plays', src: 'Oyun', at: new Date().toISOString(), title: 'Dünyanda oynadın', text: g.walk.log.map((x) => x.ask + ' → ' + x.did).join('\n'), links: [me], picks: [...g.walk.picks] });
  }
  /** Weeks go by with the eyes shut. */
  function dark(f: () => void) { const c = curtain.current; if (!c) return f(); c.classList.add('shut'); setTimeout(() => { f(); setTimeout(() => c.classList.remove('shut'), 220); }, 420); }
  function leave() { game.current = null; show.current?.leave(); ask(null); say(null); after([]); setMode('watch'); clock.current = 0; turn(0); beat(0); hold(false); choose(''); }
  useEffect(() => { if (!step) return; const t = setTimeout(next, 3500 + step.then.join(' ').split(/\s+/).length * 330); return () => clearTimeout(t); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const decideRef = useRef(decide); decideRef.current = decide;
  function walkOn(g: Game, m: Stage, dt: number) {
    const b = m.body(), L = m.lands[g.land] ?? m.lands[0]; g.since += dt; g.hour = Math.min(0.7, g.hour + dt * 0.0045); if (!b) return;
    // What a life needs stands up, and what it has no use for any more goes.
    const want = new Set<string>(); for (const w of wanted(L, g.walk.work, g.q ? [g.q.yes.at, g.q.no.at] : [])) { const k = w.form + w.site.key; want.add(k); if (!g.up.has(k)) g.up.set(k, { ...w, g: 0 }); } for (const [k, x] of g.up) { const to = want.has(k) ? 1 : 0; x.g += (to - x.g) * (1 - Math.exp(-dt * 4)); if (!to && x.g < 0.02) g.up.delete(k); }
    if (g.q) g.from ??= b.at; if (g.q && g.since > 0.9 && gap(b.at, g.from!) > 0.8) for (const yes of [true, false]) if (gap(b.at, doorOf(L, (yes ? g.q.yes : g.q.no).at)) < 2.1) { decideRef.current(yes); break; }
  }
  useEffect(() => { if (mode === 'play' && (!ready || failed)) leave(); }, [ready, failed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mode === 'watch') return; const down = (e: KeyboardEvent) => { if (e.code === 'Escape') leave(); }; addEventListener('keydown', down); return () => removeEventListener('keydown', down); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const g = game.current, walk = g?.walk, rank = world && all ? all.worlds.indexOf(world) + 1 : 0, now = world?.months[month]?.[at], score = known(profile), to = (h: number) => { clock.current = h + 0.001; turn(h); beat(0); };
  const title = !all?.hinges.length ? 'Ucu açık bir şey bulamadım' : rank === 1 ? 'En olası dünyan' : rank + '. olası dünyan', line = world?.says || 'Böyle devam edersen ayların böyle geçiyor.';
  const hit = walk?.picks.filter((x) => x.p >= 0.5 === x.yes).length ?? 0, leaned = mode === 'end' && g && all ? g.before.flatMap((h) => { const n = all.hinges.find((x) => x.id === h.id), by = n && h.by === 'ben' ? n.odds - h.odds : 0; return Math.abs(by) >= 0.02 ? [{ id: h.id, name: h.a.name, up: by > 0, by: Math.abs(by) }] : []; }).sort((a, b) => b.by - a.by).slice(0, 3) : [];
  return (
    <div className={'worlds ' + mode + (touch ? ' touch' : '') + (world ? '' : ' bare')}>
      <div className="worldsCanvas" ref={host} aria-hidden="true" />
      <div className="worldMain" ref={stage}>
        {failed && (
          <NoPicture again={() => { fail(false); again.retry(); }}>
            {world && all && <section><small>{title}</small><strong>{line}</strong><ol className="worldTold" aria-label="Bu dünya, ay ay">{world.months.flatMap((m, h) => m.filter((b) => b.text).map((b, i) => <li key={h + '.' + i}><button aria-pressed={h === month} onClick={() => to(h)}><time>{monthName(all.months[h], false)}</time><span>{b.text}</span></button></li>))}</ol></section>}
          </NoPicture>
        )}
        {ready && !failed && (
          <>
            {['Sen', ...pals.map((x) => x.tag)].map((n, i) => <span key={i} className={'worldMe' + (i ? ' pal' : '')} ref={(el) => { names.current[i] = el; }} aria-hidden="true">{n}</span>)}
            {mode === 'watch' && [0, 1].map((i) => <span key={i} className="worldSign" ref={(el) => { marks.current[i] = el; }} aria-hidden="true" />)}
          </>
        )}
        {!world && !failed && <Bare reading={reading} again={reread} tell={tell} village={village} />}
        {mode === 'watch' && world && all && (
          <>
            <header className="worldHead"><small>{title}</small><strong>{line}</strong></header>
            <div className="worldYear"><strong>{monthName(all.months[month])}</strong><span>{[world.moved <= month ? world.city : all.home, DAYS[world.work[month]]].filter(Boolean).join(', ')}</span></div>
            {now?.text && <p className="worldNow" key={month + '.' + at}>{now.turn && <small>{now.turn.ask}</small>}<span>{now.text}</span></p>}
            <footer className="worldFoot">
              <button className="lifeGo" disabled={failed} onClick={() => play(!playing)} aria-label={playing ? 'Durdur' : 'Oynat'}>{playing ? <Pause /> : <Play />}</button>
              <input type="range" min={0} max={LAST} value={month} aria-label="Ay" aria-valuetext={monthName(all.months[month])} onChange={(e) => to(Number(e.target.value))} />
              {!mine ? null : enterAll || rank === 1 ? <button className="solid" disabled={!ready || failed} onClick={enter}><Footprints /> Buradan sen oyna</button> : <button className="subtle" onClick={upgrade}><Lock /> Buradan oynamak Pro’da</button>}
            </footer>
          </>
        )}
        {mode === 'play' && walk && all && (
          <>
            <header className="worldHead"><small>Karar {Math.min(walk.most, walk.turn + (step ? 0 : 1))} / {walk.most}</small><strong>{monthName(all.months[step?.h ?? walk.h])}</strong></header>
            <button className="worldOut subtle" onClick={leave}><X /> Çık</button>
            {q && [q.yes, q.no].map((c, i) => <button key={q.id + i} className="worldGoal" ref={(el) => { tags.current[i] = el; }} onPointerDown={(e) => e.preventDefault()} onClick={() => { const m = show.current; if (!m || !g) return; const door = doorOf(m.lands[g.land] ?? m.lands[0], c.at); if (gap(m.body()?.at ?? door, door) < 2.1) decide(!i); else m.go(door); }}>{c.label}</button>)}
            {touch && q && <TouchControls handle={touch} />}
            {q && <div className="worldAsk" role="status">{q.news.map((x) => <span key={x}>{x}</span>)}<strong>{q.ask}</strong><span>{touch ? 'Birine doğru yürü ya da üstüne bas.' : 'WASD ile yürü, Shift ile koş ya da birinin üstüne bas.'}</span></div>}
            {step && <div className="worldAsk told" role="status"><strong>{step.did}.</strong>{step.then.map((x) => <span key={x}>{x}</span>)}<span className="warm">{step.p >= 0.5 === step.yes ? 'Ben de bunu bekliyordum.' : 'Ben ötekini bekliyordum, şimdi öğrendim.'}</span><button className="subtle" onClick={next}>Devam</button></div>}
          </>
        )}
        {mode === 'end' && walk && (
          <div className="worldAsk worldEnd" role="status">
            {late.map((x) => <span key={x}>{x}</span>)}
            <strong>{walk.turn} kararından {hit ? hit + '’' + ending(hit) + ' önceden bildim' : 'hiçbirini bilemedim'}.</strong>
            {leaned.length > 0 ? <dl>{leaned.map((x) => <div key={x.id}><dt>{x.name}</dt><dd>{x.up ? 'artık daha olası' : 'artık daha az olası'}</dd></div>)}</dl> : <span>Kararların beklediğim gibiydi.</span>}
            <span>Dünyaların bu kararlarla yeniden kuruldu.</span>
            <div className="flexLine"><button className="solid" onClick={leave}>Dünyalara dön</button><button className="subtle" onClick={() => { forget(g!.item); leave(); }}><Trash2 /> Bu oyunu unut</button></div>
          </div>
        )}
        <div className="worldDark" ref={curtain} aria-hidden="true" />
      </div>
      {mode === 'watch' && world && all && (
        <aside className="worldSide">
          <header>
            <strong>{all.worlds.length > 1 ? all.worlds.length + ' dünya, aynı anda' : 'Tek dünya'}</strong>
            <span>{sample ? 'Efe’nin anlattıklarından kuruldu.' : 'Senin anlattıklarından kuruldu.'}{score.n > 0 ? ` Belli olan ${score.n} şeyin ${score.hit}’${ending(score.hit)} bilmiştim.` : all.lean.n ? ` ${all.lean.n} kararından öğrendim.` : ''}{reading === 'okuyor' ? ' Yeni anlattığını okuyorum…' : ''}</span>
            <div><button className="subtle" onClick={more} aria-label={'Başkaları ne yaşadı?' + (dear ? ' Pro’da açılır.' : '')}>{dear ? <Lock /> : <Scale />} Başkaları ne yaşadı?</button><button className="subtle" onClick={village}>Köyde gez</button></div>
          </header>
          <div className="worldScroll">
            {all.worlds.length > 1 && (
              <div className="worldTiles">
                {all.worlds.map((w) => (
                  <button key={w.id} ref={(el) => { if (el) tiles.current.set(w.id, el); else tiles.current.delete(w.id); }} className={shut(w.id) ? 'shut' : w.id === world.id ? 'on' : ''} aria-pressed={w.id === world.id} aria-label={[w.name, w.sub, w.says].filter(Boolean).join('. ') + (shut(w.id) ? ' Pro’da açılır.' : '')} onClick={() => { if (shut(w.id)) return upgrade?.(); clock.current = own(w.id); turn(Math.floor(clock.current)); choose(w.id); hold(true); }}>
                    {shut(w.id) && <em><Lock /> Pro</em>}<b>{w.name}</b><span>{w.sub}</span><i style={{ width: Math.max(4, (100 * w.p) / all.worlds[0].p) + '%' }} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            <Turns world={world} plan={all} month={month} go={to} />
            {all.hinges.length > 0 && <h3 className="nowHead">Dünyalarını ayıran</h3>}
            <Opens list={all.hinges} show={open} deaf={deaf} />
          </div>
        </aside>
      )}
      {!failed && !ready && <p className="worldWait">{world ? 'Dünyaların kuruluyor…' : 'Köy kuruluyor…'}</p>}
    </div>
  );
}
/** What happens in the one that is looked at, month by month. */
function Turns({ world, plan, month, go }: { world: World; plan: Plan; month: number; go: (h: number) => void }) {
  if (!world.turns.length) return null;
  return <ol className="worldTurns" aria-label="Bu dünyada olanlar">{world.turns.map((t) => <li key={t.id}><button aria-pressed={t.h === month} onClick={() => go(t.h)}><time>{t.when.slice(0, 7) < plan.months[0] ? monthName(plan.months[0]) : whenOf(t.when)}</time><span>{t.text}</span></button></li>)}</ol>;
}
/** There is no world of theirs yet, and it is said why. None is made up in its place. */
function Bare({ reading, again, tell, village }: { reading: Reading; again: () => void; tell?: () => void; village: () => void }) {
  const [head, line] = reading === 'okuyor' || reading === 'hazir' ? ['Seni okuyorum, dünyan kuruluyor…', 'Bir dakika kadar sürer. Burada kalman gerekmez.'] : reading === 'olmadi' ? ['Anlattığını okuyamadım.', 'Yazdıkların duruyor.'] : reading === 'az' ? ['Anlattıklarında ucu açık bir şey yok.', 'Beklediğin bir sonuç, veremediğin bir karar, bir planın varsa anlat. Dünyaların onların gidebileceği yollardan kurulur.'] : reading === 'yok' ? ['Dünyan okununca kurulur.', 'Anlattıkların duruyor. Okuyan şu an kapalı.'] : ['Dünyan sen anlatınca kurulur.', 'Neyle uğraştığını, kimlerin olduğunu, neyi beklediğini anlat. Önündeki aylar burada, onlarla yaşanır.'];
  return <div className="worldEmpty" role="status"><strong>{head}</strong><span>{line}</span><div className="flexLine">{(reading === 'bos' || reading === 'az') && tell && <button className="solid" onClick={tell}><Mic /> Anlat</button>}{reading === 'olmadi' && <button className="solid" onClick={again}><RefreshCw /> Yeniden dene</button>}<button className="subtle" onClick={village}>Köyde gez</button></div></div>;
}
/** The village while they are in it themselves. */
function scene(g: Game, m: Stage): Shot { const w = g.walk, L = m.lands[g.land] ?? m.lands[0], at = L.centre; return { id: g.world, land: g.land, cut: 'oyun', build: [...g.up.values()], cast: around(L, w.plan, w.work, g.q?.yes.at === 'sahne' || g.q?.no.at === 'sahne', m.time), eye: { from: at, up: 5, aim: at, high: 1, half: [5, 3] }, slide: 0, hour: g.hour, mood: w.mood, signs: [] }; }
/** 9’u, 12’si, 70’i. */
const ending = (n: number) => (n % 10 ? ['', 'ini', 'sini', 'ünü', 'ünü', 'ini', 'sını', 'sini', 'ini', 'unu'][n % 10] : n === 100 ? 'ünü' : ['ını', 'unu', 'sini', 'unu', 'ını', 'sini', 'ını', 'ini', 'ini', 'ını'][n / 10]);
