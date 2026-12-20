/**
 * A small, strict shell parser. It reads only the part of bash and zsh that means the same in both,
 * and gives up on everything else. Giving up is the safe answer: the person gets asked.
 */
export interface Word {
  value: string;
  glob: boolean;
  tilde: boolean;
  quoted: boolean;
  pos: number;
  end: number;
  /** as written, with the names of variables still in it; only there when it has any */
  sym?: string;
}
export interface Redirect {
  fd: number | null;
  op: '<' | '>' | '>>' | '&>' | '&>>' | 'dup' | 'heredoc' | 'herestring';
  target?: Word;
  body?: string;
  /** the stream a `dup` points at: the 1 in 2>&1 */ to?: string;
  pos: number;
}
export interface Simple {
  kind: 'cmd';
  /** only names a value for later in the same command, and the parser has followed it */
  own?: boolean;
  env: { name: string; value: string; sym?: string; tilde?: boolean; digits?: boolean }[];
  words: Word[];
  redirects: Redirect[];
  pos: number;
  end: number;
}
export interface Group {
  kind: 'sub';
  items: Item[];
  redirects: Redirect[];
  pos: number;
  end: number;
}
export type Op = 'start' | '&&' | '||' | ';' | '|' | '&';
export interface Item {
  op: Op;
  node: Simple | Group;
  timed?: boolean;
}
export type Parsed = { ok: true; items: Item[] } | { ok: false; reason: string };

class Stop extends Error {}
const stop = (why: string): never => {
  throw new Stop(why);
};

const RESERVED = new Set([
  'if',
  'then',
  'else',
  'elif',
  'fi',
  'do',
  'done',
  'case',
  'esac',
  'while',
  'until',
  'for',
  'select',
  'function',
  'in',
  '{',
  '}',
  '!',
  '[[',
  ']]',
  'coproc',
  'foreach',
  'end',
  'repeat',
  'nocorrect',
  'noglob',
  '((',
  '))',
]);
// invisible, direction-changing and odd space characters: what is read must be what is seen
const HIDDEN =
  /[\u0000-\u0008\u000b-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0e\ufeff\uffa0\ufff0-\uffff]/;
const MAX = 20_000;

export interface ParseOptions {
  /** zsh, or bash 4 and later: quoted here-documents inside "$( )" are read correctly */ modernShell?: boolean;
  /** is this name already set for every program on this computer? Then giving it a new value could change what they do. */
  taken?: (name: string) => boolean;
}

/** How a variable is written down for the second reader: its name, between two characters no command may contain. */
export const MARK = (name: string): string => `\u0001${name}\u0002`;
/**
 * Names people give to their own values. A name that a shell or a program listens to (PATH, IFS, CC, TZ …) is never followed,
 * and neither is one this computer already has set.
 */
const OWN_NAME =
  /^(?:[A-Za-z]|(?!CI|TZ|CC|LD|AR|AS|NM|RM|CP|MV|LN|SH|FC|CO|PS|TT|OS|GO|MF|FS|RS|NR|NF)[A-Z][A-Z0-9]|SCR|RUN|OUT|SRC|DST|DEST|DIR|FILE|LOG|APP|BIN|DOC|IMG|WORK|REPO|PROJ|PROJECT|BASE|ROOT|SCRATCH|SCRATCHPAD|OUTDIR|WORKDIR|URL|NAME|TARGET|VENV|LOGFILE|dir|file|src|dst|dest|out|base|root|repo|url|name|log|target|proj|work|msg|MSG)$/;
interface Known {
  value: string;
  /** starts with ~/, which the shell has already turned into the home folder */ tilde: boolean;
  /** only true until the end of `a && b && c`: the part before it may have failed */ chain: boolean;
  /** the result of the command before: some number, we do not know which */ digits: boolean;
}
/** What a value may hold to be used without quotes: nothing the shell would split, expand or match. */
const PLAIN = /^[\w./@%+,-][\w./:@%+,=-]*$/;

export function parseShell(src: string, opt: ParseOptions = {}): Parsed {
  try {
    return { ok: true, items: new P(src, opt).script() };
  } catch (e) {
    if (e instanceof Stop) return { ok: false, reason: e.message };
    throw e;
  }
}

class P {
  i = 0;
  pending: { r: Redirect; delim: string; quoted: boolean; tabs: boolean }[] = [];
  depth = 0;
  /** what each name stands for at this point of the command */
  known = new Map<string, Known>();
  /** names given a value since the last ; or new line. A & at the end sends all of `S=x && ls` to the background, and S with it. */
  fresh = new Set<string>();
  /** names being given a value by the command that is being read: shells differ on when it counts */
  busy = new Set<string>();
  /** the command being read uses the result of the one before */
  digits = false;
  /** the word being read starts with a home folder that came out of a variable */
  home = false;
  readonly s: string;
  readonly opt: ParseOptions;
  constructor(s: string, opt: ParseOptions) {
    this.s = s;
    this.opt = opt;
    if (s.length > MAX) stop('too long');
    if (HIDDEN.test(s)) stop('hidden characters');
  }
  script(): Item[] {
    const items = this.list(false);
    if (this.i < this.s.length) stop('something is left over');
    if (this.pending.length) stop('a here-document is not closed');
    if (!items.length) stop('empty');
    return items;
  }
  /** spaces and line continuations */
  gap(): void {
    for (;;) {
      const c = this.s[this.i];
      if (c === ' ' || c === '\t') this.i++;
      else if (c === '\\' && this.s[this.i + 1] === '\n') this.i += 2;
      else break;
    }
  }
  comment(behind = false): void {
    if (this.s[this.i] !== '#') return;
    let j = this.i;
    while (j < this.s.length && this.s[j] !== '\n') j++;
    // some shells read comments and some do not, so only accept one that would be harmless either way:
    // behind a command its words would be arguments, and there only plain words will do
    if (!(behind ? /^#( +[A-Za-z0-9][\w+]*[.,:]?)* *$/ : /^#[\w ,.:\-/=+]*$/).test(this.s.slice(this.i, j)))
      stop('a comment');
    this.i = j;
  }
  newline(): void {
    this.i++;
    this.bodies();
  }
  bodies(): void {
    const ps = this.pending;
    this.pending = [];
    for (const p of ps) {
      let body = '';
      for (;;) {
        if (this.i >= this.s.length) stop('a here-document is not closed');
        let e = this.s.indexOf('\n', this.i);
        if (e < 0) e = this.s.length;
        let line = this.s.slice(this.i, e);
        this.i = Math.min(e + 1, this.s.length);
        if (p.tabs) line = line.replace(/^\t+/, '');
        if (line === p.delim) {
          if (e < this.s.length) {
            /* the newline after the closing word ends the line */ this.i = e;
          }
          break;
        }
        body += line + '\n';
        if (e >= this.s.length) stop('a here-document is not closed');
      }
      if (!p.quoted && /[$`\\]/.test(body)) stop('a here-document that expands');
      p.r.body = body;
      if (this.s[this.i] === '\n' && ps.indexOf(p) < ps.length - 1) this.i++;
    }
  }
  list(inner: boolean): Item[] {
    if (++this.depth > 6) stop('too deep');
    const items: Item[] = [];
    let op: Op = 'start';
    let need = false;
    for (;;) {
      this.gap();
      this.comment();
      const c = this.s[this.i];
      if (c === '\n') {
        this.newline();
        if (!need) {
          if (items.length && op !== '&&' && op !== '||' && op !== '|' && op !== '&') op = ';';
        }
        continue;
      }
      if (c === undefined || (inner && c === ')')) {
        if (need) stop('something is missing at the end');
        break;
      }
      const timed = this.time();
      const node = this.command();
      const before: Op = items.length ? op : 'start';
      items.push({ op: before, node, ...(timed ? { timed } : {}) });
      need = false;
      op = ';';
      this.gap();
      this.comment(true);
      const d = this.s[this.i];
      const n = this.s[this.i + 1];
      this.settle(node, before, d === '&' || d === '|' ? (d === n ? `${d}${n}` : d) : ';', timed);
      if (d === undefined || (inner && d === ')')) break;
      if (d === '\n') {
        continue;
      }
      if (d === '&' && n === '&') {
        this.i += 2;
        op = '&&';
        need = true;
      } else if (d === '|' && n === '|') {
        this.i += 2;
        op = '||';
        need = true;
      } else if (d === '|') {
        if (n === '&') stop('|&');
        this.i++;
        op = '|';
        need = true;
      } else if (d === '&') {
        if (n === '|' || n === '!' || n === '>') stop('&' + n);
        this.i++;
        op = '&';
      } else if (d === ';') {
        if (n === ';' || n === '&' || n === '|') stop(';' + n);
        this.i++;
        op = ';';
      } else stop(`unexpected ${d}`);
    }
    this.depth--;
    return items;
  }
  /**
   * S=/some/folder; ls $S: from here on the name stands for that value. Only when it is certain that the shell agrees:
   * on its own, not in a bracket, a pipe or the background, and forgotten again where it may not have happened.
   */
  settle(node: Simple | Group, before: Op, after: string, timed: boolean): void {
    if (node.kind === 'cmd' && !node.words.length && node.env.length) {
      const sure = before === 'start' || before === ';';
      const ok =
        this.depth === 1 &&
        !timed &&
        !node.redirects.length &&
        (sure || before === '&&') &&
        (after === ';' || after === '&&') &&
        node.env.every(
          (e) =>
            OWN_NAME.test(e.name) &&
            !this.opt.taken?.(e.name) &&
            e.value.length > 0 &&
            e.value.length < 2000 &&
            !(e.tilde ? e.value.slice(1) : e.value).includes('~'),
        );
      for (const e of node.env)
        if (ok)
          this.known.set(e.name, { value: e.value, tilde: !!e.tilde, chain: !sure, digits: !!e.digits });
        else this.known.delete(e.name);
      for (const e of node.env) this.fresh.add(e.name);
      if (ok) node.own = true;
    }
    if (after !== '&&') for (const [k, v] of this.known) if (v.chain) this.known.delete(k);
    if (after === '&') for (const k of this.fresh) this.known.delete(k);
    if (after === '&' || after === ';') this.fresh.clear();
  }
  /** $NAME or ${NAME}, when this same command has already said what it is, and $?, which is only ever a number. */
  dollar(quoted: boolean, first: boolean): { v: string; s: string } {
    const no = 'a variable or a substitution';
    const m = /^\$(?:([A-Za-z_][A-Za-z0-9_]*)|\{([A-Za-z_][A-Za-z0-9_]*)\}|(\?))/.exec(
      this.s.slice(this.i, this.i + 64),
    );
    if (!m) return stop(no);
    // zsh reads $S[1] as a piece of it and $S:h as the folder it is in
    const next = this.s[this.i + m[0].length];
    if (next === '[' || next === ':') return stop(no);
    const name = m[1] ?? m[2] ?? '?';
    this.i += m[0].length;
    if (name === '?') {
      this.digits = true;
      return { v: '0', s: MARK('?') };
    }
    const k = this.known.get(name);
    if (!k || this.busy.has(name)) return stop(no);
    if (!quoted && !PLAIN.test(k.tilde ? k.value.slice(1) : k.value)) return stop(no);
    if (k.tilde) {
      if (!first) return stop(no);
      this.home = true;
    }
    if (k.digits) this.digits = true;
    return { v: k.value, s: MARK(name) };
  }
  time(): boolean {
    if (this.s.startsWith('time', this.i) && /[ \t]/.test(this.s[this.i + 4] ?? '')) {
      const save = this.i;
      this.i += 4;
      this.gap();
      if (this.s[this.i] === '-') stop('time with options');
      if (this.i > save) return true;
    }
    return false;
  }
  command(): Simple | Group {
    const pos = this.i;
    if (this.s[this.i] === '(') {
      if (this.s[this.i + 1] === '(') stop('arithmetic');
      this.i++;
      const outer = this.fresh;
      this.fresh = new Set();
      const items = this.list(true);
      this.fresh = outer;
      if (!items.length) stop('empty brackets');
      if (this.s[this.i] !== ')') stop('a bracket is not closed');
      this.i++;
      const redirects: Redirect[] = [];
      for (;;) {
        this.gap();
        const r = this.redirect();
        if (!r) break;
        redirects.push(r);
      }
      const c = this.s[this.i];
      if (c !== undefined && !/[;&|)\n]/.test(c)) stop('words after a bracket');
      return { kind: 'sub', items, redirects, pos, end: this.i };
    }
    const env: Simple['env'] = [];
    const words: Word[] = [];
    const redirects: Redirect[] = [];
    this.busy = new Set();
    this.digits = false;
    let end = this.i;
    for (;;) {
      this.gap();
      const c = this.s[this.i];
      if (c === undefined || c === '\n' || c === ';' || c === '|' || c === ')') break;
      if (c === '&' && this.s[this.i + 1] !== '>') break;
      if (c === '#') break;
      const r = this.redirect();
      if (r) {
        redirects.push(r);
        end = this.i;
        continue;
      }
      if (c === '(') stop('a bracket in the middle of a command');
      const start = this.i;
      const w = this.word();
      end = this.i;
      if (!words.length) {
        const m = /^([A-Za-z_][A-Za-z0-9_]*)(\+?=)/.exec(this.s.slice(start, this.i));
        if (m) {
          if (m[2] !== '=' || w.glob || w.tilde) stop('an assignment it cannot read');
          const cut = m[1]!.length + 1;
          env.push({
            name: m[1]!,
            value: w.value.slice(cut),
            ...(w.sym ? { sym: w.sym.slice(cut) } : {}),
            ...(this.s.startsWith('~/', start + cut) ? { tilde: true } : {}),
            ...(this.digits ? { digits: true } : {}),
          });
          this.busy.add(m[1]!);
          continue;
        }
        if (!w.quoted && RESERVED.has(w.value)) stop(`shell keyword ${w.value}`);
        // a bracket on its own is the command [ and not the start of a pattern
        if (w.value === '[') w.glob = false;
        if (w.glob || (w.tilde && !w.value.includes('/'))) stop('a command name that expands');
      }
      words.push(w);
    }
    if (!words.length && !env.length && !redirects.length) stop('a command is missing');
    // a number we do not know is fine to say or to compare, and nothing else
    if (this.digits && words.length && !/^(echo|printf|exit|return|test|\[)$/.test(words[0]!.value))
      stop('a variable or a substitution');
    return { kind: 'cmd', env, words, redirects, pos, end };
  }
  redirect(): Redirect | null {
    const rest = this.s.slice(this.i, this.i + 8);
    const pos = this.i;
    const m = /^(\d?)(<<<|<<-|<<|<&|<>|<\(|<|>>|>&|>\||>\(|>!|>)|^(&>>|&>)/.exec(rest);
    if (!m) return null;
    const fd = m[1] ? Number(m[1]) : null;
    const op = m[2] ?? m[3]!;
    if (op === '<(' || op === '>(' || op === '<>' || op === '<&' || op === '>|' || op === '>!')
      stop(`redirection ${op}`);
    this.i += m[0].length;
    if (op === '>&') {
      const d = /^(\d|-)(?![\w./~$'"\\-])/.exec(this.s.slice(this.i, this.i + 2));
      if (!d) stop('redirection >&');
      this.i += 1;
      return { fd, op: 'dup', to: d![1]!, pos };
    }
    const after = this.s[this.i];
    if (after === '&' || after === '|' || after === '!' || after === '(')
      stop('a redirection it cannot read');
    if (op === '<' && after !== undefined && /\d/.test(after)) stop('a number range');
    this.gap();
    if (op === '<<' || op === '<<-') {
      const start = this.i;
      const w = this.word();
      const raw = this.s.slice(start, this.i);
      const plain = /^[A-Za-z_][A-Za-z0-9_]*$/;
      const quoted = raw === `'${w.value}'` || raw === `"${w.value}"`;
      if (!plain.test(w.value) || (!quoted && raw !== w.value)) stop('a here-document it cannot read');
      const r: Redirect = { fd, op: 'heredoc', target: w, body: '', pos };
      this.pending.push({ r, delim: w.value, quoted, tabs: op === '<<-' });
      return r;
    }
    const said = this.digits;
    const w = this.word();
    if (this.digits && !said) stop('a variable or a substitution');
    if (w.glob) stop('a redirection to a pattern');
    if (w.tilde && !w.value.startsWith('~/')) stop('a redirection to a home folder');
    return { fd, op: op === '<<<' ? 'herestring' : (op as '<' | '>' | '>>' | '&>' | '&>>'), target: w, pos };
  }
  word(): Word {
    const pos = this.i;
    let value = '';
    let sym = '';
    let glob = false;
    let tilde = false;
    let quoted = false;
    let any = false;
    this.home = false;
    const add = (v: string, s = v): void => {
      value += v;
      sym += s;
    };
    for (;;) {
      const c = this.s[this.i];
      if (c === undefined || /[\s;&|<>()]/.test(c)) {
        if (c === '(') stop('a bracket inside a word');
        break;
      }
      any = true;
      if (c === '\\') {
        const n = this.s[this.i + 1];
        if (n === '\n') {
          this.i += 2;
          continue;
        }
        if (n === undefined) stop('a backslash at the end');
        add(n!);
        quoted = true;
        this.i += 2;
        continue;
      }
      if (c === "'") {
        const e = this.s.indexOf("'", this.i + 1);
        if (e < 0) stop('a quote is not closed');
        add(this.s.slice(this.i + 1, e));
        quoted = true;
        this.i = e + 1;
        continue;
      }
      if (c === '"') {
        const d = this.double(value === '');
        add(d.v, d.s);
        quoted = true;
        continue;
      }
      if (c === '`') stop('a substitution');
      if (c === '$') {
        const d = this.dollar(false, value === '');
        add(d.v, d.s);
        continue;
      }
      if (c === '*' || c === '?' || c === '[') glob = true;
      if (c === '{') {
        // {x} is just text; {a,b} and {1..3} make new words
        const e = this.s.indexOf('}', this.i);
        const inner = e < 0 ? null : this.s.slice(this.i + 1, e);
        if (inner === null || !/^[A-Za-z0-9_-]*$/.test(inner)) stop('braces');
        add(`{${inner}}`);
        this.i = e + 1;
        continue;
      }
      if (c === '}') stop('braces');
      if (c === '~' && this.i === pos) {
        const n = this.s[this.i + 1];
        if (n !== undefined && n !== '/' && !/[\s;&|<>)]/.test(n)) stop("another person's home");
        tilde = true;
      }
      if (c === '=' && this.i === pos) stop('a word that starts with =');
      add(c);
      this.i++;
    }
    if (!any) stop('a word is missing');
    // "10>file" is one redirection to some shells and an argument to others
    if (/^\d+$/.test(value) && /[<>]/.test(this.s[this.i] ?? '')) stop('a numbered redirection');
    return {
      value,
      glob,
      tilde: tilde || this.home,
      quoted,
      pos,
      end: this.i,
      ...(sym !== value ? { sym } : {}),
    };
  }
  double(first: boolean): { v: string; s: string } {
    this.i++;
    let v = '';
    let s = '';
    const add = (a: string, b = a): void => {
      v += a;
      s += b;
    };
    for (;;) {
      const c = this.s[this.i];
      if (c === undefined) stop('a quote is not closed');
      if (c === '"') {
        this.i++;
        return { v, s };
      }
      if (c === '\\') {
        const n = this.s[this.i + 1];
        if (n === '\n') {
          this.i += 2;
          continue;
        }
        if (n === '$' || n === '`' || n === '"' || n === '\\') {
          add(n);
          this.i += 2;
          continue;
        }
        add('\\');
        this.i++;
        continue;
      }
      if (c === '`') stop('a substitution');
      if (c === '$') {
        const n = this.s[this.i + 1];
        if (n === '"' || n === ' ' || n === '\n') {
          add('$');
          this.i++;
          continue;
        }
        if (n === '(') {
          add(this.literalCat());
          continue;
        }
        const d = this.dollar(true, first && v === '');
        add(d.v, d.s);
        continue;
      }
      add(c!);
      this.i++;
    }
  }
  /** "$(cat <<'EOF' ... EOF)" is only a way to write long text: nothing inside it is expanded or run. */
  literalCat(): string {
    const m = /^\$\(cat <<(['"])([A-Za-z_][A-Za-z0-9_]{0,30})\1[ \t]*\n/.exec(
      this.s.slice(this.i, this.i + 64),
    );
    if (!m) return stop('a substitution');
    // the text ends at the first line that is exactly the closing word, and the bracket must come right after it
    const lines = this.s.slice(this.i + m[0].length).split('\n');
    const at = lines.indexOf(m[2]!);
    if (at < 0) return stop('a here-document is not closed');
    const body = lines.slice(0, at).join('\n');
    const after = lines.slice(at + 1).join('\n');
    const tail = /^[ \t\n]*\)/.exec(after);
    if (!tail || lines.length === at + 1) return stop('a substitution');
    // bash 3 loses its place inside such text when it holds quotes or brackets
    if (!this.opt.modernShell && /['"`()\\]/.test(body)) return stop('text an old shell would misread');
    this.i += m[0].length + (at ? body.length + 1 : 0) + m[2]!.length + 1 + tail[0].length;
    return body.replace(/\n+$/, '');
  }
}
