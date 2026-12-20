import type { Look } from '@forenod/taxonomy';

/** Every thing the agent did is one square, in the order it was done. The questions are the white ones. */
export interface Sheet {
  n: number;
  cols: number;
  rows: number;
  /** from one square to the next */ step: number;
  /** too many to tell apart: they run together into one black sheet, and only the questions show */ dense: boolean;
}
export function sheet(n: number, w: number, h: number): Sheet {
  let cols = Math.max(1, Math.ceil(Math.sqrt((n * w) / h)), Math.ceil(w / 72));
  while (Math.ceil(n / cols) * (w / cols) > h + 0.5) cols++;
  const step = w / cols;
  return { n, cols, rows: Math.ceil(n / cols), step, dense: step < 7 };
}
/** Where the questions were. When there were too many to write down, they are spread evenly. */
export const asks = (l: Look): number[] =>
  l.at.length || !l.asked
    ? l.at
    : Array.from({ length: l.asked }, (_, i) => Math.floor(((i + 0.5) * l.calls) / l.asked));

/**
 * Draws the squares from one place in the row to another, so it can be drawn bit by bit. `px` is how many real pixels there are to one,
 * so that edges fall on them and no seam of paper shows through the black.
 */
export function paint(
  c: CanvasRenderingContext2D,
  s: Sheet,
  white: readonly number[],
  from: number,
  to: number,
  x0 = 0,
  y0 = 0,
  px = 1,
): void {
  const { cols, step, dense } = s;
  c.fillStyle = '#000';
  if (!dense) {
    const gap = Math.max(1, Math.round(step * 0.09));
    const set = new Set(white);
    for (let i = from; i < to; i++) {
      const x = x0 + (i % cols) * step,
        y = y0 + Math.floor(i / cols) * step;
      const left = Math.round(x),
        top = Math.round(y);
      const a = Math.round(x + step) - left - gap,
        b = Math.round(y + step) - top - gap;
      if (!set.has(i)) {
        c.fillRect(left, top, a, b);
        continue;
      }
      const line = Math.max(1, Math.round(step * 0.07));
      c.lineWidth = line;
      c.strokeStyle = '#000';
      c.strokeRect(left + line / 2, top + line / 2, a - line, b - line);
    }
    return;
  }
  const down = (v: number): number => Math.floor(v * px) / px,
    up = (v: number): number => Math.ceil(v * px) / px;
  for (let i = from; i < to;) {
    const row = Math.floor(i / cols);
    const end = Math.min(to, (row + 1) * cols);
    const x = down(x0 + (i % cols) * step),
      y = down(y0 + row * step);
    c.fillRect(x, y, up(x0 + (((end - 1) % cols) + 1) * step) - x, up(y0 + (row + 1) * step) - y);
    i = end;
  }
  // a question has to be seen, also among eighty thousand
  const size = Math.max(step, 3.6);
  c.fillStyle = '#fff';
  for (const i of white) {
    // the row above too: the black that was just drawn may have touched it
    if (i < from - cols || i >= to) continue;
    c.fillRect(
      x0 + ((i % cols) + 0.5) * step - size / 2,
      y0 + (Math.floor(i / cols) + 0.5) * step - size / 2,
      size,
      size,
    );
  }
}

const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
/** The picture to keep: the sheet, two lines, and where it came from. Upright, the size most places show whole. */
export function poster(look: Look, words: { one: string; two: string; small: string }): Promise<Blob | null> {
  const W = 1080,
    H = 1350,
    M = 64;
  const el = document.createElement('canvas');
  el.width = W;
  el.height = H;
  const c = el.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  const s = sheet(look.calls, W - 2 * M, 800);
  paint(c, s, asks(look), 0, look.calls, M, M + (s.dense ? 0 : (800 - s.rows * s.step) / 2));
  c.fillStyle = '#000';
  c.textBaseline = 'alphabetic';
  const big = (text: string, size: number): number => {
    let px = size;
    do {
      c.font = `500 ${px}px ${FONT}`;
      c.letterSpacing = `${-0.055 * px}px`;
    } while (c.measureText(text).width > W - 2 * M && (px -= 2) > 30);
    return px;
  };
  const px = Math.min(big(words.one, 116), big(words.two, 116));
  c.font = `500 ${px}px ${FONT}`;
  c.letterSpacing = `${-0.055 * px}px`;
  c.fillText(words.one, M - px * 0.04, 1016 + (116 - px) * 0.4);
  c.fillText(words.two, M - px * 0.04, 1016 + (116 - px) * 0.4 + px * 1.04);
  c.fillRect(M, 1222, W - 2 * M, 2);
  c.letterSpacing = '-0.6px';
  c.font = `400 27px ${FONT}`;
  c.fillText(words.small, M, 1280);
  c.font = `700 40px ${FONT}`;
  c.letterSpacing = '-2.2px';
  const w = c.measureText('Forenod').width;
  c.fillText('Forenod', W - M - w, 1284);
  return new Promise((done) => el.toBlob(done, 'image/png'));
}
