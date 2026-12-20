import { parseShell, type Item, type Simple, type Word } from '../src/shell/parse.ts';
import { secondOpinion } from '../src/shell/agree.ts';

/**
 * Makes small made-up commands full of variables, quotes, brackets and pipes. Every command in them only prints what it was given, after its
 * own number, so what a real shell ran can be held against what the parser said it would run.
 */
export function makeScript(seed: number): string {
  let x = (seed * 2654435761) >>> 0 || 1;
  const rnd = (n: number): number => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x % n;
  };
  const one = <T>(xs: readonly T[]): T => xs[rnd(xs.length)]!;
  let id = 0;
  // mostly things that can be read, with something odd now and then: what is refused teaches nothing about what is read
  const odd = (): boolean => rnd(12) === 0;
  const NAMES = ['S', 'S', 'S', 'T', 'T', 'OUT'] as const;
  const ref = (): string => (rnd(2) ? '$' + one(NAMES) : '${' + one(NAMES) + '}');
  const value = (): string => {
    const k = rnd(10);
    if (odd())
      return one([
        "'*'",
        '"~/q"',
        'a:~/q',
        "'{a,b}'",
        "''",
        '\\$S',
        "'=ls'",
        'x*',
        '~',
        "'a\tb'",
        '$S:h',
        "'#a'",
      ]);
    if (k < 6)
      return one([
        '/a/b',
        'a',
        '-n',
        "'x y'",
        '"x  y"',
        'a:b',
        '~/q',
        '%1',
        'a=b',
        "'$S'",
        'x\\ y',
        '..',
        "a'b'c",
        '"a b"c',
        '$?',
        '1',
        '/a/b/',
      ]);
    if (k < 8) return ref() + one(['', '/z', '-z', '.z', ',z', "'q r'"]);
    return `"${one(['', '', 'p ', 'p/'])}${ref()}${one(['', ' q', '/q'])}"`;
  };
  const AFTER = ['', '', '', '/x', '-x', '.x', '=x', ',x', '%x', '@x', '+x', "'q'", '"q"', '\\ q'];
  const ODD = ['#x', '^x', '~x', '!x', ':x', '[1]', '_x', '*', '{a,b}', '?'];
  const after = (): string => (odd() ? one(ODD) : one(AFTER));
  const arg = (): string => {
    const k = rnd(12);
    if (k < 5) return one(['', '', '', 'x', '--a=', '/', './', '-']) + ref() + after();
    if (k < 9) return `"${one(['', '', 'x', 'a b '])}${ref()}${after().replace(/"/g, '')}"`;
    if (k < 10) return one(["'$S'", '\\$S', '"\\$S"', "'a b'", 'lit', '~/r', '""']);
    if (k < 11) return one(['$?', '"$?"', '"r=$?"', '$?x']);
    return ref() + ref();
  };
  const use = (): string =>
    `printf '%s\\001' '#${++id}#' ${Array.from({ length: 1 + rnd(3) }, arg).join(' ')}`;
  const assign = (): string => {
    const a = `${one(NAMES)}=${value()}`;
    return odd() ? `${a} ${one(NAMES)}=${value()}` : a;
  };
  const item = (depth: number): string => {
    const k = rnd(20);
    if (k < 6) return assign();
    if (k < 16) return use();
    if (k < 18) return one(['true', 'false']);
    if (k < 19) return odd() ? `${assign()} ${use()}` : use();
    return depth < 2 ? `(${script(depth + 1)})` : use();
  };
  // some commands are mostly about brackets and the background, where a value is easiest to lose
  const knotty = rnd(4) === 0;
  const joint = (): string =>
    knotty
      ? one(['; ', ' && ', ' && ', ' & ', ' || ', '\n'])
      : one(['; ', '; ', '; ', ' && ', ' && ', ' && ', '\n', ' || ', odd() ? ' & ' : ' | ']);
  const script = (depth: number): string => {
    let s = depth ? item(depth) : `S=${one(['/a/b', "'x y'", '~/q', 'a', '"b c"'])}; T=${value()}`;
    for (let i = 1 + rnd(depth ? 2 : 5); i > 0; i--)
      s += joint() + (knotty && depth < 2 && rnd(3) === 0 ? `(${script(depth + 1)})` : item(depth));
    return s;
  };
  return script(0);
}

/** What the parser says each numbered command is given. Null when it would not read the command at all. */
export function said(src: string): Map<string, Word[]> | null {
  const p = parseShell(src, { modernShell: true });
  if (secondOpinion(src, p) || !p.ok) return null;
  const out = new Map<string, Word[]>();
  const visit = (xs: Item[]): void => {
    for (const it of xs) {
      if (it.node.kind === 'sub') visit(it.node.items);
      else {
        const n: Simple = it.node;
        // a name in front of a command is refused by the classifier, and so is one the parser did not follow
        if (n.words.length ? n.env.length : !n.own) out.set('refused', []);
        const id = n.words[2]?.value;
        if (id && /^#\d+#$/.test(id)) out.set(id, n.words.slice(3));
      }
    }
  };
  visit(p.items);
  return out.has('refused') ? null : out;
}
/** Every command in what a shell printed that was not given exactly what the parser said. */
export function differs(src: string, printed: string, home: string): string[] {
  const want = said(src);
  if (!want) return [];
  const got = new Map<string, string[]>();
  let at = '';
  for (const w of printed.split('\u0001').slice(0, -1)) {
    if (/^#\d+#$/.test(w)) got.set((at = w), []);
    else got.get(at)?.push(w);
  }
  const same = (a: string, w: Word): boolean => {
    if (w.glob) return true; // what it matches is up to the folder; that it is a pattern is all the parser says
    const v = w.tilde ? w.value.replace(/^~/, home) : w.value;
    return w.sym?.includes('\u0001?\u0002') || /\d/.test(v)
      ? a.replace(/\d+/g, '0') === v.replace(/\d+/g, '0')
      : a === v;
  };
  const out: string[] = [];
  for (const [id, args] of got) {
    const w = want.get(id);
    if (!w || w.length !== args.length || !args.every((a, i) => same(a, w[i]!)))
      out.push(`${id} said ${JSON.stringify(w?.map((y) => y.value))} but ran ${JSON.stringify(args)}`);
  }
  return out;
}
