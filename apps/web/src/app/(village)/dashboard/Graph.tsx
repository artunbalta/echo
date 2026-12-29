import { graphItems, onMap, passes, thoughts, tieKey, tieWords } from './memory';
import { settle, type Spot } from './lay';
import { Sway } from './sway';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { glow } from './ball';
import { Minus, Plus, Scan, Settings2, SlidersHorizontal } from 'lucide-react';
import { type Item, type Kind, type Profile, kinds, me, owner } from './memory';
import { either } from './tongue';
import { worded } from './words';

function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export const palette: Record<Kind, string> = {
  career: '#df9a70',
  education: '#efbb8a',
  skills: '#a7bdbb',
  people: '#efe9df',
  places: '#f0a27e',
  groups: '#c497f6',
  events: '#ffa576',
  goals: '#ffb053',
  projects: '#f9906e',
  decisions: '#eb7658',
  ideas: '#91c6bc',
  journal: '#e8b280',
  meetings: '#9ebaaa',
  notes: '#aca7a2',
  plays: '#f5b47f',
};
type Dot = { x: number; y: number; item: Item; hub: boolean; label: boolean; size: number };
const hubs: Record<string, number[]> = {
  me: [0.39, 0.455],
  lab: [0.693, 0.455],
  uni: [0.27, 0.397],
  coffee: [0.335, 0.65],
  world: [0.54, 0.68],
};
const center = (id: string) => id === me || id === 'lab';
const short = (s: string) => (s.length > 24 ? s.slice(0, 23) + '…' : s);
function layout(items: Item[], w: number, h: number) {
  const rand = random(3278),
    dots: Dot[] = [],
    boxes: number[][] = [];
  const middle = h * 0.465,
    wide = w * 0.46,
    high = h * 0.385;
  const order = [...items].sort((a, b) => Number(!!hubs[b.id]) - Number(!!hubs[a.id]));
  const small = items.length < 25;
  for (const [index, item] of order.entries()) {
    const hub = center(item.id),
      title = short(worded(item.title));
    const labelW = (title.length * 5.85 + 8) * (hub ? 1.21 : 1);
    const fixed = hubs[item.id];
    const origin = small ? [0.5, 0.48] : (hubs[item.links.find((l) => l in hubs) ?? me] ?? hubs.me);
    let x = 0,
      y = 0,
      show = false,
      best = Infinity,
      bx = 0,
      by = 0;
    for (let i = 0; i < 115; i++) {
      const ring = small && i === 0 && index > 0;
      const a = ring ? (2 * Math.PI * (index - 1)) / (order.length - 1) - Math.PI / 2 : rand() * 2 * Math.PI;
      const rad = ring
        ? order.length <= 10
          ? 0.68
          : index % 2
            ? 0.47
            : 0.82
        : small
          ? 0.5 + rand() * 0.35
          : Math.pow(rand(), 0.62) * (0.68 + i * 0.002);
      const pin = fixed && i === 0;
      x = pin ? (small && item.id === me ? 0.5 : fixed[0]) * w : origin[0] * w + Math.cos(a) * wide * rad;
      y = pin ? fixed[1] * h : origin[1] * h + Math.sin(a) * high * rad;
      if (
        x < labelW / 2 + 6 ||
        x > w - labelW / 2 - 6 ||
        y < 42 ||
        y > h - 94 ||
        (((x - w * 0.505) / wide) ** 2 + ((y - middle) / high) ** 2 > 1.01 && !pin)
      )
        continue;
      const box = [x - labelW / 2, y - (hub ? 20 : 5), x + labelW / 2, y + (hub ? 53 : 24)];
      let overlap = 0;
      for (const b of boxes)
        overlap +=
          Math.max(0, Math.min(b[2], box[2]) - Math.max(b[0], box[0])) *
          Math.max(0, Math.min(b[3], box[3]) - Math.max(b[1], box[1]));
      if (overlap < best) {
        bx = x;
        by = y;
        best = overlap;
      }
      if (!overlap || pin) {
        show = true;
        break;
      }
    }
    if (best === Infinity) {
      bx = w * (0.2 + 0.6 * rand());
      by = h * (0.23 + 0.45 * rand());
    }
    if (!show && best < 40) show = true;
    if (show) boxes.push([bx - labelW / 2, by - (hub ? 20 : 4), bx + labelW / 2, by + (hub ? 51 : 22)]);
    dots.push({
      x: bx,
      y: by,
      item,
      hub,
      label: show,
      size: hub ? 14.5 : item.id === 'uni' ? 5 : small ? 3 : 1.15 + rand() * 1.22,
    });
  }
  return dots;
}
/** One's own map: placed by what belongs to what. The invented person's keeps the places it was drawn with. */
function own(items: Item[], w: number, h: number, was: Map<string, Spot>): Dot[] {
  const spots = settle(items, w, h, was);
  was.clear();
  const ties = new Map<string, number>();
  for (const n of items) for (const l of n.links) for (const id of [n.id, l]) ties.set(id, (ties.get(id) ?? 0) + 1);
  // On a small screen not every name fits: whoever is tied to most is named first.
  const named: { x: number; y: number; r: number }[] = [], free = new Set<string>();
  for (const n of [...items].sort((a, b) => Number(b.id === me) - Number(a.id === me) || (ties.get(b.id) ?? 0) - (ties.get(a.id) ?? 0))) {
    const s = spots.get(n.id)!, r = Math.min(24, n.title.length) * 2.8;
    if (named.some((o) => Math.abs(o.x - s.x) < o.r + r && Math.abs(o.y - s.y) < 13)) continue;
    named.push({ ...s, r });
    free.add(n.id);
  }
  return items.map((item) => {
    const s = spots.get(item.id)!, hub = item.id === me;
    was.set(item.id, s);
    return { ...s, item, hub, label: free.has(item.id), size: hub ? 14.5 : Math.min(5, 2.2 + 0.42 * (ties.get(item.id) ?? 0)) };
  });
}
const stars = (() => {
  const rand = random(5210);
  return Array.from({ length: 850 }, () => [rand(), rand(), rand(), rand()]);
})();
function Nucleus({ rad = 15 }: { rad?: number }) {
  const rand = random(402);
  return (
    <g>
      {Array.from({ length: 45 }, (_, i) => {
        const angle = rand() * 6.28,
          x = rad * Math.cos(angle),
          y = rad * Math.sin(angle);
        return (
          <path
            key={i}
            d={`M${x} ${y} L${rad * Math.cos(angle + rand() * 1.9)} ${rad * Math.sin(angle + rand() * 1.9)} L${x * 0.82} ${y * 0.82}`}
            fill="none"
            stroke="#ded4c5"
            strokeWidth=".38"
            opacity={0.24 + rand() * 0.28}
          />
        );
      })}
    </g>
  );
}
function AskForenod({ ask }: { ask: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => glow(ref.current!), []);
  return (
    <button className="askForenod" onClick={ask} aria-label={either('Ask Forenod', "Forenod’a sor")}>
      <canvas ref={ref} aria-hidden="true" />
      <span>{either('Ask Forenod', 'Forenod’a sor')}</span>
    </button>
  );
}
export function Graph({
  profile,
  open,
  ask,
  selected,
  centre = 'Ben',
}: {
  profile: Profile;
  open: (n: Item) => void;
  ask?: () => void;
  selected?: string;
  /** What stands under the name in the middle. */
  centre?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, resize] = useState([980, 810]),
    [scene, move] = useState({ x: 0, y: 0, z: 1.06 }),
    [hover, focus] = useState('');
  const [tools, menu] = useState(''),
    [labels, toggle] = useState(true),
    [edges, lines] = useState(true),
    [filter, choose] = useState('');
  const grab = useRef<{ x: number; y: number; dx: number; dy: number; id?: string; /** The dot in the hand, and where on it the hand is. */ dot?: string; off?: Spot } | null>(null);
  const [w, h] = size;
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      if (width && height) resize([width, height]);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const nodes = useMemo(() => [owner(profile), ...(filter && passes({ kind: filter as Kind }) ? graphItems : (p: typeof profile) => onMap(graphItems(p)))(profile)], [profile, filter]);
  const shown = useMemo(
    () => nodes.filter((n) => !filter || n.kind === filter || n.id === me),
    [nodes, filter],
  );
  const spots = useRef({ size: '', at: new Map<string, Spot>() });
  const dots = useMemo(() => {
    if (shown.some((n) => n.id in hubs && n.id !== me) || shown.length > 240) return layout(shown, w, h);
    // Another window is another map; the same one keeps everybody near where they stood.
    if (spots.current.size !== w + ' ' + h + filter) spots.current = { size: w + ' ' + h + filter, at: new Map() };
    return own(shown, w, h, spots.current.at);
  }, [shown, w, h, filter]);
  const said = useMemo(() => tieWords(profile), [profile]), guessed = useMemo(() => thoughts(profile), [profile]);
  const map = useMemo(() => new Map(dots.map((p) => [p.item.id, p])), [dots]);
  const links = useMemo(
    () =>
      dots.flatMap((a) =>
        a.item.links
          .map((id) => map.get(id))
          .filter((b): b is Dot => !!b)
          .map((b) => ({ a, b })),
      ),
    [dots, map],
  );
  // The page always draws everybody where they belong; whoever is on the way there is put where they are, straight on the screen, for as long as it lasts.
  const sway = useRef(new Sway()), frame = useRef(0), drawn = useRef({ size: '', nodes: [] as [SVGElement, string][], ends: [] as [SVGElement, string, string][] });
  function place() {
    const s = sway.current;
    for (const [el, id] of drawn.current.nodes) { const p = s.at(id); if (p) el.setAttribute('transform', `translate(${p.x} ${p.y})`); }
    for (const [el, a, b] of drawn.current.ends) {
      const p = s.at(a), q = s.at(b); if (!p || !q) continue;
      if (el.tagName === 'line') { el.setAttribute('x1', String(p.x)); el.setAttribute('y1', String(p.y)); el.setAttribute('x2', String(q.x)); el.setAttribute('y2', String(q.y)); }
      else { el.setAttribute('x', String(p.x + (q.x - p.x) * 0.56)); el.setAttribute('y', String(p.y + (q.y - p.y) * 0.56 + 3)); }
    }
  }
  function run() {
    if (frame.current) return;
    let last = 0;
    const tick = (t: number) => { const more = sway.current.step(last ? (t - last) / 1000 : 1 / 60); last = t; place(); frame.current = more ? requestAnimationFrame(tick) : 0; };
    frame.current = requestAnimationFrame(tick);
  }
  useLayoutEffect(() => {
    const s = sway.current, key = w + ' ' + h + filter;
    s.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    s.set(dots.map((d) => ({ id: d.item.id, x: d.x, y: d.y })), links.map(({ a, b }) => [a.item.id, b.item.id] as const), !s.calm && drawn.current.size === key);
    drawn.current.size = key;
    if (s.moving) run();
  }, [dots, links, w, h, filter]);
  useLayoutEffect(() => {
    const of = (q: string) => [...ref.current!.querySelectorAll<SVGElement>(q)];
    drawn.current.nodes = of('[data-id]').map((el) => [el, el.dataset.id!]);
    drawn.current.ends = of('[data-a]').map((el) => [el, el.dataset.a!, el.dataset.b!]);
    if (sway.current.moving) place();
  });
  useEffect(() => () => { cancelAnimationFrame(frame.current); frame.current = 0; }, []);
  /** Where on the map the hand is. */
  function under(e: PointerEvent<SVGSVGElement>): Spot {
    const b = ref.current!.getBoundingClientRect(), z = scene.z / 1.06;
    return { x: (((e.clientX - b.left) * w) / b.width - w / 2 - scene.x) / z + w / 2, y: (((e.clientY - b.top) * h) / b.height - h / 2 - scene.y) / z + h / 2 };
  }
  const current = hover || (selected && map.has(selected) ? selected : '');
  const lit = new Set(
    current
      ? links.flatMap(({ a, b }) => ([a.item.id, b.item.id].includes(current) ? [a.item.id, b.item.id] : []))
      : [],
  );
  function zoom(f: number, x = 0, y = 0) {
    move((p) => {
      const z = Math.max(0.3, Math.min(p.z * f, 4.5));
      return { z, x: x - ((x - p.x) * z) / p.z, y: y - ((y - p.y) * z) / p.z };
    });
  }
  function pan(e: PointerEvent<SVGSVGElement>) {
    if (!grab.current) return;
    const { x, y, dx, dy } = grab.current,
      b = ref.current!.getBoundingClientRect();
    const far = Math.hypot(e.clientX - x, e.clientY - y) > 3;
    if (far) grab.current.id = undefined;
    const { dot, off } = grab.current;
    if (dot) {
      // A press that does not move is a press: only then is it taken along.
      if (!off && !far) return;
      const at = under(e);
      if (!off) { const s = sway.current.at(dot); if (!s) return; const z = scene.z / 1.06; grab.current.off = { x: s.x - at.x + ((e.clientX - x) * w) / b.width / z, y: s.y - at.y + ((e.clientY - y) * h) / b.height / z }; sway.current.hold(dot); run(); }
      const o = grab.current.off!;
      return sway.current.pull(at.x + o.x, at.y + o.y);
    }
    move((p) => ({
      ...p,
      x: dx + ((e.clientX - x) * w) / b.width,
      y: dy + ((e.clientY - y) * h) / b.height,
    }));
  }
  function fit() {
    move({ x: 0, y: 0, z: 1.06 });
  }
  return (
    <div className="graphArea">
      <svg
        ref={ref}
        aria-label={centre === 'Ben' ? either('Map of your connections', 'Kişisel bağlantı haritası') : either(worded(centre) + ' map', centre + ' haritası')}
        className="graphSvg"
        viewBox={`0 0 ${w} ${h}`}
        onWheel={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          zoom(
            Math.exp(-e.deltaY * 0.0014),
            w * ((e.clientX - b.left) / b.width - 0.5),
            h * ((e.clientY - b.top) / b.height - 0.5),
          );
        }}
        // A press of the mouse draws no box around the dot; the keyboard still does.
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          menu('');
          const id = (e.target as Element).closest('[data-id]')?.getAttribute('data-id') || undefined;
          grab.current = { x: e.clientX, y: e.clientY, dx: scene.x, dy: scene.y, id, dot: id };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={pan}
        onPointerCancel={() => {
          sway.current.drop();
          grab.current = null;
          focus('');
        }}
        onPointerUp={() => {
          const n = map.get(grab.current?.id ?? '');
          // Whether the pointer is still on it is found out anew.
          if (grab.current?.off) focus('');
          sway.current.drop();
          grab.current = null;
          if (n) open(n.item);
        }}
      >
        <defs>
          <radialGradient id="shine">
            <stop stopColor="#ffd6be" stopOpacity=".58" />
            <stop offset=".35" stopColor="#ff8b4c" stopOpacity=".21" />
            <stop offset="1" stopColor="#e57d41" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g pointerEvents="none">
          {stars.map(([x, y, r, a], i) => (
            <circle
              key={i}
              cx={x * w}
              cy={y * h}
              r={r * 0.91 + 0.18}
              opacity={0.025 + a * 0.13}
              fill="#ccc0b0"
            />
          ))}
        </g>
        <g
          transform={`translate(${w / 2 + scene.x} ${h / 2 + scene.y}) scale(${scene.z / 1.06}) translate(${-w / 2} ${-h / 2})`}
        >
          {edges && (
            <g pointerEvents="none">
              {links.map(({ a, b }) => {
                const active = current && (a.item.id === current || b.item.id === current);
                return (
                  <line
                    key={a.item.id + b.item.id}
                    data-a={a.item.id}
                    data-b={b.item.id}
                    x1={a.x}
                    x2={b.x}
                    y1={a.y}
                    y2={b.y}
                    stroke={active ? '#e39969' : '#b9b3ac'}
                    strokeWidth={active ? 1 : 0.64}
                    strokeDasharray={guessed.has(tieKey(a.item.id, b.item.id)) ? '2.5 3.5' : undefined}
                    opacity={
                      current
                        ? active
                          ? 0.84
                          : dots.length < 25
                            ? 0.28
                            : 0.08
                        : dots.length < 25
                          ? 0.48
                          : 0.29
                    }
                  />
                );
              })}
            </g>
          )}
          {edges && current && links.filter(({ a, b }) => (a.item.id === current || b.item.id === current) && said.has(tieKey(a.item.id, b.item.id))).slice(0, 14).map(({ a, b }) => {
            // Nearer the other end, where the lines have parted.
            const o = a.item.id === current ? b : a, c = o === b ? a : b;
            return <text key={o.item.id} data-a={c.item.id} data-b={o.item.id} className="edgeWord" textAnchor="middle" pointerEvents="none" x={c.x + (o.x - c.x) * 0.56} y={c.y + (o.y - c.y) * 0.56 + 3}>{said.get(tieKey(a.item.id, b.item.id))}</text>;
          })}
          {dots.map(({ item, x, y, label, hub, size: r }) => {
            const active = current === item.id,
              adjacent = lit.has(item.id),
              text = short(worded(item.title));
            return (
              <g
                className="mapNode"
                key={item.id}
                data-id={item.id}
                transform={`translate(${x} ${y})`}
                role="button"
                aria-label={worded(item.title)}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    open(item);
                  }
                }}
                onPointerEnter={() => {
                  if (!grab.current) focus(item.id);
                }}
                onPointerLeave={() => {
                  if (!grab.current?.dot) focus('');
                }}
                onFocus={() => focus(item.id)}
                onBlur={() => focus('')}
                opacity={current && !active && !adjacent ? (hover ? 0.23 : 0.63) : 1}
              >
                <circle r={hub ? 24 : 9} fill="transparent" />
                {hub ? (
                  <>
                    <circle r={r} fill="#121110" stroke="#807567" strokeWidth=".6" />
                    <Nucleus rad={r} />
                  </>
                ) : (
                  <>
                    <circle r={r * 4.3} fill="url(#shine)" opacity={item.kind === 'people' ? 0.22 : 0.72} />
                    <circle r={r} fill={palette[item.kind]} />
                  </>
                )}
                {active && <circle r={r + 5} fill="none" stroke="#ffb489" />}
                {(active || hub || (labels && (label || scene.z > 1.45))) && (
                  <text
                    textAnchor="middle"
                    y={hub ? 40 : 17}
                    fontSize={hub ? 13.5 : dots.length < 25 ? 12.25 : 11.15}
                    fontWeight={hub ? 580 : 430}
                    fill={active ? '#ffc599' : hub ? '#fff' : '#cfcbc7'}
                  >
                    {text}
                  </text>
                )}
                {hub && (
                  <text y="57" fontSize="10.6" textAnchor="middle" fill="#938e87">
                    {item.id === me ? worded(centre) : either('Project', 'Proje')}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="graphTools toolBar">
        <button title={either('View', "Görünüm")} onClick={() => menu(tools === 'show' ? '' : 'show')}>
          <SlidersHorizontal />
        </button>
        <button
          title={either('Filter', "Filtrele")}
          className={filter ? 'warm' : ''}
          onClick={() => menu(tools === 'filter' ? '' : 'filter')}
        >
          <Settings2 />
        </button>
      </div>
      {tools && (
        <div className="graphPop pop">
          {tools === 'show' ? (
            <>
              <label>
                <input type="checkbox" checked={labels} onChange={() => toggle(!labels)} />{either(' Names', ' İsimler')}
              </label>
              <label>
                <input type="checkbox" checked={edges} onChange={() => lines(!edges)} />{either(' Links', ' Bağlantılar')}
              </label>
            </>
          ) : (
            <select
              aria-label={either('Category filter', "Kategori filtresi")}
              value={filter}
              onChange={(e) => {
                choose(e.target.value);
                menu('');
                fit();
              }}
            >
              <option value="">{either('All categories', 'Tüm kategoriler')}</option>
              {Object.entries(kinds)
                .filter(([key]) => nodes.some((n) => n.kind === key))
                .map(([key, t]) => (
                  <option value={key} key={key}>
                    {t}
                  </option>
                ))}
            </select>
          )}
        </div>
      )}
      {filter && (
        <button className="clearGraph toolBar" onClick={() => choose('')}>
          {kinds[filter as Kind]} ×
        </button>
      )}
      <div className="graphZoom toolBar">
        <button title={either('Zoom out', "Uzaklaştır")} onClick={() => zoom(0.84)}>
          <Minus />
        </button>
        <button onClick={fit} title={either('Reset', "Sıfırla")}>
          {Math.round(scene.z * 100)}%
        </button>
        <button title={either('Zoom in', "Yakınlaştır")} onClick={() => zoom(1.18)}>
          <Plus />
        </button>
        <button title={either('Centre', "Ortala")} onClick={fit}>
          <Scan />
        </button>
      </div>
      {ask && <AskForenod ask={ask} />}
    </div>
  );
}
