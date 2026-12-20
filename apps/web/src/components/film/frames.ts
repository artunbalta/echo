import type { Lang } from '@/lib/say';
import { PROFILE } from '../ink/Head';

// "It nods before you do." Drawn on one canvas with the painter of the founder's first film:
// the picture depends only on the clock, so a scrub, a resize or a replay always finds the same pose.
export const LENGTH = 30;
/** When things are heard. The score in sound.py is written on the same times. */
export const BEATS = { knocks: [0.55, 0.78, 1.01], open: 2.75, ask: 3.1, yes: 4.75, count: [6.5, 7.2, 7.8, 8.3, 8.7], asleep: 9.15, dark: 10.5, letter: 13.4, stamp: 15.15, right: [16.2, 16.95, 17.7], again: [18.95, 19.17], nod: 20.75, heavy: [22.75, 23.02], look: 24.35, end: 26.7 };

const PI = Math.PI;
const ramp = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const ease = (t: number, a: number, b: number) => { const x = ramp(t, a, b); return x * x * (3 - 2 * x); };
const out = (t: number, a: number, b: number) => 1 - (1 - ramp(t, a, b)) ** 3;
/** a nod: down, up, and a smaller one after it */
const nod = (t: number, at: number, k = 1) => { const x = t - at; return x < 0 || x > 1.1 ? 0 : k * (0.2 * Math.sin(PI * ramp(x, 0, 0.52)) + 0.1 * Math.sin(PI * ramp(x, 0.5, 1.02))); };
/** a blow on the door, dying away */
const blow = (t: number, at: readonly number[], k = 1) => at.reduce((s, a) => { const x = t - a; return x < 0 || x > 0.3 ? s : s + k * Math.exp(-13 * x) * Math.sin(x * 74); }, 0);
const paper = '#fff', ink = '#000';

export function frame(canvas: HTMLCanvasElement, lang: Lang, time: number, poster: boolean, reduced: boolean) {
  const c = canvas.getContext('2d', { alpha: false }); if (!c) return;
  c.save();
  try {
    const tr = lang === 'tr'; const tall = canvas.width / canvas.height < 1.15; const W = tall ? 640 : 1280, H = tall ? 856 : 640;
    const zoom = Math.min(canvas.width / W, canvas.height / H);
    const bg = (color: string) => { c.resetTransform(); c.fillStyle = color; c.fillRect(0, 0, canvas.width, canvas.height); c.setTransform(zoom, 0, 0, zoom, (canvas.width - W * zoom) * 0.5, (canvas.height - H * zoom) * 0.5); };
    bg(paper); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    const move = (x: number, y: number, s: number, angle = 0) => { c.save(); c.translate(x, y); c.rotate(angle); c.scale(s, s); };
    const back = () => c.restore();
    const path = (d: string, color = ink) => { c.fillStyle = color; c.fill(new Path2D(d)); };
    const stroke = (d: string, w: number, color = ink) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(new Path2D(d)); };
    const dot = (x: number, y: number, r: number, color = ink) => { if (r <= 0) return; c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); };
    const rect = (x: number, y: number, w: number, h: number, color = ink) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    const line = (text: string, x: number, y: number, max: number, size: number, align: 'center' | 'left' = 'center', color = ink, bold = false) => {
      const font = (sz: number) => { c.font = `${bold ? 'bold ' : '500 '}${sz}px "Helvetica Neue", Helvetica, Arial, sans-serif`; if ('letterSpacing' in c) c.letterSpacing = `${-sz * (bold ? 0.078 : 0.056)}px`; };
      const words = text.split('/'); font(size); const unit = Math.min(size, ...words.map((w) => (max * size) / Math.max(c.measureText(w).width, 1))); font(unit);
      c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = color; words.forEach((w, i) => c.fillText(w, x, y + unit * (0.31 + 0.976 * (i - (words.length - 1) * 0.5))));
    };

    // with reduced motion the film is a set of still pictures, one for each thing that is said
    const cuts = [0, 2.75, 4.75, 6.5, 7.8, 9.15, 10.6, 13.4, 16.2, 18.75, 20.75, 22.75, 24.65, 26.7], still = [1.6, 4.3, 5.05, 6.95, 8.12, 10, 12.4, 15.6, 18.5, 20.4, 21.15, 24.3, 25.9, 29.9];
    const t = reduced ? still[cuts.filter((b) => time >= b).length - 1]! : time; const B = BEATS;

    const floor = tall ? 800 : 596, top = tall ? 152 : 92;
    const say = (wide: string, narrow: string) => line(tall ? narrow : wide, W / 2, top, W * 0.91, tall ? 92 : 92);
    const ground = () => rect(-W, floor, W * 3, 5);

    /** The door of the house. `open` swings it towards us; `hit` is a blow from the other side. */
    const door = (x: number, w: number, h: number, open: number, hit: number, hole = 1, play = false) => {
      const y = floor - h, l = x - w / 2; rect(l - 17, y - 17, w + 34, h + 17); rect(l, y, w, h, paper);
      const lw = w * (1 - 0.9 * Math.sin((open * PI) / 2)), far = 30 * Math.sin((open * PI) / 2); const at = (u: number, v: number): [number, number] => [l + lw * u + hit * 3.5, y + v * h + far * u * (v * 2 - 1)];
      const shape = (pts: [number, number][], color: string) => { c.fillStyle = color; c.beginPath(); pts.forEach(([u, v], i) => { const [px, py] = at(u, v); if (i) c.lineTo(px, py); else c.moveTo(px, py); }); c.closePath(); c.fill(); };
      return { l, y, leaf: () => {
        shape([[0, 0], [1, 0], [1, 1], [0, 1]], ink);
        for (const [a, b] of [[0.36, 0.6], [0.66, 0.93]] as const) { const e = 5 / h, f = 5 / Math.max(lw, 1); if (lw < 24) break; shape([[0.15, a], [0.85, a], [0.85, a + e], [0.15, a + e]], paper); shape([[0.15, b], [0.85, b], [0.85, b + e], [0.15, b + e]], paper); shape([[0.15, a], [0.15 + f, a], [0.15 + f, b], [0.15, b]], paper); shape([[0.85 - f, a], [0.85, a], [0.85, b + e], [0.85 - f, b + e]], paper); }
        if (lw > 24) { const [hx, hy] = at(0.5, 0.17), [kx, ky] = at(0.9, 0.63); c.save(); c.translate(hx, hy); c.scale(lw / w, 1); const r = (w * 0.077) * hole; dot(0, 0, r, paper); if (play) path(`M${-r * 0.3} ${-r * 0.5}L${r * 0.55} 0L${-r * 0.3} ${r * 0.5}Z`); c.restore(); c.save(); c.translate(kx, ky); c.scale(lw / w, 1); dot(0, 0, w * 0.04, paper); c.restore(); }
      } };
    };
    /** Short marks where the knuckles landed. */
    const marks = (x: number, y: number, at: readonly number[], big = 1) => { for (const a of at) { const k = t - a; if (k < 0 || k > 0.2) continue; const q = out(k, 0, 0.16); for (const g of [-0.85, -0.28, 0.28, 0.85]) { const r1 = (14 + 22 * q) * big, r2 = (30 + 40 * q) * big; stroke(`M${x + r1 * Math.cos(g)} ${y + r1 * Math.sin(g)}L${x + r2 * Math.cos(g)} ${y + r2 * Math.sin(g)}`, 6 * big * (1 - q * 0.75)); } } };
    /** A profile standing on the floor. It looks left when `left` is set; a lid of 0 is a closed eye. */
    const head = (x: number, h: number, o: { left?: boolean; nod?: number; lid?: number; gaze?: number; sink?: number; edge?: boolean }) => {
      const k = h / 400; c.save(); c.beginPath(); c.rect(-W, -H, W * 3, H + floor + 1); c.clip(); c.translate(x, floor + (o.sink ?? 0)); c.scale(o.left ? -k : k, k); c.rotate(o.nod ?? 0); c.translate(-118, -362);
      if (o.edge) stroke(PROFILE, 30, paper); path(PROFILE); const lid = o.lid ?? 1;
      if (lid < 0.08) stroke('M97 160Q121 173 147 160', 8, paper); else { c.save(); c.beginPath(); c.ellipse(122, 158, 27, 27 * lid, 0, 0, 2 * PI); c.clip(); dot(122, 158, 27, paper); dot(124 + 11 * (o.gaze ?? 0), 158, 13.5); c.restore(); }
      c.restore();
    };
    /** Whoever is asking, with a sheet held out. The walk is the founder's: the planted foot stays planted. */
    const person = (x: number, y: number, z: number, phase: number, arm: number, sheet: 'none' | 'ask' | 'black') => {
      move(x, y, z); const swing = (2 * Math.asin(Math.sin(phase))) / PI, hip = -139 + 13 * Math.abs(swing);
      for (const side of [-1, 1]) { const lift = Math.max(0, Math.cos(phase) * side), u = side * swing * 59, v = -16 - 37 * lift, dy = v - hip, angle = Math.atan2(-u, dy), flex = Math.acos(Math.min(1, Math.hypot(u, dy) / 126)); const kx = -63 * Math.sin(angle - flex), ky = hip + 63 * Math.cos(angle - flex); stroke(`M-4 ${hip}L${kx} ${ky}`, 32); stroke(`M${kx} ${ky}L${u} ${v}`, 25); move(u, v, 1, 0.34 * lift); path('M-14 -5H9Q12 1 27 3L34 16H-15Z'); back(); }
      move(0, hip, 1, 0.1); path('M-33 10L-28 -91C-22 -136 20 -130 29 -96L34 11Z'); rect(-13, -133, 24, 33); move(0, -149, 1); path('M-19 10C-61 -35 16 -65 23 -23L33 -5H26V11Q23 21 4 16L-3 26Z'); path('M-34 -24Q-22 -61 18 -48L25 -27Z'); stroke('M-31 -24H38', 8); dot(15, -10, 3.5, paper); back();
      move(-3, -96, 1, (1 - arm) * 0.42 * swing - 1.24 * arm); stroke('M1 0Q-4 63 7 95', 31, paper); stroke('M1 -4Q-4 63 7 95', 25);
      if (sheet !== 'none' && arm > 0.02) { move(9, 112, 1, 1.24 * arm - 0.08); rect(-13, -78, 112, 84, ink); if (sheet === 'ask') { rect(-8, -73, 102, 74, paper); for (const [a, w] of [[-58, 60], [-42, 76], [-26, 44]] as const) rect(4, a, w, 6); } else { stroke('M26 -56L62 -16M62 -56L26 -16', 8, paper); } back(); }
      back(); back(); back();
    };
    const dx = tall ? 178 : 268, dw = tall ? 222 : 226, dh = tall ? 424 : 396, hx = tall ? 468 : 1010, hh = tall ? 356 : 402;
    /** Where the person in the doorway is: they come up, ask, and go. */
    const caller = (t0: number, t1: number, sheet: 'ask' | 'black') => { const come = 1 - ease(t, t0 - 0.2, t0 + 0.55), go = ease(t, t1, t1 + 0.85); const far = (come + go) * 190; c.save(); c.beginPath(); c.rect(dx - dw / 2, floor - dh, W, dh + 1); c.clip(); person(dx - 26 - far, floor, tall ? 0.98 : 0.96, PI / 2 - (PI * far) / 118, ease(t, t0 + 0.4, t0 + 0.75) * (1 - ease(t, t1 - 0.05, t1 + 0.3)), sheet); c.restore(); };

    /** The seal and the pupil are the same circle. */
    const letter = (x: number, y: number, z: number, angle: number, open: number, lift: number, word = '') => {
      move(x, y, z, angle); rect(-202, -114, 404, 228); const tip = 161 * Math.cos(PI * open); path(`M-201 -114H201L0 ${tip - 114}Z`);
      if (lift) { const ny = -95 - 146 * lift; rect(-181, ny, 362, 175, paper); stroke(`M-181 5V${ny}H181V5`, 5); if (word) line(word, 0, ny + 62, 300, 78); else for (const [a, w] of [[34, 210], [62, 150]] as const) rect(-w / 2, ny + a, w, 9); }
      path('M-202 -114L0 46L202 -114V114H-202Z'); stroke('M-185 99L0 -24L185 99', 5, paper); path('M-200 -114H200L0 45Z', open > 0.5 ? paper : ink);
      if (open < 0.5) { stroke(`M-195 -108L0 ${tip - 114}L195 -108`, 5, paper); dot(0, 39, 35, paper); dot(0, 39, 27); } back();
    };
    const eye = (x: number, y: number, s: number, b: number, gaze: number) => { move(x, y, s); c.scale(1, Math.max(0.02, b)); const lid = new Path2D('M-238 0 Q0 -266 238 0 Q0 266 -238 0Z'); c.fillStyle = paper; c.fill(lid); c.clip(lid); c.scale(1, 1 / Math.max(0.02, b)); dot(gaze, 0, 112); back(); };

    if (poster || t < B.open) {
      const x = tall ? 320 : dx + 30 * (1 - ease(t, 2.3, 2.75)), d = door(tall && !poster ? 320 - 142 * ease(t, 2.3, 2.75) : poster ? (tall ? 320 : 300) : x, dw * (poster && !tall ? 1.1 : 1), dh * (poster ? 1.08 : 1), 0, poster ? 0 : blow(t, B.knocks, 2), poster ? 3.3 : 1, poster);
      d.leaf(); ground(); const text = tr ? 'Tak/tak.' : 'Knock/knock.';
      if (poster) { if (tall) line(tr ? 'Tak tak.' : 'Knock knock.', 320, 152, 590, 128); else line(text, 528, 300, 700, 214, 'left'); return; }
      const on = [B.knocks[0]!, B.knocks[2]!]; const words = text.split('/');
      if (tall) { if (t > on[0]!) line(words.slice(0, t > on[1]! ? 2 : 1).join(' '), 320, 152, 590, 128); } else { if (t > on[0]!) line(words[0]!, 528, 196, 700, 214, 'left'); if (t > on[1]!) line(words[1]!, 528, 405, 700, 214, 'left'); }
      marks(d.l + dw * 0.5, d.y + dh * 0.48, [], 1);
      // somebody looks out
      const peek = out(t, 1.7, 1.95); if (peek > 0) { const px = tall ? 320 - 142 * ease(t, 2.3, 2.75) : x; dot(px, floor - dh + dh * 0.17, dw * 0.077 * 0.62 * peek); }
      return;
    }
    if (t < B.count[0]!) {
      const o = out(t, B.open, 3.2); const d = door(dx, dw, dh, o * (1 - ease(t, 5.95, 6.25)), 0); caller(B.ask, 5.5, 'ask'); d.leaf(); ground();
      const inn = out(t, 2.85, 3.5); head(hx + (1 - inn) * 420, hh, { left: true, nod: nod(t, B.yes), lid: t > 4.02 && t < 4.14 ? 0 : 1 });
      if (t > 3.35) say(tr ? 'Testleri çalıştırayım mı?' : 'May I run the tests?', tr ? 'Testleri/çalıştırayım mı?' : 'May I run/the tests?');
      return;
    }
    if (t < B.dark + 0.12) {
      const times = ['2', '3', '7', '19', '41'], i = B.count.filter((a) => t >= a).length - 1, at = B.count[i]!; const tired = ease(t, B.count[0]!, B.asleep + 0.35);
      const d = door(dx, dw, dh, 0, blow(t, B.count, 2.2)); d.leaf(); ground();
      const sink = (tall ? 58 : 62) * tired, lid = t > B.asleep + 0.35 ? 0 : 1 - 0.62 * ramp(i, 0, 4); head(hx, hh, { left: true, nod: nod(t, at + 0.05, 1.05 - 0.1 * i) + 0.14 * tired, lid, sink });
      if (t < B.asleep) { const k = out(t, at, at + 0.13); line(times[i]!, tall ? 320 : 640, (tall ? 200 : 306) - 26 * (1 - k), tall ? 520 : 400, tall ? 300 : 330, 'center', ink, true); }
      else say(tr ? '41 kez evet dedin.' : 'You said yes 41 times.', tr ? '41 kez/evet dedin.' : 'You said yes/41 times.');
      const g = ease(t, 10.1, B.dark + 0.08); if (g > 0) dot(hx - 10, floor - hh * 0.52, 1300 * g);
      return;
    }
    if (t < B.letter) {
      rect(0, 0, W, H); const ex = tall ? 320 : 936, ey = tall ? 560 : 320, s = tall ? 1 : 1.12;
      line(tr ? 'Biri/sayıyordu.' : 'Someone was/counting.', tall ? 320 : 60, tall ? 190 : 320, tall ? 575 : 560, tall ? 100 : 112, tall ? 'center' : 'left', paper);
      const b = out(t, 11.05, 11.5) * (1 - ease(t, 12.02, 12.1) + ease(t, 12.1, 12.24)), gaze = 72 * (-ease(t, 11.55, 11.8) + ease(t, 12.3, 12.6)); const g = ease(t, 12.98, B.letter);
      if (t > 11.05) eye(ex, ey, s * (1 + 5.6 * g), b, gaze / (1 + 5.6 * g)); if (g > 0) { dot(ex, ey, 1400 * g, paper); const r = 112 * s + (29 - 112 * s) * g; dot(ex + gaze * s * (1 - g), ey + (tall ? 81 : 82) * g, r); }
      return;
    }
    if (t < 18.75) {
      const x = tall ? 320 : 936, y = tall ? 600 : 360, z = tall ? 1.05 : 1.08; const first = t < B.right[0]!;
      line(first ? (tr ? 'Her evetten önce/bir tahmin/mühürledi.' : 'It sealed a guess/before every yes.') : tr ? 'Doğru/bildikçe' : 'When it kept/being right,', tall ? 320 : 58, tall ? (first && tr ? 196 : 176) : 320, tall ? 575 : 560, tall ? (first && tr ? 84 : 96) : first && tr ? 92 : 100, tall ? 'center' : 'left');
      if (first) {
        const k = out(t, B.letter, 13.75), insert = 1 - ease(t, 14, 14.65), fold = 1 - ease(t, 14.5, 14.95); letter(x, y, z * (0.2 + 0.8 * k), 0, fold, fold > 0 ? Math.max(insert, 0.001) : 0);
        if (!fold) { const strike = Math.sin(PI * ease(t, B.stamp - 0.14, B.stamp + 0.16)); dot(x, y + 39 * z, (35 + 14 * strike) * z, paper); dot(x, y + 39 * z, (27 + 14 * strike) * z); }
        return;
      }
      // one after another, each opens on the word that was given
      B.right.forEach((a, i) => { if (t < a - 0.22 && i) return; const come = i ? out(t, a - 0.22, a) : 1; const open = ease(t, a + 0.08, a + 0.34); letter(x + (1 - come) * 620 + (i - 1) * 11, y + (i - 1) * 9, z, (1 - come) * 0.16 + [-0.035, 0.02, -0.01][i]!, open, ease(t, a + 0.16, a + 0.42), tr ? 'Evet' : 'Yes'); });
      return;
    }
    if (t < B.end) {
      const late = t >= B.heavy[0]! - 0.02; const fx = tall ? 434 : 792, yx = tall ? 548 : 1062, fh = tall ? 262 : 352, yh = tall ? 304 : hh;
      const a = late ? 23.3 : 19.45, swing = out(t, a, a + 0.4) * (late ? 1 : 1 - ease(t, 22.1, 22.45)); const d = door(dx, dw, dh, swing, late ? blow(t, B.heavy, 3.6) : blow(t, B.again, 2)); caller(a + 0.15, late ? 40 : 21.7, late ? 'black' : 'ask'); d.leaf(); ground();
      const wake = late ? out(t, B.look + 0.2, B.look + 0.42) : 0; const breath = Math.sin(t * 1.7) * 2.5; const land = out(t, 18.75, 19.1);
      head(yx, yh, { left: true, lid: wake, nod: 0.13 * (1 - wake), sink: (tall ? 38 : 50) * (1 - wake) + breath * (1 - wake) });
      head(fx + (1 - land) * 60, fh, { left: true, edge: true, nod: late ? 0 : nod(t, B.nod, 1.15), gaze: late ? -ease(t, B.look - 0.1, B.look + 0.15) : 0 });
      if (!late) say(tr ? 'işi ona bıraktın.' : 'you let it nod first.', tr ? 'işi ona/bıraktın.' : 'you let it/nod first.');
      else if (t < B.look + 0.3) { if (t > 23.5) say(tr ? 'Klasörü sileyim mi?' : 'May I delete the folder?', tr ? 'Klasörü/sileyim mi?' : 'May I delete/the folder?'); } else say(tr ? 'Bu karar senin.' : 'That one is yours.', tr ? 'Bu karar/senin.' : 'That one/is yours.');
      return;
    }
    const k = out(t, B.end, B.end + 0.55); line('Forenod', W / 2, H * 0.4 + 12 * (1 - k), W * 0.88, tall ? 190 : 320, 'center', ink, true);
    const m = out(t, B.end + 0.75, B.end + 1.25); if (m > 0) line(tr ? (tall ? 'Senden önce/baş sallar.' : 'Senden önce baş sallar.') : tall ? 'It nods/before you do.' : 'It nods before you do.', W / 2, H * (tall ? 0.6 : 0.69) + 40 * (1 - m), W * 0.8, tall ? 74 : 72);
  } finally { c.restore(); }
}
