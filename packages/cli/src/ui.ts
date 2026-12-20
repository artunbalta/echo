import { createInterface } from 'node:readline';
import { config } from './store.ts';

// Black on white, or white on black: whatever the terminal has. No colours, only weight.
const rich = (): boolean => !!process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== 'dumb';
const sgr =
  (on: number, off: number) =>
  (s: string): string =>
    rich() ? `\x1b[${on}m${s}\x1b[${off}m` : s;
export const bold = sgr(1, 22),
  dim = sgr(2, 22),
  inverse = sgr(7, 27),
  italic = sgr(3, 23);
let chosen: 'en' | 'tr' | null = null;
export const useLang = (l: 'en' | 'tr'): void => {
  chosen = l;
};
export const lang = (): 'en' | 'tr' => chosen ?? config()?.lang ?? 'en';
export const t = (en: string, tr: string): string => (lang() === 'tr' ? tr : en);
export const say = (s = ''): void => {
  process.stdout.write(s + '\n');
};
export const ok = (s: string): void => say(`${bold('✓')} ${s}`);
export const warn = (s: string): void => say(`${bold('!')} ${s}`);
export const rule = (): void => say(dim('─'.repeat(Math.min(72, process.stdout.columns || 72))));
const visible = (s: string): number => [...s.replace(/\x1b\[[0-9;]*m/g, '')].length;
export const pad = (s: string, n: number): string => s + ' '.repeat(Math.max(0, n - visible(s)));
export const table = (rows: string[][], gap = 3): void => {
  const w = rows[0]?.map((_, i) => Math.max(...rows.map((r) => visible(r[i] ?? '')))) ?? [];
  for (const r of rows)
    say(
      '  ' +
        r
          .map((c, i) => (i === r.length - 1 ? c : pad(c, w[i]! + gap)))
          .join('')
          .trimEnd(),
    );
};
export const interactive = (): boolean => !!process.stdin.isTTY && !!process.stdout.isTTY;
/** The answer first, then the closing: closing alone (Ctrl+D) counts as no answer. */
export function question(
  q: string,
  input: NodeJS.ReadableStream = process.stdin,
  output: NodeJS.WritableStream = process.stdout,
): Promise<string> {
  const r = createInterface({ input, output });
  return new Promise((done) => {
    r.on('close', () => done(''));
    r.question(q, (a) => {
      done(a.trim());
      r.close();
    });
  });
}
/** A yes or no. With `more`, one more letter shows the whole of it and asks again. */
export async function yes(
  q: string,
  o: { assume?: boolean; dflt?: boolean; more?: [string, () => void] } = {},
): Promise<boolean> {
  if (o.assume) {
    say(`${q} ${t('yes', 'evet')}`);
    return true;
  }
  if (!interactive()) return false;
  const how = o.dflt ? t('Y/n', 'E/h') : t('y/N', 'e/H');
  const a = (await question(`${q} (${how}${o.more ? `, ${o.more[0]}` : ''}) `)).toLowerCase();
  if (o.more && a === 'd') {
    o.more[1]();
    return yes(q, { ...o, more: undefined });
  }
  return a ? /^(y|yes|e|evet)$/.test(a) : !!o.dflt;
}
/** What changes in a file, line by line, with one line around it for the eye. */
export function diff(a: string, b: string, around = 1): string[] {
  const x = a.split('\n'),
    y = b.split('\n');
  let s = 0;
  while (s < x.length && s < y.length && x[s] === y[s]) s++;
  let e = 0;
  while (e < x.length - s && e < y.length - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++;
  const p = x.slice(s, x.length - e),
    q = y.slice(s, y.length - e);
  const m = p.length,
    n = q.length;
  if (m * n > 4_000_000) return [...p.map((l) => `- ${l}`), ...q.map((l) => `+ ${l}`)];
  const d: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--)
      d[i]![j] = p[i] === q[j] ? d[i + 1]![j + 1]! + 1 : Math.max(d[i + 1]![j]!, d[i]![j + 1]!);
  const all: string[] = [];
  let i = 0,
    j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && p[i] === q[j]) {
      all.push(`  ${p[i]}`);
      i++;
      j++;
    } else if (j < n && (i >= m || d[i]![j + 1]! >= d[i + 1]![j]!)) all.push(`+ ${q[j++]}`);
    else all.push(`- ${p[i++]}`);
  }
  const full = [
    ...x.slice(Math.max(0, s - around), s).map((l) => `  ${l}`),
    ...all,
    ...x.slice(x.length - e, x.length - e + around).map((l) => `  ${l}`),
  ];
  const keep = full.map((l, k) =>
    full.slice(Math.max(0, k - around), k + around + 1).some((z) => z[0] !== ' '),
  );
  const out: string[] = [];
  full.forEach((l, k) => {
    if (keep[k]) out.push(l);
    else if (out.at(-1) !== '  …') out.push('  …');
  });
  return out;
}
export const ago = (at: number, now = Date.now()): string => {
  const s = Math.round((now - at) / 1000);
  return s < 5
    ? t('just now', 'az önce')
    : s < 90
      ? t(`${s} s ago`, `${s} sn önce`)
      : s < 5400
        ? t(`${Math.round(s / 60)} min ago`, `${Math.round(s / 60)} dk önce`)
        : s < 172_800
          ? t(`${Math.round(s / 3600)} h ago`, `${Math.round(s / 3600)} saat önce`)
          : t(`${Math.round(s / 86_400)} days ago`, `${Math.round(s / 86_400)} gün önce`);
};
export const moment = (at: string | number): string =>
  new Intl.DateTimeFormat(lang() === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(at));
export const clock = (at: number): string => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
