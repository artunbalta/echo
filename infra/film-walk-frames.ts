/**
 * One picture of the short film (film-walk.ts), a function of the time and of the walk alone. It runs in a page beside
 * the front page's own pens (`ground`, `fan`, `eye`, `somebody`, `beast`), which are put in front of it.
 */
export const LENGTH = 23.6;
// the front page's own pens (components/landing), which stand before this in the page
declare const ground: any, fan: any, eye: any, somebody: any, beast: any;
interface Tick {
  t: number;
  x: number;
  y: number;
  gaze: number;
  seated: boolean;
  echo: boolean;
  point: [number, number];
  people: number[][];
  beasts: number[][];
}
interface Walk {
  chart: any;
  frames: Tick[];
  fans: any[];
  cam?: [number, number][];
}
/** A second of the village, in seconds of film. */
const SECOND = 1 / 3;
const INK = '#000',
  PAPER = '#fff',
  LETS = 12,
  DARK = 18.6,
  NAME = 21.1;
const WORDS: Record<string, [number, number, string][]> = {
  en: [
    [0.35, 3.1, 'Walk.'],
    [3.1, 7.5, 'Ten times a second/it guesses/where you will go.'],
    [7.5, 11.7, 'Where it is wrong,/it moves one point./That point is you.'],
    [11.9, 14, 'Now let go.'],
    [14, 18.6, 'It goes on/the way/you would.'],
  ],
  tr: [
    [0.35, 3.1, 'Yürü.'],
    [3.1, 7.5, 'Nereye gideceğini/saniyede on kez/tahmin eder.'],
    [7.5, 11.7, 'Yanıldıkça tek bir/noktayı oynatır./O nokta sensin.'],
    [11.9, 14, 'Şimdi bırak.'],
    [14, 18.6, 'Senin gibi/yürümeye/devam eder.'],
  ],
};
const SMALL: Record<string, Record<string, string>> = {
  en: {
    key: 'Black: where it thought.  Ring: where they went.',
    who: 'An invented walker, the real network.',
    end: 'It learns you./Then it acts/like you.',
    say: 'A village in your browser.',
    you: 'you',
    other: 'Dots: its own steps.',
  },
  tr: {
    key: 'Siyah: gideceğini sandığı yer.  Halka: gittiği yer.',
    who: 'Uydurma bir yürüyüşçü, gerçek ağ.',
    end: 'Seni öğrenir./Sonra senin gibi/davranır.',
    say: 'Tarayıcında bir köy.',
    you: 'sen',
    other: 'Noktalar: onun adımları.',
  },
};
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
const ramp = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const around = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function frame(el: HTMLCanvasElement, w: Walk, lang: string, time: number, url: string): void {
  const c = el.getContext('2d', { alpha: false })!,
    W = el.width,
    H = el.height,
    tall = H > W,
    say = SMALL[lang]!;
  const F = w.frames;
  // the eye of whoever films follows a little behind
  if (!w.cam) {
    let x = F[0]!.x,
      y = F[0]!.y;
    w.cam = F.map((f) => ((x += (f.x - x) * 0.035), (y += (f.y - y) * 0.035), [x, y] as [number, number]));
  }
  const line = (
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    weight = 500,
    lead = 1.02,
  ): number => {
    c.font = `${weight} ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    (c as any).letterSpacing = `${-size * 0.045}px`;
    ((c.textAlign = 'left'), (c.textBaseline = 'alphabetic'), (c.fillStyle = color));
    const all = text.split('/');
    all.forEach((v, i) => c.fillText(v, x, y + i * size * lead));
    return all.length * size * lead;
  };
  const quiet = (text: string, x: number, y: number, size: number, color: string) => {
    c.font = `400 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    (c as any).letterSpacing = `${-size * 0.012}px`;
    ((c.textAlign = 'left'), (c.textBaseline = 'alphabetic'), (c.fillStyle = color));
    c.fillText(text, x, y);
  };
  (c.setTransform(1, 0, 0, 1, 0, 0), (c.globalAlpha = 1), c.setLineDash([]));
  const left = tall ? 84 : 112,
    big = tall ? 112 : 116;

  if (time >= DARK) {
    ((c.fillStyle = INK), c.fillRect(0, 0, W, H));
    if (time < NAME) return void line(say.end!, left, tall ? H * 0.42 : H * 0.4, tall ? 132 : 168, PAPER);
    // the name, with its eye open
    const at = tall ? H * 0.47 : H * 0.53;
    line('Forenod', left - 6, at, tall ? 216 : 300, PAPER, 700);
    quiet(say.say!, left, at + (tall ? 92 : 104), tall ? 46 : 48, PAPER);
    if (url) quiet(url, left, at + (tall ? 160 : 176), tall ? 46 : 48, PAPER);
    return;
  }

  // where in the walk this is
  let i = 0;
  while (i + 1 < F.length && F[i + 1]!.t <= time) i++;
  const a = F[i]!,
    b = F[Math.min(F.length - 1, i + 1)]!,
    k = b.t > a.t ? ramp(time, a.t, b.t) : 0;
  const x = mid(a.x, b.x, k),
    y = mid(a.y, b.y, k),
    ca = w.cam[i]!,
    cb = w.cam[Math.min(F.length - 1, i + 1)]!;
  const z = (tall ? 27 : 28) * mid(1.5, 1, 1 - (1 - ramp(time, 0.6, 4)) ** 3),
    px = 1.7 / z;
  const sx = tall ? W * 0.5 : W * 0.68,
    sy = tall ? H * 0.66 : H * 0.52;
  ((c.fillStyle = PAPER), c.fillRect(0, 0, W, H));
  const world = () =>
    c.setTransform(z, 0, 0, z, sx - mid(ca[0], cb[0], k) * z, sy - mid(ca[1], cb[1], k) * z);
  world();
  // the village is there after the first blink
  if (time > 0.7) ground(c as any, w.chart, px);

  // the way here: a line for their own steps, dots for the echo's
  ((c.strokeStyle = INK), (c.lineJoin = 'round'));
  const own = F.filter((f, j) => j <= i && !f.echo),
    its = F.filter((f, j) => j <= i && f.echo);
  const trail = (T: Tick[], end: boolean, dotted: boolean) => {
    if (T.length < 2) return;
    ((c.lineCap = 'round'),
      (c.lineWidth = (dotted ? 4.6 : 2.6) * px),
      c.setLineDash(dotted ? [0.01, 9 * px] : []));
    (c.beginPath(), T.forEach((f, j) => (j ? c.lineTo(f.x, f.y) : c.moveTo(f.x, f.y))));
    if (end) c.lineTo(x, y);
    (c.stroke(), c.setLineDash([]));
  };
  if (time > 0.7) (trail(own, !its.length, false), trail(its, true, true));
  // each guess as it is made, ahead of them; where they went is marked when its second is over
  if (time > 3.1) {
    for (const g of w.fans) {
      const age = time - g.t;
      if (g.t > 2.6 && age >= 0 && age < 3.4)
        fan(c as any, { ...g, to: age < SECOND ? undefined : g.to }, px * 1.25, 0.9 * (1 - age / 3.4) ** 1.3);
    }
  }
  c.globalAlpha = 1;
  if (time > 0.7) {
    for (const [j, q] of a.beasts.entries()) {
      const n = b.beasts[j] ?? q;
      beast(c as any, mid(q[0]!, n[0]!, k), mid(q[1]!, n[1]!, k), q[2]!, px);
    }
    for (const [j, q] of a.people.entries()) {
      const n = b.people[j] ?? q;
      somebody(c as any, mid(q[0]!, n[0]!, k), mid(q[1]!, n[1]!, k), around(q[2]!, n[2]!, k), px, 0.5);
    }
  }
  const blink = time < 0.35 || (time > LETS - 0.12 && time < LETS + 0.1);
  eye(c as any, x, y, 0.98 * mid(1.35, 1, ramp(time, 0.6, 3)), around(a.gaze, b.gaze, k), blink || a.seated);

  // the words stand on white, and the village begins beside them
  c.setTransform(1, 0, 0, 1, 0, 0);
  const g = tall ? c.createLinearGradient(0, 0, 0, H * 0.47) : c.createLinearGradient(0, 0, W * 0.56, 0);
  for (const [at, v] of [
    [0, 1],
    [0.7, 1],
    [1, 0],
  ] as const)
    g.addColorStop(at, `rgba(255,255,255,${v})`);
  ((c.fillStyle = g), tall ? c.fillRect(0, 0, W, H * 0.47) : c.fillRect(0, 0, W * 0.56, H));
  const top = tall ? 250 : 330;
  for (const [from, to, text] of WORDS[lang]!)
    if (time >= from && time < to) line(text, left, top, text.length < 14 ? big * 1.5 : big, INK);
  if (time > 3.1 && time < 7.5)
    quiet(say.key!, left, top + 3 * big * 1.02 + (tall ? 6 : 10), tall ? 33 : 30, INK);

  // the point, and the way it has come: two of its directions, which is a shadow of it
  if (time > 7.5 && time < 11.7) {
    const P = F.slice(0, i + 1).map((f) => f.point),
      all = F.filter((f) => !f.echo).map((f) => f.point);
    const x0 = Math.min(...all.map((p) => p[0])),
      x1 = Math.max(...all.map((p) => p[0])),
      y0 = Math.min(...all.map((p) => p[1])),
      y1 = Math.max(...all.map((p) => p[1]));
    const bw = tall ? 620 : 560,
      bh = tall ? 190 : 260,
      s = Math.min(bw / Math.max(1e-6, x1 - x0), bh / Math.max(1e-6, y1 - y0)),
      ox = left + 12,
      oy = top + 2 * big * 1.02 + (tall ? 110 : 120);
    const at = (p: [number, number]): [number, number] => [ox + (p[0] - x0) * s, oy + (p[1] - y0) * s],
      upto = Math.max(2, Math.round(P.length * ramp(time, 7.6, 9.6)));
    ((c.strokeStyle = INK), (c.lineWidth = 2.4), (c.lineJoin = 'round'), c.beginPath());
    for (let j = 0; j < upto; j++) {
      const [u, v] = at(P[j]!);
      j ? c.lineTo(u, v) : c.moveTo(u, v);
    }
    c.stroke();
    const [u, v] = at(P[upto - 1]!);
    ((c.fillStyle = INK), c.beginPath(), c.arc(u, v, 17, 0, 2 * Math.PI), c.fill());
    quiet(say.you!, u + 30, v + 11, 34, INK);
  }
  if (tall) {
    const low = c.createLinearGradient(0, H - 190, 0, H - 110);
    (low.addColorStop(0, 'rgba(255,255,255,0)'), low.addColorStop(1, 'rgba(255,255,255,1)'));
    ((c.fillStyle = low), c.fillRect(0, H - 190, W, 190));
  }
  quiet(say.who!, left, H - 64, tall ? 30 : 25, INK);
  if (time > 14) quiet(say.other!, left, top + 3 * big * 1.02 + 10, tall ? 33 : 30, INK);
}
