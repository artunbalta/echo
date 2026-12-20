import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { scan, type FlagSpec, type Scanned } from './flags.ts';
import {
  climbs,
  fileKind,
  findsSecrets,
  globMayTouchSecret,
  matches,
  inside,
  isSecret,
  join,
  look,
  realOf,
  spread,
  type Host,
  type PathInfo,
  type Place,
} from './paths.ts';
import { secondOpinion } from './shell/agree.ts';
import { parseShell, type Group, type Item, type Redirect, type Simple, type Word } from './shell/parse.ts';
import { actionType, type Scope } from './types.ts';

/** One simple command, read and named. */
export interface Part {
  type: string;
  /** why it is this, in a few words; shown to people */
  why?: string;
  /** a grantable type in an instance no grant may cover */
  blocked?: string;
  /** what it may be as well. It can only add a question, for somebody who asked to be asked about that kind; it never takes one away. */
  maybe?: string[];
  scope?: Scope;
  shape: string;
  script?: string;
  scriptName?: string;
  /** what exactly it is about: the packages, the arguments. It only ever becomes part of a hash on this computer, so that another package is a first time again. */
  what?: string;
}
/** Names in any order, with their versions. */
const names = (ws: Word[]): string =>
  ws
    .map((w) => w.value)
    .sort()
    .join(' ');
export const hash = (s: string): string => bytesToHex(sha256(utf8ToBytes(s)));

/** What one command does to the files another one in the same line will run. */
interface Shared {
  wrote: Set<string>;
  /** folders a command in the line fills */
  filled: string[];
  /** branches made on the way */ made: Set<string>;
  /** git brings in other files, so a script looked up now may not be the one that runs */ moved: boolean;
}
interface Ctx {
  shared: Shared;
  place: Place;
  host?: Host;
  branch: string | null | undefined;
  inScript: boolean;
  depth: number;
  outside: boolean;
  /** the text a here-document hands to the command being read */
  given?: string;
  /** scripts of a package it cannot find are run, so none can be looked up */ unseen?: boolean;
  /** the script of every package is run, one after the other */ each?: boolean;
}
const LATER = 'git may bring in another version of it first';
const JUST = 'runs what it has just written itself';
const JUST_LISTED = 'installs from a list it has just written itself';
const part = (type: string, shape: string, more: Partial<Part> = {}): Part => ({ type, shape, ...more });
const unknown = (shape: string, why: string): Part => part('unknown', shape, { why });

/** Calls that give away what a piece of code is for. */
const CALLS: [RegExp, string][] = [
  [
    /\b(shutil\.rmtree|os\.(remove|unlink|rmdir|removedirs)|fs(\.promises)?\.(rm|rmdir|unlink)|rmSync|rmdirSync|unlinkSync|rimraf(\.sync)?)\s*\(|\.unlink\s*\(/,
    'shell.delete',
  ],
  [/\bsmtplib\b/, 'people.send'],
  [
    /\b(requests\.(get|post|put|patch|delete|head|request|Session)|urllib\.request|urlopen|http\.client|httpx\.\w+|aiohttp\.\w+|socket\.(socket|create_connection)|paramiko)\b|\bfetch\s*\(|\baxios\b|\bhttps?\.(get|request)\s*\(/,
    'net.shell',
  ],
  [/(^|[\s'"=:/])\.env(\.\w+)?\b|\.ssh\/|\.aws\//, 'secrets.touch'],
];
/** A program that clears the folder its own build fills does nothing worth a question. */
const calm = (code: string): string =>
  code.replace(
    /\b(shutil\.rmtree|(fs(\.promises)?\.)?rm(dir)?(Sync)?|rimraf(\.sync)?)\s*\(\s*(\.\/)?(dist|build|out|coverage|tmp|temp|\.next|\.cache|\.turbo)\b/g,
    '',
  );
/**
 * Code handed over on the spot, in the command itself. It is never read as a program, so no grant covers it.
 * It is only looked through, to call it by its right name when it deletes, reaches the network or opens a secret.
 */
const inline = (shape: string, code?: string): Part => {
  const seen = code ? CALLS.filter(([re]) => re.test(code)).map(([, t]) => t) : [];
  const type = seen.sort((a, b) => actionType(b).risk - actionType(a).risk)[0];
  return type
    ? part(type, shape, { why: 'seen in the code it was given' })
    : part('shell.inline', shape, { why: 'runs code it is given' });
};

const ENV_OK = new Set([
  'CI',
  'NODE_ENV',
  'DEBUG',
  'FORCE_COLOR',
  'NO_COLOR',
  'TZ',
  'LANG',
  'LC_ALL',
  'PYTHONUNBUFFERED',
  'PYTHONDONTWRITEBYTECODE',
  'RUST_BACKTRACE',
  'RUST_LOG',
  'PORT',
  'COLUMNS',
  'TERM',
  'VITEST_MAX_THREADS',
  'NEXT_TELEMETRY_DISABLED',
]);

/** Reads a command and names each thing in it. Whatever goes wrong on the way, the answer is that it could not be read, and that is always asked. */
export function classifyShell(command: string, place: Place, host?: Host): Part[] {
  try {
    return readShell(command, place, host);
  } catch (e) {
    const why = e instanceof Unread ? e.message : 'a command it cannot read';
    return [...alarms(command), unknown('<unreadable>', why)];
  }
}
/** A file that decides what a command does, and that cannot be read. Nothing is said about the command then. */
class Unread extends Error {}
function readShell(command: string, place: Place, host?: Host): Part[] {
  const parsed = parseShell(command, {
    modernShell: host?.modernShell ?? !host,
    ...(host?.env ? { taken: host.env } : {}),
  });
  if (!parsed.ok) return [...alarms(command), unknown('<unreadable>', parsed.reason)];
  const second = secondOpinion(command, parsed);
  if (second) return [...alarms(command), unknown('<unreadable>', second)];
  const shared: Shared = { wrote: new Set(), filled: [], made: new Set(), moved: false };
  const pass = (): Part[] => {
    const out: Part[] = [];
    const ctx: Ctx = { shared, place, host, branch: undefined, inScript: false, depth: 0, outside: false };
    walk(parsed.items, ctx, out, [{ cwd: place.cwd, outside: false, branch: undefined }]);
    return out;
  };
  let out = pass();
  // what a command writes or fetches may be what it runs a moment later, so it is read once more, knowing that
  if (shared.wrote.size || shared.moved) {
    shared.moved &&= /(^|[^&>])&(?![&>])/.test(command);
    out = pass();
  }
  return out.length ? out : [part('read.files', 'echo')];
}

/**
 * When a command cannot be read, still say what it seems to be about. This only ever makes the answer stricter:
 * every type it returns is on the hard-never list.
 */
const ALARM: [RegExp, string][] = [
  [/(^|[\s;&|('"`/])(rm|rmdir|shred|unlink|srm|trash|rimraf)\s/, 'shell.delete'],
  [/(^|[\s;&|('"`/])(sudo|su|doas)\s/, 'system.admin'],
  [/(^|[\s;&|('"`/])(curl|wget|ssh|scp|sftp|nc|ncat|telnet|rsync|socat)\s/, 'net.shell'],
  [/git\s+(-\S+\s+)*push\b.*(\s-\w*f\b|--force|\s\+)/, 'git.rewrite'],
  [/git\s+(-\S+\s+)*(reset\s.*--hard|rebase|filter-branch|filter-repo|clean)\b/, 'git.rewrite'],
  [/(^|[\s;&|('"`/])(terraform|tofu|kubectl|helm|pulumi|aws|gcloud|az|doctl)\s/, 'infra.change'],
  [/(^|[\s;&|('"`/])(npm|pnpm|yarn|bun|cargo)\s+publish\b/, 'release.publish'],
  [/(^|[\s'"=:/])\.env\b|\.ssh\/|\.aws\/|id_(rsa|ed25519)/, 'secrets.touch'],
  [/\.claude\/|\.codex\/|\.cursor\/|\.config\/forenod/, 'agent.settings'],
];
/** Every kind a text seems to speak of: a command that could not be read to the end, or a script a command runs. */
export function seems(text: string, script = false): string[] {
  // of a very long one the two ends are enough, and it must not take a moment anybody would notice
  const t = (text.length > 16_000 ? `${text.slice(0, 8000)}\n${text.slice(-8000)}` : text)
    .replace(/\\\n/g, ' ')
    .replace(/['"\\]/g, '');
  return [
    ...new Set([
      ...[...(script ? [] : ALARM), ...TOKENS].filter(([re]) => re.test(t)).map(([, type]) => type),
      ...(/\bgit\b.*\bpush\b/.test(t) ? ['git.push_default', 'git.push_branch'] : []),
      ...(/\bgit\b.*\bcommit\b/.test(t) ? ['git.commit_local'] : []),
      ...(scriptDanger(t) === 'shell.delete' ? ['shell.delete'] : []),
      ...(script ? CALLS.filter(([re]) => re.test(calm(t))).map(([, type]) => type) : []),
    ]),
  ];
}
function alarms(s: string): Part[] {
  const out: Part[] = [];
  for (const [re, t] of ALARM)
    if (re.test(s) && !out.some((p) => p.type === t))
      out.push(part(t, '<unreadable>', { why: 'seen in a command it could not fully read' }));
  return out;
}

/** Where the shell may be when a command starts. After `cd x; ls` there are two answers when x may not be there, and the command is read for both. */
interface World {
  cwd: string;
  outside: boolean;
  branch: string | null | undefined;
}
interface Ends {
  good: World[];
  bad: World[];
}
const union = (...all: World[][]): World[] => {
  const out: World[] = [];
  for (const w of all.flat())
    if (!out.some((o) => o.cwd === w.cwd && o.outside === w.outside && o.branch === w.branch)) out.push(w);
  return out;
};
/** A bracket, a pipe or a command in the background cannot move the shell, but it can change the branch. */
const kept = (from: World[], after: World[]): World[] => {
  const had = new Set(from.map((w) => w.branch));
  return after.every((w) => had.has(w.branch)) ? from : from.map((w) => ({ ...w, branch: null }));
};

function walk(items: Item[], ctx: Ctx, out: Part[], from: World[]): World[] {
  let worlds = from;
  for (let i = 0; i < items.length;) {
    // everything up to the next ; or & : what follows && runs where the one before it worked, what follows || where it did not
    let j = i + 1;
    while (j < items.length && /^(&&|\|\||\|)$/.test(items[j]!.op)) j++;
    let good: World[] = [];
    let bad: World[] = [];
    for (let k = i; k < j;) {
      let m = k + 1;
      while (m < j && items[m]!.op === '|') m++;
      const op = items[k]!.op;
      const at = k === i ? worlds : op === '&&' ? good : bad;
      // also read when it should never run
      const r = pipeline(items.slice(k, m), ctx, out, at.length ? at : worlds);
      const ends = at.length ? r : { good: [], bad: [] };
      if (k === i) ({ good, bad } = ends);
      else if (op === '&&') [good, bad] = [ends.good, union(bad, ends.bad)];
      else [good, bad] = [union(good, ends.good), ends.bad];
      k = m;
    }
    const ends = union(good, bad);
    if (items[j]?.op === '&') worlds = kept(worlds, ends);
    else if (ends.length) worlds = ends;
    if (worlds.length > 8) {
      out.push(unknown('cd', 'could be in too many places'));
      worlds = worlds.slice(0, 1);
    }
    i = j;
  }
  return worlds;
}
function pipeline(items: Item[], ctx: Ctx, out: Part[], from: World[]): Ends {
  const ends = items.map((it, k) => command(it.node, ctx, out, from, k > 0, items.length > 1));
  if (ends.length === 1) return ends[0]!;
  const after = kept(from, union(...ends.flatMap((e) => [e.good, e.bad])));
  return { good: after, bad: after };
}
function command(
  n: Simple | Group,
  ctx: Ctx,
  out: Part[],
  from: World[],
  fromPipe: boolean,
  piped: boolean,
): Ends {
  const found: Part[] = [];
  const good: World[] = [];
  const bad: World[] = [];
  const inner = n.kind === 'sub' ? kept(from, walk(n.items, ctx, out, from)) : null;
  // a redirection that fails keeps the command from running, and whatever came before may have taken the folder away
  const plain = n.kind !== 'sub' && !n.redirects.length && !n.env.length;
  const untouched = out.every((p) => p.type.startsWith('read.'));
  for (const w of from) {
    const c: Ctx = { ...ctx, place: { ...ctx.place, cwd: w.cwd }, outside: w.outside, branch: w.branch };
    for (const r of n.redirects) found.push(...redirect(r, c));
    if (n.kind === 'sub') continue;
    const name = n.words[0]?.value;
    const odd = n.env.find((e) => !ENV_OK.has(e.name) || !/^[\w.,:*/@-]{0,64}$/.test(e.value));
    bad.push(w);
    if (!name) {
      if (n.env.length && !n.own) found.push(unknown('<env>', 'sets a variable for later commands'));
      good.push(w);
    } else if (odd) {
      found.push(unknown('<env> <cmd>', `sets ${odd.name}`));
      good.push(w);
    } else if (name === 'cd') {
      const to =
        n.words.length === 1 ? '~' : n.words.length === 2 && !n.words[1]!.glob ? n.words[1]!.value : '-';
      const p = look(to, c.place, c.host);
      if (
        piped ||
        /^[-+]/.test(to) ||
        p.forked ||
        (to.startsWith('~') && n.words[1]?.quoted) ||
        (c.host?.env?.('CDPATH') && !/^[./~]/.test(to))
      ) {
        found.push(unknown('cd', 'changes folder in a way it cannot follow'));
        good.push(w);
        continue;
      }
      good.push({ ...w, cwd: p.written, outside: p.scope !== 'repo' });
      if (plain && untouched && c.host?.kind(p.abs) === 'dir') bad.pop();
    } else {
      const list = simple(n, c, fromPipe);
      if (w.outside)
        for (const p of list) {
          p.blocked ??= 'works outside this repo';
          p.scope ??= 'outside';
        }
      found.push(...list);
      if (name === 'exit' && plain && !piped && !list.length) bad.pop();
      else good.push(c.branch === w.branch ? w : { ...w, branch: c.branch });
    }
  }
  const seen = new Set<string>();
  for (const p of found) {
    const k = JSON.stringify(p);
    if (!seen.has(k)) out.push(p);
    seen.add(k);
  }
  return inner ? { good: inner, bad: inner } : { good: union(good), bad: union(bad) };
}

/** A file being written, wherever the writing comes from. */
export function writes(
  w: { value: string; glob?: boolean },
  ctx: Pick<Ctx, 'place' | 'host' | 'inScript'> & { shared?: Shared },
  shape = '> <path>',
): Part[] {
  if (w.glob) return [unknown(shape, 'writes to a pattern')];
  const p = look(w.value, ctx.place, ctx.host);
  if (p.device) return [];
  ctx.shared?.wrote.add(p.abs);
  return [writePart(p, shape)];
}
export function writePart(p: PathInfo, shape: string): Part {
  if (p.secret) return part('secrets.touch', shape, { scope: p.scope, why: 'a file that holds secrets' });
  if (p.agent) return part('agent.settings', shape, { scope: p.scope, why: 'an agent’s own settings' });
  if (p.scope !== 'repo') return part('system.outside', shape, { scope: p.scope, why: 'outside this repo' });
  if (p.git) return part('system.outside', shape, { scope: 'repo', why: 'git’s own files' });
  const k = fileKind(p.rel!);
  if (!k) return part('unknown', shape, { scope: 'repo', why: 'installed code' });
  return part(k, shape, { scope: 'repo' });
}
/** A file being read. */
function reads(w: Word, ctx: Ctx, shape: string): Part {
  if (w.glob && globMayTouchSecret(w.value)) return unknown(shape, 'a pattern that could match secrets');
  if (w.glob) {
    const all = matches(w.value, ctx.place, ctx.host);
    const at = (all ?? []).map((v) => look(v, ctx.place, ctx.host));
    if (at.some((p) => p.secret))
      return part('secrets.touch', shape, {
        scope: 'repo',
        why: 'a pattern that matches a file with secrets',
      });
    const away = at.find((p) => p.scope !== 'repo');
    if (away) return part('read.files', shape, { scope: away.scope, blocked: 'outside this repo' });
    // nobody can say what it matches, and these often hold lists of them
    if (!all && /\.(txt|csv|tsv|sql)$/i.test(w.value))
      return unknown(shape, 'a pattern that could match secrets');
  }
  const p = look(w.value.replace(/[*?]/g, 'x'), ctx.place, ctx.host);
  if (p.device) return part('read.files', shape, { scope: 'repo' });
  if (p.secret) return part('secrets.touch', shape, { scope: p.scope, why: 'a file that holds secrets' });
  return part('read.files', shape, {
    scope: p.scope,
    ...(p.scope !== 'repo' ? { blocked: 'outside this repo' } : {}),
  });
}
function redirect(r: Redirect, ctx: Ctx): Part[] {
  if (r.op === 'dup' || r.op === 'heredoc' || r.op === 'herestring') return [];
  return r.op === '<' ? [reads(r.target!, ctx, '< <path>')] : writes(r.target!, ctx);
}

const SCRIPTISH = new Set([
  'sh',
  'bash',
  'zsh',
  'dash',
  'ksh',
  'fish',
  'csh',
  'tcsh',
  'eval',
  'exec',
  'source',
  '.',
  'xargs',
  'parallel',
  'env',
  'command',
  'builtin',
  'nohup',
  'setsid',
  'script',
  'watch',
  'expect',
  'timeout',
  'gtimeout',
  'nice',
  'ionice',
  'caffeinate',
  'stdbuf',
  'unbuffer',
  'osascript',
  'perl',
  'ruby',
  'php',
  'lua',
  'Rscript',
  'julia',
  'elixir',
  'iex',
  'ghci',
  'irb',
  'make4ht',
  'vi',
  'vim',
  'nvim',
  'emacs',
  'nano',
  'ed',
  'ex',
  'less',
  'more',
  'man',
  'screen',
  'tmux',
  'at',
  'batch',
  'trap',
  'alias',
  'unalias',
  'set',
  'unset',
  'export',
  'declare',
  'typeset',
  'local',
  'readonly',
  'hash',
  'enable',
  'shopt',
  'setopt',
  'autoload',
  'zmodload',
  'zle',
  'bindkey',
  'read',
  'mapfile',
  'printenv',
  'wait',
  'umask',
  'ulimit',
  'open',
  'xdg-open',
  'pbcopy',
  'pbpaste',
  'say',
  'dd',
  'install',
  'patch',
  'tar',
  'unzip',
  'zip',
  'gzip',
  'gunzip',
  '7z',
  'cpio',
  'ar',
  'busybox',
  'deno',
  'tclsh',
  'gdb',
  'lldb',
]);
const CLASS: Record<string, string> = Object.create(null);
const put = (type: string, names: string) => {
  for (const n of names.split(/\s+/)) CLASS[n] = type;
};
put('shell.delete', 'rm rmdir shred unlink srm trash trash-put rimraf del-cli truncate wipefs');
put('shell.move_copy', 'mv cp ln rename ditto mmv');
put('shell.kill', 'kill pkill killall fuser');
put(
  'system.admin',
  'sudo su doas chmod chown chgrp chflags setfacl launchctl systemctl service crontab defaults scutil networksetup pmset csrutil spctl xattr codesign softwareupdate brew apt apt-get yum dnf pacman apk snap port nix nix-env diskutil hdiutil mount umount mkfs fdisk parted iptables ufw pfctl sysctl kextload reboot shutdown halt dscl useradd usermod passwd visudo tccutil',
);
put(
  'net.shell',
  'curl wget ssh scp sftp rsync nc ncat netcat telnet ftp lftp socat http https httpie xh aria2c ping traceroute dig nslookup host whois nmap tcpdump openssl ngrok cloudflared tailscale mosh ssh-copy-id yt-dlp axel w3m lynx links',
);
put(
  'infra.change',
  'terraform tofu terragrunt pulumi kubectl helm kustomize k9s oc aws gcloud gsutil bq az doctl linode-cli hcloud ansible ansible-playbook packer vagrant docker docker-compose podman nomad consul eksctl kops argocd istioctl cdk sam eb',
);
put(
  'deploy.run',
  'vercel netlify fly flyctl railway heroku wrangler firebase serverless sls sst surge now render amplify supabase convex cap capistrano kamal dokku gh-pages eas fastlane',
);
put(
  'db.migrate',
  'psql mysql mariadb sqlite3 mongo mongosh redis-cli cqlsh clickhouse-client pg_dump pg_restore pg_dumpall createdb dropdb mysqldump mongodump mongorestore alembic flyway liquibase dbmate atlas goose migrate sqlx diesel prisma drizzle-kit knex sequelize sequelize-cli typeorm mikro-orm',
);
put(
  'secrets.touch',
  'security gpg gpg2 pass op bw vault keyring secret-tool ssh-keygen ssh-add ssh-agent age sops doppler infisical aws-vault chamber certtool printenv',
);
put('release.publish', 'twine goreleaser semantic-release release-it np lerna changeset gem');
put('people.send', 'mail mailx sendmail mutt msmtp ntfy slack telegram-send wall write');
put('money.move', 'stripe');
put('agent.settings', 'forenod claude codex cursor cursor-agent gemini aider goose-cli opencode amp');

const N = (b = '', v = '', p = '', num = false): FlagSpec => ({ b, v, p, num });
/** Programs that only read what they are given. `first` is the argument that is a pattern, not a file. */
const READERS: Record<string, { f: FlagSpec; first?: 'pattern'; max?: number }> = {
  cat: { f: N('-n -b -s -e -t -v -A -E -T -u --number') },
  head: { f: N('-q -v', '-n -c --lines --bytes', '', true) },
  tail: { f: { ...N('-q -v -f -F -r', '-n -c --lines --bytes', '', true), plus: true } },
  wc: { f: N('-l -w -c -m -L --lines --words') },
  nl: { f: N('-b -a', '-w -s') },
  uniq: { f: N('-c -d -u -i -D'), max: 1 },
  sort: { f: N('-b -d -f -g -h -i -M -n -R -r -s -u -V -z', '-k -t') },
  cut: { f: N('-s', '-d -f -c -b') },
  tr: { f: N('-d -s -c -C'), first: 'pattern' },
  column: { f: N('-t -x', '-s -c -N') },
  comm: { f: N('-1 -2 -3 -i') },
  cmp: { f: N('-s -l -b') },
  paste: { f: N('-s', '-d') },
  rev: { f: N() },
  tac: { f: N() },
  fold: { f: N('-s', '-w') },
  expand: { f: N('', '-t') },
  diff: {
    f: N(
      '-u -r -q -N -w -b -B -i -y --brief --recursive --unified --color --side-by-side',
      '-U -x --exclude --label',
    ),
  },
  ls: {
    f: N(
      '-a -A -l -h -t -r -R -S -1 -d -F -G -p -i -s -n -o -g -u -c -C -x -m --color --all --almost-all --human-readable --recursive --group-directories-first',
    ),
  },
  tree: { f: N('-a -d -f -i -s -h -D -F -C --dirsfirst --noreport --prune --gitignore', '-L -I -P') },
  du: { f: N('-s -h -a -c -k -m -x', '-d --max-depth') },
  df: { f: N('-h -k -m -i -T') },
  stat: { f: N('-x -L -s', '-f -c -t --format --printf') },
  file: { f: N('-b -i -I -L --mime --mime-type') },
  basename: { f: N('-a', '-s') },
  dirname: { f: N() },
  realpath: { f: N('-s -m -e -q') },
  readlink: { f: N('-f -n -e -m') },
  md5: { f: N('-q -r') },
  md5sum: { f: N() },
  shasum: { f: N('-b', '-a') },
  sha256sum: { f: N() },
  sha1sum: { f: N() },
  strings: { f: N('-a', '-n') },
  hexdump: { f: N('-C -v', '-n -s') },
  od: { f: N('-a -b -c -d -h -i -o -s -v -x', '-A -N -j -t') },
  zcat: { f: N('-f') },
  pdfinfo: { f: N('-meta -isodates -rawdates -box', '-f -l') },
  pdffonts: { f: N('', '-f -l') },
  xxd: { f: N('-p -u', '-l -s -c'), max: 1 },
  cksum: { f: N() },
  grep: {
    f: N(
      '-i -v -r -R -n -l -L -c -o -w -x -E -F -G -P -H -h -s -q -a -z -I --color --recursive --line-number --ignore-case --count --files-with-matches --files-without-match --only-matching --no-messages --extended-regexp --fixed-strings --perl-regexp --word-regexp --invert-match --no-filename --with-filename --quiet --context',
      '-e -A -B -C -m --include --exclude --exclude-dir --max-count --regexp --after-context --before-context',
      '-f --file',
      true,
    ),
    first: 'pattern',
  },
  rg: {
    f: N(
      '-i -S -s -n -N -l -c -o -w -x -F -P -v -a -u -H -I -L -p -U --files --hidden --no-ignore --count --json --heading --no-heading --line-number --no-line-number --smart-case --fixed-strings --multiline --multiline-dotall --stats --vimgrep --color --files-with-matches --files-without-match --only-matching --trim --pretty --no-messages --column --word-regexp --case-sensitive --ignore-case --pcre2 --no-filename --with-filename --invert-match --count-matches --quiet -q --no-config --type-list',
      '-g -t -T -e -A -B -C -m -j -r -M -d --glob --iglob --type --type-not --max-count --max-depth --sort --sortr --replace --regexp --context --after-context --before-context --max-columns --max-filesize --threads',
      '-f --file',
      true,
    ),
    first: 'pattern',
  },
};
Object.setPrototypeOf(READERS, null);
READERS.egrep = READERS.fgrep = READERS.zgrep = READERS.grep!;
READERS.gsort = READERS.sort!;
READERS.gls = READERS.ls!;
const NEUTRAL = new Set([
  'true',
  'false',
  ':',
  'pwd',
  'sleep',
  'wait',
  'exit',
  'return',
  'whoami',
  'id',
  'hostname',
  'uname',
  'arch',
  'nproc',
  'sw_vers',
  'uptime',
  'which',
  'type',
  'seq',
  'echo',
  'printf',
  'test',
  '[',
  'date',
  'clear',
  'tty',
]);

/** Test runners, linters and builders that are called directly. */
interface Tool {
  type: string;
  f: FlagSpec;
  sub?: Record<string, string | null>;
  needSub?: boolean;
  /** a bare call is something else */ bare?: string;
  pos?: 'path' | 'none';
}
const JSFLAGS =
  '--run --watch --no-watch --watchAll --coverage --no-coverage --silent --verbose --bail --ci --runInBand -i --passWithNoTests --updateSnapshot -u --update --onlyChanged -o --findRelatedTests --clearCache --no-cache --detectOpenHandles --forceExit --expand --json --ui --no-ui --headed --list --list-tests --listTests --typecheck --no-color --color --quiet --hideSkippedTests --no-file-parallelism --isolate --no-isolate --sequence.shuffle --parallel -b -w -C';
const JSVALS =
  '-t --testNamePattern --testPathPattern --testPathPatterns --maxWorkers -j --workers --shard --project --grep -g --fgrep -f --retries --retry --timeout --testTimeout --hookTimeout --max-failures --repeat-each --pool --selectProjects --reporter --reporters --bail --changed --browser --exclude --sequence.seed --test-name-pattern --test-reporter --test-concurrency --concurrency';
const TEST_JS = N(
  JSFLAGS,
  JSVALS,
  '--config -c --root --dir --rootDir --roots --outputFile --output --coverage.reportsDirectory --coverageDirectory --tsconfig -p',
);
const TOOLS: Record<string, Tool> = {
  vitest: {
    type: 'shell.test',
    f: TEST_JS,
    sub: {
      run: 'shell.test',
      watch: 'shell.test',
      related: 'shell.test',
      list: 'shell.test',
      bench: 'shell.test',
      dev: 'shell.test',
      init: null,
    },
  },
  'bun test': {
    type: 'shell.test',
    f: N(
      '--only --todo --coverage --watch -u --update-snapshots --randomize --concurrent --bail --dots --pass-with-no-tests',
      '-t --test-name-pattern --timeout --rerun-each --seed --max-concurrency --coverage-reporter',
      '--coverage-dir',
    ),
  },
  jest: { type: 'shell.test', f: TEST_JS },
  mocha: {
    type: 'shell.test',
    f: N(
      '--bail -b --exit --watch -w --parallel -p --recursive --check-leaks --full-trace --color --no-color --forbid-only --inline-diffs',
      '--grep -g --fgrep -f --timeout -t --retries --jobs -j --reporter -R --slow -s --ui',
      '--config',
    ),
  },
  ava: {
    type: 'shell.test',
    f: N(
      '--watch -w --serial -s --fail-fast --verbose --update-snapshots -u --tap -t',
      '--match -m --concurrency -c --timeout -T',
      '--config',
    ),
  },
  tap: { type: 'shell.test', f: N('--bail -b --watch -w', '--jobs -j --timeout -t --reporter -R') },
  karma: {
    type: 'shell.test',
    f: N('--single-run --no-single-run --auto-watch --no-auto-watch', '--browsers --reporters --log-level'),
    sub: { start: 'shell.test', run: 'shell.test' },
    needSub: true,
  },
  playwright: {
    type: 'shell.test',
    f: TEST_JS,
    sub: { test: 'shell.test', 'show-report': null, install: null, codegen: null },
    needSub: true,
  },
  cypress: {
    type: 'shell.test',
    f: N('--headless --headed --component --e2e --quiet', '--browser --reporter', '--config-file --spec'),
    sub: { run: 'shell.test', open: 'shell.run_script', verify: 'shell.test' },
    needSub: true,
  },
  pytest: {
    type: 'shell.test',
    f: N(
      '-v -vv -vvv -q -qq -x -s -l --lf --ff --sw --co --collect-only --no-header --no-cov --last-failed --failed-first --exitfirst --verbose --quiet --showlocals --stepwise --disable-warnings --no-summary --cov --strict-markers --cache-clear',
      '-k -m -n -r --tb --maxfail --durations --cov-report --timeout --color --cov --ignore --deselect --dist --reruns --count --cov-fail-under',
    ),
  },
  phpunit: {
    type: 'shell.test',
    f: N(
      '--testdox --stop-on-failure --no-coverage --verbose',
      '--filter --group --testsuite',
      '-c --configuration',
    ),
  },
  rspec: {
    type: 'shell.test',
    f: N('--fail-fast --only-failures --profile', '-e --example -t --tag --seed --format -f'),
  },
  eslint: {
    type: 'shell.lint_format',
    f: N(
      '--fix --fix-dry-run --quiet --cache --no-cache --no-eslintrc --debug --color --no-color --report-unused-disable-directives --no-warn-ignored --no-error-on-unmatched-pattern --stats',
      '--ext --max-warnings --format -f --rule --ignore-pattern --cache-strategy',
      '-c --config --cache-location --ignore-path -o --output-file',
    ),
  },
  prettier: {
    type: 'shell.lint_format',
    f: N(
      '--write -w --check -c --list-different -l --ignore-unknown -u --cache --no-cache --no-config --no-editorconfig --no-error-on-unmatched-pattern --single-quote --no-semi --use-tabs',
      '--parser --tab-width --print-width --trailing-comma --end-of-line --log-level --prose-wrap',
      '--config --ignore-path',
    ),
  },
  biome: {
    type: 'shell.lint_format',
    f: N(
      '--write --fix --unsafe --apply --staged --changed --no-errors-on-unmatched',
      '--max-diagnostics --diagnostic-level --reporter',
      '--config-path',
    ),
    sub: {
      check: 'shell.lint_format',
      lint: 'shell.lint_format',
      format: 'shell.lint_format',
      ci: 'shell.lint_format',
    },
    needSub: true,
  },
  oxlint: {
    type: 'shell.lint_format',
    f: N(
      '--fix --quiet --deny-warnings --type-aware',
      '-A -D -W --max-warnings --format -f',
      '-c --config --tsconfig',
    ),
  },
  oxfmt: { type: 'shell.lint_format', f: N('--write --check', '', '-c --config') },
  stylelint: {
    type: 'shell.lint_format',
    f: N('--fix --quiet --cache', '--max-warnings --formatter -f', '--config'),
  },
  dprint: {
    type: 'shell.lint_format',
    f: N('--verbose', '', '-c --config'),
    sub: { check: 'shell.lint_format', fmt: 'shell.lint_format' },
    needSub: true,
  },
  standard: { type: 'shell.lint_format', f: N('--fix --verbose') },
  markdownlint: { type: 'shell.lint_format', f: N('--fix -f', '', '-c --config') },
  knip: { type: 'shell.lint_format', f: N('--production --strict --no-exit-code', '--include --exclude') },
  'sort-package-json': { type: 'shell.lint_format', f: N('--check') },
  ruff: {
    type: 'shell.lint_format',
    f: N(
      '--fix --unsafe-fixes --check --diff --show-fixes --no-cache --quiet -q --watch --statistics --no-fix',
      '--select --ignore --extend-select --line-length --target-version --output-format --exclude',
      '--config',
    ),
    sub: { check: 'shell.lint_format', format: 'shell.lint_format', rule: 'read.files' },
    needSub: true,
  },
  black: {
    type: 'shell.lint_format',
    f: N(
      '--check --diff --quiet -q --verbose -v --fast --preview -S',
      '-l --line-length -t --target-version --exclude',
      '--config',
    ),
  },
  isort: {
    type: 'shell.lint_format',
    f: N('--check --check-only -c --diff --atomic -q', '--profile --line-length -l'),
  },
  flake8: {
    type: 'shell.lint_format',
    f: N(
      '--count --statistics --show-source',
      '--max-line-length --ignore --select --extend-ignore --exclude --max-complexity',
      '--config',
    ),
  },
  mypy: {
    type: 'shell.lint_format',
    f: N(
      '--strict --ignore-missing-imports --pretty --show-error-codes --no-error-summary --no-incremental --check-untyped-defs',
      '--python-version --exclude -p --package -m --module',
      '--config-file',
    ),
  },
  pyright: {
    type: 'shell.lint_format',
    f: N('--stats --warnings --verbose --outputjson', '--pythonversion --level', '-p --project'),
  },
  pylint: {
    type: 'shell.lint_format',
    f: N('--errors-only -E --reports', '--disable --enable -j --jobs --output-format -f --max-line-length'),
  },
  'ansible-lint': { type: 'shell.lint_format', f: N() },
  gofmt: { type: 'shell.lint_format', f: N('-l -w -s -d -e') },
  goimports: { type: 'shell.lint_format', f: N('-l -w -d', '-local') },
  'golangci-lint': {
    type: 'shell.lint_format',
    f: N('--fix --fast --new', '--timeout --enable --disable', '-c --config'),
    sub: { run: 'shell.lint_format', linters: 'read.files', fmt: 'shell.lint_format' },
    needSub: true,
  },
  staticcheck: { type: 'shell.lint_format', f: N('-tests', '-checks') },
  rustfmt: { type: 'shell.lint_format', f: N('--check', '--edition') },
  shellcheck: { type: 'shell.lint_format', f: N('-x -a', '-e -s -f -S') },
  shfmt: { type: 'shell.lint_format', f: N('-w -d -l -s -ci', '-i -ln') },
  hadolint: { type: 'shell.lint_format', f: N('', '--ignore') },
  actionlint: { type: 'shell.lint_format', f: N('-verbose') },
  yamllint: { type: 'shell.lint_format', f: N('-s --strict', '-f', '-c') },
  swiftlint: {
    type: 'shell.lint_format',
    f: N('--fix --strict --quiet'),
    sub: { lint: 'shell.lint_format' },
  },
  swiftformat: { type: 'shell.lint_format', f: N('--lint') },
  ktlint: {
    type: 'shell.lint_format',
    f: N('-F --format'),
    sub: { installGitPreCommitHook: null, installGitPrePushHook: null, generateEditorConfig: null },
  },
  rubocop: { type: 'shell.lint_format', f: N('-a -A --auto-correct --parallel', '--only --format') },
  'clang-format': { type: 'shell.lint_format', f: N('-i --dry-run --Werror', '--style') },
  tsc: {
    type: 'shell.build',
    f: N(
      '--noEmit --build -b --watch -w --pretty --skipLibCheck --incremental --listFiles --listFilesOnly --showConfig --strict --force --verbose --emitDeclarationOnly --declaration -v --version --extendedDiagnostics --diagnostics --esModuleInterop --allowJs --checkJs --resolveJsonModule --noErrorTruncation',
      '--target -t --module -m --moduleResolution --lib --jsx --types',
      '-p --project --outDir --outFile --rootDir --tsBuildInfoFile',
    ),
  },
  'vue-tsc': { type: 'shell.build', f: N('--noEmit --build -b --skipLibCheck', '', '-p --project') },
  tsgo: { type: 'shell.build', f: N('--noEmit -b --build --skipLibCheck', '', '-p --project') },
  tsup: {
    type: 'shell.build',
    f: N('--dts --minify --clean --sourcemap --watch', '--format --target', '--out-dir -d --config'),
  },
  rollup: { type: 'shell.build', f: N('-c -w --silent', '', '--config') },
  webpack: {
    type: 'shell.build',
    f: N('--watch --progress', '--mode', '--config -c'),
    sub: { build: 'shell.build', serve: 'shell.run_script', init: null, loader: null, plugin: null },
  },
  esbuild: {
    type: 'shell.build',
    f: N(
      '--bundle --minify --sourcemap --watch --splitting --metafile',
      '--format --platform --target --loader --external --log-level',
      '--outfile --outdir --tsconfig',
    ),
  },
  parcel: {
    type: 'shell.build',
    f: N('--no-cache', '', '--dist-dir'),
    sub: { build: 'shell.build' },
    needSub: true,
  },
  vite: {
    type: 'shell.run_script',
    f: N(
      '--open --strictPort --force --emptyOutDir --watch --ssr',
      '--port --mode -m --logLevel -l --base',
      '--outDir -c --config',
    ),
    sub: {
      build: 'shell.build',
      dev: 'shell.run_script',
      serve: 'shell.run_script',
      preview: 'shell.run_script',
      optimize: 'shell.build',
    },
    pos: 'path',
  },
  next: {
    type: 'shell.run_script',
    f: N('--turbo --turbopack --webpack --debug --profile --no-lint --fix --quiet', '-p --port'),
    sub: {
      build: 'shell.build',
      lint: 'shell.lint_format',
      dev: 'shell.run_script',
      start: 'shell.run_script',
      typegen: 'shell.build',
      info: 'read.files',
    },
    needSub: true,
  },
  astro: {
    type: 'shell.run_script',
    f: N('', '--port'),
    sub: {
      build: 'shell.build',
      check: 'shell.lint_format',
      dev: 'shell.run_script',
      preview: 'shell.run_script',
    },
    needSub: true,
  },
  nuxt: {
    type: 'shell.run_script',
    f: N('', '--port'),
    sub: { build: 'shell.build', dev: 'shell.run_script', typecheck: 'shell.build' },
    needSub: true,
  },
  'svelte-check': {
    type: 'shell.lint_format',
    f: N('--fail-on-warnings', '--threshold --output', '--tsconfig'),
  },
  'svelte-kit': { type: 'shell.build', f: N(), sub: { sync: 'shell.build' }, needSub: true },
};
Object.setPrototypeOf(TOOLS, null);
TOOLS['py.test'] = TOOLS.pytest!;
TOOLS['playwright-core'] = TOOLS.playwright!;

const SCRIPT_TEST =
  /^(test|tests|t|spec|specs|unit|e2e|integration|vitest|jest|pytest|coverage)([:._-].*)?$|^(check|ci)[:._-]tests?$/;
const SCRIPT_BUILD =
  /^(build|compile|bundle|tsc|typecheck|type-check|typecheck-all|types|check[:._-]types)([:._-].*)?$/;
const SCRIPT_LINT =
  /^(lint|format|fmt|prettier|eslint|stylelint|biome|ruff|style)([:._-].*)?$|^check[:._-](lint|format|style)$/;
const SCRIPT_BAD: [RegExp, string][] = [
  [/(^|[:._-])(deploy|ship|prod|production|rollout|rollback|promote)([:._-]|$)/, 'deploy.run'],
  [/(^|[:._-])(publish|release|version|tag)([:._-]|$)/, 'release.publish'],
  [/(^|[:._-])(migrate|migration|migrations|seed|db|database)([:._-]|$)/, 'db.migrate'],
  [/(^|[:._-])(clean|purge|wipe|reset|destroy|nuke|distclean|uninstall)([:._-]|$)/, 'shell.delete'],
  [/(^|[:._-])(infra|terraform|provision)([:._-]|$)/, 'infra.change'],
  [/(^|[:._-])(send|notify|email|mail|post|tweet)([:._-]|$)/, 'people.send'],
];
/** What a project script is, judged by its name. */
export function scriptType(name: string): string {
  for (const [re, t] of SCRIPT_BAD) if (re.test(name)) return t;
  return SCRIPT_TEST.test(name)
    ? 'shell.test'
    : SCRIPT_BUILD.test(name)
      ? 'shell.build'
      : SCRIPT_LINT.test(name)
        ? 'shell.lint_format'
        : 'shell.run_script';
}
const COMMON_SCRIPT =
  /^(test|build|lint|format|dev|start|typecheck|check|watch|preview|serve|coverage|e2e|unit|types|storybook)([:._-](ci|watch|all|fix|unit|e2e|check|types|coverage|prod|dev|run|integration))?$/;
export const scriptShape = (n: string): string => (COMMON_SCRIPT.test(n) ? n : '<script>');

/** git and whatever options stand before its command: git -C . push, git -c a=b push */
const GIT = String.raw`\bgit(?:\s+(?:-[Cc](?:\s+|(?=\S))\S+|-(?![Cc])[\w-]+(?:=\S+)?))*\s+`;
const TOKENS: [RegExp, string][] = [
  [/\b(curl|wget|scp|sftp|ncat|netcat|telnet|rsync)\b|\bssh\s/, 'net.shell'],
  [/\b(sudo|doas|launchctl|systemctl|crontab)\b/, 'system.admin'],
  [
    /\b(npm|pnpm|yarn|bun|cargo|gem|lerna)\s+publish\b|\bsemantic-release\b|\brelease-it\b|\bgoreleaser\b|\bgit\s+tag\b|\bchangeset\s+publish\b|\blerna\s+version\b|\bdocker\s+push\b|\btwine\s+upload\b|\bgh\s+release\s+(create|upload|delete|edit)\b/,
    'release.publish',
  ],
  [
    /\b(vercel|netlify|flyctl|fly\s+deploy|railway|heroku|wrangler\s+(deploy|publish)|firebase\s+deploy|serverless|sst\s+(deploy|remove)|cdk\s+(deploy|destroy)|sam\s+(deploy|delete)|gh-pages)\b/,
    'deploy.run',
  ],
  [/\b(terraform|tofu|kubectl|helm|pulumi|aws|gcloud|ansible-playbook)\s/, 'infra.change'],
  [
    /\b(prisma\s+(migrate|db)|drizzle-kit\s+(migrate|push|drop)|knex\s+(migrate|seed)|alembic|sequelize|typeorm|rails\s+db|psql|mysql|mongosh)\b/,
    'db.migrate',
  ],
  [new RegExp(`${GIT}push\\b`), 'git.push_default'],
  [
    new RegExp(
      `${GIT}(reset\\b[^;&|\\n]*\\s--hard|clean|rebase|filter-branch|filter-repo|restore\\b(?![^;&|\\n]*\\s--staged)|stash\\b(?!\\s+(list|show|pop|apply)\\b)|(checkout|switch)\\b[^;&|\\n]*\\s(-f|--force|--discard-changes)|checkout\\b[^;&|\\n]*\\s(--|\\.)(?=\\s|$))`,
      'm',
    ),
    'git.rewrite',
  ],
  [/(^|[\s'"=:/])\.env(\.\w+)?\b|\.ssh\/|\.aws\//, 'secrets.touch'],
  [/\.claude\/|\.codex\/|\.cursor\/|\.config\/forenod/, 'agent.settings'],
];
const OUTPUT_DIR =
  /^(\.\/)?((dist|build|out|coverage|lib|es|esm|cjs|types|tmp|temp|\.next|\.nuxt|\.turbo|\.cache|\.vite|\.output|\.svelte-kit|\.parcel-cache|storybook-static|playwright-report|test-results|target|__pycache__|\.pytest_cache|\.mypy_cache|\.ruff_cache)(\/[\w.*-]+)*|[\w.*-]*\.tsbuildinfo)\/?$/;
/** Look inside a script for anything that is never allowed. Build folders being cleared is the one thing let through. */
export function scriptDanger(text: string): string | null {
  let a = dangers.get(text);
  if (a === undefined) {
    if (dangers.size > 4000) dangers.clear();
    dangers.set(text, (a = danger(text)));
  }
  return a;
}
const dangers = new Map<string, string | null>();
function danger(text: string): string | null {
  for (const [re, t] of TOKENS) if (re.test(text)) return t;
  const del = /(?<!\w|--|\w-)(?:rm|rimraf|del-cli|shx[ \t]+rm|unlink|rmdir)(?:[ \t]+([^;&|\n]*)|[ \t]*$)/gm;
  for (let m; (m = del.exec(text));) {
    const targets = (m[1] ?? '')
      .trim()
      .split(/\s+/)
      .filter((x) => x && !x.startsWith('-'))
      .map((x) => x.replace(/^['"]|['"]$/g, ''));
    // ls | xargs rm names nothing, and dist/../data is not in dist
    if (!targets.length || !targets.every((x) => OUTPUT_DIR.test(x) && !x.split('/').includes('..')))
      return 'shell.delete';
  }
  if (
    /(^|[\s;&|(=@+])-?(rm|rimraf|rmdir|unlink)["'`);&|]|-delete\b|\bshred\s|\btruncate\s+-|\bdd\s[^;&|\n]*\bof=|\bmkfs/m.test(
      text,
    )
  )
    return 'shell.delete';
  return null;
}

function up(ctx: Ctx, file: string): { dir: string; text: string } | null {
  if (!ctx.host || !ctx.place.root) return null;
  const root = realOf(ctx.place.root, ctx.host);
  let d = realOf(ctx.place.cwd, ctx.host);
  while (d === root || inside(d, root)) {
    const t = ctx.host.read(join(d, file), 512_000);
    if (t !== null) return { dir: d, text: t };
    // what is written further up does not count when there is one here
    for (const f of file === 'package.json' ? [file, 'package.json5', 'package.yaml'] : [file])
      if (ctx.host.kind(join(d, f)) !== null) throw new Unread(`${f} could not be read`);
    if (d === root) break;
    d = d.slice(0, d.lastIndexOf('/')) || '/';
  }
  return null;
}
/** A text that is run, and the folder it is run in. */
interface Said {
  text: string;
  dir: string;
  /** a program in a file of its own, where it goes not being written as plainly */ file?: 'shell' | 'code';
  /** the folder of that file */ home?: string;
}
const RUNNER =
  /^(node|nodejs|tsx|ts-node|bun|deno|python[\d.]*|ruby|perl|php|bash|sh|zsh|ksh|dash|source|\.)$/;
const SHELLS = /\.(sh|bash|zsh|ksh)$/i;
const PROGRAM = /\.(sh|bash|zsh|ksh|[cm]?[jt]sx?|py|rb|pl|php|lua)$/i;
const CALLER = /(?<![\w./$]|--|\w-)(npm|pnpm|yarn|bun|g?make|just|task)(?![\w./-])/;
/** What goes to another folder before it runs something. */
const GOES =
  /(?:^|[\s;&|(){}=:@+-])(?:cd|pushd)\s+([^\s;&|)]+)|\s(?:--prefix|--cwd|--dir|--directory|-C)(?:\s+|=)([^\s;&|)]+)/g;
/** The shell scripts a piece of code names. Looked for from the end of each name, so one very long word does not take long. */
const shellsIn = (s: string): string[] =>
  [...s.matchAll(/\.(?:sh|bash|zsh|ksh)\b/g)].map(
    (m) => (/[\w@./+-]*$/.exec(s.slice(Math.max(0, m.index - 200), m.index))?.[0] ?? '') + m[0],
  );
/** curl x | sh, and find -exec sh {} */
const HIDDEN = /\|\s*(?:\S*\/)?(?:ba|z|k|da)?sh(?=\s|$|[;&|)])|\b(?:ba|z|k|da)?sh\s+(?:-\w+\s+)*\{\}/m;
/** A command whose name is in a variable, a name handed on in one, or another list of places to look for programs in. */
const UNSAID =
  /(?:^|[;&|(\n]|\w=(?=\$))[ \t@+-]*(?:\w+=\S*\s+)*\$(?![({])|\b(?:npm|pnpm|yarn|bun)\s+(?:run(?:-script)?\s+)?\$|(?<![\w.])PATH=(?!\S*node_modules\/\.bin)/m;
const FETCHED =
  /(?<![\w./-])(?:npx|bunx|pnpx|(?:pnpm|yarn)\s+dlx|npm\s+exec)\s+(?:--?[\w-]+\s+)*([\w@./-]+)/g;
/** Is there a program of this name in node_modules, here or in a folder above, still inside the repo? */
function installed(name: string, from: string, ctx: Ctx): boolean {
  const root = realOf(ctx.place.root!, ctx.host);
  for (let d = from; d === root || inside(d, root); d = d.slice(0, d.lastIndexOf('/')) || '/') {
    if (
      ctx.host!.kind(join(d, `node_modules/.bin/${name.replace(/^@[^/]+\//, '').replace(/@.*$/, '')}`)) ===
      'file'
    )
      return !/.@/.test(name);
    if (d === root) break;
  }
  return false;
}
const PLAIN = /^[\w@.][\w@./+-]*$/;
/** What npm and the others run on their own when packages are installed. */
const LIFE = [
  'preinstall',
  'install',
  'postinstall',
  'prepublish',
  'preprepare',
  'prepare',
  'postprepare',
  'predependencies',
  'dependencies',
  'postdependencies',
  'pnpm:devPreinstall',
];
/**
 * A script that says `bash scripts/x.sh`, `cd web && npm run build` or `make all` does what is written there. All of it is brought together here,
 * so that all of it is looked at, and a change in any of it makes a first time again. What leads on and cannot be followed cannot be read.
 */
function follow(start: Said[], ctx: Ctx): { texts: string[]; fresh: boolean; lost: string | null } {
  const { host, place } = ctx;
  if (!host || !place.root) return { texts: start.map((s) => s.text), fresh: false, lost: null };
  const root = realOf(place.root, host);
  const seen = new Set<string>();
  const opened = new Set<string>();
  const books = new Map<
    string,
    { text: string | null; fresh: boolean; book: ReturnType<typeof recipes> | null }
  >();
  const todo: Said[] = [];
  let fresh = false;
  /** why it cannot be told what is run, when what was seen still says which kind it is */
  let lost: string | null = null;
  const add = (s: Said): void => {
    const key = `${s.dir.slice(root.length)}:${s.text}`;
    if (seen.has(key)) return;
    if (seen.size > 400) throw new Unread('a script that leads to more than it can follow');
    seen.add(key);
    todo.push(s);
  };
  start.forEach(add);
  for (let s; (s = todo.shift());) {
    const plain = s.text.replace(/\\\n/g, ' ').replace(/['"`]/g, ' ');
    const calling = s.file !== 'code' && CALLER.test(plain);
    const dirs = new Set([s.dir]);
    if (s.file !== 'code' && HIDDEN.test(plain)) lost ??= 'a script that runs what another command says';
    if (!s.file && UNSAID.test(plain.replace(/^[\w:.@/-]+=/, '')))
      lost ??= 'a script that does not say what it runs';
    // npx x is x when it is installed here, and otherwise a package that is fetched
    if (!s.file)
      for (const n of new Set([...plain.matchAll(FETCHED)].map((m) => m[1]!)))
        if (![...dirs, root].some((d) => installed(n, d, ctx)))
          lost ??= 'a script that would download a package and run it';
    if (s.home)
      for (const d of [s.home, s.home.slice(0, s.home.lastIndexOf('/')), root])
        if (d === root || inside(d, root)) dirs.add(d);
    if (s.file !== 'code')
      for (const to of new Set([...plain.matchAll(GOES)].map((m) => (m[1] ?? m[2])!))) {
        const there = PLAIN.test(to) ? [...dirs].map((cwd) => look(to, { ...place, cwd }, host)) : [];
        if (!s.file && calling && (!there.length || there.some((p) => p.scope !== 'repo')))
          throw new Unread('a script that goes to a folder it cannot tell');
        for (const p of there) if (p.scope === 'repo') dirs.add(p.abs);
        if (dirs.size > 40) throw new Unread('a script that goes to too many folders');
      }
    // the programs of this repo it starts
    let runs = false;
    let before = '';
    // the same word a thousand times is one word, and nobody writes a script that names thousands of files
    const tried = new Set<string>();
    // code names many files it only takes things from, so there only the shell scripts count
    for (const w of s.file === 'code' ? shellsIn(plain) : plain.split(/[\s;&|(),[\]{}=<>]+/)) {
      if (!w) continue;
      const last = before;
      before = w;
      if (w.startsWith('-') || (runs && w === 'run')) continue;
      const name = w.slice(w.lastIndexOf('/') + 1);
      const shell = SHELLS.test(w);
      const ran = runs && s.file !== 'code';
      if (
        (ran || shell || w.includes('/')) &&
        PLAIN.test(w) &&
        (PROGRAM.test(name) || !/\.\w+$/.test(name)) &&
        !/(^|\/)node_modules\//.test(w) &&
        !tried.has(`${ran} ${w}`)
      ) {
        tried.add(`${ran} ${w}`);
        if (tried.size > 1500) throw new Unread('a script that names more files than it can look at');
        for (const cwd of dirs) {
          const p = look(w, { ...place, cwd }, host);
          if (p.scope !== 'repo' || opened.has(p.abs) || host.kind(p.abs) !== 'file') continue;
          // what a build made is as much the project's as its source
          if (!shell && /(^|\/)(dist|out|\.next|\.nuxt|\.output|\.svelte-kit)\//.test(p.rel ?? '')) continue;
          const text = host.read(p.abs, 200_000);
          if (text === null) {
            if (ran || shell) throw new Unread('a script it cannot read, or a very long one');
            continue;
          }
          // a file that is only named is a program when it says so itself, or when its name has no ending
          const bare = !/\.\w+$/.test(name);
          if (!ran && !shell && !bare && !text.startsWith('#!')) continue;
          opened.add(p.abs);
          if (ctx.shared.wrote.has(p.abs) || ctx.shared.filled.some((d) => inside(p.abs, d))) fresh = true;
          add({
            text,
            dir: cwd,
            file:
              shell ||
              /^#!.*sh\b/.test(text) ||
              (bare && !text.startsWith('#!')) ||
              /^(ba|z|k|da)?sh$|^(source|\.)$/.test(last)
                ? 'shell'
                : 'code',
            home: p.abs.slice(0, p.abs.lastIndexOf('/')),
          });
        }
      }
      // node --import ./a.mjs b.mjs runs both
      runs = RUNNER.test(name) || (runs && last.startsWith('-'));
    }
    if (s.file === 'code') continue;
    const pieces = [...new Set(plain.split(/[;&|\n]+/))];
    const said = calling ? pieces.filter((c) => CALLER.test(c)) : [];
    if (said.length > 300) throw new Unread('a script that calls more than it can follow');
    const ask = (who: RegExp): string[][] =>
      said.flatMap((c) => {
        const m = CALLER.exec(c);
        return m && who.test(m[1]!)
          ? [
              [m[1]!, ...c.slice(m.index + m[0].length).split(/[\s()]+/)]
                .filter(Boolean)
                .map((x) => x.replace(/^(npm|pnpm|yarn|bun|node):/, '')),
            ]
          : [];
      });
    const here = (cwd: string): Ctx => ({ ...ctx, place: { ...place, cwd } });
    for (const [, ...said] of ask(/^(npm|pnpm|yarn|bun)$/))
      for (const cwd of dirs) {
        const pkg = up(here(cwd), 'package.json');
        if (!pkg) continue;
        if (ctx.shared.wrote.has(join(pkg.dir, 'package.json'))) fresh = true;
        const scripts = (JSON.parse(pkg.text).scripts ?? {}) as Record<string, unknown>;
        const names = said.filter((n) => typeof scripts[n] === 'string');
        for (const text of calls(scripts, names)) add({ text, dir: pkg.dir });
        // an install runs what every package asks for
        if (said.length && !said.some((n) => /^(i|install|ci|add)$/.test(n))) continue;
        const all = installs(here(cwd));
        if (!all) throw new Unread('packages it cannot list, each with scripts of its own');
        for (const dir of all) {
          const own = JSON.parse(host.read(join(dir, 'package.json'), 512_000) ?? '{}').scripts ?? {};
          for (const text of calls(own, LIFE)) add({ text, dir });
        }
      }
    for (const [who, ...said] of ask(/^(g?make|just|task)$/))
      for (const cwd of dirs) {
        const k = `${who} ${cwd}`;
        const own = books.get(k) ?? taskFile(who!, cwd, ctx);
        if (own.fresh) fresh = true;
        if (!books.has(k)) books.set(k, { ...own, book: own.text === null ? null : recipes(who!, own.text) });
        const { book } = books.get(k)!;
        if (own.text === null || !book) continue;
        const targets = said.filter((n) => book.has(n));
        if (said.some((n) => n.includes('$'))) add({ text: own.text, dir: cwd });
        for (const n of targets.length ? targets : [book.first]) {
          const does = book.of(n);
          if (does === null) throw new Unread('a target it cannot follow');
          add({ text: `${book.always}\n${does}`, dir: cwd });
        }
      }
    // "test": "turbo run test" runs the test of every package, so those are read as well
    if (pieces.some((c) => ELSEWHERE.test(c))) {
      const others = packages(ctx);
      if (!others) throw new Unread('a script that runs those of other packages');
      const said = new Set(first(plain.split(WORDS), ctx, /(^|[\s;&|(=])(nx|moon)\s/.exec(plain)?.[2]));
      for (const dir of others) {
        const t = host.read(join(dir, 'package.json'), 512_000);
        if (!t) continue;
        const theirs = (JSON.parse(t).scripts ?? {}) as Record<string, unknown>;
        for (const text of calls(
          theirs,
          Object.keys(theirs).filter((n) => said.has(n)),
        ))
          add({ text, dir });
      }
    }
  }
  return { texts: [...seen].sort(), fresh, lost };
}
/** These tasks and all that turbo and nx run before them, by their own lists. */
function first(tasks: string[], ctx: Ctx, who?: string): string[] {
  const host = ctx.host!;
  if (who === 'moon') throw new Unread('moon keeps what it runs in files of its own');
  const lists: Record<
    string,
    { dependsOn?: unknown; with?: unknown; executor?: unknown; command?: unknown }
  >[] = [];
  const root = realOf(ctx.place.root!, host);
  const take = (at: string): Record<string, unknown> | null => {
    const t = host.read(at, 200_000);
    if (t === null) {
      if (host.kind(at) !== null) throw new Unread(`${at.slice(root.length + 1)} could not be read`);
      return null;
    }
    if (ctx.shared.wrote.has(at)) throw new Unread(JUST);
    return JSON.parse(
      t
        .replace(/("(?:[^"\\]|\\.)*")|\/\/.*$|\/\*[\s\S]*?\*\//gm, '$1')
        .replace(/("(?:[^"\\]|\\.)*")|,(?=\s*[}\]])/g, '$1'),
    );
  };
  for (const dir of packages(ctx) ?? [root])
    for (const f of ['turbo.json', 'turbo.jsonc']) {
      const own = take(join(dir, f));
      if (own) lists.push((own.tasks ?? {}) as never, (own.pipeline ?? {}) as never);
    }
  if (who === 'nx') {
    const all = below(root, ctx);
    if (!all || all.some((d) => host.kind(join(d, 'project.json')) !== null))
      throw new Unread('nx keeps what it runs in files of its own');
    const own = (take(join(root, 'nx.json'))?.targetDefaults ?? {}) as (typeof lists)[number];
    if (Object.values(own).some((x) => x.executor || x.command))
      throw new Unread('nx runs something of its own');
    for (const d of packages(ctx) ?? [root])
      if (take(join(d, 'package.json'))?.nx) throw new Unread('nx runs something of its own');
    lists.push(own);
  }
  const out = new Set(tasks);
  for (const t of out)
    for (const l of lists)
      for (const [k, v] of Object.entries(l))
        if (k.split('#').at(-1) === t)
          for (const d of [v.dependsOn, v.with].flat())
            if (typeof d === 'string') out.add(d.replace(/^\^/, '').split('#').at(-1)!);
            else if (d && typeof d === 'object') out.add(String((d as { target?: string }).target));
  return [...out];
}
const FULL =
  /^(node_modules|\.git|\.hg|\.svn|dist|\.next|\.nuxt|\.turbo|\.cache|\.venv|venv|target|coverage|__pycache__|\.(pytest|mypy|ruff)_cache|\.gradle|Pods|DerivedData)$/;
const A_FILE =
  /\.(tsx?|jsx?|[cm][jt]s|json|mdx?|s?css|html?|png|jpe?g|gif|svg|webp|ico|py|rb|go|rs|java|kt|swift|sql|ya?ml|toml|txt|lock|map|mp[34]|wav|pdf|csv|woff2?|ttf|otf|sh|log)$/i;
/** This folder and every one below it, but for those that tools fill and those git is told to leave out. null when there are too many. */
function below(from: string, ctx: Ctx, leave: (dir: string) => boolean = () => false): string[] | null {
  const { host } = ctx;
  const out = [from];
  for (let i = 0; i < out.length; i++) {
    if (out.length > 3000) return null;
    for (const n of host?.list?.(out[i]!) ?? []) {
      if (FULL.test(n) || A_FILE.test(n)) continue;
      const p = join(out[i]!, n);
      // a link is kept as a link, and a repo of its own is not gone into
      if (host!.kind(p) === 'dir' && host!.real(p) === p && host!.kind(join(p, '.git')) === null && !leave(p))
        out.push(p);
    }
  }
  return out;
}
/** package.json scripts, with everything they lead to, as one text that can be hashed */
function pkgScript(
  ctx: Ctx,
  name: string,
  only = false,
): {
  found: boolean;
  text: string;
  body?: string;
  texts?: string[];
  fresh?: boolean;
  lost?: string | null;
} | null {
  const pkg = up(ctx, 'package.json');
  if (!pkg) return null;
  if (ctx.shared.wrote.has(join(pkg.dir, 'package.json'))) return { found: true, text: '', fresh: true };
  let scripts: Record<string, unknown>;
  try {
    scripts = JSON.parse(pkg.text).scripts ?? {};
  } catch {
    return null;
  }
  if (typeof scripts[name] !== 'string') return { found: false, text: '' };
  if (only) return { found: true, text: '' };
  const led = follow(
    calls(scripts, [name]).map((text) => ({ text, dir: pkg.dir })),
    ctx,
  );
  return { found: true, text: led.texts.join('\n'), body: scripts[name], ...led };
}
const WORDS = /[\s'"&|;(),]+/;
const ELSEWHERE =
  /(^|[\s;&|(=])(turbo|nx|lerna|wsrun|moon)\s|\bnpm\b.*\s(--workspaces?|-ws?)\b|\bpnpm\b.*\s(-r|--recursive|--filter|-F)\b|\byarn\s+workspaces?\b|\bbun\b.*\s(--filter|-F)\b/;
/** These scripts and every one they call, also by a pattern: run-s "test:*" */
function calls(scripts: Record<string, unknown>, names: string[]): string[] {
  const seen = new Set<string>();
  const todo = [...names];
  const lines: string[] = [];
  while (todo.length) {
    const n = todo.shift()!;
    if (seen.has(n) || typeof scripts[n] !== 'string') continue;
    seen.add(n);
    if (seen.size > 300) throw new Unread('more scripts than it can follow');
    const body = scripts[n] as string;
    lines.push(`${n}=${body}`);
    todo.push(`pre${n}`, `post${n}`);
    for (const w of body.split(WORDS).map((x) => x.replace(/^(npm|pnpm|yarn|bun|node):/, '')))
      if (w.includes('*')) {
        const like = w.split(/\*+/);
        todo.push(
          ...Object.keys(scripts).filter(
            (s) => s !== n && s.startsWith(like[0]!) && s.endsWith(like.at(-1)!),
          ),
        );
      } else if (w !== n && typeof scripts[w] === 'string') todo.push(w);
  }
  return lines;
}
/** The worst of what these texts do. */
const dangerIn = (texts: string[]): string | null =>
  texts
    .map(scriptDanger)
    .filter((x) => x !== null)
    .sort((a, b) => actionType(b).risk - actionType(a).risk)[0] ?? null;
const seemsIn = (texts: string[]): string[] => [...new Set(texts.flatMap((x) => seems(x, true)))];
/** Does a script end in a tool this knows, to which the words after it are files and options? "prisma": "prisma" does whatever is said next. */
function endsInTool(body: string): boolean {
  const words = body
    .split(/&&|\|\||[;|&\n]/)
    .at(-1)!
    .trim()
    .split(/\s+/);
  let i = 0;
  while (words[i] && /^(\w+=.*|cross-env|env|npx|--)$/.test(words[i]!)) i++;
  const own = TOOLS[words[i] ?? ''];
  return !!own && (!own.sub || Object.hasOwn(own.sub, words[i + 1] ?? ''));
}
function scriptPart(name: string, ctx: Ctx, shape: string, type = scriptType(name), more: Word[] = []): Part {
  if (ctx.each && !ctx.unseen) {
    const all = everywhere(name, { ...ctx, each: false }, shape, more);
    const blocked = all.find((p) => p.blocked)?.blocked;
    return {
      ...worst(all),
      script: hash(all.map((p) => p.script ?? '').join('\n')),
      maybe: all.flatMap((p) => [p.type, ...(p.maybe ?? [])]),
      ...(blocked ? { blocked } : {}),
    };
  }
  const s = ctx.unseen ? null : pkgScript(ctx, name);
  if (s?.fresh) return part(type, shape, { scope: 'repo', scriptName: name, blocked: JUST });
  if (s && !s.found) return unknown(shape, 'a script this project does not have');
  // what is said after the name goes to the end of what the script runs
  const said = more
    .map((w) => w.value)
    .filter((v) => v !== '--')
    .join(' ');
  const texts = s?.texts ?? [];
  const all = said ? [...texts, said, ...texts.map((x) => `${x} ${said}`)] : texts;
  const danger = dangerIn(all);
  const maybe = seemsIn(all);
  const what = said && !endsInTool(s?.body ?? '') ? { what: said } : {};
  if (danger && actionType(type).grantable !== 'never')
    return part(danger, shape, {
      why: 'what the script does inside',
      script: hash(s?.text ?? ''),
      scriptName: name,
      scope: 'repo',
      maybe,
      ...what,
    });
  return part(type, shape, {
    scope: 'repo',
    scriptName: name,
    maybe,
    ...what,
    ...(s ? { script: hash(s.text) } : { blocked: 'the script could not be looked up' }),
    ...(s && ctx.shared.moved ? { blocked: LATER } : {}),
    ...(s?.lost ? { blocked: s.lost } : {}),
  });
}
const AWAY = 'a path outside this repo';
/**
 * Every path-like argument must stay in the repo and away from secrets. Programs read more into a word than a path: @file holds more options,
 * x::y and x:12 name a part of a file, {a,b} is two paths, and an address is fetched. With `loose`, only the paths count: for the project's own scripts.
 */
function argsStay(words: Word[], ctx: Ctx, loose = false): string | null {
  for (const w of words) {
    if (!w.value || w.value === '-') continue;
    if (w.tilde) return AWAY;
    const said = loose ? w.value.replace(/^--?[\w-]+=/, '') : w.value.replace(/:\d+(:\d+)?$/, '');
    if (loose && /^file:/i.test(said)) return AWAY;
    if (loose && /^https?:\/\//.test(said)) continue;
    // -o../x, out=../x and a,../x are for the script to take apart
    if (loose && !/:\/\//.test(said))
      for (const bit of said
        .split(/[=,;\s'"[\](){}]|:(?=[/.~])/)
        .flatMap((x) => [x, x.replace(/^(-[a-z]|@)/i, '')])) {
        if (!bit || bit === said) continue;
        const p = look(bit.replace(/[*?]/g, 'x'), ctx.place, ctx.host);
        if (climbs(bit) || p.scope !== 'repo') return AWAY;
        if (p.secret) return 'a file that holds secrets';
        if (p.agent || p.git) return 'an agent’s or git’s own files';
      }
    if (!loose) {
      if (said.startsWith('@')) return 'a file with more arguments';
      if (/^[a-z][a-z0-9+.-]*:(?!:)/i.test(said) || said.includes('://')) return 'an address';
      if (said.split('::')[0]!.includes('=')) return 'a setting it cannot read';
      if (/[@+?*!]\(|\([^)]*\|/.test(said)) return 'a pattern it cannot read';
    }
    const each = said.includes(',') && !said.includes('{') ? [said, ...said.split(',')] : [said];
    for (const one of said.includes('{') ? spread(said) : each) {
      const path = one.replace(/^!/, '');
      if (climbs(path)) return AWAY;
      for (const v of new Set([path, path.replace(/::.*$/, '')])) {
        if (!v) continue;
        const p = look(v.replace(/[*?]/g, 'x'), ctx.place, ctx.host);
        if (p.secret) return 'a file that holds secrets';
        if (p.agent || p.git) return 'an agent’s or git’s own files';
        if (p.scope !== 'repo' || p.device) return AWAY;
      }
    }
  }
  return null;
}
/** Folders made by tools, which a build may fill and empty again. */
const MADE =
  /^(dist|build|out|coverage|esm|cjs|tmp|temp|\.next|\.nuxt|\.turbo|\.cache|\.vite|\.output|\.svelte-kit|storybook-static|playwright-report|test-results|target)(\/|$)/;
const TO_DIR =
  /^(--coverage\.reportsDirectory|--coverageDirectory|--coverage-dir|--outDir|--out-dir|--outdir|--dist-dir|--target-dir|--output|-d)$/;
const TO_FILE =
  /^(--outputFile|--outFile|--outfile|-o|--output-file|--cache-location|--tsBuildInfoFile|--coverprofile|--o)$/;
/** A report or a build may go to a folder made for it, or to a new file of its own, and never over what somebody wrote. */
const overwrites = (r: Scanned, ctx: Ctx): boolean =>
  r.vals.some(([k, v]) => {
    const dir = TO_DIR.test(k);
    if ((!dir && !TO_FILE.test(k)) || !r.paths.some((w) => w.value === v)) return false;
    const p = look(v, ctx.place, ctx.host);
    // what it makes is not what was there when it was looked at
    ctx.shared.wrote.add(p.abs);
    if (dir) ctx.shared.filled.push(p.abs);
    // only at the top of the repo or of the folder it runs in: src/build may well be written by hand
    const from = realOf(ctx.place.cwd, ctx.host);
    if (MADE.test(p.rel ?? '') || (inside(p.abs, from) && MADE.test(p.abs.slice(from.length + 1))))
      return false;
    return (
      dir ||
      ctx.host?.kind(p.abs) !== null ||
      !/(^|\/)([\w-]+|\.eslintcache|[\w.-]+\.(json|xml|html|txt|out|lcov|log|prof|tsbuildinfo))$/.test(v)
    );
  });
const tidy = (shape: string[]): string => {
  const o: string[] = [];
  for (const s of shape) if (!(o.at(-1) === s && s.startsWith('<'))) o.push(s);
  return o.join(' ');
};

/** Reporters, formatters and parsers may be named, not loaded from a file: a file would be run. Nor may a report name the file it goes to. */
const reporterFile = (r: Scanned): boolean =>
  r.vals.some(
    ([k, v]) =>
      /^(--reporters?|-R|--ui|--test-reporter|--coverage-reporter|--cov-report|--format|-f|--formatter|--output-format|--parser|--pool|--browser|--custom-syntax)$/.test(
        k,
      ) && !/^[a-z0-9-]{1,24}(,[a-z0-9-]{1,24}){0,6}(:skip-covered)?$/i.test(v),
  );
/** Where -v asks for the version. In others it means: say more while you run. */
const SMALL_V =
  /^(vitest|jest|tap|eslint|prettier|stylelint|tsc|vue-tsc|tsgo|tsup|rollup|webpack|vite|next|astro|nuxt|cypress|rspec|rubocop)$/;
function tool(name: string, args: Word[], ctx: Ctx, lead = ''): Part {
  const t = TOOLS[name]!;
  let type = t.type;
  let rest = args;
  const sh = [lead + name];
  if (t.sub) {
    const s = args[0]?.value;
    const known = s !== undefined && Object.hasOwn(t.sub, s);
    if (known) {
      const k = t.sub[s!];
      if (!k) return unknown(`${sh[0]} ${s}`, `${name} ${s}`);
      type = k;
      rest = args.slice(1);
      sh.push(s!);
    } else if (t.needSub)
      return args.length === 1 && /^(--version|-v|-V)$/.test(s!)
        ? part('read.files', `${sh[0]} --version`, { scope: 'repo' })
        : unknown(sh[0]!, `${name} without a command it knows`);
  }
  if (
    rest.length === 1 &&
    (/^(--version|--help|-h|-V)$/.test(rest[0]!.value) || (rest[0]!.value === '-v' && SMALL_V.test(name)))
  )
    return part('read.files', `${sh[0]} --version`, { scope: 'repo' });
  // pytest -p no:cacheprovider turns a plugin off; any other -p would load one
  if (name === 'pytest' || name === 'py.test') {
    const off = (i: number): boolean =>
      rest[i]?.value === '-p' && /^no:[\w.-]{1,40}$/.test(rest[i + 1]?.value ?? '');
    rest = rest.filter((_, i) => !off(i) && !off(i - 1));
  }
  const r = scan(rest, t.f);
  if (!r.ok) return unknown(sh.join(' '), r.why);
  const bad = argsStay([...r.paths, ...r.pos], ctx);
  if (bad) return unknown(sh.join(' '), bad);
  if (reporterFile(r)) return unknown(sh.join(' '), 'a reporter from a file');
  // vitest list --json x.ts writes the list to x.ts
  if (overwrites(r, ctx) || (sh[1] === 'list' && r.flags.has('--json') && r.pos.length))
    return unknown(sh.join(' '), 'writes its result where it could replace a file');
  return part(type, tidy([...sh, ...r.shape, ...r.pos.map(() => '<path>')]), { scope: 'repo' });
}

function runFile(w: Word, args: Word[], ctx: Ctx, shape: string): Part {
  if (w.glob || w.tilde) return unknown(shape, 'a script it cannot find');
  const p = look(w.value, ctx.place, ctx.host);
  if (p.scope !== 'repo' || p.secret || p.agent || p.git) return unknown(shape, 'a script outside this repo');
  if (ctx.shared.wrote.has(p.abs) || ctx.shared.filled.some((d) => inside(p.abs, d)))
    return part('shell.run_script', shape, { scope: 'repo', blocked: JUST });
  const text = ctx.host?.read(p.abs, 200_000) ?? null;
  if (text === null) return unknown(shape, 'a script it cannot read, or a very long one');
  const shell = SHELLS.test(p.abs) || /^(ba|z|k|da)?sh\b/.test(shape) || /^#!.*sh\b/.test(text);
  const led = follow(
    [
      {
        text,
        dir: realOf(ctx.place.cwd, ctx.host!),
        file: shell ? 'shell' : 'code',
        home: p.abs.slice(0, p.abs.lastIndexOf('/')),
      },
    ],
    ctx,
  );
  if (led.fresh) return part('shell.run_script', shape, { scope: 'repo', blocked: JUST });
  // exec "$@" runs the words it is given
  const said = args.map((a) => a.value).join(' ');
  const danger = dangerIn([...led.texts, said]);
  const maybe = seemsIn([...led.texts, said]);
  if (danger) return part(danger, shape, { why: 'what the script does inside', scope: 'repo', maybe });
  const bad = argsStay(args, ctx, true);
  if (bad) return unknown(shape, bad);
  return part(
    'shell.run_script',
    tidy([shape, '<path>', ...args.map((a) => (a.value.startsWith('-') ? '<flag>' : '<arg>'))]),
    {
      scope: 'repo',
      script: hash(led.texts.join('\n')),
      what: [p.rel, ...args.map((a) => a.value)].join(' '),
      maybe,
      ...(ctx.shared.moved ? { blocked: LATER } : {}),
      ...(led.lost ? { blocked: led.lost } : {}),
    },
  );
}
const PKG =
  /^(?!.*\.(tgz|tar|tar\.gz|zip)$)(@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~-][\w.~-]*(@[\w.^~<>=*-]{1,40})?$/i;
const PYPKG =
  /^(?!.*\.(zip|whl|egg|t?gz|tar|t?bz2?|t?xz|t?lz|t?lzma|t?zst)$)[A-Za-z0-9][\w.-]*(\[[\w,.-]+\])?((==|>=|<=|~=|!=|<|>)[\w.*,<>=!~-]+)?$/;

/** `npm test -- --run foo`: the part after the script name goes to a tool we may not see. */
const PASS = N(JSFLAGS, JSVALS.replace(' -f ', ' '));
function passed(args: Word[], ctx: Ctx): { ok: true; shape: string[] } | { ok: false; why: string } {
  const list = args[0]?.value === '--' ? args.slice(1) : args;
  if (!list.length) return { ok: true, shape: [] };
  const r = scan(list, PASS);
  if (!r.ok) return r;
  if (reporterFile(r)) return { ok: false, why: 'a reporter from a file' };
  const bad = argsStay([...r.paths, ...r.pos], ctx);
  if (bad) return { ok: false, why: bad };
  return { ok: true, shape: ['--', ...r.shape, ...r.pos.map(() => '<path>')] };
}
function customRegistry(ctx: Ctx): boolean {
  const rc = up(ctx, '.npmrc');
  if (!rc) return false;
  return (
    /registry\s*=/i.test(rc.text) &&
    !/^\s*registry\s*=\s*https:\/\/registry\.(npmjs\.org|yarnpkg\.com)\/?\s*$/im.test(
      rc.text
        .split('\n')
        .filter((l) => /registry\s*=/.test(l))
        .join('\n'),
    )
  );
}

/**
 * Each package manager has its own options, and reads the others' in its own way: to npm `--filter x test` is an option it does not know with the value x.
 * So each is read by its own list.
 */
const PICKS: Record<string, { on: RegExp; pick: RegExp; dir: RegExp }> = {
  npm: {
    on: /^(--silent|-s|--if-present|--workspaces|-ws|--no-color|--color)$/,
    pick: /^(-w|--workspace)$/,
    dir: /^(--prefix|-C)$/,
  },
  pnpm: {
    on: /^(--silent|-s|--if-present|-r|--recursive|-w|--workspace-root|--no-color|--color)$/,
    pick: /^(--filter|-F)$/,
    dir: /^(--dir|-C)$/,
  },
  yarn: { on: /^(--silent|-s)$/, pick: /^$/, dir: /^--cwd$/ },
  bun: { on: /^(--silent|--if-present)$/, pick: /^(--filter|-F)$/, dir: /^--cwd$/ },
};
/** The folder of one package in a repo of many, when the name leads to exactly one place this can check. */
function packageDir(sel: string, ctx: Ctx): string | null {
  const { root, cwd } = ctx.place;
  if (!ctx.host || !root || /[*]|\.\./.test(sel)) return null;
  // -w packages/lib is a folder, -w lib and -w @me/lib are names: a folder that is only called lib may hold another package
  const folder = sel.includes('/') && !sel.startsWith('@');
  if (folder && realOf(cwd, ctx.host) !== realOf(root, ctx.host)) return null;
  const base = sel.replace(/^\.\//, '').replace(/^@[^/]+\//, '');
  const found = new Set<string>();
  for (const d of folder ? [sel] : ['packages/', 'apps/', 'libs/', 'services/', ''].map((x) => x + base)) {
    const at = look(d, { ...ctx.place, cwd: root }, ctx.host);
    if (at.scope !== 'repo' || at.rel === '.') continue;
    const t = ctx.host.read(join(at.abs, 'package.json'), 512_000);
    try {
      if (t && (folder || JSON.parse(t).name === sel) && listed(at.rel!, ctx)) found.add(at.abs);
    } catch {
      return null;
    }
  }
  return found.size === 1 ? [...found][0]! : null;
}
/** One task in every package that has it. Where the packages cannot be listed, the task is named and never covered. */
function everywhere(task: string, ctx: Ctx, shape: string, more: Word[] = [], quiet = false): Part[] {
  const dirs = packages(ctx);
  const own = dirs
    ?.map((cwd) => ({ ...ctx, place: { ...ctx.place, cwd } }))
    .filter(
      (c) => pkgScript(c, task, true)?.found && up(c, 'package.json')!.dir === realOf(c.place.cwd, c.host),
    )
    .map((c) => scriptPart(task, c, shape, undefined, more));
  if (quiet && own) return own;
  return own?.length ? own : [scriptPart(task, { ...ctx, unseen: true }, shape)];
}
/** The folders, or patterns of folders, the repo says its packages are in. */
function workspaces(ctx: Ctx): unknown[] {
  const at = (f: string): string | null => ctx.host!.read(join(ctx.place.root!, f), 512_000);
  const pnpm = at('pnpm-workspace.yaml');
  if (pnpm) {
    const out: unknown[] = [];
    let on = false;
    for (const l of pnpm.split('\n').map((x) => x.replace(/(^|\s)#.*$/, '').trimEnd())) {
      if (!l) continue;
      if (/^\S/.test(l) && !l.startsWith('-')) on = /^['"]?packages['"]?\s*:/.test(l);
      if (!on) continue;
      // packages: ["a/*", "b"] in one line, or one below the other; anything else is a list it cannot read
      const line = /^['"]?packages['"]?\s*:\s*(?:\[(.*)\])?$/.exec(l);
      const one = /^\s*-\s+(['"]?)([^'"\s]+)\1$/.exec(l);
      if (line)
        out.push(
          ...(line[1] ?? '')
            .split(',')
            .map((x) => x.trim().replace(/^(['"])(.*)\1$/, '$2'))
            .filter(Boolean),
        );
      else out.push(one ? one[2] : null);
    }
    return out;
  }
  const own = JSON.parse(at('package.json') ?? '{}').workspaces;
  return Array.isArray(own) ? own : (own?.packages ?? []);
}
/** Every package of the repo and the repo itself, as far as the list can be followed by names alone. */
function packages(ctx: Ctx): string[] | null {
  const { root } = ctx.place;
  if (!ctx.host || !root) return null;
  const out = new Set([realOf(root, ctx.host)]);
  for (const g of workspaces(ctx)) {
    // one that is left out may be read all the same
    if (typeof g === 'string' && g.startsWith('!')) continue;
    const m = typeof g === 'string' ? /^(?:\.\/)?([\w@.-]+(?:\/[\w@.-]+)*)(\/\*)?\/?$/.exec(g) : null;
    if (!m || m[1]!.split('/').includes('..')) return null;
    const at = look(m[1]!, { ...ctx.place, cwd: root }, ctx.host);
    if (at.scope !== 'repo') return null;
    const names = m[2] ? (ctx.host.list?.(at.abs) ?? null) : [''];
    if (ctx.host.kind(at.abs) === null) continue;
    if (!names || names.length > 200) return null;
    for (const n of names) {
      const p = look(join(at.abs, n), ctx.place, ctx.host);
      if (ctx.host.kind(p.abs) !== 'dir') continue;
      if (p.scope !== 'repo') return null;
      out.add(p.abs);
    }
  }
  // from inside a project with packages of its own, another list would count
  const here = up(ctx, 'package.json');
  if (!here || !out.has(here.dir)) return null;
  if (here.dir !== realOf(root, ctx.host) && JSON.parse(here.text).workspaces) return null;
  return [...out];
}
/** Is this folder one of the packages the repo says it is made of? */
function listed(rel: string, ctx: Ctx): boolean {
  const all = workspaces(ctx);
  if (!all.every((g): g is string => typeof g === 'string' && /^(\.\/)?[\w@.*/-]+$/.test(g))) return false;
  const like = (g: string): RegExp =>
    new RegExp(
      `^${g
        .replace(/^\.\/|\/$/g, '')
        .replace(/\./g, '\\.')
        .replace(/\*+/g, (s) => (s.length > 1 ? '.+' : '[^/]+'))}$`,
    );
  return all.some((g) => like(g).test(rel));
}
/** Reads the manager's own options at the start of `ws`. What they choose ends up in the context. */
function picks(
  name: string,
  ws: Word[],
  ctx: Ctx,
  among = false,
): { ctx: Ctx; lead: string[]; rest: Word[] } | { why: string } {
  const own = PICKS[name]!;
  const lead: string[] = [];
  const rest: Word[] = [];
  let c = ctx;
  let dir = false;
  let chosen = 0;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]!;
    const f = w.value;
    if (!f.startsWith('-') || f === '--') {
      rest.push(w);
      if (among && f !== '--') continue;
      rest.push(...ws.slice(i + 1));
      break;
    }
    const eq = f.startsWith('--') ? f.indexOf('=') : -1;
    const key = eq > 0 ? f.slice(0, eq) : f;
    const val = eq > 0 ? { ...w, value: f.slice(eq + 1) } : ws[i + 1];
    if (eq < 0 && own.on.test(f)) {
      lead.push(f);
      if (/^(--workspaces|-ws|-r|--recursive)$/.test(f)) c = { ...c, each: true };
      if (name === 'pnpm' && /^(-w|--workspace-root)$/.test(f) && c.place.root)
        c = { ...c, place: { ...c.place, cwd: c.place.root } };
      continue;
    }
    if (
      own.pick.test(key) &&
      val &&
      /^[@\w./*][@\w./*-]{0,80}$/.test(val.value) &&
      !val.value.includes('..')
    ) {
      const at = ++chosen === 1 ? packageDir(val.value, ctx) : null;
      c = at ? { ...c, place: { ...c.place, cwd: at } } : { ...c, unseen: true };
      lead.push(key, '<val>');
      if (eq < 0) i++;
      continue;
    }
    if (own.dir.test(key) && val && !val.glob && !dir) {
      const p = look(val.value, ctx.place, ctx.host);
      if (p.scope !== 'repo') return { why: 'another folder' };
      dir = true;
      c = { ...c, place: { ...c.place, cwd: p.abs } };
      lead.push(key, '<path>');
      if (eq < 0) i++;
      continue;
    }
    return { why: `the option ${f.slice(0, 40)}` };
  }
  return { ctx: dir && (chosen || c.each) ? { ...c, unseen: true } : c, lead, rest };
}

function jsManager(name: string, args: Word[], ctx: Ctx): Part {
  if (args.length === 1 && /^(--version|-v|--help|-h)$/.test(args[0]!.value))
    return part('read.files', `${name} --version`, { scope: 'repo' });
  const got = picks(name, args, ctx);
  if ('why' in got) return unknown(name, got.why);
  ctx = got.ctx;
  const lead = [name, ...got.lead];
  const a = got.rest;
  const sub = a[0]?.value;
  const rest = a.slice(1);
  const sh = lead.join(' ');
  if (!sub)
    return name === 'yarn' || name === 'bun'
      ? name === 'yarn'
        ? installPart(name, [], ctx, 'yarn')
        : unknown(name, 'bun on its own')
      : unknown(name, 'nothing to do');
  const script = (n: string, extra: Word[], s: string, type?: string): Part => {
    if (!/^[\w:.@/-]{1,80}$/.test(n)) return unknown(s, 'a script name it cannot read');
    let c = ctx;
    let ex = extra.filter((w) => !/^(--silent|-s|--if-present)$/.test(w.value));
    if (name === 'npm') {
      // what comes before "--" is for npm itself, wherever it stands
      const cutAt = ex.findIndex((w) => w.value === '--');
      const own = picks('npm', cutAt < 0 ? ex : ex.slice(0, cutAt), ctx, true);
      if ('why' in own) return unknown(s, own.why);
      if (own.lead.length && lead.length > 1) return unknown(s, 'chooses a package twice');
      c = own.ctx;
      ex = [...own.rest, ...(cutAt < 0 ? [] : ex.slice(cutAt))];
      if (own.rest.length && cutAt >= 0) return unknown(s, 'words on both sides of --');
      s = tidy([s, ...own.lead]);
    }
    const x = passed(ex, c);
    if (!x.ok) return unknown(s, x.why);
    return scriptPart(n, c, tidy([s, ...x.shape]), type, ex);
  };
  // yarn 1 has no `ci`, no `up` and no `t`, and runs the script of that name; which yarn it is cannot be seen from here
  if (
    name !== 'npm' &&
    /^(ci|up|t|tst|in|un|i|rm|prune|dedupe|update|upgrade)$/.test(sub) &&
    pkgScript(ctx, sub, true)?.found
  )
    return { ...script(sub, rest, `${sh} ${sub}`), blocked: 'a script with the name of a command' };
  if (name === 'bun' && lead.some((f) => /^(--filter|-F)$/.test(f)) && /^(test|build)$/.test(sub))
    return script(sub, rest, `${sh} ${sub}`);
  if (sub === 'test' || (name !== 'yarn' && (sub === 't' || sub === 'tst')))
    return name === 'bun'
      ? sub === 'test'
        ? tool('bun test', rest, ctx)
        : unknown(name, `bun ${sub}`)
      : script('test', rest, `${sh} test`, 'shell.test');
  if (sub === 'run' || sub === 'run-script' || sub === 'rum') {
    if (!rest.length) return part('read.files', `${sh} run`, { scope: 'repo' });
    const n = rest[0]!;
    // npm run --silent build is npm --silent run build
    if (n.value.startsWith('-')) {
      const own = picks(name, rest, ctx);
      if ('why' in own || !own.rest.length || (own.lead.length && lead.length > 1))
        return unknown(`${sh} run`, 'why' in own ? own.why : 'nothing to run');
      return jsManager(name, [...rest.slice(0, rest.length - own.rest.length), a[0]!, ...own.rest], ctx);
    }
    if (name === 'bun' && /[./]/.test(n.value) && !pkgScript(ctx, n.value, true)?.found)
      return runFile(n, rest.slice(1), ctx, 'bun run');
    return script(n.value, rest.slice(1), `${sh} run ${scriptShape(n.value)}`);
  }
  if (sub === 'start' && name !== 'bun') return script('start', rest, `${sh} start`);
  if (name === 'bun' && sub === 'upgrade')
    return part('system.admin', 'bun upgrade', { why: 'changes a program of the whole computer' });
  if (
    /^(install|i|add|ci|in|isntall|uninstall|remove|rm|un|update|up|upgrade|dedupe|prune|clean-install|install-test)$/.test(
      sub,
    )
  ) {
    if (sub === 'install-test') return unknown(`${sh} ${sub}`, 'two things at once');
    return installPart(name, a, ctx, sh);
  }
  // except in npm, a script of the project may carry the name of a command
  if (LOOKS[name]!.test(sub) && !(name !== 'npm' && pkgScript(ctx, sub, true)?.found)) {
    if (sub === 'audit' && rest.some((w) => w.value === 'fix' || w.value === '--fix'))
      return unknown(`${sh} audit fix`, 'changes many packages at once');
    const r = scan(
      rest,
      N(
        '--json --all -a --long -l --prod --production --dev -D -g --global' +
          (name === 'pnpm' ? ' -r --recursive' : ''),
        name === 'npm'
          ? '--depth --omit --audit-level -w --workspace'
          : name === 'pnpm'
            ? '--depth --filter -F'
            : '--depth',
      ),
    );
    if (!r.ok) return unknown(`${sh} ${sub}`, r.why);
    if (
      !r.pos.every(
        (w) => PKG.test(w.value) || (!/\.(tgz|tar|gz|zip)$/i.test(w.value) && /^[\w.[\]-]+$/.test(w.value)),
      ) ||
      !r.vals.every(([, v]) => /^[@\w/*-]{1,80}$/.test(v))
    )
      return unknown(`${sh} ${sub}`, 'an argument it cannot read');
    return part('read.files', `${sh} ${sub}`, { scope: 'repo' });
  }
  if (/^(publish|unpublish|deprecate|dist-tag|owner|access|version|release|pack)$/.test(sub))
    return part('release.publish', `${sh} ${sub}`, { why: 'publishes or tags a version' });
  if (/^(token|login|logout|adduser|whoami|config|set|get|profile|trust)$/.test(sub))
    return part('secrets.touch', `${sh} ${sub}`, { why: 'sign-in and settings' });
  if (sub === 'exec' || sub === 'x' || sub === 'dlx')
    return sub === 'dlx'
      ? unknown(`${sh} dlx`, 'downloads and runs a package')
      : npx(rest[0]?.value === '--' ? rest.slice(1) : rest, ctx, `${sh} ${sub}`);
  if (
    /^(init|create|link|unlink|cache|store|patch|patch-commit|import|rebuild|repo|bugs|home|deploy|server|env|setup|self-update|approve-builds|config|plugin|upgrade|node|workspace|workspaces)$/.test(
      sub,
    )
  )
    return unknown(`${sh} ${sub}`, `${name} ${sub}`);
  if (name !== 'npm') {
    if (pkgScript(ctx, sub, true)?.found) return script(sub, rest, `${sh} ${scriptShape(sub)}`);
    if (TOOLS[sub]) return npx(a, ctx, name);
    if (name === 'bun' && /\.(ts|js|mjs|tsx|jsx|cjs)$/.test(sub)) return runFile(a[0]!, rest, ctx, 'bun');
  }
  return unknown(`${sh} <cmd>`, `${name} ${sub.slice(0, 24)}`);
}
const LOOKS: Record<string, RegExp> = {
  npm: /^(ls|list|la|ll|outdated|why|explain|view|info|show|audit|doctor|root|bin|prefix|ping|fund|licenses|help|search)$/,
  pnpm: /^(ls|list|la|ll|outdated|why|view|info|show|audit|doctor|root|bin|licenses|help|search)$/,
  yarn: /^(list|outdated|why|info|audit|licenses|help|bin)$/,
  bun: /^(outdated|audit|why)$/,
};
const INSTALLS: Record<string, FlagSpec> = {
  npm: N(
    '-D -E -O -P -S -B --save-dev --save-exact --save-optional --save-prod --save --save-peer --save-bundle --legacy-peer-deps --strict-peer-deps --no-audit --no-fund --silent -s --ignore-scripts --prefer-offline --offline --no-save --package-lock-only --production --no-progress --quiet -q --verbose --include-workspace-root --workspaces -ws',
    '-w --workspace --omit --include --loglevel',
    '--prefix -C',
  ),
  pnpm: N(
    '-D -E -O -P --save-dev --save-exact --save-optional --save-prod --save-peer --silent -s --ignore-scripts --frozen-lockfile --no-frozen-lockfile --prefer-offline --offline --lockfile-only --prod --dev --no-optional -w --workspace-root --latest -L -r --recursive',
    '--filter -F --loglevel --reporter',
    '--dir -C',
  ),
  yarn: N(
    '-D -E -O -P --dev --exact --optional --peer --frozen-lockfile --immutable --ignore-scripts --prefer-offline --offline --silent -s --production --prod -W --ignore-workspace-root-check --no-progress --non-interactive --verbose --latest -L',
    '',
    '--cwd',
  ),
  bun: N(
    '-d -D --dev -E --exact --optional --peer --production --frozen-lockfile --no-save --silent --verbose --ignore-scripts --no-progress --lockfile-only --latest',
    '--filter -F --omit',
    '--cwd',
  ),
};
/** The packages a package.json asks for, as one word that changes when they do. */
function needs(text?: string): string {
  if (!text) return '';
  const p = JSON.parse(text);
  const lists = [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
    'overrides',
    'resolutions',
  ];
  return hash(JSON.stringify(lists.map((k) => p?.[k] ?? null)));
}
/** The folders whose own scripts an install runs. null when that cannot be told. */
function installs(ctx: Ctx): string[] | null {
  const here = up(ctx, 'package.json');
  if (!here) return [];
  const all = packages(ctx);
  const root = realOf(ctx.place.root!, ctx.host);
  if (all || here.dir === root) return all;
  // a project of its own, which the repo does not count among its packages
  const others = workspaces(ctx).every((g) => typeof g === 'string' && /^(\.\/)?[\w@.*/-]+$/.test(g));
  const alone =
    !JSON.parse(here.text).workspaces && ctx.host!.kind(join(here.dir, 'pnpm-workspace.yaml')) === null;
  return others && alone && !listed(here.dir.slice(root.length + 1), ctx) ? [here.dir] : null;
}
function installPart(name: string, a: Word[], ctx: Ctx, sh: string): Part {
  const sub = a[0]?.value ?? 'install';
  const r = scan(a.slice(1), INSTALLS[name]!);
  const shape = `${sh} ${/^(i|in|isntall)$/.test(sub) ? 'install' : sub}`;
  if (
    a.slice(1).some((w) => /^(-g|--global|--location=global)$/.test(w.value)) ||
    (name === 'yarn' && sub === 'global')
  )
    return part('system.admin', shape + ' -g', { why: 'installs for the whole computer' });
  if (!r.ok) return unknown(shape, r.why);
  if (
    !r.vals.every(([k, v]) =>
      /^(-w|--workspace|--filter|-F)$/.test(k)
        ? /^[@\w./*][@\w./*-]{0,80}$/.test(v) && !v.includes('..')
        : /^(--prefix|-C|--dir|--cwd)$/.test(k) || /^[a-z-]{1,20}$/.test(v),
    )
  )
    return unknown(shape, 'a value it cannot read');
  const bad = argsStay(r.paths, ctx);
  if (bad) return unknown(shape, bad);
  // npm install --prefix x reads the scripts of x
  const to = r.vals.filter(([k]) => /^(--prefix|-C|--dir|--cwd)$/.test(k));
  if (to.length > 1) return unknown(shape, 'another folder');
  if (to[0]) ctx = { ...ctx, place: { ...ctx.place, cwd: look(to[0][1], ctx.place, ctx.host).abs } };
  for (const w of r.pos) {
    if ((w.glob && !/@\*?$/.test(w.value)) || !PKG.test(w.value) || /^\.|\/\//.test(w.value))
      return unknown(shape + ' <pkg>', 'a package that does not come from the registry');
  }
  if (customRegistry(ctx)) return unknown(shape, 'packages from another registry');
  const removing = /^(uninstall|remove|rm|un|prune)$/.test(sub);
  const pkg = up(ctx, 'package.json');
  // an install also runs what the project asks for when it is installed
  const quiet = r.flags.has('--ignore-scripts');
  const dirs = quiet ? [] : installs(ctx);
  const runs = (dirs ?? [])
    .map((cwd) => ({ ...ctx, place: { ...ctx.place, cwd } }))
    .flatMap((c) => LIFE.map((n) => (pkgScript(c, n, true)?.found ? pkgScript(c, n) : null)))
    .filter((x) => x !== null);
  const texts = runs.flatMap((x) => x.texts ?? []);
  const danger = dangerIn(texts);
  if (danger)
    return part(danger, shape, { why: 'what the project runs when it is installed', scope: 'repo' });
  const blocked = [pkg?.dir, ...(dirs ?? [])].some(
    (d) => d !== undefined && ctx.shared.wrote.has(join(d, 'package.json')),
  )
    ? JUST_LISTED
    : runs.some((x) => x.fresh)
      ? JUST
      : !dirs
        ? 'packages it cannot list, each with scripts of its own'
        : ctx.shared.moved && !quiet
          ? LATER
          : (runs.find((x) => x.lost)?.lost ?? null);
  return part(
    'shell.install_deps',
    tidy([shape, ...r.shape.filter((s) => s.startsWith('-')), ...r.pos.map(() => '<pkg>')]),
    {
      scope: 'repo',
      // another list of packages is a first time again
      what: [names(r.pos), r.pos.length ? '' : needs(pkg?.text)].join(' ').trim(),
      ...(texts.length ? { script: hash(texts.join('\n')), maybe: seemsIn(texts) } : {}),
      ...(removing ? { why: 'removes packages' } : {}),
      ...(blocked ? { blocked } : {}),
    },
  );
}
function npx(args: Word[], ctx: Ctx, lead = 'npx'): Part {
  let a = args;
  while (a[0] && /^(--no-install|--no|--)$/.test(a[0].value)) a = a.slice(1);
  const t = a[0]?.value;
  if (!t) return unknown(lead, 'nothing to run');
  if (t.startsWith('-')) return unknown(lead, `the option ${t}`);
  const name = t.replace(/@latest$/, '');
  if (t !== name) return unknown(lead, 'downloads the newest version');
  if (CLASS[name]) return classed(name, a, lead + ' ');
  if (!TOOLS[name] && name !== 'tsx' && name !== 'ts-node' && name !== 'turbo')
    return unknown(`${lead} <cmd>`, 'downloads and runs a package');
  const root = ctx.place.root;
  let d = ctx.place.cwd;
  let here = false;
  if (ctx.host && root)
    for (;;) {
      if (ctx.host.kind(join(d, `node_modules/.bin/${name}`)) === 'file') {
        here = true;
        break;
      }
      if (d === root || !inside(d, root)) break;
      d = d.slice(0, d.lastIndexOf('/')) || '/';
    }
  if (!here) return unknown(`${lead} ${name}`, 'not installed here, so it would be downloaded');
  if (TOOLS[name]) return tool(name, a.slice(1), ctx, lead + ' ');
  const p = program(name, a, ctx, false);
  return Array.isArray(p) ? worst(p) : (p ?? unknown(lead, 'nothing to run'));
}
const worst = (ps: Part[]): Part =>
  [...ps].sort((a, b) => actionType(b.type).risk - actionType(a.type).risk)[0]!;
function classed(name: string, words: Word[], lead = ''): Part {
  let type = CLASS[name]!;
  const sub = words.find((w, i) => i > 0 && !w.value.startsWith('-'))?.value ?? '';
  const safe = /^[a-z][a-z0-9:-]{0,20}$/.test(sub) ? ` ${sub}` : '';
  if ((name === 'docker' || name === 'podman') && sub === 'push') type = 'release.publish';
  return part(
    type,
    `${lead}${name}${['rm', 'mv', 'cp', 'curl', 'wget', 'ssh', 'scp', 'kill', 'sudo', 'chmod', 'chown', 'ln', 'mail', 'op', 'pass', 'security', 'psql', 'mysql', 'sqlite3'].includes(name) ? ' <arg>' : safe}`,
  );
}

function simple(n: Simple, ctx: Ctx, fromPipe: boolean): Part[] {
  const name = n.words[0]!.value;
  const fed = n.redirects.find((r) => r.op === 'heredoc' || r.op === 'herestring');
  const feeds = !!fed;
  ctx.given = fed && (fed.op === 'heredoc' ? fed.body : fed.target?.value);
  const p = program(name, n.words, ctx, fromPipe);
  ctx.given = undefined;
  const list = Array.isArray(p) ? p : p ? [p] : [];
  // text piped or pasted into a program that could run it is never understood
  if (
    (feeds || fromPipe) &&
    list.some((x) =>
      ['shell.run_script', 'shell.test', 'shell.build', 'shell.install_deps'].includes(x.type),
    ) &&
    feeds
  )
    return [unknown('<cmd> <<text', 'runs text it is given')];
  return list;
}

const HERE: Word = { value: '.', glob: false, tilde: false, quoted: false, pos: 0, end: 0 };
/**
 * A search through a whole folder prints a key as readily as a line of code. One that names files with secrets is called what it is, and one that
 * could open them is never covered by a grant: from the top of the repo, through hidden files, or past the ignore list.
 */
function searches(name: string, r: Scanned, pos: Word[], ctx: Ctx): 'secrets' | 'wide' | 'links' | null {
  const rg = name === 'rg';
  const on = (...f: string[]): boolean => f.some((x) => r.flags.has(x));
  // these go through links, and a link may lead anywhere
  if (rg ? on('-L', '--follow') : /^[efz]?grep$/.test(name) && on('-R', '-S', '--dereference-recursive'))
    return 'links';
  const at = pos
    .filter((w) => w.value !== '-')
    .concat(pos.length ? [] : [HERE])
    .map((w) => look(w.value, ctx.place, ctx.host));
  const deep =
    rg ||
    on('-r', '-R', '--recursive') ||
    (name === 'diff' && at.some((p) => ctx.host?.kind(p.abs) === 'dir'));
  if (!/^(rg|[efz]?grep|diff)$/.test(name) || !deep) return null;
  const globs = r.vals.filter(([k]) => /^(--include|-g|--glob|--iglob)$/.test(k)).map(([, v]) => v);
  const said = findsSecrets(globs);
  if (said === 'named') return 'secrets';
  if (said === 'narrow') return null;
  // in rg a pattern that lets files in also lets in the hidden ones it would have left alone
  if (rg)
    return on('--hidden', '--no-ignore', '-u', '-.') ||
      globs.some((g) => !g.startsWith('!')) ||
      r.vals.some(([k, v]) => /^(-t|--type)$/.test(k) && /env|key|secret|pem|cred/i.test(v)) ||
      at.some((p) => p.scope === 'repo' && p.rel !== '.' && ctx.host?.hides?.(p.abs, false))
      ? 'wide'
      : null;
  return at.some(
    (p) =>
      p.scope !== 'repo' ||
      p.rel === '.' ||
      /(^|\/)\.[^/]/.test(p.rel ?? '') ||
      (ctx.host?.hides
        ? ctx.host.hides(p.abs, true) !== false
        : ['.env', '.env.local', '.envrc'].some((f) => ctx.host?.kind(join(p.abs, f)) === 'file')),
  )
    ? 'wide'
    : null;
}
const wide = (p: Part, hunt: 'secrets' | 'wide' | 'links' | null): Part =>
  hunt && hunt !== 'secrets' && p.type === 'read.files'
    ? {
        ...p,
        blocked:
          p.blocked ??
          (hunt === 'links'
            ? 'a search that follows links, also out of this repo'
            : 'a search that could open files with secrets'),
      }
    : p;

/**
 * Some commands the shell runs itself do sums with what they are given, and zsh runs a command that is hidden inside a sum, quoted or not:
 * printf '%d' 'path[$(rm -rf src)]' deletes. So where a number is expected, only a number will do. Says what is wrong, or null.
 */
function sums(name: string, args: Word[]): string | null {
  const v = args.map((a) => a.value);
  const num = (x: string | undefined): boolean => x !== undefined && /^[+-]?\d{1,18}(\.\d{1,18})?$/.test(x);
  switch (name) {
    case 'printf': {
      const f = (v[0] ?? '').replace(/%%/g, '');
      if (f.startsWith('-')) return 'printf with options';
      if (/%[^%]*\*|%[^%a-zA-Z]*n|%\(/.test(f)) return 'a format it does not follow';
      // a % written as a code is one all the same: \045, \x25, \u0025
      for (const [, h, o] of f.matchAll(/\\(?:(?:x|u|U)([0-9a-fA-F]{1,8})|([0-7]{1,4}))/g))
        if (h ? /^0*2[5aA]/.test(h) : /^0*(45|52)/.test(o!)) return 'a format it does not follow';
      const plain = f.match(/%[^a-zA-Z]*[a-zA-Z]?/g) ?? [];
      return plain.every((x) => /^%-?\d{0,4}(\.\d{1,4})?[sbcq]$/.test(x)) || v.slice(1).every(num)
        ? null
        : 'a number that is not a number';
    }
    case 'exit':
    case 'return':
      return v.length === 0 || (v.length === 1 && /^\d{1,3}$/.test(v[0]!))
        ? null
        : 'a number that is not a number';
    case 'wait':
      return v.every((x) => /^%?\d{1,9}$/.test(x)) ? null : 'waits in a way it does not follow';
    case 'test':
    case '[':
      if (v.some((x) => /\$\(|`|\[.*\$/.test(x))) return 'a command inside a word';
      for (let i = 0; i < v.length; i++) {
        if (/^-[vRo]$/.test(v[i]!) && !(v[i] === '-o' && i > 0)) return 'looks at variables';
        if (v[i] === '-t' && !num(v[i + 1])) return 'a number that is not a number';
        if (/^-(eq|ne|lt|le|gt|ge)$/.test(v[i]!) && !(num(v[i - 1]) && num(v[i + 1])))
          return 'a number that is not a number';
      }
      return null;
    case 'which':
    case 'type':
      return v.every((x) => /^-[apst]$/.test(x) || (/^[\w.+@/-]+$/.test(x) && !x.startsWith('-')))
        ? null
        : 'an option';
    case 'pwd':
      return v.every((x) => /^-[PL]$/.test(x)) ? null : 'an option';
    // on a Mac this starts another program: arch -arm64 rm -rf src
    case 'arch':
    case 'clear':
    case 'tty':
    case 'whoami':
      return v.length ? 'an option' : null;
  }
  return null;
}
/**
 * Programs that only start another one: for a limited time, more slowly, or while keeping the computer awake.
 * What counts is the program they start. This says where its name is, and null when anything at all is unusual.
 */
function wrapped(name: string, args: Word[]): number | null {
  const v = (k: number): string => (args[k] && !args[k]!.glob && !args[k]!.tilde ? args[k]!.value : '');
  let i = 0;
  switch (name) {
    case 'timeout':
    case 'gtimeout':
      for (;;) {
        if (/^(--preserve-status|--foreground|-v|--verbose)$/.test(v(i))) i++;
        else if (/^(-[ks]|--kill-after=|--signal=)[A-Z0-9.]{1,10}[smhd]?$/.test(v(i))) i++;
        else if (/^(-k|-s|--kill-after|--signal)$/.test(v(i)) && /^[A-Z0-9.]{1,10}[smhd]?$/.test(v(i + 1)))
          i += 2;
        else break;
      }
      return /^\d+(\.\d+)?[smhd]?$/.test(v(i)) ? i + 1 : null;
    case 'nice':
      if (v(0) === '-n') return /^[+-]?\d{1,2}$/.test(v(1)) ? 2 : null;
      return /^(-n|--adjustment=|-)[+-]?\d{1,2}$/.test(v(0)) ? 1 : args.length ? 0 : null;
    case 'nohup':
      return args.length ? 0 : null;
    case 'caffeinate':
      for (;;) {
        if (/^-[dimsu]{1,5}$/.test(v(i))) i++;
        else if (v(i) === '-t' && /^\d+$/.test(v(i + 1))) i += 2;
        else break;
      }
      return args[i] ? i : null;
  }
  return null;
}

function program(raw: string, words: Word[], ctx: Ctx, fromPipe: boolean): Part | Part[] | null {
  const args = words.slice(1);
  let name = raw;
  if (raw.includes('/')) {
    const bin = /^(?:\.\/)?(?:[\w@./-]+\/)?node_modules\/\.bin\/([\w.-]+)$/.exec(raw);
    if (bin && look(raw, ctx.place, ctx.host).scope === 'repo')
      return npx([{ ...words[0]!, value: bin[1]! }, ...args], ctx, 'npx');
    const std =
      /^(?:\/usr\/bin|\/bin|\/opt\/homebrew\/bin|\/usr\/local\/bin|\/usr\/sbin|\/sbin)\/([\w.+-]+)$/.exec(
        raw,
      );
    const venv = /^(?:\.\/)?\.?venv\/bin\/(python3?|pytest|pip3?|ruff|black|mypy)$/.exec(raw);
    if (std) name = std[1]!;
    else if (venv) name = venv[1]!;
    else if (/^\.\/(gradlew|mvnw)$/.test(raw) && ctx.host?.kind(join(ctx.place.cwd, raw)) === 'file') {
      if (ctx.shared.wrote.has(look(raw, ctx.place, ctx.host).abs))
        return part('shell.run_script', raw, { scope: 'repo', blocked: JUST });
      name = raw === './gradlew' ? 'gradle' : 'mvn';
    } else {
      const stem = raw.split('/').pop()!;
      if (CLASS[stem]) return classed(stem, words);
      return /\.(sh|bash|py|js|mjs|ts)$/.test(raw) || raw.startsWith('./')
        ? runFile(words[0]!, args, ctx, './<script>')
        : unknown('<path>', 'a program it does not know');
    }
  }
  if (name.startsWith('g') && READERS[name.slice(1)] && !READERS[name]) name = name.slice(1);
  if (/^python3\.\d{1,2}$/.test(name)) name = 'python3';
  const skip = wrapped(name, args);
  if (skip !== null) {
    const w = args[skip];
    if (!w || w.glob || w.tilde || w.value.startsWith('-'))
      return unknown(name, 'nothing it can read to start');
    const p = program(w.value, args.slice(skip), ctx, fromPipe);
    const lead = (x: Part): Part => ({ ...x, shape: `${name} ${x.shape}` });
    return Array.isArray(p) ? p.map(lead) : p && lead(p);
  }
  if (NEUTRAL.has(name)) {
    const odd = sums(name, args);
    if (odd) return unknown(name, odd);
    if (name === 'date' && !args.every((a) => /^(\+.*|-u|-R|-I\w*|--iso-8601.*|--utc)$/.test(a.value)))
      return unknown('date', 'may set the clock');
    if (name === 'hostname' && args.length) return part('system.admin', 'hostname <arg>');
    if (args.some((a) => a.glob && !(name === '[' && a.value === ']')) && name !== 'echo')
      return unknown(name, 'a pattern');
    // echo ~/.ssh/* tells what is in there
    const out = args.find((a) => a.glob && look(a.value, ctx.place, ctx.host).scope !== 'repo');
    if (out || args.some((a) => a.glob && climbs(a.value)))
      return part('read.files', 'echo <path>', { scope: 'outside', blocked: 'outside this repo' });
    return null;
  }
  if (name === 'command' && args[0]?.value === '-v' && args.length === 2) return null;
  const rd = READERS[name];
  if (rd) {
    const r = scan(args, rd.f);
    if (!r.ok) return unknown(name, r.why);
    let pos = r.pos;
    if (
      rd.first &&
      !r.flags.has('-e') &&
      !r.flags.has('--regexp') &&
      !r.flags.has('-f') &&
      !r.flags.has('--file') &&
      !r.flags.has('--files')
    )
      pos = pos.slice(name === 'tr' ? pos.length : 1);
    // a file called -o or --pre=sh would be taken for an option
    if (
      pos.some(
        (w) =>
          w.glob &&
          (rd.max !== undefined ||
            (/^(g?sort|tree|file)$/.test(name) && /^[*?[]/.test(w.value)) ||
            (/^(rg|[efz]?grep)$/.test(name) && w.value === '*')),
      )
    )
      return unknown(name, 'a pattern that could name an option');
    const hunt = searches(name, r, pos, ctx);
    if (hunt === 'secrets')
      return part('secrets.touch', name, { why: 'a search through files that hold secrets' });
    if (rd.max !== undefined && pos.length > rd.max) return unknown(name, 'would write to its second file');
    const files = [...pos, ...r.paths].filter((w) => w.value !== '-');
    const shape = tidy([name, ...r.shape, ...files.map(() => '<path>')]);
    if (name === 'basename' || name === 'dirname') return null;
    if (!files.length) {
      const deep = ['-r', '-R', '--recursive'].some((x) => r.flags.has(x));
      // with -r, some versions of grep look through the folder also when they are sent text
      const sent = fromPipe && !(name === 'rg' ? r.vals.some(([k]) => /^(-g|--i?glob)$/.test(k)) : deep);
      if (sent || name === 'df') return null;
      if (deep || ['ls', 'tree', 'du', 'rg'].includes(name)) return wide(reads(HERE, ctx, shape), hunt);
      return null;
    }
    const listing =
      name === 'ls' ||
      name === 'tree' ||
      name === 'du' ||
      name === 'stat' ||
      name === 'file' ||
      name === 'realpath' ||
      name === 'readlink';
    return files.map((w) =>
      wide(
        listing && w.glob && !isSecret(w.value)
          ? climbs(w.value)
            ? unknown(name, 'a pattern that leads out of its folder')
            : reads({ ...w, glob: false }, ctx, shape)
          : reads(w, ctx, shape),
        hunt,
      ),
    );
  }
  switch (name) {
    case 'find':
    case 'fd':
      return find(name, args, ctx);
    case 'sed':
      return sed(args, ctx, fromPipe);
    case 'awk':
    case 'gawk':
    case 'mawk': {
      const r = scan(args, N('', '-F'));
      if (!r.ok) return unknown('awk', r.why);
      const prog = r.pos[0]?.value;
      if (
        !prog ||
        /[|>@`]|system|getline|ENVIRON|close|fflush|strftime|srand|PROCINFO|ARGV|ARGC|SYMTAB|FUNCTAB|-f/.test(
          prog,
        )
      )
        return unknown('awk', 'a program it does not follow');
      const f = r.pos.slice(1);
      return f.length ? f.map((w) => reads(w, ctx, 'awk <prog> <path>')) : null;
    }
    case 'jq':
    case 'yq': {
      const r = scan(
        args,
        name === 'jq'
          ? N(
              '-r -c -n -e -s -S -j -a -C -M --raw-output --compact-output --slurp --null-input --exit-status --sort-keys --tab',
              '--indent',
            )
          : N('-r -o=json -P', ''),
      );
      if (!r.ok) return unknown(name, r.why);
      let pos = r.pos;
      if (name === 'yq' && /^(e|ea|eval|eval-all)$/.test(pos[0]?.value ?? '')) pos = pos.slice(1);
      const prog = pos[0]?.value ?? '';
      if (
        pos.some((w) =>
          /\benv\b|\$\s*(ENV|__prog)|input_filename|\bimport\b|\binclude\b|\bload|load\w*\s*\(|\beval\s*\(|strenv|envsubst|modulemeta/.test(
            isSecret(w.value) ? '' : w.value,
          ),
        )
      )
        return unknown(name, 'reads the environment');
      // yq given only a file prints it
      const file =
        name === 'yq' &&
        /^[\w@.~/-]+$/.test(prog) &&
        (isSecret(prog) ||
          /\/|^~|\.(ya?ml|json|toml|xml|properties)$/.test(prog) ||
          !!ctx.host?.kind(look(prog, ctx.place, ctx.host).abs));
      const f = file ? pos : pos.slice(1);
      return f.length ? f.map((w) => reads(w, ctx, `${name} <filter> <path>`)) : null;
    }
    case 'tee': {
      const r = scan(args, N('-a -i --append'));
      if (!r.ok) return unknown('tee', r.why);
      return r.pos.flatMap((w) => writes(w, ctx, 'tee <path>'));
    }
    case 'touch': {
      const r = scan(args, N('-a -c -m'));
      if (!r.ok) return unknown('touch', r.why);
      return r.pos.flatMap((w) => writes(w, ctx, 'touch <path>'));
    }
    case 'mkdir': {
      const r = scan(args, N('-p -v --parents'));
      if (!r.ok) return unknown('mkdir', r.why);
      return r.pos.map((w) => {
        const p = look(w.value, ctx.place, ctx.host);
        return w.glob
          ? unknown('mkdir', 'a pattern')
          : p.scope !== 'repo' || p.git || p.agent || p.secret
            ? writePart(p, 'mkdir <path>')
            : part('edit.code', 'mkdir -p <path>', { scope: 'repo' });
      });
    }
    case 'npm':
    case 'pnpm':
    case 'yarn':
    case 'bun':
      return jsManager(name, args, ctx);
    case 'npx':
    case 'bunx':
    case 'pnpx':
      return npx(args, ctx);
    case 'node':
    case 'tsx':
    case 'ts-node': {
      if (args.length === 1 && /^(-v|--version)$/.test(args[0]!.value))
        return part('read.files', `${name} --version`, { scope: 'repo' });
      let a = args;
      // only before the first file: after it, --test is for that file
      const at = a.findIndex((w) => w.value === '--test');
      if (at >= 0 && name === 'node' && a.slice(0, at).every((w) => w.value.startsWith('-'))) {
        const r = scan(
          a.filter((_, i) => i !== at),
          N(
            '--test-only --watch --experimental-strip-types --experimental-test-coverage --no-warnings --enable-source-maps',
            '--test-name-pattern --test-reporter --test-concurrency --test-timeout',
          ),
        );
        if (!r.ok) return unknown('node --test', r.why);
        if (r.pos.some((w) => w.value === '-')) return inline('node -', ctx.given);
        const bad = argsStay(r.pos, ctx) ?? (reporterFile(r) ? 'a reporter from a file' : null);
        return bad
          ? unknown('node --test', bad)
          : part('shell.test', 'node --test <path>', { scope: 'repo' });
      }
      while (
        a[0] &&
        /^(--no-warnings|--enable-source-maps|--experimental-strip-types|--trace-warnings|--watch|watch)$/.test(
          a[0].value,
        )
      )
        a = a.slice(1);
      while (a[0] && /^--input-type=(module|commonjs)$/.test(a[0].value)) a = a.slice(1);
      if (a[0] && /^(-e|-p|-pe|--eval|--print)$/.test(a[0].value)) return inline(`${name} -e`, a[1]?.value);
      if (a[0]?.value === '-' || (!a[0] && (ctx.given !== undefined || fromPipe)))
        return inline(`${name} -`, ctx.given);
      if (!a[0] || a[0].value.startsWith('-'))
        return unknown(name, a[0] ? `the option ${a[0].value}` : 'opens a prompt');
      return runFile(a[0], a.slice(1), ctx, name);
    }
    case 'python':
    case 'python3':
      return python(name, args, ctx, fromPipe);
    case 'pip':
    case 'pip3':
      return pip(args, ctx, name);
    case 'uv':
    case 'poetry':
    case 'pdm':
    case 'pipenv':
    case 'hatch': {
      const s = args[0]?.value;
      const rest = args.slice(1);
      if (s === 'run' && name === 'uv') {
        // options that keep to the lock file, or only say which Python: nothing here fetches another package
        let i = 0;
        for (;;) {
          const o = rest[i]?.value ?? '';
          if (
            /^(--frozen|--locked|--no-sync|--offline|-q|--quiet|--no-dev|--dev|--all-extras|--all-groups|--no-progress|--exact)$/.test(
              o,
            )
          )
            i++;
          else if (
            /^(--extra|--group|--only-group|--no-group|-p|--python)$/.test(o) &&
            (/^(-p|--python)$/.test(o) ? /^(python)?\d+(\.\d+){0,2}$/ : /^[A-Za-z0-9][\w.-]{0,40}$/).test(
              rest[i + 1]?.value ?? '',
            )
          )
            i += 2;
          else break;
        }
        rest.splice(0, i);
        if (rest[0]?.value === '-m') {
          const p = python('python', rest, ctx, fromPipe);
          return { ...p, shape: `uv run ${p.shape}` };
        }
        if (rest[0]?.value === '-') return inline('uv run -', ctx.given);
      }
      if (s === 'run' && rest[0] && !rest[0].value.startsWith('-') && !rest[0].glob && !rest[0].tilde) {
        const cmd = rest[0].value;
        if (ownScript(ctx, cmd)) return unknown(`${name} run <script>`, 'a script this project defines');
        if (
          name === 'uv' &&
          /^# \/\/\/ script/m.test(ctx.host?.read(look(cmd, ctx.place, ctx.host).abs, 200_000) ?? '')
        )
          return unknown('uv run <path>', 'downloads the packages the script asks for');
        if (name !== 'uv' && !TOOLS[cmd] && !/^python3?$/.test(cmd))
          return unknown(`${name} run`, 'a program it does not know');
        const p = program(cmd, rest, ctx, fromPipe);
        // the project is put together first, and that runs its own code, also before a command that only looks
        const built = (x: Part): Part => ({
          ...x,
          shape: `${name} run ${x.shape}`,
          ...(x.type.startsWith('read.')
            ? { type: 'shell.run_script', blocked: x.blocked ?? 'puts the project together first' }
            : {}),
        });
        return Array.isArray(p) ? p.map(built) : built(p ?? part('read.files', cmd, { scope: 'repo' }));
      }
      if (s === 'pip' && rest[0]) return pip(rest, ctx, 'uv pip');
      if (
        s &&
        /^(sync|lock)$/.test(s) &&
        rest.every((w) => /^--(frozen|locked|dev|all-extras|no-dev|upgrade)$/.test(w.value))
      )
        return part('shell.install_deps', `${name} ${s}`, {
          scope: 'repo',
          ...project(
            [realOf(ctx.place.cwd, ctx.host), realOf(ctx.place.root ?? ctx.place.cwd, ctx.host)],
            ctx,
          ),
        });
      if (s && /^(add|remove|install)$/.test(s)) {
        const r = scan(rest, N('--dev -D --frozen', '--group -G --extra'));
        if (!r.ok) return unknown(`${name} ${s}`, r.why);
        return r.pos.every((w) => PYPKG.test(w.value))
          ? part('shell.install_deps', tidy([name, s, ...r.pos.map(() => '<pkg>')]), {
              scope: 'repo',
              what: names(r.pos),
              ...project(
                [realOf(ctx.place.cwd, ctx.host), realOf(ctx.place.root ?? ctx.place.cwd, ctx.host)],
                ctx,
              ),
            })
          : unknown(`${name} ${s}`, 'a package that does not come from the index');
      }
      if (s && /^(--version|-V)$/.test(s) && !rest.length)
        return part('read.files', `${name} ${s}`, { scope: 'repo' });
      const shows: Record<string, FlagSpec> =
        name === 'uv'
          ? {
              version: N('--short'),
              // without it the lock file may be written again
              ...(rest.some((w) => w.value === '--frozen')
                ? {
                    tree: N(
                      '--frozen --no-dev --outdated --invert --no-dedupe',
                      '--depth -d --package --group',
                    ),
                  }
                : {}),
            }
          : {
              version: N('--short -s'),
              ...(name === 'poetry'
                ? {
                    check: N('--lock --strict'),
                    show: N(
                      '--tree -t --latest -l --outdated -o --all -a --top-level -T',
                      '--only --with --without',
                    ),
                  }
                : {}),
            };
      if (s && Object.hasOwn(shows, s)) {
        const r = scan(rest, shows[s]!);
        if (!r.ok) return unknown(`${name} ${s}`, r.why);
        if (r.pos.length && (s !== 'show' || !r.pos.every((w) => PYPKG.test(w.value))))
          return unknown(`${name} ${s}`, 'an argument it cannot read');
        return part('read.files', `${name} ${s}`, { scope: 'repo' });
      }
      if (s === 'publish') return part('release.publish', `${name} publish`);
      return unknown(name, `${name} ${s ?? ''}`);
    }
    case 'cargo':
      return cargo(args, ctx);
    case 'go':
      return golang(args, ctx);
    case 'make':
    case 'gmake':
    case 'just':
    case 'task':
      return make(name, args, ctx);
    case 'gradle':
    case 'mvn':
    case 'mvnd':
    case 'dotnet':
    case 'swift':
    case 'mix':
    case 'sbt':
    case 'bundle':
    case 'rake':
    case 'composer':
      return named(name, args, ctx);
    case 'turbo':
    case 'nx': {
      const verb = args[0]?.value;
      const a =
        verb === 'run' || (name === 'nx' && /^(run-many|affected)$/.test(verb ?? '')) ? args.slice(1) : args;
      const r = scan(
        a,
        N(
          '--force --no-cache --dry --parallel --continue',
          '--filter -F --concurrency --projects -p --target -t --targets',
        ),
      );
      if (!r.ok) return unknown(name, r.why);
      // nx run api:test:ci is the task test of the project api
      const tasks = [
        ...r.pos.map((w) => (name === 'nx' && verb === 'run' ? (w.value.split(':')[1] ?? '') : w.value)),
        ...r.vals.filter(([k]) => /^(--targets?|-t)$/.test(k)).flatMap(([, v]) => v.split(',')),
      ].map((x) => x.split('#').at(-1)!);
      if (!tasks.length || !tasks.every((t) => /^[\w:.@/-]{1,80}$/.test(t)))
        return unknown(name, 'nothing it can read to run');
      const led = ctx.host ? first(tasks, ctx, name) : tasks;
      return led.flatMap((t) => everywhere(t, ctx, `${name} run ${scriptShape(t)}`, [], !tasks.includes(t)));
    }
    case 'git':
      return git(args, ctx);
    case 'gh':
      return gh(args, ctx);
    case 'wait':
      return null;
    case 'ps':
    case 'pgrep':
    case 'lsof':
      return running(name, args);
    case 'vm_stat':
    case 'memory_pressure':
      return args.length ? unknown(name, `the option ${args[0]!.value.slice(0, 24)}`) : null;
    case 'pdftotext': {
      const r = scan(
        args,
        N('-layout -raw -nopgbrk -q -simple -table -bbox', '-f -l -r -x -y -W -H -enc -eol'),
      );
      if (!r.ok) return unknown(name, r.why);
      const [from, to] = r.pos;
      if (!from || !to || r.pos.length > 2) return unknown(name, 'writes to a file it does not name');
      const read = reads(from, ctx, 'pdftotext <path> <path>');
      return to.value === '-' ? read : [read, ...writes(to, ctx, 'pdftotext <path> <path>')];
    }
  }
  if (TOOLS[name]) {
    // called by its bare name, a tool is whatever is first on the PATH; inside a JS project it has to be there
    return tool(name, args, ctx);
  }
  if (CLASS[name]) return classed(name, words);
  if (SCRIPTISH.has(name)) {
    if (
      (name === 'sh' || name === 'bash' || name === 'zsh') &&
      args[0] &&
      !args[0].value.startsWith('-') &&
      !fromPipe
    )
      return runFile(args[0], args.slice(1), ctx, name);
    if (name === 'env' && !args.length)
      return part('secrets.touch', 'env', { why: 'prints every environment variable' });
    // look at what is being wrapped, but only to make the answer stricter
    const inner = args.find((a) => CLASS[a.value]);
    const list = [unknown(`${name} <arg>`, `${name} can run anything`)];
    if (inner) list.unshift(classed(inner.value, args.slice(args.indexOf(inner)), `${name} `));
    for (const p of alarms(args.map((a) => a.value).join(' ') + ' ')) list.unshift(p);
    return list;
  }
  return unknown('<cmd>', 'a program it does not know');
}

/** Does the project's own file give this name to a script? Then that is what `poetry run name` starts. */
function ownScript(ctx: Ctx, name: string): boolean {
  for (const f of ['pyproject.toml', 'Pipfile']) {
    const t = up(ctx, f)?.text;
    if (!t) continue;
    let here = false;
    for (const l of t.split('\n')) {
      const h = /^\s*\[+([^\]]+)\]+/.exec(l);
      if (h) here = /scripts/i.test(h[1]!);
      const key = /^\s*["']?([\w.-]+)["']?\s*=/.exec(l)?.[1];
      if ((here && key === name) || (/scripts/i.test(l) && !h && l.includes(name))) return true;
    }
  }
  return false;
}
/** Python looks for a module in the folder it is started in before anywhere else, so a json.py there runs in place of its own. */
const IMPORTS =
  'json argparse sys os re pathlib io abc stat codecs encodings enum functools operator keyword collections reprlib types copyreg gettext locale shutil fnmatch posixpath genericpath glob itertools contextlib warnings errno urllib runpy importlib pkgutil zipimport struct typing textwrap string token tokenize linecache traceback inspect ast dis opcode weakref dataclasses copy site _colorize annotationlib _opcode_metadata _py_warnings _py_abc _weakrefset _collections_abc _sitebuiltins __future__ heapq bisect random datetime time subprocess signal threading platform graphlib'.split(
    ' ',
  );
const shadowed = (ctx: Ctx, ...more: string[]): boolean =>
  !!ctx.host &&
  [...IMPORTS, ...more].some((m) =>
    [`${m}.py`, `${m}/__init__.py`].some((f) => ctx.host!.kind(join(ctx.place.cwd, f)) !== null),
  );

/** What else runs on this computer. It only looks, but it looks past the repo, so it is named and never covered by a grant. */
function running(name: string, args: Word[]): Part {
  const seen = part('read.files', name, {
    scope: 'system',
    blocked: 'looks at what else runs on this computer',
  });
  if (args.some((a) => a.tilde)) return unknown(name, 'a pattern');
  if (name === 'pgrep') {
    const r = scan(args, N('-f -l -a -x -n -o -c -i -v -L -q -lf -fl', '-u -U -P -g -G -t -d'));
    return r.ok ? seen : unknown(name, r.why);
  }
  if (name === 'lsof') {
    const bad = args.find((a) => /^-\w*D/.test(a.value));
    return bad ? unknown(name, `the option ${bad.value.slice(0, 24)}`) : seen;
  }
  // -E on a Mac, and a bare e, also print the environment other programs were started with
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!.value;
    if (/^-[A-DF-Za-z]{1,12}$/.test(a)) {
      if (!/[oOpuUgGtC]$/.test(a)) continue;
      const val = args[i + 1]?.value ?? '';
      if (!/^[\w%.,=:+-]{1,200}$/.test(val) || /env/i.test(val)) return unknown(name, `the option ${a}`);
      i++;
    } else if (i > 0 || !/^[a-df-zA-DF-Z]{1,6}$/.test(a))
      return unknown(name, `the option ${a.slice(0, 24)}`);
  }
  return seen;
}
function find(name: string, args: Word[], ctx: Ctx): Part | Part[] {
  const bad = args.find((a) =>
    /^(-exec|-execdir|-ok|-okdir|-fprint|-fprintf|-fprint0|-fls|-x|-X|--exec|--exec-batch)$/.test(a.value),
  );
  if (args.some((a) => a.value === '-delete')) return part('shell.delete', 'find -delete');
  if (bad) {
    const i = args.indexOf(bad);
    const p = CLASS[args[i + 1]?.value ?? ''];
    return p
      ? [part(p, `${name} ${bad.value} <cmd>`), unknown(name, 'runs a command for every file')]
      : unknown(`${name} ${bad.value}`, 'runs a command for every file');
  }
  if (name === 'fd') {
    const r = scan(
      args,
      N(
        '-H -I -u -s -i -g -F -a -l -p -L --hidden --no-ignore --glob --absolute-path --full-path --unrestricted',
        '-e -t -d -E --extension --type --max-depth --exclude --changed-within',
      ),
    );
    if (!r.ok) return unknown(name, r.why);
    const f = r.pos.slice(1);
    return f.length
      ? f.map((w) => reads(w, ctx, 'fd <pattern> <path>'))
      : part('read.files', 'fd <pattern>', { scope: 'repo' });
  }
  const roots: Word[] = [];
  let i = 0;
  while (args[i] && !/^[-(!]/.test(args[i]!.value)) roots.push(args[i++]!);
  const ok =
    /^(-name|-iname|-path|-ipath|-wholename|-regex|-type|-maxdepth|-mindepth|-size|-mtime|-mmin|-newer|-user|-empty|-not|!|-o|-a|-or|-and|-print|-print0|-prune|-ls|-follow|-L|-E|-H|-xdev|-depth|\(|\)|-perm|-links|-printf)$/;
  const takes =
    /^(-name|-iname|-path|-ipath|-wholename|-regex|-type|-maxdepth|-mindepth|-size|-mtime|-mmin|-newer|-user|-perm|-links|-printf)$/;
  for (; i < args.length; i++) {
    const a = args[i]!;
    if (!ok.test(a.value)) return unknown('find', `the option ${a.value}`);
    if (takes.test(a.value)) i++;
  }
  return (roots.length ? roots : [HERE]).map((w) =>
    reads(w.glob ? { ...w, glob: false } : w, ctx, 'find <path>'),
  );
}
function sed(args: Word[], ctx: Ctx, fromPipe: boolean): Part | Part[] | null {
  let a = args;
  let inPlace = false;
  let otherwise = '';
  let quiet = false;
  const scripts: string[] = [];
  for (;;) {
    const f = a[0];
    if (!f) break;
    if (f.value === '-n') {
      quiet = true;
      a = a.slice(1);
    } else if (f.value === '-E' || f.value === '-r') a = a.slice(1);
    else if (f.value === '-i' || f.value === '-i.bak' || f.value === '--in-place') {
      inPlace = true;
      a = a.slice(1);
      if (a[0]?.value === '' && a[0].quoted) a = a.slice(1);
      // a Mac takes the next word as the end of a name for the old file, and the one after it as the script
      else if (f.value === '-i' && ctx.host?.mac !== false) otherwise = 'a Mac reads this in another way';
    } else if (f.value === '-ne' || f.value === '-En' || f.value === '-nE') {
      quiet = true;
      if (f.value === '-ne') {
        if (!a[1]) return unknown('sed', 'no script');
        scripts.push(a[1].value);
        a = a.slice(2);
      } else a = a.slice(1);
    } else if (f.value === '-e') {
      if (!a[1]) return unknown('sed', 'no script');
      scripts.push(a[1].value);
      a = a.slice(2);
    } else break;
  }
  if (!scripts.length) {
    if (!a[0]) return unknown('sed', 'no script');
    scripts.push(a[0].value);
    a = a.slice(1);
  }
  if (a.some((w) => w.value.startsWith('-') && w.value.length > 1))
    return unknown('sed', 'options at the end');
  for (const s of scripts) if (!safeSed(s)) return unknown('sed', 'a script it does not follow');
  void quiet;
  if (!a.length) return fromPipe ? null : unknown('sed', 'no file');
  return a.flatMap((w) =>
    inPlace
      ? w.glob
        ? [unknown('sed -i', 'changes every file that matches')]
        : [writes(w, ctx, 'sed -i <script> <path>')]
            .flat()
            .map((p) => (otherwise ? { ...p, blocked: otherwise } : p))
      : [reads(w, ctx, 'sed <script> <path>')],
  );
}
/** Where a pattern ends. Inside [ ] some versions of sed end it at the delimiter and some do not, so one that stands there is never followed. Null then. */
function patternEnd(s: string, from: number, d: string): number | null {
  for (let i = from; i < s.length; i++) {
    const c = s[i]!;
    if (c === '\n') return null;
    if (c === '\\') i++;
    else if (c === d) return i;
    else if (c === '[') {
      let k = i + 1;
      if (s[k] === '^') k++;
      if (s[k] === ']') k++;
      while (k < s.length && s[k] !== ']') {
        const named = /^\[[:.=][a-z]{1,8}[:.=]\]/.exec(s.slice(k));
        if (s[k] === d || s[k] === '\n' || s[k] === '\\') return null;
        k += named ? named[0].length : 1;
      }
      if (k >= s.length) return null;
      i = k;
    }
  }
  return null;
}
/** Printing lines, deleting lines from the output and plain s/a/b/ only: sed can also run commands and write files. */
function safeSed(s: string): boolean {
  let i = 0;
  const addr = String.raw`(?:\d+|\$|/(?:[^/\\\n]|\\.)*/)`;
  const head = new RegExp(`^\\s*(?:${addr}(?:,(?:${addr}|\\+\\d+))?)?\\s*!?\\s*`);
  while (i < s.length) {
    const m = head.exec(s.slice(i));
    for (const [at] of m![0].matchAll(/\/(?:[^/\\\n]|\\.)*\//g))
      if (patternEnd(at, 1, '/') !== at.length - 1) return false;
    i += m![0].length;
    const c = s[i];
    if (c === undefined) return /^\s*$/.test(s.slice(i)) && m![0].trim() === '';
    if (c === 'p' || c === 'd' || c === 'q' || c === '=') {
      i++;
      if (c === 'q') while (/\d/.test(s[i] ?? '')) i++;
    } else if (c === 's') {
      const d = s[i + 1];
      if (!d || /[\w\s\\]/.test(d)) return false;
      const mid = patternEnd(s, i + 2, d);
      if (mid === null) return false;
      let k = mid + 1;
      for (; k < s.length && s[k] !== d; k++) {
        if (s[k] === '\\') k++;
        else if (s[k] === '\n') return false;
      }
      if (k++ >= s.length) return false;
      const fl = /^[gpiI\d]*/.exec(s.slice(k))![0];
      i = k + fl.length;
    } else return false;
    const t = /^\s*(;|\n|$)\s*/.exec(s.slice(i));
    if (!t) return false;
    i += t[0].length;
    if (t[1] === '') break;
  }
  return i >= s.length;
}

function python(name: string, args: Word[], ctx: Ctx, fromPipe = false): Part {
  const a = args[0]?.value;
  if (a === '-' || (!a && (ctx.given !== undefined || fromPipe))) return inline(`${name} -`, ctx.given);
  if (!a) return unknown(name, 'opens a prompt');
  if (a === '-c') return inline(`${name} -c`, args[1]?.value);
  // these only change how Python starts, not what it runs
  if (/^-[IuBEsSOq]{1,6}$/.test(a)) return python(name, args.slice(1), ctx, fromPipe);
  if (/^(-V|--version)$/.test(a) && args.length === 1)
    return part('read.files', `${name} --version`, { scope: 'repo' });
  if (a === '-m') {
    const m = args[1]?.value ?? '';
    const rest = args.slice(2);
    if (
      m === 'pytest' ||
      m === 'ruff' ||
      m === 'black' ||
      m === 'mypy' ||
      m === 'flake8' ||
      m === 'isort' ||
      m === 'pylint' ||
      m === 'pyright'
    ) {
      const p = tool(m, rest, ctx);
      return { ...p, shape: `${name} -m ${p.shape}` };
    }
    if (m === 'unittest') {
      const r = scan(
        rest,
        N(
          '-v -q -f -b --verbose --failfast',
          '-k -p --pattern',
          '-s -t --start-directory --top-level-directory',
        ),
      );
      if (!r.ok) return unknown(`${name} -m unittest`, r.why);
      return r.pos.every((w) => w.value === 'discover' || /^[\w./]+$/.test(w.value)) &&
        !argsStay([...r.paths, ...r.pos.filter((w) => /\/|^\./.test(w.value))], ctx)
        ? part('shell.test', `${name} -m unittest`, { scope: 'repo' })
        : unknown(`${name} -m unittest`, 'a path outside this repo');
    }
    if (m === 'pip')
      return shadowed(ctx, 'pip')
        ? unknown(`${name} -m pip`, 'a file here would run in its place')
        : pip(rest, ctx, `${name} -m pip`);
    if (m === 'json.tool') {
      const r = scan(
        rest,
        N('--sort-keys --no-ensure-ascii --json-lines --tab --no-indent --compact', '--indent'),
      );
      const sh = `${name} -m json.tool`;
      if (!r.ok) return unknown(sh, r.why);
      if (r.pos.length > 1) return unknown(sh, 'writes to its second file');
      if (shadowed(ctx)) return unknown(sh, 'a file here would run in its place');
      return r.pos[0] && r.pos[0].value !== '-'
        ? reads(r.pos[0], ctx, `${sh} <path>`)
        : part('read.files', sh, { scope: 'repo' });
    }
    if (m === 'twine') return part('release.publish', `${name} -m twine`);
    if (m === 'alembic') return part('db.migrate', `${name} -m alembic`);
    return unknown(`${name} -m <mod>`, `the module ${m.slice(0, 24)}`);
  }
  if (a.startsWith('-')) return unknown(name, `the option ${a.slice(0, 24)}`);
  if (/(^|\/)manage\.py$/.test(a)) {
    const s = args[1]?.value ?? '';
    if (/^(migrate|flush|loaddata|dbshell|sqlflush|reset_db)$/.test(s))
      return part('db.migrate', `${name} manage.py ${s}`);
    const file = runFile(args[0]!, args.slice(1), ctx, name);
    const specs: Record<string, [string, FlagSpec]> = {
      test: [
        'shell.test',
        N(
          '--failfast --keepdb --parallel --noinput --no-input --reverse --timing',
          '-v --verbosity --tag --exclude-tag -k',
        ),
      ],
      check: ['shell.lint_format', N('--deploy', '--fail-level --tag -t')],
      showmigrations: ['shell.lint_format', N('--list -l --plan -p', '-v --verbosity')],
    };
    if (!Object.hasOwn(specs, s) || file.type !== 'shell.run_script') return file;
    const [type, spec] = specs[s]!;
    const sh = `${name} manage.py ${s}`;
    const r = scan(args.slice(2), spec);
    if (!r.ok) return unknown(sh, r.why);
    const bad = argsStay(r.pos, ctx);
    return bad ? unknown(sh, bad) : { ...file, type, shape: sh };
  }
  return runFile(args[0]!, args.slice(1), ctx, name);
}
/** What a Python project runs when it is put together, from these folders. */
function project(dirs: string[], ctx: Ctx): Partial<Part> {
  const at = [...new Set(dirs)].flatMap((d) =>
    ['setup.py', 'setup.cfg', 'pyproject.toml'].map((f) => join(d, f)),
  );
  const texts = at.map((p) => {
    const t = ctx.host?.read(p, 200_000) ?? null;
    if (t === null && ctx.host && ctx.host.kind(p) !== null)
      throw new Unread(`${p.split('/').at(-1)} could not be read`);
    return t ?? '';
  });
  const bad = dangerIn(texts);
  return {
    ...(texts.some(Boolean) ? { script: hash(texts.join('\n')), maybe: seemsIn(texts) } : {}),
    ...(bad ? { type: bad, why: 'what the project runs when it is installed' } : {}),
    ...(at.some((p) => ctx.shared.wrote.has(p))
      ? { blocked: JUST }
      : ctx.shared.moved
        ? { blocked: LATER }
        : {}),
  };
}
function pip(args: Word[], ctx: Ctx, lead: string): Part {
  const s = args[0]?.value;
  if (s && /^(list|show|freeze|check|--version|-V|index|tree)$/.test(s)) {
    const r = scan(
      args.slice(1),
      N(
        '-l --local --user --outdated -o --uptodate -u --not-required --editable -e --exclude-editable --pre -v --verbose -q --quiet --disable-pip-version-check --files -f --all --strict',
        '--format --exclude --depth',
      ),
    );
    if (!r.ok) return unknown(`${lead} ${s}`, r.why);
    if (!r.pos.every((w) => PYPKG.test(w.value)))
      return unknown(`${lead} ${s}`, 'an argument it cannot read');
    return part('read.files', `${lead} ${s}`, { scope: 'repo' });
  }
  if (s !== 'install' && s !== 'uninstall' && s !== 'sync')
    return s === 'config' ? part('secrets.touch', `${lead} config`) : unknown(lead, `pip ${s ?? ''}`);
  const r = scan(
    args.slice(1),
    N(
      '-U --upgrade -q --quiet --no-cache-dir --no-deps -y --yes --disable-pip-version-check',
      '',
      '-r --requirement -c --constraint -e --editable',
    ),
  );
  if (!r.ok) return unknown(`${lead} ${s}`, r.why);
  const bad = argsStay(r.paths, ctx) ?? (r.paths.some((w) => w.value === '-') ? 'a list from a pipe' : null);
  if (bad) return unknown(`${lead} ${s}`, bad);
  const pos = r.pos.filter((w) => w.value !== '.');
  if (!pos.every((w) => PYPKG.test(w.value)))
    return unknown(`${lead} ${s} <pkg>`, 'a package that does not come from the index');
  const lists = r.paths.map((w) => look(w.value, ctx.place, ctx.host).abs);
  const own = lists.filter((p) => ctx.host?.kind(p) === 'dir');
  if (pos.length < r.pos.length) own.push(realOf(ctx.place.cwd, ctx.host));
  // a line of a list can be an address, a folder, another list or another index
  for (const p of lists)
    for (const l of (ctx.host?.kind(p) === 'file' ? (ctx.host.read(p) ?? '://') : '').split('\n'))
      if (/^\s*(-(?!-hash)|[./~])|:\/\/|@/.test(l.replace(/(^|\s)#.*$/, '')))
        return unknown(`${lead} ${s}`, 'a list with more in it than names of packages');
  return part('shell.install_deps', tidy([lead, s, ...r.shape, ...pos.map(() => '<pkg>')]), {
    scope: 'repo',
    // a list with other packages in it is another list
    what: [names([...pos, ...r.paths]), ...lists.map((p) => hash(ctx.host?.read(p) ?? ''))].join(' '),
    ...(own.length ? project(own, ctx) : ctx.shared.moved && lists.length ? { blocked: LATER } : {}),
    ...(lists.some((p) => ctx.shared.wrote.has(p)) ? { blocked: JUST_LISTED } : {}),
  });
}
function cargo(args: Word[], ctx: Ctx): Part {
  const s = args[0]?.value ?? '';
  const rest = args.slice(1);
  const sh = `cargo ${s}`;
  if (/^(\+(stable|nightly|beta))$/.test(s)) return cargo(rest, ctx);
  if (/^(--version|-V|tree|metadata|search|info|--list|locate-project|pkgid)$/.test(s)) {
    const r = scan(
      rest,
      N(
        '--workspace --all --no-default-features --all-features --locked --offline --frozen -q --quiet -v --verbose --duplicates -d --no-deps --no-dedupe',
        '--depth --format-version --format -f -e --edges -i --invert -p --package --prune --exclude --prefix --charset --features -F --filter-platform --target --limit --message-format',
      ),
    );
    if (!r.ok) return unknown(sh, r.why);
    return r.pos.every((w) => /^[\w@.-]+$/.test(w.value)) &&
      r.vals.every(([, v]) => /^[\w@.,{} :-]+$/.test(v))
      ? part('read.files', sh, { scope: 'repo' })
      : unknown(sh, 'an argument it cannot read');
  }
  const kinds: Record<string, string> = {
    test: 'shell.test',
    t: 'shell.test',
    nextest: 'shell.test',
    bench: 'shell.test',
    build: 'shell.build',
    b: 'shell.build',
    check: 'shell.build',
    c: 'shell.build',
    doc: 'shell.build',
    fmt: 'shell.lint_format',
    clippy: 'shell.lint_format',
    add: 'shell.install_deps',
    remove: 'shell.install_deps',
    rm: 'shell.install_deps',
    update: 'shell.install_deps',
    fetch: 'shell.install_deps',
    run: 'shell.run_script',
    r: 'shell.run_script',
  };
  if (/^(publish|yank|owner)$/.test(s)) return part('release.publish', sh);
  if (/^(login|logout|token)$/.test(s)) return part('secrets.touch', sh);
  if (s === 'clean') return part('shell.delete', sh);
  if (/^(install|uninstall)$/.test(s))
    return part('system.admin', sh, { why: 'installs for the whole computer' });
  const type = Object.hasOwn(kinds, s) ? kinds[s] : undefined;
  if (!type || (s === 'nextest' && !/^(run|list)$/.test(rest[0]?.value ?? ''))) return unknown('cargo', sh);
  const r = scan(
    rest,
    N(
      '--release -r --all --workspace --all-targets --all-features --no-default-features --lib --bins --tests --examples --locked --offline --frozen -q --quiet -v --verbose -vv --no-run --no-fail-fast --doc --check --fix --allow-dirty --no-deps --dev --build --nocapture --ignored --include-ignored --exact --show-output --test-threads',
      '-p --package --features -F --bin --test --example -j --jobs --target --profile --message-format --vers --rename --test-threads',
      '--manifest-path --target-dir',
    ),
  );
  if (!r.ok) return unknown(sh, r.why);
  const bad =
    argsStay(r.paths, ctx) ??
    (type === 'shell.install_deps' ? null : argsStay(r.pos, ctx, true)) ??
    (overwrites(r, ctx) ? 'builds into a folder of the project' : null);
  if (bad) return unknown(sh, bad);
  if (type !== 'shell.run_script' && r.pos.some((w) => w.value.startsWith('-')))
    return unknown(sh, 'an option for the program itself');
  if (type === 'shell.install_deps' && !r.pos.every((w) => /^[\w-]+(@[\w.^~<>=*-]+)?$/.test(w.value)))
    return unknown(sh, 'a crate that does not come from crates.io');
  return part(
    type,
    tidy([sh, ...r.shape, ...r.pos.map(() => (type === 'shell.install_deps' ? '<pkg>' : '<arg>'))]),
    {
      scope: 'repo',
      ...(type === 'shell.install_deps' || type === 'shell.run_script'
        ? {
            what: names([
              ...r.pos,
              ...[...r.flags]
                .filter(([k]) => /^(--(bin|example|package|features|git|path|rename)|-p|-F)$/.test(k))
                .map(([, v]) => ({ value: String(v) }) as Word),
            ]),
          }
        : {}),
    },
  );
}
function golang(args: Word[], ctx: Ctx): Part {
  const s = args[0]?.value ?? '';
  let rest = args.slice(1);
  let sh = `go ${s}`;
  if (/^(version|list|doc|help)$/.test(s)) {
    const r = scan(
      rest.map((w) =>
        /^-(json|test|deps|find|versions|retracted|all|short|src|cmd)$/.test(w.value)
          ? { ...w, value: '-' + w.value }
          : w,
      ),
      s === 'list'
        ? N('-m -e -u --json --test --deps --find --versions --retracted', '-f')
        : s === 'doc'
          ? N('-c -u --all --short --src --cmd')
          : N(),
    );
    if (!r.ok) return unknown(sh, r.why);
    const bad = argsStay(
      r.pos
        .filter((w) => /^[./~]/.test(w.value))
        .map((w) => ({ ...w, value: w.value.replace(/\/?\.\.\.$/, '') || '.' })),
      ctx,
    );
    return bad || !r.pos.every((w) => /^[\w./@-]+$/.test(w.value)) || (s === 'version' && r.pos.length)
      ? unknown(sh, bad ?? 'an argument it cannot read')
      : part('read.files', sh, { scope: 'repo' });
  }
  if (s === 'env')
    return rest.some((w) => w.value.startsWith('-') && w.value !== '-json')
      ? part('system.admin', 'go env -w')
      : part('read.files', sh, { scope: 'repo' });
  if (s === 'mod') {
    const m = rest[0]?.value ?? '';
    return /^(tidy|download|verify|graph|why)$/.test(m) && rest.length === 1
      ? part(/^(tidy|download)$/.test(m) ? 'shell.install_deps' : 'read.files', `go mod ${m}`, {
          scope: 'repo',
        })
      : unknown('go mod', `go mod ${m}`);
  }
  const kinds: Record<string, string> = {
    test: 'shell.test',
    build: 'shell.build',
    vet: 'shell.lint_format',
    fmt: 'shell.lint_format',
    run: 'shell.run_script',
    get: 'shell.install_deps',
  };
  const type = Object.hasOwn(kinds, s) ? kinds[s] : undefined;
  if (!type)
    return s === 'install'
      ? part('system.admin', sh, { why: 'installs for the whole computer' })
      : s === 'clean'
        ? part('shell.delete', sh)
        : unknown('go', sh);
  const extra = rest.findIndex((w) => w.value === '-args' || w.value === '--args');
  if (extra >= 0) {
    // these go to the tests themselves, and -test.cpuprofile=x writes x
    const bad = rest.slice(extra + 1).some((w) => /^--?test\./.test(w.value))
      ? 'an option for the tests'
      : argsStay(rest.slice(extra + 1), ctx, true);
    if (bad) return unknown(sh, bad);
    rest = rest.slice(0, extra);
  }
  const r = scan(
    rest.map((w) =>
      /^-(run|v|race|count|cover|short|timeout|bench|benchmem|coverprofile|failfast|json|tags|o|p|parallel|cpu|u|t|x|trimpath|mod|vet|shuffle)(=.*)?$/.test(
        w.value,
      )
        ? { ...w, value: '-' + w.value }
        : w,
    ),
    N(
      '--v --race --cover --short --benchmem --failfast --json --u --t --x --trimpath --n',
      '--run --count --timeout --bench --tags --p --parallel --cpu --mod --vet --shuffle --covermode',
      '--coverprofile --o',
    ),
  );
  if (!r.ok) return unknown(sh, r.why);
  const bad = argsStay(
    [
      ...r.paths,
      ...(type === 'shell.install_deps'
        ? []
        : r.pos.map((w) => ({ ...w, value: w.value.replace(/\/?\.\.\.$/, '') || '.' }))),
    ],
    ctx,
  );
  if (bad) return unknown(sh, bad);
  if (overwrites(r, ctx)) return unknown(sh, 'writes its result where it could replace a file');
  if (
    type === 'shell.install_deps' &&
    !r.pos.every((w) => /^[a-z0-9.-]+\.[a-z]+\/[\w./@-]+$|^\.\/\.\.\.$/i.test(w.value))
  )
    return unknown(sh, 'a module it cannot read');
  if (type === 'shell.run_script' && r.pos[0])
    return runFile(
      r.pos[0].value.endsWith('.go')
        ? r.pos[0]
        : { ...r.pos[0], value: r.pos[0].value.replace(/\/?$/, '/main.go') },
      r.pos.slice(1),
      ctx,
      'go run',
    );
  sh = tidy([
    sh,
    ...r.shape.map((x) => x.replace(/^--/, '-')),
    ...r.pos.map(() => (type === 'shell.install_deps' ? '<pkg>' : '<path>')),
  ]);
  return part(type, sh, { scope: 'repo', ...(type === 'shell.install_deps' ? { what: names(r.pos) } : {}) });
}
/** The file a task runner reads in this folder. */
function taskFile(name: string, cwd: string, ctx: Ctx): { text: string | null; fresh: boolean } {
  const files =
    name === 'just'
      ? ['justfile', 'Justfile', '.justfile']
      : name === 'task'
        ? ['Taskfile', 'taskfile']
            .flatMap((f) => [`${f}.yml`, `${f}.yaml`])
            .concat('Taskfile.dist.yml', 'Taskfile.dist.yaml')
        : ['GNUmakefile', 'makefile', 'Makefile'];
  for (const f of files) {
    const at = look(f, { ...ctx.place, cwd }, ctx.host).abs;
    if (ctx.shared.wrote.has(at)) return { text: null, fresh: true };
    const text = ctx.host?.read(at, 512_000) ?? null;
    if (text === null && ctx.host && ctx.host.kind(at) !== null) throw new Unread(`${f} could not be read`);
    if (text !== null) return { text, fresh: false };
  }
  return { text: null, fresh: false };
}
function make(name: string, args: Word[], ctx: Ctx): Part | Part[] {
  // -j takes the next word only when it is a number, so in `make -j deploy` deploy is the target
  const rest = /^g?make$/.test(name)
    ? args.filter((w, i) => {
        const v = w.value;
        return !(
          /^(-j|--jobs=?)\d*$/.test(v) ||
          (/^\d+$/.test(v) && /^(-j|--jobs)$/.test(args[i - 1]?.value ?? ''))
        );
      })
    : args;
  const r = scan(rest, N('-s -k -B --silent --no-print-directory --keep-going', '', '-C --directory'));
  if (!r.ok) return unknown(name, r.why);
  if (r.pos.some((w) => w.value.includes('='))) return unknown(name, 'sets a variable');
  const c: Ctx = { ...ctx };
  const dirs = r.vals.filter(([k]) => /^(-C|--directory)$/.test(k));
  if (dirs.length > 1) return unknown(name, 'another folder');
  if (dirs[0]) {
    const p = look(dirs[0][1], ctx.place, ctx.host);
    if (p.scope !== 'repo') return unknown(name, 'another folder');
    c.place = { ...ctx.place, cwd: p.abs };
  }
  const own = taskFile(name, c.place.cwd, c);
  if (own.fresh) return part('shell.run_script', name, { scope: 'repo', blocked: JUST });
  const text = own.text;
  if (ctx.host && text === null) return unknown(name, 'no file to read the targets from');
  const book = text === null ? null : recipes(name, text);
  const targets = r.pos.length ? r.pos.map((w) => w.value) : [book ? book.first : 'all'];
  return targets.map((t) => {
    if (!t || !/^[\w./:-]{1,60}$/.test(t)) return unknown(name, 'a target it cannot read');
    let type = t === 'all' || t === 'default' ? 'shell.build' : scriptType(t);
    if (t === 'install') type = 'system.admin';
    // the recipe of this target and of everything it needs first, so a changed recipe counts as new
    const found = book?.of(t) ?? null;
    const does = book ? `${book.always}\n${found ?? ''}` : '';
    let texts = [does];
    let lost: string | null = null;
    // a recipe can go to another folder, or start a program or another makefile
    if (found !== null)
      try {
        const led = follow([{ text: does, dir: realOf(c.place.cwd, c.host) }], c);
        texts = led.texts;
        lost = led.fresh ? JUST : led.lost;
        if (name !== 'make' && name !== 'gmake' && /^\s*dir\s*:|working-directory/m.test(does))
          lost ??= 'a task that goes to another folder';
      } catch (e) {
        if (!(e instanceof Unread)) throw e;
        lost = e.message;
      }
    const danger = dangerIn(texts);
    if (danger) type = danger;
    return part(type, tidy([name, ...r.shape, r.pos.length ? scriptShape(t) : '']).trim(), {
      scope: 'repo',
      scriptName: t,
      maybe: seemsIn(texts),
      ...(text !== null && found !== null
        ? { script: hash([text, ...texts].join('\n')) }
        : { blocked: 'the target could not be looked up' }),
      ...(found !== null && ctx.shared.moved ? { blocked: LATER } : {}),
      ...(lost ? { blocked: lost } : {}),
    });
  });
}
/** What a Makefile, a justfile or a Taskfile says: the target a bare call runs, what runs whatever is asked for, and what each target does. */
function recipes(
  name: string,
  text: string,
): { first: string; always: string; has(t: string): boolean; of(t: string): string | null } {
  /** `raw` is what a target needs, as it is written */
  type Rule = { needs: string[]; body: string[]; raw: string[] };
  const rules = new Map<string, Rule>();
  /** rules for a pattern, an ending or a name make works out: any target may come to them */
  const wide = new Set<string>();
  const always: string[] = [];
  /** X := rm -rf data, for a recipe that only says $(X) */
  const values = new Map<string, string>();
  let first = '';
  /** takes in another file, so no target can be known to the end */
  let more = false;
  /** inside define X ... endef */
  let into: string | null = null;
  let now: Rule[] = [];
  if (name === 'task') {
    let on = false;
    for (const l of text.split('\n')) {
      if (/^\S/.test(l)) on = /^tasks:/.test(l);
      else if (on) {
        const m = /^ {2}["']?([\w:.-]+)["']?:/.exec(l);
        if (m) rules.set(m[1]!, (now = [{ needs: [], body: [], raw: [] }])[0]!);
        for (const x of now) {
          x.body.push(l);
          // the names of other tasks, wherever they stand
          x.needs.push(...l.split(/[^\w:.-]+/).map((w) => w.replace(/:$/, '')));
        }
      }
      if (!on && /sh:/.test(l)) always.push(l);
      if (/^includes:/.test(l)) more = true;
      const v = on ? null : /^\s+["']?([\w-]+)["']?:\s*(\S.*)$/.exec(l);
      if (v) values.set(v[1]!, v[2]!);
    }
    first = 'default';
  } else
    for (const l of text
      .replace(/\\\n/g, ' ')
      .replace(/\$[({]RM[)}]/g, 'rm -f')
      .replace(/\$[({]MAKE[)}]/g, 'make')
      .replace(/\$[({]SHELL[)}]/g, 'sh')
      .split('\n')) {
      if (into !== null) {
        if (/^\s*endef\b/.test(l)) into = null;
        else values.set(into, `${values.get(into) ?? ''}\n${l}`);
        continue;
      }
      into = /^\s*(?:override\s+|export\s+)*define\s+([\w.-]+)/.exec(l)?.[1] ?? null;
      if (into !== null && name !== 'just') continue;
      into = null;
      if (
        name === 'just'
          ? /^(import|mod)\??\s/.test(l)
          : /^\s*(-?include|sinclude|-?load)\b|^\s*(export\s+|override\s+)*(\.RECIPEPREFIX|MAKEFLAGS|MAKEFILES)\b/.test(
              l,
            )
      )
        more = true;
      // with other places to look for programs in, a name says nothing
      if (name !== 'just' && /(^|[\s:])PATH\s*[:?+!]{0,3}=/.test(l) && !/node_modules\/\.bin/.test(l))
        more = true;
      // a condition in the middle of a recipe does not end it
      if (name !== 'just' && /^\s*(ifeq|ifneq|ifdef|ifndef|else|endif)\b/.test(l)) {
        if (/\$[({]\s*(shell|eval|call)\b/.test(l)) always.push(l);
        continue;
      }
      const m = /^(?!\s|#|\.PHONY)([^=]*?)::?(?!=)(.*)$/.exec(l);
      // $(shell ...) among what a target needs runs as the file is read
      if (m && name !== 'just' && /\$[({]\s*(shell|eval|call)\b/.test(l)) always.push(l);
      if (m && !/^\s*(set|export|alias|mod|import)\s/.test(l)) {
        const heads =
          name === 'just' ? [m[1]!.trim().replace(/^@/, '').split(/\s+/)[0]!] : m[1]!.trim().split(/\s+/);
        now = heads.map((h) => {
          const x = rules.get(h) ?? { needs: [], body: [], raw: [] };
          rules.set(h, x);
          return x;
        });
        // a rule for the file itself, for a pattern or for an ending may run for any target
        if (name !== 'just' && heads.some((h) => /[%$]|^\.|^(GNU)?[Mm]akefile$/.test(h)))
          now.push({ needs: [], body: always, raw: [] });
        if (name !== 'just') for (const h of heads) if (/[%$]|^\./.test(h)) wide.add(h);
        // test: X = rm, a value for this target only
        const own = /^\s*(?:(?:export|override|private)\s+)*([\w.-]+)\s*[:?+!]{0,3}=\s*(.*)$/.exec(m[2]!);
        if (own && name !== 'just') {
          values.set(own[1]!, `${values.get(own[1]!) ?? ''} ${own[2]}`);
          continue;
        }
        const [needs, inline] = m[2]!.split(';');
        for (const x of now) {
          x.needs.push(...needs!.split(/[\s(){}$]+/).filter(Boolean));
          if (name !== 'just') x.raw.push(needs!);
          if (inline) x.body.push(inline);
        }
        if (!first && !/^\.|%/.test(heads[0]!)) first = heads[0]!;
      } else if (/^\s/.test(l) || l === '') for (const x of now) x.body.push(l);
      else {
        if (!l.startsWith('#')) now = [];
        // $(shell ...) and the like run as the file is read, and every recipe runs in the shell that is set
        if (/\$[({]\s*(shell|eval)\b|!=|`|^\s*set\s+shell|\bSHELL(FLAGS)?\b/.test(l)) always.push(l);
      }
      const set = /^\s*(?:export\s+|override\s+)*([\w.-]+)\s*[:?+!]{0,3}=\s*(.*)$/.exec(l);
      if (set) values.set(set[1]!, `${values.get(set[1]!) ?? ''} ${set[2]}`);
      if (/^\.DEFAULT_GOAL\s*:?=\s*([\w.-]+)/.test(l)) first = /=\s*([\w.-]+)/.exec(l)![1]!;
    }
  /** the same lines, and the value of every variable they name */
  const full = (lines: string[]): string[] | null => {
    const out = [...lines];
    // $(R)$(M) is rm when r and m are in them
    for (const l of lines) {
      let s = l;
      for (let i = 0; i < 6 && s.length < 20_000 && /\$[({][\w.-]+[)}]/.test(s); i++)
        s = s.replace(/\$[({]([\w.-]+)[)}]/g, (_, n: string) => (values.get(n) ?? '').trim());
      if (s !== l) out.push(s);
    }
    const used = new Set<string>();
    for (let i = 0; i < out.length && out.length < 5000; i++)
      for (const v of /[${]/.test(out[i]!)
        ? out[i]!.split(/[^\w.-]+/).map((w) => w.replace(/^\.+/, ''))
        : []) {
        if (!used.has(v) && values.has(v)) out.push(values.get(v)!);
        used.add(v);
      }
    return out.length < 5000 ? out : null;
  };
  /** $(X) on its own is the list X. Anything else with a $, a : or a % in it is worked out by make, so any rule of the file may be meant. */
  const odd = (s: string): boolean =>
    /[$:%]/.test(
      s.replace(/(^|\s)\$[({][\w.-]+[)}](?=\s|$)/g, ' ').replace(/(^|\s)[\w./-]+:[\w./:-]*(?=\s|$)/g, ' '),
    );
  const ready = full(always);
  return {
    first,
    always: (ready ?? []).join('\n'),
    has: (t) => rules.has(t),
    of(t) {
      if (!rules.has(t) || more || !ready) return null;
      const seen = new Set<string>();
      // a name, and whether make looks for a rule of that name: one a target needs, or one handed to make again
      const todo: [string, boolean][] = [[t, true], ...[...wide].map((h): [string, boolean] => [h, true])];
      const all = (): unknown => todo.push(...[...rules.keys()].map((r): [string, boolean] => [r, true]));
      const out: string[] = [];
      const known = (w: string): boolean => rules.has(w) || values.has(w);
      while (todo.length && seen.size < 800) {
        const [n, asked] = todo.shift()!;
        if (seen.has(`!${n}`) || seen.has(asked ? `!${n}` : n)) continue;
        const again = seen.has(n);
        seen.add(asked ? `!${n}` : n);
        // what a target needs can be the name of a list
        const v = values.get(n) ?? '';
        if (asked && odd(v)) all();
        for (const w of v.split(/[\s(){}$]+/)) if (known(w)) todo.push([w, asked]);
        const x = rules.get(n);
        if (!x) continue;
        if (x.raw.some(odd)) all();
        if (!again) out.push(...x.body);
        for (const w of x.needs) if (known(w)) todo.push([w, true]);
        // $(MAKE) other
        for (const b of x.body) {
          const call = name === 'just' || name === 'task' ? null : /(?:^|[\s;&|(@+-])g?make\b(.*)$/.exec(b);
          if (call && odd(call[1]!.replace(/\s(-C|--directory)[\s=]*\S+/g, ' '))) all();
          for (const w of b.split(/[\s;&|(){}$]+/)) if (w !== n && known(w)) todo.push([w, !!call]);
        }
      }
      if (todo.some(([n, asked]) => !seen.has(`!${n}`) && (asked || !seen.has(n)))) return null;
      // a line that is only $(shell ...) is run as whatever comes out of it
      if (out.some((l) => /^\s*[@+-]*\s*\$[({]\s*(shell|eval|file)\b/.test(l))) return null;
      return full(out)?.join('\n') ?? null;
    },
  };
}
/** Build tools whose first words name the task. */
function named(name: string, args: Word[], ctx: Ctx): Part {
  if (args.length && args.every((a) => /^(--version|-v|-version)$/.test(a.value)))
    return part('read.files', `${name} --version`, { scope: 'repo' });
  if (name === 'bundle' && args[0]?.value === 'exec') {
    const w = args[1];
    if (!w || w.glob || w.tilde || w.value.startsWith('-'))
      return unknown('bundle exec', 'nothing it can read to run');
    const p = program(w.value, args.slice(1), ctx, false);
    return (Array.isArray(p) ? p[0] && worst(p) : p) ?? unknown('bundle exec', 'nothing to run');
  }
  const takes: Record<string, RegExp> = {
    dotnet: /^(-c|--configuration|-f|--framework)$/,
    mvn: /^(-pl|-P)$/,
    mvnd: /^(-pl|-P)$/,
    gradle: /^(-x|--exclude-task)$/,
    mix: /^--only$/,
  };
  const pos: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const v = args[i]!.value;
    if (!v.startsWith('-')) {
      if (args[i]!.glob || args[i]!.tilde) return unknown(name, 'a pattern');
      pos.push(v);
    } else if (takes[name]?.test(v)) {
      if (!/^[\w.:][\w.:,-]*$/.test(args[++i]?.value ?? '')) return unknown(name, `the option ${v}`);
    } else if (
      !/^(-q|--quiet|--info|--stacktrace|--no-daemon|--parallel|-B|-T\d+|-DskipTests|--offline|--no-restore|--no-build|-v|--verbose|--continue|--trace|--seed=\d+|--failed|-am|--no-color)$/.test(
        v,
      )
    )
      return unknown(name, `the option ${v.slice(0, 24)}`);
  }
  const t = pos[0];
  if (!t) return unknown(name, 'nothing to do');
  if (name === 'dotnet' && t === 'nuget') return part('release.publish', 'dotnet nuget');
  if (name === 'composer' && /^(require|install|update|remove)$/.test(t))
    return pos.slice(1).every((p) => /^[a-z0-9_.-]+\/[a-z0-9_.-]+(:[\w.^~*@-]+)?$/i.test(p))
      ? (composer(t, ctx, true) ??
          part('shell.install_deps', `${name} ${t}`, { scope: 'repo', what: pos.slice(1).sort().join(' ') }))
      : unknown(name, 'a package it cannot read');
  if (name === 'bundle')
    return t === 'install' && pos.length === 1
      ? part('shell.install_deps', 'bundle install', { scope: 'repo', ...ownTasks(name, ctx) })
      : unknown(name, `bundle ${t.slice(0, 24)}`);
  // after the command, these take files
  let tasks = pos;
  if (/^(dotnet|mix|swift)$/.test(name)) {
    const bad = argsStay(
      pos.slice(1).map((value) => ({ ...HERE, value })),
      ctx,
    );
    if (bad || (name === 'swift' && pos.length > 1)) return unknown(name, bad ?? `swift ${t.slice(0, 24)}`);
    tasks = [t];
  }
  if (name === 'composer') {
    const own = composer(t, ctx);
    if (own) return own;
  }
  const types = tasks.map((p) => taskType(name, p));
  const worstType = types.sort((a, b) => actionType(b).risk - actionType(a).risk)[0]!;
  if (types.includes('unknown') && actionType(worstType).grantable !== 'never')
    return unknown(name, `${name} ${t.slice(0, 24)}`);
  const own = ownTasks(name, ctx);
  // without one here, rake goes looking for it in the folders above this repo
  if (name === 'rake' && ctx.host && !own.script && !own.blocked)
    return unknown('rake', 'no file to read the tasks from');
  return part(worstType, `${name} ${/^[\w.]{1,24}$/.test(t) ? t : '<task>'}`, {
    scope: 'repo',
    what: args.map((a) => a.value).join(' '),
    ...own,
  });
}
function ownTasks(name: string, ctx: Ctx): Partial<Part> {
  const own = saysTasks(name, ctx);
  const blocked = own.fresh
    ? JUST
    : ctx.shared.moved
      ? LATER
      : dangerIn(own.texts)
        ? 'the file its tasks are written in also does something that is always asked'
        : null;
  return {
    ...(own.texts.length ? { script: hash(own.texts.join('\n')), maybe: seemsIn(own.texts) } : {}),
    ...(blocked ? { blocked } : {}),
  };
}
/** The files in which the tasks of a tool are written. They are not taken apart: with another text in them, a task is a first time again. */
function saysTasks(name: string, ctx: Ctx): { texts: string[]; fresh: boolean } {
  const { host, place } = ctx;
  if (!host || !place.root) return { texts: [], fresh: false };
  const files: Record<string, string[]> = {
    rake: ['Rakefile', 'rakefile', 'Rakefile.rb', 'rakefile.rb'],
    gradle: ['build.gradle', 'build.gradle.kts', 'settings.gradle', 'settings.gradle.kts', 'gradlew'],
    bundle: ['Gemfile'],
    mvn: ['pom.xml'],
    mvnd: ['pom.xml'],
    sbt: ['build.sbt'],
    mix: ['mix.exs'],
  };
  const dirs = [...new Set([realOf(place.cwd, host), realOf(place.root, host)])];
  const at = dirs.flatMap((d) => (files[name] ?? []).map((f) => join(d, f)));
  // in these every project below has a file of its own
  if (/^(gradle|mvnd?)$/.test(name)) {
    const all = below(realOf(place.root, host), ctx);
    if (!all) throw new Unread('more folders than it can look through');
    at.push(...all.flatMap((d) => files[name]!.map((f) => join(d, f))).filter((p) => !at.includes(p)));
  }
  if (name === 'rake')
    for (const d of dirs.flatMap((x) => [join(x, 'rakelib'), join(x, 'lib/tasks')]))
      at.push(...(host.list?.(d) ?? []).filter((f) => f.endsWith('.rake')).map((f) => join(d, f)));
  const texts: string[] = [];
  for (const p of at) {
    const text = host.read(p, 512_000);
    if (text === null && host.kind(p) !== null) throw new Unread(`${p.split('/').at(-1)} could not be read`);
    if (text !== null) texts.push(text);
  }
  return { texts, fresh: at.some((p) => ctx.shared.wrote.has(p)) };
}
/** A script of composer.json, or with `installing` the ones it runs by itself then. null when there is none. */
function composer(task: string, ctx: Ctx, installing = false): Part | null {
  const own = up(ctx, 'composer.json');
  if (!own) return null;
  const scripts = Object.fromEntries(
    Object.entries((JSON.parse(own.text).scripts ?? {}) as Record<string, unknown>).map(([k, v]) => [
      k,
      [v]
        .flat()
        .filter((x) => typeof x === 'string')
        .join('\n')
        .replace(/(^|\s)@(?=[\w:-])/g, '$1'),
    ]),
  );
  const names = installing ? Object.keys(scripts).filter((n) => /^(pre|post)-/.test(n)) : [task];
  if (!names.some((n) => Object.hasOwn(scripts, n))) return null;
  const led = follow(
    calls(scripts, names).map((text) => ({ text, dir: own.dir })),
    ctx,
  );
  const danger = dangerIn(led.texts);
  const blocked =
    led.fresh || ctx.shared.wrote.has(join(own.dir, 'composer.json'))
      ? JUST
      : ctx.shared.moved
        ? LATER
        : led.lost;
  const type = installing ? 'shell.install_deps' : scriptType(task);
  return part(
    danger && actionType(type).grantable !== 'never' ? danger : type,
    `composer ${installing ? task : scriptShape(task)}`,
    {
      scope: 'repo',
      scriptName: task,
      script: hash(led.texts.join('\n')),
      maybe: seemsIn(led.texts),
      ...(blocked ? { blocked } : {}),
    },
  );
}
function taskType(name: string, full: string): string {
  // in these a task is written project:task; in the others the whole name is the name of one task
  let p = full;
  if (/^(gradle|sbt)$/.test(name)) {
    if (!/^:?([\w-]+[:/])*[\w-]+$/.test(full)) return 'unknown';
    p = full.split(/[:/]/).at(-1)!;
  } else if (/^mvnd?$/.test(name) && full.includes(':')) {
    return /^(surefire:test|failsafe:(verify|integration-test))$/.test(full)
      ? 'shell.test'
      : /^(spotless:(check|apply)|checkstyle:check|formatter:(format|validate))$/.test(full)
        ? 'shell.lint_format'
        : /^(dependency:(tree|list)|help:effective-pom|versions:display-[\w-]+)$/.test(full)
          ? 'read.files'
          : /deploy|release|publish|push|upload/i.test(full)
            ? 'release.publish'
            : 'unknown';
  } else if (/^(rake|composer|mix)$/.test(name)) {
    if (!/^[\w:.-]{1,60}$/.test(full)) return 'unknown';
    if (/migrat|^db[:.]|^ecto\./i.test(full)) return 'db.migrate';
    const own = scriptType(full.replace(/\./g, ':'));
    if (
      actionType(own).grantable === 'never' ||
      (own !== 'shell.run_script' && !/^(compile|package|jar)$/.test(full))
    )
      return own;
  } else if (!/^[\w.-]{1,60}$/.test(full)) return 'unknown';
  // compileAndRelease is two tasks in one name
  if (/[a-z0-9]And[A-Z]/.test(p)) {
    const all = p
      .split(/And(?=[A-Z])/)
      .map((x) =>
        taskType(name === 'gradle' || name === 'sbt' ? 'dotnet' : name, x[0]!.toLowerCase() + x.slice(1)),
      );
    return all.includes('unknown') && all.every((x) => actionType(x).grantable !== 'never')
      ? 'unknown'
      : all.sort((a, b) => actionType(b).risk - actionType(a).risk)[0]!;
  }
  // testAndPublish, compileAndDeploy
  if (/publish|deploy|upload|push|promote|rollout|notify/i.test(p)) return 'release.publish';
  if (/migrat/i.test(p)) return 'db.migrate';
  if (/clean|wipe|purge|destroy|delete/i.test(p)) return 'shell.delete';
  return /^(test|check|verify|androidtest.*|connected.*test|test\w*)$/i.test(p)
    ? 'shell.test'
    : /^(build|assemble\w*|compile\w*|package|jar|classes|restore)$/i.test(p)
      ? name === 'swift' && p === 'package'
        ? 'unknown'
        : 'shell.build'
      : /^(lint\w*|format|fmt|spotless\w*|ktlint\w*|credo|style)$/i.test(p)
        ? 'shell.lint_format'
        : /^(publish\w*|deploy\w*|release|install|upload\w*|pack|push)$/i.test(p)
          ? 'release.publish'
          : /^clean\w*$/i.test(p)
            ? 'shell.delete'
            : /^(run|bootrun|phx\.server|server|dev|watch)$/i.test(p)
              ? 'shell.run_script'
              : /migrat|^db[:.]|^ecto\./i.test(p)
                ? 'db.migrate'
                : 'unknown';
}

const MAIN =
  /^(main|master|trunk|mainline|develop|dev|development|staging|stage|live|gh-pages|(prod|production|deploy|release|hotfix)([-/_.].*)?|stable|next|canary)$/i;
const REF = /^(?!-)(?!.*\.\.)(?!.*@\{)[\w./@#+-]{1,120}$/;
/**
 * `git add -A` takes everything git was not told to leave out. When a .env lies there and no .gitignore names it, that is one step from sending it away.
 * Says which file, or null.
 */
/** Made to be shown: names without values. */
const SHOWN = /[._-](example|sample|template|dist|defaults?)(\.\w+)?$/i;
function unguarded(ctx: Ctx, adds: { from: string; like?: RegExp }[]): string | null {
  const { host, place } = ctx;
  if (!host || !place.root) return null;
  const root = realOf(place.root, host);
  const books = new Map<string, { out: boolean; only: boolean; re: RegExp }[]>();
  const rules = (d: string): { out: boolean; only: boolean; re: RegExp }[] => {
    let own = books.get(d);
    if (!own)
      books.set(
        d,
        (own = [
          host.read(join(d, '.gitignore'), 200_000) ?? '',
          ...(d === root ? [host.read(join(d, '.git/info/exclude'), 200_000) ?? ''] : []),
        ]
          .flatMap((x) => x.split('\n'))
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith('#'))
          .map((l) => {
            const s = l.replace(/^!/, '');
            const bare = s.replace(/\/$/, '');
            // a rule with a slash in it counts from its own folder, /.env as well
            const re = bare
              .replace(/^\//, '')
              .replace(/[.+^${}()|\\[\]]/g, '\\$&')
              .replace(/(^|\/)\*\*(?=\/|$)/g, '$1§')
              .replace(/\*+/g, '[^/]*')
              .replace(/\?/g, '[^/]')
              .replace(/§\//g, '(?:.*/)?')
              .replace(/§/g, '.*');
            return {
              out: !l.startsWith('!'),
              only: s.endsWith('/'),
              re: new RegExp(`^${bare.includes('/') ? '' : '(?:.*/)?'}${re}$`),
            };
          })),
      );
    return own;
  };
  const left = (p: string, dir: boolean): boolean => {
    let out = false;
    for (let d = root; ; d = p.slice(0, p.indexOf('/', d.length + 1))) {
      const rel = p.slice(d.length + 1);
      for (const r of rules(d)) if ((!r.only || dir) && r.re.test(rel)) out = r.out;
      if (!rel.includes('/')) return out;
    }
  };
  for (const { from, like } of adds) {
    if (from !== root && !inside(from, root)) continue;
    const dirs = host.list ? below(from, ctx, (d) => left(d, true)) : [from];
    if (!dirs) return 'takes in more folders than it can look through';
    for (const d of dirs)
      for (const f of host.list?.(d)?.filter((n) => isSecret(n) && !SHOWN.test(n)) ?? [
        '.env',
        '.env.local',
        '.env.development',
        '.env.production',
        '.env.development.local',
        '.envrc',
      ]) {
        const p = join(d, f);
        if (host.kind(p) === 'file' && (!like || like.test(p)) && !left(p, false))
          return 'would take in a .env that git is not told to leave out';
      }
  }
  return null;
}
/** Is the shell in a repo of its own inside this one? */
function nested(ctx: Ctx): boolean {
  if (!ctx.host || !ctx.place.root) return false;
  const root = realOf(ctx.place.root, ctx.host);
  for (
    let d = realOf(ctx.place.cwd, ctx.host);
    d !== root && inside(d, root);
    d = d.slice(0, d.lastIndexOf('/')) || '/'
  )
    if (ctx.host.kind(join(d, '.git')) !== null) return true;
  return false;
}
/**
 * The options of the git commands that only look. Some of them write a file, start a program, or open what git was told to leave alone,
 * and every word may name a file, in this repo or outside it. Says what is wrong, or null.
 */
function peeks(s: string, rest: Word[], ctx: Ctx): Part | null {
  const sh = `git ${s}`;
  const danger = [
    '--output',
    '--ext-diff',
    '--textconv',
    '--open-files-in-pager',
    '--exec',
    '--upload-pack',
    '--no-index',
    '--contents',
    '--filters',
    '--order-file',
    '--untracked',
    '--no-exclude-standard',
    '--batch',
    '--batch-command',
    '--web',
    '--man',
    '--info',
  ];
  for (const w of rest) {
    const v = w.value;
    if (v === '--') continue;
    if (v.split(/[:=]/).some((x) => x && isSecret(x)) || isSecret(v))
      return part('secrets.touch', `${sh} <path>`, { why: 'a file that holds secrets' });
    if (v.startsWith('--')) {
      const n = v.split('=')[0]!;
      if (n.length < 5) return unknown(sh, `the option ${n}`);
      if (danger.some((d) => d.startsWith(n)) && !/^--(no-ext-diff|no-textconv|text)$/.test(n))
        return unknown(sh, `the option ${n}`);
      const at = v.slice(n.length + 1);
      if (/^[~/]|(^|\/)\.\.(\/|$)/.test(at) && look(at, ctx.place, ctx.host).scope !== 'repo')
        return unknown(sh, 'files outside this repo');
      continue;
    }
    if (s === 'grep' && /^-\w*f/.test(v)) return unknown(sh, 'patterns from a file');
    if (s === 'grep' && /^-\w*O/.test(v)) return unknown(sh, 'opens files in a program');
    if (/^-O/.test(v)) return unknown(sh, 'the option -O');
    if (v.startsWith('-')) continue;
    if (w.glob && (climbs(v) || /env|secret|key|pem|cred/i.test(v)))
      return unknown(sh, 'a pattern that could match secrets');
    // :(icase).ENV and the like; only leaving files out is simple enough to follow
    if (/^:\(/.test(v) && !/^:\((exclude|top)(,(exclude|top))*\)/.test(v))
      return unknown(sh, 'a path it cannot read');
    if (w.tilde || /^\/|(^|\/)\.\.(\/|$)/.test(v)) {
      const p = look(v, ctx.place, ctx.host);
      if (p.scope !== 'repo') return unknown(sh, 'files outside this repo');
    }
  }
  return null;
}
function git(all: Word[], ctx0: Ctx): Part | Part[] {
  let a = all;
  let ctx = ctx0;
  let blocked: string | undefined;
  for (;;) {
    const f = a[0]?.value;
    if (!f?.startsWith('-')) break;
    if (f === '--no-pager' || f === '-P' || f === '--no-optional-locks') {
      a = a.slice(1);
      continue;
    }
    if (f === '--version') return part('read.git', 'git --version', { scope: 'repo' });
    if (f === '-C' && a[1] && !a[1].glob) {
      const p = look(a[1].value, ctx.place, ctx.host);
      if (p.scope !== 'repo') blocked = 'another repo';
      ctx = { ...ctx, place: { ...ctx.place, cwd: p.abs } };
      a = a.slice(2);
      continue;
    }
    return unknown('git', `the option ${f.slice(0, 24)}`);
  }
  const s = a[0]?.value ?? '';
  const rest = a.slice(1);
  const sh = `git ${s}`;
  if (nested(ctx)) blocked = 'another repo';
  const one = (p: Part): Part => (blocked ? { ...p, blocked, scope: 'outside' } : p);
  const val = rest.map((w) => w.value);
  if (
    /^(status|diff|log|show|blame|rev-parse|ls-files|ls-tree|describe|shortlog|cat-file|rev-list|merge-base|name-rev|for-each-ref|count-objects|grep|whatchanged|cherry|diff-tree|diff-files|diff-index|check-ignore|range-diff|show-ref|show-branch|symbolic-ref|reflog|version|help|ls-remote|annotate)$/.test(
      s,
    )
  ) {
    if (s === 'reflog' && rest[0] && !/^(show|-.*|HEAD.*)$/.test(val[0]!))
      return part('git.rewrite', 'git reflog <arg>');
    if (
      s === 'symbolic-ref' &&
      (rest.filter((w) => !w.value.startsWith('-')).length !== 1 ||
        !val.every((v) => !v.startsWith('-') || /^(--short|-q|--quiet|--no-recurse)$/.test(v)))
    )
      return part('git.rewrite', sh);
    if (s === 'help' && val.some((v) => !/^[a-z][a-z-]*$/.test(v))) return unknown(sh, 'an option');
    const odd = peeks(s, rest, ctx);
    if (odd) return odd;
    // it asks the server, so it is what fetching is
    if (s === 'ls-remote') {
      const at = val.filter((v) => !v.startsWith('-'));
      const odd = val.find(
        (v) =>
          v.startsWith('-') &&
          !/^(-h|--heads|-b|--branches|-t|--tags|--refs|-q|--quiet|--symref|--exit-code|--sort=[\w:-]+)$/.test(
            v,
          ),
      );
      if (odd) return unknown(sh, `the option ${odd.slice(0, 24)}`);
      return (at[0] && !remoteName(at[0], ctx)) || !at.every((v) => /^[\w./*-]+$/.test(v))
        ? unknown(sh, at.length > 1 ? 'another address' : noRemote(at[0]))
        : one(
            part('git.sync', tidy([sh, at.length ? '<remote>' : '']).trim(), {
              scope: 'repo',
              what: at[0] ?? '',
            }),
          );
    }
    return one(
      part(
        'read.git',
        tidy([
          sh,
          ...rest.map((w) =>
            /^--?[a-z][a-z-]{0,24}$/.test(w.value) ? w.value : w.value === '--' ? '--' : '<ref>',
          ),
        ]),
        { scope: 'repo' },
      ),
    );
  }
  switch (s) {
    case 'branch': {
      if (
        !rest.length ||
        val.every((v) =>
          /^(-a|-r|-v|-vv|--all|--remotes|--list|-l|--show-current|--merged|--no-merged|--sort=[\w-]+|--format=.*|--contains|--verbose)$/.test(
            v,
          ),
        )
      )
        return one(
          part('read.git', tidy([sh, ...val.filter((v) => /^--?[a-z-]+$/.test(v))]), { scope: 'repo' }),
        );
      if (
        val.some(
          (v) =>
            /^(-d|-D|-f|-M|-C|--delete|--force|--move|--copy|-m|-c|-u|--unset-upstream|--edit-description)$/.test(
              v,
            ) || v.startsWith('--set-upstream'),
        )
      )
        return part('git.rewrite', 'git branch <flag>', { why: 'deletes, renames or moves a branch' });
      return rest.length <= 2 && val.every((v) => REF.test(v))
        ? one(part('git.branch', 'git branch <branch>', { scope: 'repo' }))
        : unknown(sh, 'a branch command it cannot read');
    }
    case 'switch':
    case 'checkout': {
      const make = val.findIndex((v) => v === '-c' || v === '-b' || v === '--create');
      if (
        val.some((v) =>
          /^(-C|-B|-f|--force|--discard-changes|--orphan|--detach|-d|--ours|--theirs|-p|--patch|-m|--merge|--force-create)$/.test(
            v,
          ),
        )
      )
        return part('git.rewrite', `${sh} <flag>`, { why: 'can throw changes away' });
      if (make >= 0) {
        const x = val.filter((_, i) => i !== make);
        const t = x.filter((v) => !/^(-q|--quiet|--no-track|-t|--track)$/.test(v));
        if (t.length < 1 || t.length > 2 || !t.every((v) => REF.test(v)))
          return unknown(sh, 'a branch name it cannot read');
        ctx0.branch = t[0]!;
        ctx0.shared.made.add(t[0]!);
        // from another place, so with other files
        if (t.length > 1) ctx0.shared.moved = true;
        return one(part('git.branch', `${sh} -b <branch>`, { scope: 'repo' }));
      }
      if (val.includes('--') || val.includes('.'))
        return part('git.rewrite', `${sh} -- <path>`, { why: 'throws away changes in files' });
      const t = val.filter((v) => !/^(-q|--quiet|-)$/.test(v));
      ctx0.shared.moved = true;
      if (val.includes('-') && !t.length) {
        ctx0.branch = null;
        return one(part('git.branch', `${sh} -`, { scope: 'repo' }));
      }
      if (t.length !== 1 || !REF.test(t[0]!)) return unknown(sh, 'a branch name it cannot read');
      if (s === 'checkout') {
        const root = ctx.place.root;
        if (
          !ctx.host?.isBranch ||
          !root ||
          !ctx.host.isBranch(root, t[0]!) ||
          ctx.host.kind(join(ctx.place.cwd, t[0]!))
        )
          return part('git.rewrite', 'git checkout <ref>', {
            why: 'could be a file, and throw its changes away',
          });
      }
      ctx0.branch = t[0]!;
      return one(part('git.branch', `${sh} <branch>`, { scope: 'repo' }));
    }
    case 'add':
    case 'stage': {
      const r = scan(rest, N('-A --all -u --update -v --verbose -N --intent-to-add -n --dry-run'));
      if (!r.ok) return unknown(sh, r.why);
      for (const w of r.pos) {
        // :(icase).ENV is .env, and a file called -f would be an option
        if (
          (w.value.startsWith(':') && !/^:([!^]|\(exclude\))/.test(w.value)) ||
          (w.glob && (w.value === '*' || climbs(w.value)))
        )
          return unknown(sh, 'a path it cannot read');
        const p = look(w.value.replace(/[*?]/g, 'x'), ctx.place, ctx.host);
        if (p.secret) return part('secrets.touch', `${sh} <path>`, { why: 'a file that holds secrets' });
        if (p.scope !== 'repo') return unknown(sh, 'a path outside this repo');
        if (w.glob && matches(w.value, ctx.place, ctx.host)?.some((m) => look(m, ctx.place, ctx.host).secret))
          return part('secrets.touch', `${sh} <path>`, { why: 'a pattern that matches a file with secrets' });
      }
      const here = realOf(ctx.place.cwd, ctx.host);
      const adds: { from: string; like?: RegExp }[] = r.pos.length
        ? []
        : [{ from: realOf(ctx.place.root ?? here, ctx.host) }];
      for (const w of r.pos) {
        if (w.value.startsWith(':')) {
          if (r.pos.every((x) => x.value.startsWith(':'))) adds.push({ from: here });
          continue;
        }
        // git reads * ? and [ itself, also between quotes, and there * stands for / as well
        const at = w.value.search(/[*?[]/);
        if (at < 0) adds.push({ from: look(w.value, ctx.place, ctx.host).abs });
        else
          adds.push({
            from: look(w.value.slice(0, w.value.lastIndexOf('/', at) + 1) || '.', ctx.place, ctx.host).abs,
            like: new RegExp(
              `^${join(here, w.value.replace(/^\.\//, ''))
                .replace(/[.+^${}()|\\]/g, '\\$&')
                .replace(/\[[^\]]*\]?/g, '.')
                .replace(/\*+/g, '.*')
                .replace(/\?/g, '.')}(/.*)?$`,
            ),
          });
      }
      const dirs = adds.filter((x) => x.like || !ctx.host || ctx.host.kind(x.from) === 'dir');
      const bare = !r.pos.length && !['-A', '--all'].some((x) => r.flags.has(x));
      const bad =
        bare || ['-n', '--dry-run', '-u', '--update'].some((x) => r.flags.has(x))
          ? null
          : unguarded(ctx, dirs);
      if (bad) return part('secrets.touch', `${sh} <path>`, { why: bad });
      return one(part('git.commit', tidy([sh, ...r.shape, ...r.pos.map(() => '<path>')]), { scope: 'repo' }));
    }
    case 'commit': {
      if (val.some((v) => /^--am/.test(v)))
        return part('git.rewrite', 'git commit --amend', { why: 'changes the last commit' });
      if (val.some((v) => v === '-n' || v === '--no-verify'))
        return unknown('git commit --no-verify', 'skips the checks');
      const r = scan(
        rest,
        N(
          '-a --all -q --quiet -v --verbose -s --signoff -S --gpg-sign --no-edit --allow-empty --allow-empty-message --no-gpg-sign -o -i',
          '-m --message --trailer',
          '-F --file',
        ),
      );
      if (!r.ok) return unknown(sh, r.why);
      if (!r.flags.has('-m') && !r.flags.has('--message') && !r.flags.has('-F') && !r.flags.has('--file'))
        return unknown(sh, 'opens an editor');
      const bad = argsStay([...r.pos, ...r.paths.filter((w) => w.value !== '-')], ctx);
      if (bad) return unknown(sh, bad);
      return one(
        part(
          'git.commit',
          tidy([sh, ...r.shape.map((x) => (x === '<val>' ? '<str>' : x)), ...r.pos.map(() => '<path>')]),
          { scope: 'repo' },
        ),
      );
    }
    case 'restore': {
      if (
        val.includes('--staged') &&
        !val.some((v) => /^(--worktree|-W|-SW|-WS)$/.test(v) || v.startsWith('--source') || v === '-s')
      ) {
        const r = scan(rest, N('--staged -S -q --quiet'));
        if (r.ok && !argsStay(r.pos, ctx))
          return one(part('git.commit', 'git restore --staged <path>', { scope: 'repo' }));
      }
      return part('git.rewrite', 'git restore <path>', { why: 'throws away changes in files' });
    }
    case 'fetch':
    case 'pull': {
      const r = scan(
        rest,
        N('--all --prune -p --tags -t -q --quiet -v --verbose --ff-only --no-rebase --ff', '--depth'),
      );
      if (!r.ok) return unknown(sh, r.why);
      if (
        r.pos.length > 2 ||
        !r.pos.every((w) => REF.test(w.value) && !/:/.test(w.value)) ||
        (r.pos[0] && !remoteName(r.pos[0].value, ctx))
      )
        return unknown(sh, noRemote(r.pos[0]?.value));
      if (s === 'pull') ctx0.shared.moved = true;
      return one(
        part('git.sync', tidy([sh, ...r.shape, ...r.pos.map((_, i) => (i ? '<branch>' : '<remote>'))]), {
          scope: 'repo',
          what: r.pos[0]?.value ?? '',
        }),
      );
    }
    case 'push':
      return one(push(rest, ctx0, ctx));
    case 'tag':
      return !rest.length ||
        (val.every((v) => /^(-l|--list|-n\d*|--sort=[\w:-]+|(?!-)[\w.*-]+)$/.test(v)) &&
          (val.some((v) => /^(-l|--list|-n\d*)$/.test(v)) || val.every((v) => v.startsWith('--sort='))))
        ? one(part('read.git', 'git tag', { scope: 'repo' }))
        : part('release.publish', 'git tag <tag>', { why: 'tags a version' });
    case 'remote':
      return !rest.length ||
        (val.length === 1 && /^(-v|--verbose|show)$/.test(val[0]!)) ||
        (val[0] === 'get-url' && val.length === 2 && /^[\w-]+$/.test(val[1]!))
        ? one(part('read.git', 'git remote', { scope: 'repo' }))
        : unknown('git remote <cmd>', 'changes where code is sent');
    case 'stash':
      return /^(list|show)$/.test(val[0] ?? '')
        ? (peeks('stash', rest.slice(1), ctx) ??
            one(part('read.git', `git stash ${val[0]}`, { scope: 'repo' })))
        : /^(drop|clear)$/.test(val[0] ?? '')
          ? part('git.rewrite', `git stash ${val[0]}`)
          : unknown('git stash', 'puts work aside');
    case 'config':
      return (val[0] === '--get' || val[0] === 'get') &&
        val.length === 2 &&
        /^(user\.(name|email)|init\.defaultbranch|core\.(editor|autocrlf|ignorecase)|remote\.origin\.url|branch\.[\w/-]+\.(remote|merge))$/i.test(
          val[1]!,
        )
        ? one(part('read.git', 'git config --get', { scope: 'repo' }))
        : part('system.outside', 'git config <key>', { why: "git's own settings" });
    case 'worktree':
      return val[0] === 'list'
        ? one(part('read.git', 'git worktree list', { scope: 'repo' }))
        : unknown('git worktree', 'another copy of the repo');
    case 'submodule':
      return val[0] === 'status'
        ? one(part('read.git', 'git submodule status', { scope: 'repo' }))
        : unknown('git submodule', 'fetches other code');
    case 'rm':
    case 'clean':
      return part('shell.delete', sh);
    case 'mv':
      return part('shell.move_copy', sh);
    case 'clone':
      return part('net.shell', sh, { why: 'downloads another repo' });
    case 'reset':
    case 'rebase':
    case 'filter-branch':
    case 'filter-repo':
    case 'update-ref':
    case 'gc':
    case 'prune':
    case 'replace':
    case 'revert':
    case 'cherry-pick':
    case 'am':
    case 'fast-import':
    case 'update-index':
      return part('git.rewrite', sh);
    case 'send-email':
    case 'request-pull':
      return part('people.send', sh);
  }
  return unknown('git <cmd>', s ? `git ${s.slice(0, 24)}` : 'git on its own');
}
/** A word git has no remote for is an address or a folder, and it would send the code there. */
const remoteName = (v: string, ctx: Ctx): boolean =>
  /^[\w-]+$/.test(v) &&
  (!ctx.host || !ctx.place.root || (ctx.host.isRemote?.(ctx.place.root, v) ?? v === 'origin'));
const noRemote = (v = ''): string =>
  /^[\w-]+$/.test(v) ? 'a remote this repo does not have' : 'another address';
function push(rest: Word[], state: Ctx, ctx: Ctx): Part {
  const val = rest.map((w) => w.value);
  const sh = 'git push';
  const unsure = (blocked: string, what = ''): Part =>
    part('git.push_branch', sh, { scope: 'repo', blocked, what, maybe: ['git.push_default'] });
  if (
    val.some(
      (v) =>
        /^(-f|--force|--force-with-lease|--force-if-includes|-d|--delete|--mirror|--prune)(=.*)?$/.test(v) ||
        (/^-[a-z]*[fd][a-z]*$/.test(v) && !v.startsWith('--')) ||
        /^--(for|del|mir|pru)/.test(v) ||
        /^\+/.test(v) ||
        /^:/.test(v),
    )
  )
    return part('git.rewrite', 'git push --force', { why: 'forces or deletes on the server' });
  if (val.some((v) => v === '--all' || v === '--branches')) return part('git.push_default', 'git push --all');
  if (val.some((v) => v === '--tags' || v === '--follow-tags'))
    return part('release.publish', 'git push --tags');
  const r = scan(rest, N('-u --set-upstream -q --quiet -v --verbose --porcelain --progress --no-progress'));
  const root = ctx.place.root;
  const main = (root && ctx.host?.defaultBranch?.(root)) || null;
  const toMain = (t: string): boolean => {
    const b = t.replace(/^(refs\/)?heads\//, '');
    return MAIN.test(b) || (!!main && b.toLowerCase() === main.toLowerCase());
  };
  const toItsMain = (): Part =>
    part('git.push_default', 'git push <remote> <main>', { why: 'the main branch' });
  // said in so many words, whatever else about it is unclear
  const places = val.filter((v) => !v.startsWith('-')).slice(1);
  if (places.some((v) => toMain(v.split(':').at(-1)!))) return toItsMain();
  if (!r.ok) return unsure(r.why);
  const remote = r.pos[0]?.value;
  if (remote && !remoteName(remote, ctx)) return unsure(noRemote(remote));
  if (r.pos.length > 2) return unsure('several branches at once');
  const now = state.branch !== undefined ? state.branch : (root && ctx.host?.branch?.(root)) || null;
  const said = r.pos[1]?.value ?? null;
  let target: string | null = said;
  if (said?.includes(':')) {
    const [from, to, more] = said.split(':');
    if (!from || !to || more !== undefined) return part('git.rewrite', 'git push <ref>');
    target = to;
  } else if (root && ctx.host?.pushesPlainly && !ctx.host.pushesPlainly(root))
    return unsure('git is set up to send it to another branch');
  if (target === 'HEAD' || target === '@' || target === null) target = now;
  if (/^(refs\/)?tags\//.test(target ?? '') || /^v?\d+\.\d+/.test(target ?? ''))
    return part('release.publish', 'git push <tag>');
  if (!target || !REF.test(target)) return unsure('which branch it would push');
  target = target.replace(/^(refs\/)?heads\//, '');
  if (toMain(target)) return toItsMain();
  // a name on its own may also be a tag
  if (
    target.startsWith('refs/') ||
    (target !== now &&
      !said?.includes(':') &&
      !state.shared.made.has(target) &&
      !(root && ctx.host?.isBranch?.(root, target)))
  )
    return unsure('a name it does not know as a branch', `${remote} ${target}`);
  return part(
    'git.push_branch',
    tidy([sh, ...r.shape, remote ? '<remote>' : '', r.pos[1] ? '<branch>' : ''].filter(Boolean)),
    { scope: 'repo', what: remote ?? '' },
  );
}
/** What a gh command that only looks could still do: open a browser, print the environment, or ask another server. */
function looksAround(sh: string, args: Word[], flows: boolean): Part | null {
  const asks = args.some((w) => /^(--jq|-\w*q)/.test(w.value));
  for (let i = 0; i < args.length; i++) {
    const v = args[i]!.value;
    if (/^--web(=|$)/.test(v) || (!flows && /^-[a-zA-Z]*w/.test(v))) return unknown(sh, 'opens a browser');
    if (asks && /\benv\b|\$\s*(ENV|__prog)/.test(v)) return unknown(sh, 'reads the environment');
    if (/^--hostname/.test(v)) return unknown(sh, 'another server');
    const repo = /^(-R|--repo)$/.test(v) ? (args[i + 1]?.value ?? '') : /^(?:-R|--repo=)(.+)$/.exec(v)?.[1];
    const at = repo ?? (v.startsWith('-') ? '' : v);
    const plain = at.replace(/^(https:\/\/)?github\.com\//, '');
    if (repo !== undefined ? !/^[\w.-]+\/[\w.-]+$/.test(plain) : /:\/\/|^git@/.test(plain))
      return unknown(sh, 'another server');
  }
  // gh repo view evil.example/a/b asks evil.example
  if (
    args[0]?.value === 'repo' &&
    args.slice(2).some((w) => !w.value.startsWith('-') && w.value.split('/').length > 2)
  )
    return unknown(sh, 'another server');
  return null;
}
function gh(args: Word[], ctx: Ctx): Part {
  const a = args[0]?.value ?? '';
  const b = args[1]?.value ?? '';
  const rest = args.slice(2);
  const sh = `gh ${a} ${/^[a-z-]{1,20}$/.test(b) ? b : ''}`.trim();
  const root = ctx.place.root;
  const mine = (): string | undefined => {
    if (args.some((w) => /^(-R|--repo)(=|$)/.test(w.value))) return 'another repo';
    const o = root && ctx.host?.remoteOwner?.(root);
    return o && ctx.host?.owners?.some((x) => x.toLowerCase() === o.toLowerCase())
      ? undefined
      : 'a repo you have not said is yours';
  };
  if (a === 'auth')
    return b !== 'status' || rest.some((w) => /^(--show-token|-[a-z]*t)/.test(w.value))
      ? part('secrets.touch', sh)
      : rest.every((w) => /^(--active|-a)$/.test(w.value))
        ? part('read.gh', sh, { scope: 'repo' })
        : unknown(sh, 'an option');
  if (/^(secret|variable|ssh-key|gpg-key)$/.test(a)) return part('secrets.touch', `gh ${a}`);
  if (a === 'release' && !/^(view|list)$/.test(b)) return part('release.publish', sh);
  if (
    a === 'release' ||
    (a === 'pr' && /^(view|list|diff|checks|status)$/.test(b)) ||
    (a === 'issue' && /^(view|list|status)$/.test(b)) ||
    (a === 'run' && /^(view|list|watch)$/.test(b)) ||
    (a === 'repo' && /^(view|list)$/.test(b)) ||
    (a === 'workflow' && /^(view|list)$/.test(b)) ||
    a === 'search' ||
    a === 'status' ||
    a === '--version'
  )
    return looksAround(sh, args, a === 'run' && b === 'list') ?? part('read.gh', sh, { scope: 'repo' });
  if (a === 'pr' && b === 'merge') return part('gh.merge', sh);
  if (a === 'pr' && b === 'create') {
    const r = scan(
      rest,
      N(
        '-d --draft -f --fill --fill-first --fill-verbose --no-maintainer-edit',
        '-t --title -b --body -B --base -H --head -l --label -m --milestone -p --project',
        '-F --body-file',
      ),
    );
    if (!r.ok)
      return /^the option (-r|--reviewer|-a|--assignee)/.test(r.why)
        ? part('people.send', sh, { why: 'asks someone for a review' })
        : unknown(sh, r.why);
    if (
      argsStay(
        r.paths.filter((w) => w.value !== '-'),
        ctx,
      )
    )
      return unknown(sh, 'a file outside this repo');
    const bl = mine();
    return part('gh.pr_create', tidy([sh, ...r.shape.map((x) => (x === '<val>' ? '<str>' : x))]), {
      scope: 'repo',
      ...(bl ? { blocked: bl } : {}),
    });
  }
  if (a === 'pr' && (b === 'comment' || b === 'review')) {
    if (b === 'review') return part('people.send', sh, { why: 'reviews in your name' });
    const r = scan(rest, N('', '-b --body', '-F --body-file'));
    if (!r.ok) return unknown(sh, r.why);
    const bad = argsStay(
      r.paths.filter((w) => w.value !== '-'),
      ctx,
    );
    if (bad) return /secret/.test(bad) ? part('secrets.touch', sh, { why: bad }) : unknown(sh, bad);
    // an address or a name can stand for a pull request of somebody else
    if (!r.pos.every((w) => /^#?\d+$/.test(w.value))) return unknown(sh, 'which pull request it is');
    const bl = mine();
    return part('gh.pr_comment', `${sh} <str>`, { scope: 'repo', ...(bl ? { blocked: bl } : {}) });
  }
  if (a === 'issue' && /^(create|comment|close|edit|reopen)$/.test(b)) return part('people.send', sh);
  if (a === 'gist') return part('people.send', 'gh gist');
  if (a === 'workflow' || (a === 'run' && /^(rerun|cancel|delete)$/.test(b))) return part('deploy.run', sh);
  if (a === 'repo') return part('release.publish', sh);
  if (a === 'pr' && b === 'checkout') return unknown(sh, "someone else's branch");
  return unknown('gh <cmd>', `gh ${a.slice(0, 20)}`);
}
export type { Scanned };
