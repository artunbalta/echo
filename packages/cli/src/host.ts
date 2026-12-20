import {
  closeSync,
  existsSync,
  lstatSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { isSecret, type Host } from '@forenod/taxonomy';

/** The computer, as the classifier is allowed to see it: it may look, and nothing else. */
export function realHost(owners: string[] = [], shell = process.env.SHELL ?? ''): Host {
  const head = (root: string): string => {
    const g = gitDir(root);
    return g ? (text(join(g, 'HEAD'), 4096) ?? '') : '';
  };
  return {
    real: (p) => real(p) ?? leads(p),
    kind(p) {
      try {
        const s = statSync(p);
        return s.isDirectory() ? 'dir' : s.isFile() ? 'file' : null;
      } catch {
        return null;
      }
    },
    read(p, max = 512_000) {
      try {
        const s = statSync(p);
        return s.isFile() && s.size <= max ? readFileSync(p, 'utf8') : null;
      } catch {
        return null;
      }
    },
    branch(root) {
      const b = /^ref: refs\/heads\/(.+)\s*$/.exec(head(root))?.[1]?.trim() ?? null;
      return b === '.invalid' ? null : b; // what git writes there when it keeps its branches in another way
    },
    mac: process.platform === 'darwin',
    hides,
    list(dir) {
      try {
        const names = readdirSync(dir);
        return names.length > 2000 ? null : names;
      } catch {
        return null;
      }
    },
    isRemote(root, name) {
      const c = common(root);
      return !!c && (text(join(c, 'config'), 200_000) ?? '').includes(`[remote "${name}"]`);
    },
    pushesPlainly(root) {
      const c = common(root);
      const home = process.env.HOME ?? '';
      const own = c ? (text(join(c, 'config'), 200_000) ?? '') : '';
      const all = [
        own,
        text(join(home, '.gitconfig'), 200_000),
        text(join(home, '.config/git/config'), 200_000),
      ];
      return !(
        !c ||
        all.some((t) => t && /\[push\][^[]*?\bdefault\s*=\s*(matching|upstream|tracking)/i.test(t)) ||
        /\[remote [^\]]*\][^[]*?^\s*push\s*=/im.test(own)
      );
    },
    defaultBranch(root) {
      const c = common(root);
      return c
        ? (/^ref: refs\/remotes\/origin\/(.+)\s*$/
            .exec(text(join(c, 'refs/remotes/origin/HEAD'), 4096) ?? '')?.[1]
            ?.trim() ?? null)
        : null;
    },
    isBranch(root, name) {
      const c = common(root);
      return (
        !!c &&
        !name.includes('..') &&
        (existsSync(join(c, 'refs/heads', name)) ||
          (text(join(c, 'packed-refs'), 4_000_000) ?? '')
            .split('\n')
            .some((l) => l.endsWith(` refs/heads/${name}`)))
      );
    },
    remoteOwner(root) {
      const c = common(root);
      const t = c ? (text(join(c, 'config'), 200_000) ?? '') : '';
      const of = (name: string): string | null =>
        new RegExp(`\\[remote "${name}"\\][^[]*?url\\s*=\\s*\\S*?github\\.com[:/]([\\w-]+)/`).exec(t)?.[1] ??
        null;
      // in a copy of somebody else's repo, gh writes to theirs
      const mine = of('origin'),
        all = [...t.matchAll(/\[remote "([\w.-]+)"\]/g)].map((m) => of(m[1]!));
      return all.some((o) => o && o.toLowerCase() !== mine?.toLowerCase()) ? null : mine;
    },
    owners,
    env: (name) => process.env[name] !== undefined,
    // zsh, and bash from version 4 on. Apple still ships bash 3 as /bin/bash.
    modernShell:
      /\/zsh$/.test(shell) ||
      (/\/bash$/.test(shell) && !(process.platform === 'darwin' && shell === '/bin/bash')),
  };
}
function real(p: string): string | null {
  try {
    return realpathSync.native(p);
  } catch {
    return null;
  }
}
/** A link to something that is not there yet. Writing to it makes the thing it points at, so that is where the path leads. */
function leads(p: string, deep = 0): string | null {
  try {
    if (!lstatSync(p).isSymbolicLink()) return null;
    const to = resolve(real(dirname(p)) ?? dirname(p), readlinkSync(p));
    if (deep > 16) return to;
    const found = real(to) ?? leads(to, deep + 1);
    if (found) return found;
    const above = real(dirname(to));
    return above ? join(above, basename(to)) : to;
  } catch {
    return null;
  }
}
/** Looks for names only, leaves out what others wrote, and gives up after two thousand of them or a moment, whichever comes first. */
function hides(dir: string, hidden: boolean): boolean | null {
  let left = 2000;
  const until = performance.now() + 40;
  const todo = [dir];
  for (let d; (d = todo.pop()) !== undefined;) {
    let list;
    if (performance.now() > until) return null;
    try {
      list = readdirSync(d, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of list) {
      if (e.name === 'node_modules' || e.name === '.git' || (!hidden && e.name.startsWith('.'))) continue;
      if (--left < 0) return null;
      if (isSecret(e.name)) return true;
      if (e.isSymbolicLink() && isSecret(real(join(d, e.name)) ?? '')) return true;
      if (e.isDirectory()) todo.push(join(d, e.name));
    }
  }
  return false;
}
function text(p: string, max: number): string | null {
  try {
    const s = statSync(p);
    if (!s.isFile() || s.size > max) return null;
    return readFileSync(p, 'utf8');
  } catch {
    return null;
  }
}
export function gitDir(root: string): string | null {
  const g = join(root, '.git');
  try {
    const s = statSync(g);
    if (s.isDirectory()) return g;
    const m = /^gitdir: (.+)$/m.exec(readFileSync(g, 'utf8'));
    return m ? (m[1]!.startsWith('/') ? m[1]!.trim() : join(root, m[1]!.trim())) : null;
  } catch {
    return null;
  }
}
/** branches and settings of a worktree live with the main copy */
function common(root: string): string | null {
  const g = gitDir(root);
  if (!g) return null;
  const c = text(join(g, 'commondir'), 4096)?.trim();
  return c ? (c.startsWith('/') ? c : join(g, c)) : g;
}
/** The repo a folder belongs to, or the project folder when there is no git. */
export function repoRoot(cwd: string, project?: string): { root: string | null; git: boolean } {
  let d = cwd;
  for (let i = 0; i < 64; i++) {
    if (existsSync(join(d, '.git'))) return { root: d, git: true };
    const up = dirname(d);
    if (up === d) break;
    d = up;
  }
  const p = project || cwd;
  const home = process.env.HOME ?? '';
  return p === '/' || p === home || home.startsWith(p + '/')
    ? { root: null, git: false }
    : { root: p, git: false };
}
export function firstLine(path: string, max = 262_144): string {
  const fd = openSync(path, 'r');
  try {
    const b = Buffer.alloc(max);
    const n = readSync(fd, b, 0, max, 0);
    const s = b.toString('utf8', 0, n);
    const i = s.indexOf('\n');
    return i < 0 ? s : s.slice(0, i);
  } finally {
    closeSync(fd);
  }
}
