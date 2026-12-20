import { closeSync, openSync, readSync } from 'node:fs';

/** Walk the lines of a file of any size, handing on only those that contain one of the marks. Returns false to stop. */
export function eachLine(
  path: string,
  marks: string[],
  use: (line: string) => boolean | void,
  chunk = 4 << 20,
): void {
  const want = marks.map((m) => Buffer.from(m));
  const fd = openSync(path, 'r');
  let rest = Buffer.alloc(0);
  const buf = Buffer.allocUnsafe(chunk);
  const take = (b: Buffer): boolean => {
    if (b.length > 8 << 20) return true;
    if (want.length && !want.some((w) => b.includes(w))) return true;
    return use(b.toString('utf8')) !== false;
  };
  try {
    for (;;) {
      const n = readSync(fd, buf, 0, chunk, null);
      if (!n) break;
      let from = 0;
      const part = buf.subarray(0, n);
      for (let i = part.indexOf(10); i >= 0; i = part.indexOf(10, from)) {
        const line = part.subarray(from, i);
        const whole = rest.length ? Buffer.concat([rest, line]) : line;
        rest = Buffer.alloc(0);
        from = i + 1;
        if (whole.length && !take(whole)) return;
      }
      const left = part.subarray(from);
      if (rest.length + left.length > 16 << 20) rest = Buffer.alloc(0);
      else rest = Buffer.concat([rest, left]);
    }
    if (rest.length) take(rest);
  } finally {
    closeSync(fd);
  }
}
