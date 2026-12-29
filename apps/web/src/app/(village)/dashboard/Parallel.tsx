import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Footprints, Lock, Mic, Pause, Play, RefreshCw, Scale, Trash2, X } from 'lucide-react';
import TouchControls from '@/components/world/TouchControls';
import { createTouchControls } from '@/game/world/touchInput';
import { coarsePointer } from '@/lib/pointerKind';
import type { Spot } from './hinges';
import { dir, gap, turn as turned, villagesOf, type V } from './land';
import { beatAt, dayAt, dayName, DAYS as SEEN, lasts, lived, ofHundred, startOf, weekOf, WORLDS, type Lived, type Often, type World } from './lived';
import { measured } from './measured';
import { me, type Item, type Profile } from './memory';
import { NoPicture } from './NoPicture';
import { Opens } from './Opens';
import { deed } from './people';
import { RENEWED } from './landrates';
import { KINDS } from './rates';
import { alone, around, doorOf, shot, wanted, type Build, type Shot } from './scenes';
import type { Stage, Village, Window } from './stage';
import { Walk, type Dilemma, type Step } from './stepin';
import type { Reading } from './useHinges';
import { How, Whatif } from './IfDone';
import { useAgain } from './ways';
import { known, plan as planOf, whenOf, type Plan, type Weighed } from './worlds';
import { either } from './tongue';
import { worded } from './words';

/** The one they are walking themselves. `up` is how far each place has risen. */
type Game = { world: string; walk: Walk; up: Map<string, Build>; q: Dilemma | null; since: number; /** Where they stood when they were asked. */ from: V | null; item: string; before: Weighed[]; hour: number; land: 0 | 1 };
const DAYS: Record<Spot, string> = { ev: either('at home', 'evde'), is: either('at work', 'işte'), yeni: either('at the new job', 'yeni işte'), kampus: either('at school', 'okulda'), dukkan: either('in your own business', 'kendi işinde'), kafe: '', iskele: '', sahne: '' };

/** One world for each story first, and then the second of each: what a plan opens is never only one way of it. */
const turnabout = (L: Lived | null) => { const out: World[] = []; for (let i = 0; L && out.length < L.shown.length; i++) for (const s of L.stories) if (s.worlds[i]) out.push(s.worlds[i]); return out; };
/**
 * Their world while they are not in it (C145, C174, C180): ten thousand of their next years, lived, and twenty of them seen in the village
 * at once, three months scene by scene. What they told goes one way or the other, and what nobody told of happens as often as it does to
 * people. Whoever has told nothing sees the village, themselves in it, and no future. Any of them can be stepped into. What is chosen there
 * is kept, and the echo leans the way they leaned.
 */
export default function Parallel({ profile, sample, home, reading, again: reread, tell, place, wish, save, forget, village, more, dear = false, show: open, deaf, most = 20, enterAll = true, upgrade }: {
  /** How many of them their plan opens, whether any can be stepped into, and where more of them is told of. */
  most?: number; enterAll?: boolean; upgrade?: () => void; profile: Profile; sample: boolean; home: string; place: Village; /** How far the reading of what they told has come, and once more where it failed. */ reading: Reading; again: () => void; /** They want to tell. */ tell?: () => void;
  /** What of theirs is to be shown come true first. */ wish?: string; save: (n: Item) => boolean; forget: (id: string) => void; village: () => void; /** The page of numbers, and whether their plan has it. */ more: () => void; dear?: boolean; show: (page: string) => void; deaf: (hinge: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), curtain = useRef<HTMLDivElement>(null), tiles = useRef(new Map<string, HTMLElement>()), show = useRef<Stage | null>(null), clock = useRef(0), idle = useRef(0), going = useRef(true), last = useRef<Shot | null>(null);
  const marks = useRef<(HTMLElement | null)[]>([]), tags = useRef<(HTMLElement | null)[]>([]), names = useRef<(HTMLElement | null)[]>([]);
  const [failed, fail] = useState(false), [ready, drawn] = useState(false), [pick, choose] = useState(''), [held, hold] = useState(false), [at, turn] = useState(0), [rough, unfold] = useState(false), [playing, play] = useState(true), [touch] = useState(() => (coarsePointer() ? createTouchControls() : undefined)), [day] = useState(() => Date.now());
  const again = useAgain(() => fail(true)), game = useRef<Game | null>(null), [mode, setMode] = useState<'watch' | 'play' | 'end'>('watch'), [q, ask] = useState<Dilemma | null>(null), [step, say] = useState<Step | null>(null), [late, after] = useState<string[]>([]);
  // Made again whenever something was read, removed or played.
  const all = useMemo(() => planOf(profile, day, home, sample ? null : measured()), [profile.hinges, profile.items, profile.deaf, profile.words, day, home, sample]);
  // A third of a second's work, and more on a telephone: the page is there first.
  const [L, live_] = useState<Lived | null>(null); useEffect(() => { if (!all) return live_(null); const t = setTimeout(() => live_(lived(all, day)), 30); return () => clearTimeout(t); }, [all, day]);
  const order = useMemo(() => turnabout(L), [L]), opened = L ? order.slice(0, most) : undefined, shut = (id: string) => !opened?.some((w) => w.id === id), seldom = enterAll ? (L?.rare ?? []) : [];
  const world = opened?.find((w) => w.id === pick) ?? seldom.find((x) => x.world.id === pick)?.world ?? opened?.find((w) => wish && w.turns.some((t) => t.day < SEEN && (t.id + '=' + t.side === wish || (t.id === wish && !t.side)))) ?? opened?.[0], story = L?.stories.find((s) => world && s.worlds.includes(world)), odd = seldom.find((x) => x.world === world);
  const plan = useRef(all), whole = useRef(L), current = useRef(world), worlds = useRef(opened ?? []); plan.current = all; whole.current = L; current.current = world; worlds.current = opened ?? []; going.current = playing;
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
        if (going.current) clock.current += dt;
        if (clock.current >= lasts(w)) { clock.current = 0; if (!holdRef.current) { const L = worlds.current, i = L.findIndex((x) => x.id === w.id); if (i >= 0) choose(L[(i + 1) % L.length].id); } }
        const i = beatAt(w, clock.current).i; if (w.id + '.' + i !== shown) { shown = w.id + '.' + i; turn(i); }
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
        [0, 1].forEach((i) => { const e = marks.current[i], x = g ? null : s?.signs[i]; if (e && x && e.textContent !== x.text) e.textContent = x.text; e?.classList.toggle('on', !!x?.on); e?.classList.toggle('soft', !!x?.soft); move(e, x?.at ?? null, x?.up ?? 0); });
        if (g?.q) { const land = m!.lands[g.land] ?? m!.lands[0]; [g.q.yes.at, g.q.no.at].forEach((k, i) => move(tags.current[i], doorOf(land, k), 3, true)); }
      };
      m.show(panes()); if (process.env.NODE_ENV !== 'production' || location.hash === '#test') Object.assign(window, { __worlds: { stage: m, clock, game, turn, last, plan, whole, current } });
    }).catch(() => { if (!gone) fail(true); });
    const box = el.parentElement!; box.addEventListener('scroll', stir, true); return () => { gone = true; box.removeEventListener('scroll', stir, true); m?.dispose(); show.current = null; drawn(false); };
  }, [cells, cast, again.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = (opened ?? []).map((w) => w.id).join('|');
  /** Every world is at its own day, so that twenty different things are going on; the one that is looked at sets the time. */
  const own = (id: string) => { const L = worlds.current, i = L.findIndex((w) => w.id === id), k = L.findIndex((w) => w.id === current.current?.id), w = L[i]; if (!w) return 0; const all = lasts(w); return (clock.current + (((((i - Math.max(0, k)) * 0.618034) % 1) + 1) % 1) * all) % all; };
  function panes(): Window[] {
    const s = show.current!, small: Window[] = mode === 'watch' && worlds.current.length > 1 ? worlds.current.flatMap((w) => { const el = tiles.current.get(w.id); return el ? [{ el, read: () => (s.ready && plan.current ? shot(w, own(w.id), s.lands, plan.current, day) : null) }] : []; }) : [];
    return [...small, { el: stage.current!, main: true, read: () => (last.current = !s.ready ? null : game.current ? scene(game.current, s) : current.current && plan.current ? shot(current.current, clock.current, s.lands, plan.current, day) : alone(s.lands[0], idle.current)) }];
  }
  useEffect(() => { if (show.current && stage.current) show.current.show(panes()); }, [list, mode, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── playing ─────────────────────────────────────────────────────────────────────────
  const mine = !odd?.hard && !!world && ((all?.hinges.some((h) => h.by === 'ben') ?? false) || world.film.some((b) => b.what === 'yeni' || b.what === 'tanis'));
  function enter() {
    const m = show.current; if (!world || !all || !L || !m?.ready) return; const from = clock.current, walk = new Walk(all, L, world, beatAt(world, from).b.day), seen = shot(world, from, m.lands, all, day), self = seen.cast.find((a) => a.who === 'me')!, first = walk.next(); if (!first) return;
    const land = walk.gone && m.lands[1] ? 1 : 0, g: Game = (game.current = { world: world.id, walk, up: new Map(seen.build.map((b) => [b.form + b.site.key, b])), q: first, since: 0, from: null, item: 'u-' + crypto.randomUUID(), before: all.hinges, hour: Math.min(0.6, seen.hour), land }); say(null); after([]); setMode('play'); ask(first);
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
    const g = game.current, m = show.current; if (!g?.q || !m) return; const was = g.walk.gone, s = g.walk.choose(g.q, yes, Date.now()); g.q = null; ask(null); say(s); m.go(null);
    if (g.walk.gone !== was && m.lands[1]) dark(() => { const L = m.lands[1]!, l = L.leave(); g.land = 1; g.hour = 0.35; g.up.clear(); m.enter(1, l.in, l.facing + Math.PI); });
    save({ id: g.item, kind: 'plays', src: 'Oyun', at: new Date().toISOString(), title: either('You played in your world', 'Dünyanda oynadın'), text: g.walk.log.map((x) => x.ask + ' → ' + x.did).join('\n'), links: [me], picks: [...g.walk.picks] });
  }
  /** Weeks go by with the eyes shut. */
  function dark(f: () => void) { const c = curtain.current; if (!c) return f(); c.classList.add('shut'); setTimeout(() => { f(); setTimeout(() => c.classList.remove('shut'), 220); }, 420); }
  function leave() { game.current = null; show.current?.leave(); ask(null); say(null); after([]); setMode('watch'); clock.current = 0; turn(0); hold(false); choose(''); }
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

  const g = game.current, walk = g?.walk, now = world?.film[Math.min(at, world.film.length - 1)], score = known(profile), to = (i: number) => { if (!world) return; clock.current = startOf(world, i) + 0.001; turn(i); }, look = (id: string) => { clock.current = 0; turn(0); choose(id); hold(true); };
  // How seldom it is, before what happens in it.
  const share = ofHundred((odd ?? story)?.share ?? 0), title = either(`In ${share} of 100 worlds`, `100 dünyanın ${share}${whose(share)}`), line = odd ? odd.name + '.' : (story?.name ?? ''), also = (world?.says ?? '').replace(line, '').trim(), what = now?.what ? KINDS.find((k) => k.id === now.what)?.tag : '', tale = now?.turn?.ask ?? (now?.who ? (now.then ? either('What came after', 'Sonrası') : either('Close to you: ', 'Yakının: ') + now.who) : now?.k !== 'olay' ? '' : now.then ? (now.what === 'tanis' ? either('It stayed at that', 'Orada kaldı') : either('What came after', 'Sonrası')) : now.what === 'tanis' ? either('You crossed paths with somebody', 'Yolun biriyle kesişti') : now.what === 'etkinlik' ? either('One evening', 'Bir akşam') : either('Something you never told of: ', 'Anlatmadığın bir şey: ') + what);
  const hit = walk?.picks.filter((x) => x.p >= 0.5 === x.yes).length ?? 0, leaned = mode === 'end' && g && all ? g.before.flatMap((h) => { const n = all.hinges.find((x) => x.id === h.id), by = n && h.by === 'ben' ? n.odds - h.odds : 0; return Math.abs(by) >= 0.02 ? [{ id: h.id, name: h.a.name, up: by > 0, by: Math.abs(by) }] : []; }).sort((a, b) => b.by - a.by).slice(0, 3) : [];
  return (
    <div className={'worlds ' + mode + (touch ? ' touch' : '') + (world ? '' : ' bare')}>
      <div className="worldsCanvas" ref={host} aria-hidden="true" />
      <div className="worldMain" ref={stage}>
        {failed && (
          <NoPicture again={() => { fail(false); again.retry(); }}>
            {world && all && <section><small>{title}</small><strong>{line}</strong>{also && <p>{either('Also in this world: ', 'Bu dünyada ayrıca: ')}{also}</p>}<ol className="worldTold" aria-label={either('This world, day by day', "Bu dünya, gün gün")}>{world.film.flatMap((b, i) => (b.text ? [<li key={i}><button aria-pressed={i === at} onClick={() => to(i)}><time>{dayName(day, b.day)}</time><span>{b.text}</span></button></li>] : []))}</ol></section>}
          </NoPicture>
        )}
        {ready && !failed && (
          <>
            {[either('You', 'Sen'), ...pals.map((x) => x.tag)].map((n, i) => <span key={i} className={'worldMe' + (i ? ' pal' : '')} ref={(el) => { names.current[i] = el; }} aria-hidden="true">{n}</span>)}
            {mode === 'watch' && [0, 1].map((i) => <span key={i} className="worldSign" ref={(el) => { marks.current[i] = el; }} aria-hidden="true" />)}
          </>
        )}
        {!all && !failed && <Bare reading={reading} again={reread} tell={tell} village={village} />}
        {mode === 'watch' && world && all && (
          <>
            <header className="worldHead"><small>{title}</small><strong>{line}</strong>{also && <small>{either('Also in this world: ', 'Bu dünyada ayrıca: ')}{also}</small>}</header>
            {now && <div className="worldYear"><strong>{dayName(day, now.day)}</strong><span>{[either('week ' + weekOf(now.day), weekOf(now.day) + '. hafta'), worded(world.moved <= now.day && world.city ? world.city : all.home), DAYS[world.work[weekOf(now.day) - 1]]].filter(Boolean).join(', ')}</span></div>}
            {now?.text && <p className="worldNow" key={world.id + at}>{tale && <small>{tale}</small>}<span>{now.text}</span></p>}
            <footer className="worldFoot">
              <button className="lifeGo" disabled={failed} onClick={() => play(!playing)} aria-label={playing ? either('Pause', 'Durdur') : either('Play', 'Oynat')}>{playing ? <Pause /> : <Play />}</button>
              <input type="range" min={0} max={SEEN - 1} value={now?.day ?? 0} aria-label={either('Day', "Gün")} aria-valuetext={dayName(day, now?.day ?? 0)} onChange={(e) => to(dayAt(world, Number(e.target.value)))} />
              {!mine ? null : enterAll || world === opened?.[0] ? <button className="solid" disabled={!ready || failed} onClick={enter}><Footprints />{either(' Play from here yourself', ' Buradan sen oyna')}</button> : <button className="subtle" onClick={upgrade}><Lock />{either(' Playing from here is in Pro', ' Buradan oynamak Pro’da')}</button>}
            </footer>
          </>
        )}
        {mode === 'play' && walk && all && (
          <>
            <header className="worldHead"><small>{either('Decision ', 'Karar ')}{Math.min(walk.most, walk.turn + (step ? 0 : 1))} / {walk.most}</small><strong>{dayName(day, step?.day ?? q?.day ?? walk.day)}</strong></header>
            <button className="worldOut subtle" onClick={leave}><X />{either(' Leave', ' Çık')}</button>
            {q && [q.yes, q.no].map((c, i) => <button key={q.id + i} className="worldGoal" ref={(el) => { tags.current[i] = el; }} onPointerDown={(e) => e.preventDefault()} onClick={() => { const m = show.current; if (!m || !g) return; const door = doorOf(m.lands[g.land] ?? m.lands[0], c.at); if (gap(m.body()?.at ?? door, door) < 2.1) decide(!i); else m.go(door); }}>{c.label}</button>)}
            {touch && q && <TouchControls handle={touch} />}
            {q && <div className="worldAsk" role="status">{q.news.map((x) => <span key={x}>{x}</span>)}<strong>{q.ask}</strong><span>{touch ? either('Walk towards somebody or tap them.', 'Birine doğru yürü ya da üstüne bas.') : either('Walk with WASD, run with Shift, or click on somebody.', 'WASD ile yürü, Shift ile koş ya da birinin üstüne bas.')}</span></div>}
            {step && <div className="worldAsk told" role="status"><strong>{step.did}.</strong>{step.then.map((x) => <span key={x}>{x}</span>)}<span className="warm">{step.p >= 0.5 === step.yes ? either('I was expecting this too.', 'Ben de bunu bekliyordum.') : either('I was expecting the other one. Now I know.', 'Ben ötekini bekliyordum, şimdi öğrendim.')}</span><button className="subtle" onClick={next}>{either('Continue', 'Devam')}</button></div>}
          </>
        )}
        {mode === 'end' && walk && (
          <div className="worldAsk worldEnd" role="status">
            {late.map((x) => <span key={x}>{x}</span>)}
            <strong>{walk.turn === 1 ? (hit ? either('I knew your decision beforehand.', 'Kararını önceden bildim.') : either('I did not guess your decision.', 'Kararını bilemedim.')) : either(`Of your ${walk.turn} decisions I ${hit ? 'knew ' + hit + ' beforehand' : 'guessed none'}.`, `${walk.turn} kararından ${hit ? hit + '’' + ending(hit) + ' önceden bildim' : 'hiçbirini bilemedim'}.`)}</strong>
            {leaned.length > 0 ? <dl>{leaned.map((x) => <div key={x.id}><dt>{x.name}</dt><dd>{x.up ? either('now more likely', 'artık daha olası') : either('now less likely', 'artık daha az olası')}</dd></div>)}</dl> : <span>{either('Your decisions were as I expected.', 'Kararların beklediğim gibiydi.')}</span>}
            <span>{either('Your worlds were made again with these decisions.', 'Dünyaların bu kararlarla yeniden kuruldu.')}</span>
            <div className="flexLine"><button className="solid" onClick={leave}>{either('Back to the worlds', 'Dünyalara dön')}</button><button className="subtle" onClick={() => { forget(g!.item); leave(); }}><Trash2 />{either(' Forget this game', ' Bu oyunu unut')}</button></div>
          </div>
        )}
        <div className="worldDark" ref={curtain} aria-hidden="true" />
      </div>
      {mode === 'watch' && world && all && L && (
        <aside className="worldSide">
          <header>
            <strong>{either(WORLDS.toLocaleString('en-GB') + ' worlds were lived, ' + L.shown.length + ' of them are here', WORLDS.toLocaleString('tr-TR') + ' dünya yaşandı, ' + L.shown.length + '’' + (SEES[L.shown.length % 10] ?? 'si') + ' burada')}</strong>
            <span>{either('', sample ? 'Efe’nin' : 'Senin')}{either('Made from what you told and from how often such things happen to people. Three months, scene by scene.', ' anlattıklarından ve böyle şeylerin insanların başına ne sıklıkta geldiğinden kuruldu. Üç ay sahne sahne.')}{score.n > 0 ? either(` Of ${score.n} things now settled, I knew ${score.hit}.`, ` Belli olan ${score.n} şeyin ${score.hit}’${ending(score.hit)} bilmiştim.`) : all.lean.n ? either(all.lean.n === 1 ? ' I learned from one decision of yours.' : ` I learned from ${all.lean.n} of your decisions.`, ` ${all.lean.n} kararından öğrendim.`) : ''}{reading === 'okuyor' ? either(' Reading what you just told…', ' Yeni anlattığını okuyorum…') : ''}</span>
            <div><button className="subtle" onClick={more} aria-label={either('What did others live through?', 'Başkaları ne yaşadı?') + (dear ? either(' Opens in Pro.', ' Pro’da açılır.') : '')}>{dear ? <Lock /> : <Scale />}{either(' What did others live through?', ' Başkaları ne yaşadı?')}</button><button className="subtle" onClick={village}>{either('Walk in the village', 'Köyde gez')}</button></div>
          </header>
          <div className="worldScroll">
            {L.stories.map((s) => (
              <section className="worldStory" key={s.id}>
                <h3><b>{s.name}</b><span>{either('In ' + ofHundred(s.share) + ' of 100 worlds', '100 dünyanın ' + ofHundred(s.share) + whose(ofHundred(s.share)))}</span></h3>
                <div className="worldTiles">
                  {s.worlds.map((w) => (
                    <button key={w.id} ref={(el) => { if (el) tiles.current.set(w.id, el); else tiles.current.delete(w.id); }} className={shut(w.id) ? 'shut' : w.id === world.id ? 'on' : ''} aria-pressed={w.id === world.id} aria-label={[w.name, w.sub, w.says].filter(Boolean).join('. ').replace(/\.\.$/, '.') + (shut(w.id) ? either(' Opens in Pro.', ' Pro’da açılır.') : '')} onClick={() => { if (shut(w.id)) return upgrade?.(); const t = own(w.id); clock.current = t; turn(beatAt(w, t).i); choose(w.id); hold(true); }}>
                      {shut(w.id) && <em><Lock /> Pro</em>}<b>{w.name}</b><span>{w.sub}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <Turns world={world} at={at} day={day} go={to} />
            <How world={world} week={weekOf(now?.day ?? 0) - 1} />
            <Later world={world} plan={all} list={L.often} />
            {seldom.length > 0 && <Seldom list={seldom} on={world.id} open={rough} unfold={() => unfold(!rough)} look={look} />}
            <Rates list={L.often} />
            <Whatif plan={all} now={day} />
            {all.hinges.length > 0 && <h3 className="nowHead">{either('What sets your worlds apart', 'Dünyalarını ayıran')}</h3>}
            <Opens list={all.hinges} show={open} deaf={deaf} />
          </div>
        </aside>
      )}
      {!failed && (!ready || (all && !L)) && <p className="worldWait">{all ? either('Making your worlds…', 'Dünyaların kuruluyor…') : either('Making the village…', 'Köy kuruluyor…')}</p>}
    </div>
  );
}
/** What happens in the one that is looked at: what they told, and what nobody told of. */
function Turns({ world, at, day, go }: { world: World; at: number; day: number; go: (i: number) => void }) {
  const list = world.film.flatMap((b, i) => (b.turn ? [{ i, day: b.day, text: b.turn.text, new_: false }] : b.who && !b.then && b.what !== 'y.olmadi' ? [{ i, day: b.day, text: deed(b.what!.slice(2)).name(b.who) + '.', new_: true }] : b.k === 'olay' && !b.then && b.what !== 'etkinlik' && b.what !== 'tanis' ? [{ i, day: b.day, text: KINDS.find((k) => k.id === b.what)!.name + '.', new_: true }] : [])), now = world.film[at]?.day ?? 0; if (!list.length) return null;
  return <ol className="worldTurns" aria-label={either('What happens in this world', "Bu dünyada olanlar")}>{list.map((t) => <li key={t.i}><button aria-pressed={t.day === now} onClick={() => go(t.i)}><time>{dayName(day, t.day)}</time><span>{t.text}{t.new_ && <small>{either('you never told of', 'anlatmadığın')}</small>}</span></button></li>)}</ol>;
}
/** Past three months there is nothing to see: only which way it went in this one, and in how many of them it does. */
function Later({ world, plan, list }: { world: World; plan: Plan; list: Often[] }) {
  const far = world.turns.filter((t) => t.day >= SEEN); if (!far.length) return null;
  return <section className="worldLater"><h3 className="nowHead">{either('After the three months', 'Üç aydan sonrası')}</h3><ul>{far.map((t) => { const h = plan.hinges.find((x) => x.id === t.id), p = list.find((x) => x.id === t.id)?.year ?? 0, up = h?.comes ?? 1, n = ofHundred(t.side ? Math.max(0, up - p) : p); return <li key={t.id}><time>{whenOf(t.when)}</time><span>{t.text}</span><b>{either(n + ' in 100', '100’de ' + n)}</b></li>; })}</ul></section>;
}
/** The seldom ones. The hard ones stay shut until they are asked for, and it is said that they are there. */
function Seldom({ list, on, open, unfold, look }: { list: Lived['rare']; on: string; open: boolean; unfold: () => void; look: (id: string) => void }) {
  const row = (x: Lived['rare'][number]) => <li key={x.world.id}><button aria-pressed={x.world.id === on} onClick={() => look(x.world.id)}><span>{x.name}</span><b>{either(ofHundred(x.share) + ' in 100', '100’de ' + ofHundred(x.share))}</b></button></li>, soft = list.filter((x) => !x.hard), hard = list.filter((x) => x.hard);
  return <section className="worldSeldom"><h3 className="nowHead">{either('Rare worlds', 'Seyrek dünyalar')}</h3><ul>{soft.map(row)}</ul>{hard.length > 0 && <><button className="subtle" aria-expanded={open} onClick={unfold}><ChevronDown /> {open ? either('Hide the hard ones', 'Zor olanları gizle') : either('Show the hard ones too', 'Zor olanları da göster')}</button><p>{open ? either('Each comes with what followed. If you are going through a time like this, tell somebody you trust, and turn to a doctor or a helpline in your country.', 'Her biri sonrasıyla birlikte. Böyle bir dönemden geçiyorsan güvendiğin birine söyle, bir doktora ya da ülkendeki destek hattına başvur.') : either('Things like losing a job, a break-up or illness are not in the twenty worlds above. They can happen, but they open only if you want them to.', 'İşten çıkarılmak, ayrılık, hastalık gibi şeyler yukarıdaki yirmi dünyada yok. Olabilirler, ama yalnız sen istersen açılır.')}</p>{open && <ul>{hard.map(row)}</ul>}</>}</section>;
}
const MONTHS = [either('January', 'Ocak'), either('February', 'Şubat'), either('March', 'Mart'), either('April', 'Nisan'), either('May', 'Mayıs'), either('June', 'Haziran'), either('July', 'Temmuz'), either('August', 'Ağustos'), either('September', 'Eylül'), either('October', 'Ekim'), either('November', 'Kasım'), either('December', 'Aralık')];
const FROM = { olcum: either('measured', 'ölçülmüş'), odunc: either('borrowed from other countries', 'başka ülkelerden ödünç'), tahmin: either('a guess', 'tahmin'), sen: either('from what you told', 'anlattığından') };
/** How often, and where each number is from. What nobody has counted says so. */
function Rates({ list }: { list: Often[] }) {
  const all = list.filter((x) => !x.hard && x.base !== 'sen' && x.year >= 0.005).sort((a, b) => b.year - a.year);
  return <details className="worldRates"><summary>{either('How often, and how I know', 'Ne sıklıkta, nereden biliyorum')}</summary><table><thead><tr><th>{either('In how many of 100 worlds', '100 dünyanın kaçında')}</th><th>{either('3 months', '3 ay')}</th><th>{either('1 year', '1 yıl')}</th></tr></thead><tbody>{all.map((x) => <tr key={x.id}><td>{x.name}<small>{FROM[x.base]}{x.src?.[1] ? <>, {x.base === 'tahmin' ? either('based on ', 'dayanağı ') : ''}<a href={x.src[1]} target="_blank" rel="noreferrer">{x.src[0]}</a></> : null}</small></td><td>{ofHundred(x.soon, x.base !== 'olcum')}</td><td>{ofHundred(x.year, x.base !== 'olcum')}</td></tr>)}</tbody></table><p>{either('The numbers are chosen for your country and age, last checked ', 'Sayılar ülkene ve yaşına göre seçilir, son bakış ')}{MONTHS[+RENEWED.slice(5) - 1]} {RENEWED.slice(0, 4)}{either('. The AI number is checked again every quarter.', '. Yapay zekâ sayısına her çeyrek yeniden bakılır.')}</p><p>{either('This is how often it happens to people like you, not a prophecy about you. Something not on my list can happen too. Death and self-harm are shown in no world.', 'Bunlar sana benzeyen insanların sıklığı, senin hakkında bir kehanet değil. Listemde olmayan bir şey de olabilir. Ölüm ve kendine zarar verme hiçbir dünyada gösterilmez.')}</p></details>;
}
/** There is no world of theirs yet, and it is said why. None is made up in its place. */
function Bare({ reading, again, tell, village }: { reading: Reading; again: () => void; tell?: () => void; village: () => void }) {
  const [head, line] = reading === 'okuyor' || reading === 'hazir' ? [either('I am reading you, your world is being made…', 'Seni okuyorum, dünyan kuruluyor…'), either('It takes about a minute. You do not have to stay here.', 'Bir dakika kadar sürer. Burada kalman gerekmez.')] : reading === 'olmadi' ? [either('I could not read what you told.', 'Anlattığını okuyamadım.'), either('What you wrote is still there.', 'Yazdıkların duruyor.')] : reading === 'az' ? [either('Nothing in what you told is still open.', 'Anlattıklarında ucu açık bir şey yok.'), either('If you are waiting for a result, cannot make a decision, or have a plan, tell me. Your worlds are made from the ways those can go.', 'Beklediğin bir sonuç, veremediğin bir karar, bir planın varsa anlat. Dünyaların onların gidebileceği yollardan kurulur.')] : reading === 'yok' ? [either('Your world is made once it is read.', 'Dünyan okununca kurulur.'), either('What you told is still there. The reader is off right now.', 'Anlattıkların duruyor. Okuyan şu an kapalı.')] : [either('Your world is made once you tell.', 'Dünyan sen anlatınca kurulur.'), either('Tell me what you are busy with, who is in your life, what you are waiting for. The months ahead are lived here, with them.', 'Neyle uğraştığını, kimlerin olduğunu, neyi beklediğini anlat. Önündeki aylar burada, onlarla yaşanır.')];
  return <div className="worldEmpty" role="status"><strong>{head}</strong><span>{line}</span><div className="flexLine">{(reading === 'bos' || reading === 'az') && tell && <button className="solid" onClick={tell}><Mic />{either(' Tell', ' Anlat')}</button>}{reading === 'olmadi' && <button className="solid" onClick={again}><RefreshCw />{either(' Try again', ' Yeniden dene')}</button>}<button className="subtle" onClick={village}>{either('Walk in the village', 'Köyde gez')}</button></div></div>;
}
/** The village while they are in it themselves. */
function scene(g: Game, m: Stage): Shot { const w = g.walk, L = m.lands[g.land] ?? m.lands[0], at = L.centre; return { id: g.world, land: g.land, cut: 'oyun', build: [...g.up.values()], cast: around(L, w.plan, w.work, g.q?.yes.at === 'sahne' || g.q?.no.at === 'sahne', m.time), eye: { from: at, up: 5, aim: at, high: 1, half: [5, 3] }, slide: 0, hour: g.hour, mood: w.mood, signs: [] }; }
/** 100 dünyanın 9’unda, 12’sinde, 70’inde. */
const whose = (n: string) => { if (n.endsWith('az')) return 'ında'; const x = Number(n), end = x % 10 ? ['', 'inde', 'sinde', 'ünde', 'ünde', 'inde', 'sında', 'sinde', 'inde', 'unda'][x % 10] : ['ında', 'unda', 'sinde', 'unda', 'ında', 'sinde', 'ında', 'inde', 'inde', 'ında'][x / 10]; return '’' + end; };
const SEES: Record<number, string> = { 0: 'si', 1: 'i', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 7: 'si', 8: 'i', 9: 'u' };
/** 9’u, 12’si, 70’i. */
const ending = (n: number) => (n % 10 ? ['', 'ini', 'sini', 'ünü', 'ünü', 'ini', 'sını', 'sini', 'ini', 'unu'][n % 10] : n === 100 ? 'ünü' : ['ını', 'unu', 'sini', 'unu', 'ını', 'sini', 'ını', 'ini', 'ini', 'ını'][n / 10]);
