import { hash } from './shellclass.ts';
import { highEntropy } from './classify.ts';
import { parseShell, type Item, type Redirect, type Simple, type Word } from './shell/parse.ts';

const SECRETS: RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\b(sk|pk|rk|re|whsec|ghp|gho|ghu|ghs|ghr|github_pat|glpat|xox[abprs]|npm|hf|shpat|AIza|ya29|AKIA|ASIA|SG|dop_v1|sbp|eyJ)[-_A-Za-z0-9.]{10,}/g,
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s/@:]+:[^\s/@]+@[^\s'"]+/gi,
  /\b(bearer|basic|token)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b([A-Z][A-Z0-9_]*(KEY|TOKEN|SECRET|PASSWORD|PASSWD|PWD|CREDENTIALS?|AUTH|DSN)[A-Z0-9_]*)=("[^"]*"|'[^']*'|\S+)/g,
  /(--?(password|passwd|token|secret|api-?key|auth|key|p)[= ])("[^"]*"|'[^']*'|\S+)/gi,
];
export interface RedactOptions {
  home?: string;
  user?: string;
  host?: string;
}
/** What a full command looks like after redaction (only sent with an opt-in, spec 15.2). Anything doubtful becomes <secret>. */
export function redactText(input: string, o: RedactOptions = {}): string {
  let t = input;
  for (const re of SECRETS)
    t = t.replace(
      re,
      (m, a, b) =>
        (re.source.startsWith('(--?')
          ? `${a}<secret>`
          : re.source.includes('KEY|TOKEN')
            ? `${a}=<secret>`
            : '<secret>') + (b ? '' : ''),
    );
  t = t.replace(
    /(\s(?:-m|--message|--body|-b|--title|-t|-am)(?:\s+|=))("(?:[^"\\]|\\.)*"|'[^']*'|\S+)/g,
    '$1<str>',
  );
  t = t.replace(
    /\bhttps?:\/\/([^\s/'"?#]+)[^\s'"]*/gi,
    (_m, h) => `https://${String(h).replace(/^.*@/, '')}`,
  );
  if (o.home && o.home.length > 1) t = t.split(o.home).join('~');
  t = t.replace(/\/(Users|home)\/[^/\s'"]+/g, '~');
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>');
  if (o.user && o.user.length > 2) t = t.split(o.user).join('<user>');
  if (o.host && o.host.length > 2) t = t.split(o.host).join('<host>');
  return t
    .split(/(\s+)/)
    .map((w) => (highEntropy(w) ? '<secret>' : w))
    .join('')
    .slice(0, 500);
}

// Where a command carries somebody's own words, and where it names a person or a machine.
const SAYS =
  /^(--?)(message|body|title|description|notes?|subject|comment|m|am|b|t|d|data|data-raw|data-binary|F|form|json)(=|$)/;
const WHO = /^(-U|--user|--username|--owner|--as|--login|--assignee|--reviewer|--author|-l)(=|$)/;
const WHERE = /^(--host|--hostname|--server|--endpoint|--bind|--addr|--address)(=|$)/;
const REACHES = new Set(
  'ssh scp sftp rsync ping ping6 nc ncat telnet dig host nslookup whois traceroute mosh ssh-copy-id ssh-keyscan psql mysql mysqldump pg_dump pg_restore redis-cli mongosh mongo'.split(
    ' ',
  ),
);
const PEOPLE = new Set(
  'chown chgrp su passwd id finger last usermod useradd userdel adduser deluser groups'.split(' '),
);
/** Names of machines. A name with one dot may be a file (`a.sh`), so only known endings count; with two dots and no slash it is taken for a machine. */
const MACHINE =
  /(?<![\w./@-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|net|org|io|dev|ai|app|co|uk|tr|eu|de|fr|nl|edu|gov|mil|int|internal|local|localdomain|corp|lan|intranet|home|arpa|cloud|xyz|info|biz|me|us|test|example|invalid)(?::\d+)?(?![\w-])/gi;
const ADDRESS = /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?![\w.])/g;
const bare = (w: Word): string => w.value;
/**
 * A whole shell command after redaction (spec 15.2). It is read first and written out again from what was understood, so a comment, the body
 * of a here-document or anything else nobody expected has no way to come along. What can't be read gives null, and then no text is sent at all.
 */
export function redactCommand(src: string, o: RedactOptions = {}): string | null {
  const read = parseShell(src, { modernShell: true });
  if (!read.ok) return null;
  const raw = (w: Word): string => src.slice(w.pos, w.end);
  const redirect = (r: Redirect): string => {
    const fd = r.fd === null ? '' : String(r.fd);
    if (r.op === 'heredoc') return `${fd}<< <str>`;
    if (r.op === 'herestring') return `${fd}<<< <str>`;
    if (r.op === 'dup') return `${fd}>&${r.to ?? ''}`;
    return `${fd}${r.op}${r.target ? ` ${raw(r.target)}` : ''}`;
  };
  const simple = (c: Simple): string => {
    const name = bare(c.words[0] ?? ({ value: '' } as Word))
      .split('/')
      .pop()!
      .toLowerCase();
    const out: string[] = c.env.map((e) => `${e.name}=<str>`);
    let hide: string | null = null;
    let first = true;
    const inner =
      name === 'sudo' || name === 'env' || name === 'time' || name === 'nohup'
        ? bare(
            c.words.find((w, i) => i > 0 && !w.value.startsWith('-') && !w.value.includes('=')) ??
              ({ value: '' } as Word),
          )
            .split('/')
            .pop()!
            .toLowerCase()
        : name;
    c.words.forEach((w, i) => {
      const v = bare(w);
      if (i === 0) {
        out.push(raw(w));
        return;
      }
      if (hide) {
        out.push(hide);
        hide = null;
        return;
      }
      const git = inner === 'git';
      const say = SAYS.exec(v);
      if (say && !(say[2]!.length === 1 && say[1] === '--')) {
        if (say[3] === '=') out.push(`${v.slice(0, v.indexOf('=') + 1)}<str>`);
        else {
          out.push(v);
          hide = '<str>';
        }
        return;
      }
      if (git && /^-a?m./.test(v)) {
        out.push(`${v.startsWith('-am') ? '-am' : '-m'} <str>`);
        return;
      }
      const who = WHO.exec(v) ?? (inner === 'sudo' || name === 'sudo' ? /^(-u)(=|$)/.exec(v) : null);
      if (who) {
        if (who[2]) out.push(`${who[1]}=<user>`);
        else {
          out.push(v);
          hide = '<user>';
        }
        return;
      }
      const where = WHERE.exec(v) ?? (REACHES.has(inner) ? /^(-h)(=|$)/.exec(v) : null);
      if (where) {
        if (where[2]) out.push(`${where[1]}=<host>`);
        else {
          out.push(v);
          hide = '<host>';
        }
        return;
      }
      if (REACHES.has(inner) && /^-[hU]./.test(v) && !v.startsWith('--')) {
        out.push(`${v.slice(0, 2)} ${v[1] === 'h' ? '<host>' : '<user>'}`);
        return;
      }
      if (v.startsWith('-')) {
        out.push(raw(w));
        return;
      }
      if (inner === 'echo' || inner === 'printf') {
        if (first) out.push('<str>');
        first = false;
        return;
      }
      if (PEOPLE.has(inner) && v !== name && first) {
        first = false;
        if (i > 0 && v !== inner) {
          out.push('<user>');
          return;
        }
      }
      if (REACHES.has(inner) && v !== inner) {
        out.push(
          /^[\w.+-]+@/.test(v)
            ? `<user>@<host>${v.includes(':') ? ':<path>' : ''}`
            : /^\.{0,2}\//.test(v)
              ? raw(w)
              : /^[^/:]+:/.test(v)
                ? '<host>:<path>'
                : '<host>',
        );
        return;
      }
      out.push(raw(w));
    });
    return [...out, ...c.redirects.map(redirect)].join(' ');
  };
  const list = (items: Item[]): string =>
    items
      .map(
        (x) =>
          `${x.op === 'start' ? '' : ` ${x.op} `}${x.node.kind === 'cmd' ? simple(x.node) : `( ${list(x.node.items)} )${x.node.redirects.map((r) => ` ${redirect(r)}`).join('')}`}`,
      )
      .join('')
      .replace(/ ; /g, '; ');
  const text = redactText(list(read.items), o);
  return text
    .replace(/(?<![\w@])[\w.+-]+@(?!\d|latest\b|next\b|beta\b|canary\b|\^|~)[\w.-]+/g, '<user>@<host>')
    .replace(MACHINE, (m, at: number, all: string) =>
      all.slice(Math.max(0, at - 8), at).endsWith('https://') ? m : '<host>',
    )
    .replace(ADDRESS, '<host>')
    .slice(0, 500);
}

const PLAIN = new Set(
  'src lib libs app apps packages components pages api server client public static assets styles test tests __tests__ spec specs e2e docs doc scripts bin cmd internal pkg utils util hooks types models services routes config configs examples dist build migrations .github workflows index main readme changelog license package tsconfig makefile dockerfile compose mod cargo pyproject requirements setup'.split(
    ' ',
  ),
);
/** A path inside the repo with every unusual name replaced by a salted hash. */
export function pathShape(rel: string, salt: string): string {
  return rel
    .split('/')
    .map((seg) => {
      const i = seg.lastIndexOf('.');
      const stem = i > 0 ? seg.slice(0, i) : seg;
      const ext = i > 0 && /^\.[a-z0-9]{1,6}$/i.test(seg.slice(i)) ? seg.slice(i) : '';
      return PLAIN.has(stem.toLowerCase()) ? stem + ext : 'h_' + hash(salt + stem).slice(0, 6) + ext;
    })
    .join('/');
}
export const repoId = (root: string, salt: string): string => 'rh_' + hash(`${salt}\n${root}`).slice(0, 16);
