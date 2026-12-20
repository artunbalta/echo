import {
  parse,
  type CommandNode,
  type Redirection,
  type Word as UWord,
  type WordPart,
  type Statement,
} from 'unbash';
import { MARK, type Item, type Parsed, type Redirect } from './parse.ts';

/**
 * A second, unrelated parser reads the same command. Only when both see exactly the same words,
 * in the same order, going to the same places, is the reading trusted.
 */
export function secondOpinion(src: string, mine: Parsed): string | null {
  if (!mine.ok) return mine.reason;
  let theirs: string[];
  try {
    const ast = parse(src);
    if (ast.errors?.length) return 'the second reader found an error';
    theirs = [];
    statements(ast.commands, theirs);
  } catch (e) {
    return e instanceof Disagree ? e.message : 'the second reader failed';
  }
  const ours: string[] = [];
  items(mine.items, ours);
  if (ours.length !== theirs.length) return 'the two readers disagree';
  for (let i = 0; i < ours.length; i++) if (ours[i] !== theirs[i]) return 'the two readers disagree';
  return null;
}
class Disagree extends Error {}
const no = (why: string): never => {
  throw new Disagree(`the second reader saw ${why}`);
};

function items(list: Item[], out: string[]): void {
  for (const it of list) {
    if (it.node.kind === 'sub') {
      out.push('(');
      items(it.node.items, out);
      out.push(')');
      reds(it.node.redirects, out);
      continue;
    }
    out.push('cmd');
    for (const e of it.node.env) out.push(`env:${e.name}=${e.sym ?? e.value}`);
    for (const w of it.node.words) out.push(`w:${w.sym ?? w.value}`);
    reds(it.node.redirects, out);
  }
}
function reds(rs: Redirect[], out: string[]): void {
  for (const r of rs)
    out.push(
      r.op === 'dup'
        ? `r:${r.fd ?? ''}dup`
        : r.op === 'heredoc'
          ? `r:${r.fd ?? ''}heredoc:${r.body}`
          : `r:${r.fd ?? ''}${r.op === 'herestring' ? '<<<' : r.op}:${r.target!.sym ?? r.target!.value}`,
    );
}

function statements(list: readonly Statement[], out: string[]): void {
  for (const s of list) {
    if ((s as any).redirects?.length) no('a redirection on a statement');
    node((s as any).command, out);
  }
}
function node(n: any, out: string[]): void {
  switch (n?.type) {
    case 'Command': {
      out.push('cmd');
      for (const p of n.prefix)
        if (p.type === 'Assignment') {
          if (p.append || p.index || p.value.type !== 'Word') no('an assignment');
          out.push(`env:${p.name}=${lit(p.value)}`);
        }
      if (n.name) out.push(`w:${lit(n.name)}`);
      for (const a of n.args) out.push(`w:${a.type === 'Assignment' ? assignText(a) : lit(a)}`);
      redirs(n.redirects, out);
      return;
    }
    case 'Pipeline':
      for (const p of n.prefixes ?? []) if (p.type !== 'Time') no('a negation');
      for (const o of n.operators) if (o !== '|') no(o);
      for (const c of n.commands) node(c, out);
      return;
    case 'AndOr':
      for (const c of n.commands) node(c, out);
      return;
    case 'Subshell':
      out.push('(');
      statements(n.body.commands, out);
      out.push(')');
      return;
    case 'Redirected':
      node(n.command, out);
      redirs(n.redirects, out);
      return;
    default:
      no(`a ${n?.type}`);
  }
}
function assignText(a: any): string {
  if (a.append || a.index || a.value.type !== 'Word') no('an assignment');
  return `${a.name}=${lit(a.value)}`;
}
function redirs(rs: readonly Redirection[], out: string[]): void {
  for (const r of rs as readonly any[]) {
    if (r.descriptor && r.descriptor.type !== 'FileDescriptor') no('a named descriptor');
    const fd = r.descriptor ? String(r.descriptor.value) : '';
    if (r.type === 'HereDoc') {
      if (!r.closing) no('an open here-document');
      for (const p of r.body.parts ?? []) if (p.type !== 'Literal') no('a here-document that expands');
      out.push(`r:${fd}heredoc:${r.operator === '<<-' ? r.body.text.replace(/^\t+/gm, '') : r.body.text}`);
    } else if (r.type === 'HereString') out.push(`r:${fd}<<<:${lit(r.target)}`);
    else if (r.operator === '>&') {
      if (!/^(\d|-)$/.test(lit(r.target))) no('>&');
      out.push(`r:${fd}dup`);
    } else if (['<', '>', '>>', '&>', '&>>'].includes(r.operator))
      out.push(`r:${fd}${r.operator}:${lit(r.target)}`);
    else no(r.operator);
  }
}
function lit(w: UWord | undefined): string {
  if (!w) return no('a missing word');
  if (!w.parts) return w.value;
  return w.parts.map(part).join('');
}
function part(p: WordPart): string {
  switch (p.type) {
    case 'Literal':
    case 'SingleQuoted':
      return p.value;
    case 'Glob':
      return p.text;
    case 'SimpleExpansion':
    case 'ParameterExpansion': {
      // only the plain forms: $S, ${S} and $?
      const m = /^\$(?:([A-Za-z_][A-Za-z0-9_]*|\?)|\{([A-Za-z_][A-Za-z0-9_]*)\})$/.exec(p.text);
      return m ? MARK(m[1] ?? m[2]!) : no(`a ${p.type}`);
    }
    case 'DoubleQuoted':
      return p.parts
        .map((c) => (c.type === 'CommandExpansion' ? heredocText(c) : part(c as WordPart)))
        .join('');
    default:
      return no(`a ${p.type}`);
  }
}
/** the one substitution both readers accept: cat with a quoted here-document */
function heredocText(c: any): string {
  const s = c.script;
  const cmd = s?.commands?.[0]?.command as CommandNode | undefined;
  if (
    !s ||
    s.errors?.length ||
    s.commands.length !== 1 ||
    cmd?.type !== 'Command' ||
    cmd.name?.value !== 'cat' ||
    cmd.args.length ||
    cmd.prefix.length ||
    cmd.redirects.length !== 1
  )
    return no('a substitution');
  const r = cmd.redirects[0] as any;
  if (r.type !== 'HereDoc' || !r.delimiter?.quoted || !r.closing || r.operator !== '<<')
    return no('a substitution');
  return String(r.body.text).replace(/\n+$/, '');
}
