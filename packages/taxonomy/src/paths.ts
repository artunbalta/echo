import type { Scope } from './types.ts';

/** What the classifier may ask the computer it runs on. Without one, nothing about files is assumed. */
export interface Host {
  /** the real place of a path, with links followed; null when nothing is there */
  real(p: string): string | null;
  kind(p: string): 'file' | 'dir' | null;
  read(p: string, max?: number): string | null;
  branch?(root: string): string | null;
  defaultBranch?(root: string): string | null;
  isBranch?(root: string, name: string): boolean;
  remoteOwner?(root: string): string | null;
  /** GitHub names the person said are theirs */
  owners?: string[];
  modernShell?: boolean;
  /** a Mac, where some old tools (sed) read the same words differently */ mac?: boolean;
  /** is anything with the name of a secret somewhere under this folder? null when it is too big to say */
  hides?(dir: string, hidden: boolean): boolean | null;
  /** the names in one folder; null when there are too many, or it cannot be opened */
  list?(dir: string): string[] | null;
  /** does this repo know a remote of this name? */
  isRemote?(root: string, name: string): boolean;
  /** does a bare `git push` go to the branch of the same name, or has somebody set it up to go elsewhere? */
  pushesPlainly?(root: string): boolean;
  /** is there a variable of this name in the environment programs are started with? */
  env?(name: string): boolean;
}
export interface Place {
  cwd: string;
  root: string | null;
  home: string;
}

export const norm = (p: string): string => {
  const out: string[] = [];
  for (const s of p.split('/')) {
    if (!s || s === '.') continue;
    if (s === '..') out.pop();
    else out.push(s);
  }
  return '/' + out.join('/');
};
export const join = (a: string, b: string): string => norm(b.startsWith('/') ? b : `${a}/${b}`);
export const inside = (p: string, dir: string): boolean =>
  dir !== '/' && (p === dir || p.startsWith(dir + '/'));

/** Follow links on the part of the path that exists, so a link inside the repo cannot lead out of it unseen. */
export function realOf(p: string, host?: Host): string {
  if (!host) return norm(p);
  let head = norm(p);
  const tail: string[] = [];
  for (let i = 0; i < 64; i++) {
    const r = host.real(head);
    if (r) return norm(r + (tail.length ? '/' + tail.reverse().join('/') : ''));
    if (head === '/') break;
    const cut = head.lastIndexOf('/');
    tail.push(head.slice(cut + 1));
    head = head.slice(0, cut) || '/';
  }
  return norm(p);
}

/** Where a path leads when every ".." is taken after the links before it, which is what the system does: lib/../x leaves the folder the link lib points at. */
function walked(cwd: string, path: string, host?: Host): string {
  let at = path.startsWith('/') ? '/' : realOf(cwd, host);
  for (const s of path.split('/')) {
    if (!s || s === '.') continue;
    at =
      s === '..'
        ? at.slice(0, at.lastIndexOf('/')) || '/'
        : realOf(at === '/' ? `/${s}` : `${at}/${s}`, host);
  }
  return at;
}

const SECRET_NAME = new RegExp(
  '^(' +
    [
      String.raw`\.env.*`,
      String.raw`.*\.env`,
      String.raw`\.envrc`,
      String.raw`\.flaskenv`,
      String.raw`\.dev\.vars.*`,
      String.raw`local\.settings\.json`,
      String.raw`.*\.(pem|key|p12|pfx|jks|keystore|kdbx|ppk|asc|gpg|ovpn|mobileprovision|p8|token)`,
      String.raw`id_(rsa|dsa|ecdsa|ed25519).*`,
      String.raw`\.netrc`,
      String.raw`_netrc`,
      String.raw`\.npmrc`,
      String.raw`\.yarnrc(\.yml)?`,
      String.raw`\.pypirc`,
      String.raw`\.git-credentials`,
      String.raw`\.htpasswd`,
      String.raw`\.pgpass`,
      String.raw`\.my\.cnf`,
      String.raw`\.vault-token`,
      String.raw`\.boto`,
      String.raw`\.s3cfg`,
      String.raw`credentials?(\.[a-z]+)*`,
      String.raw`.*[._-]credentials?(\.[a-z]+)*`,
      String.raw`(.*[._-])?secrets?(\.(ya?ml|json|toml|txt|env|ini|enc|properties|tfvars|js|ts|py|rb))?`,
      String.raw`service[._-]?account.*\.json`,
      String.raw`.*-key\.json`,
      String.raw`master\.key`,
      String.raw`.*\.tfvars(\.json)?`,
      String.raw`.*\.tfstate.*`,
      String.raw`\.?kubeconfig`,
      String.raw`passwords?(\..*)?`,
      String.raw`tokens?\.(json|txt|ya?ml)`,
      String.raw`auth\.json`,
      String.raw`hosts\.yml`,
      String.raw`\.(bash|zsh|python|node_repl|psql|mysql|sqlite)_?history`,
      String.raw`login\.keychain.*`,
      String.raw`cookies(\.sqlite)?`,
      String.raw`wallet\.dat`,
      String.raw`shadow`,
      String.raw`sudoers`,
    ].join('|') +
    ')$',
);
const SECRET_DIR = [
  '/.ssh',
  '/.aws',
  '/.gnupg',
  '/.azure',
  '/.kube',
  '/.docker',
  '/.config/gcloud',
  '/.config/gh',
  '/.config/op',
  '/.password-store',
  '/library/keychains',
  '/library/application support/google',
  '/library/application support/chromium',
  '/library/application support/firefox',
  '/library/application support/bravesoftware',
  '/library/application support/arc',
  '/library/application support/microsoft edge',
  '/library/safari',
  '/library/cookies',
  '/library/messages',
  '/library/mail',
  '/.mozilla',
  '/.config/google-chrome',
  '/.config/chromium',
  '/.local/share/keyrings',
  '/.terraform.d',
  '/etc/ssl/private',
  '/secrets',
  '/.secrets',
  '/.vault',
];
const AGENT_DIR = [
  '/.claude',
  '/.codex',
  '/.cursor',
  '/.grok',
  '/.gemini',
  '/.continue',
  '/.windsurf',
  '/.codeium',
  '/.roo',
  '/.cline',
  '/.kiro',
  '/.amp',
  '/.opencode',
  '/.config/opencode',
  '/.clinerules',
  '/.amazonq',
  '/.aws/amazonq',
  '/.junie',
  '/.augment',
  '/.trae',
  '/.goose',
  '/.config/goose',
  '/.zed',
  '/.config/zed',
  '/.github/instructions',
  '/.github/prompts',
  '/.github/chatmodes',
  '/.github/agents',
  '/.github/hooks',
  '/.config/forenod',
  '/.forenod',
  '/.agents',
  '/library/application support/claudecode',
  '/library/application support/claude',
  '/library/application support/codex',
  '/library/application support/cursor',
  '/etc/claude-code',
  '/etc/codex',
  '/etc/cursor',
];
const AGENT_NAME =
  /^(\.claude\.json|\.?mcp(\.local)?\.json|claude(\.local)?\.md|agents(\.override)?\.md|gemini\.md|\.cursorrules|\.cursorignore|\.windsurfrules|\.clinerules|\.rules|\.roo(modes|ignore|rules).*|\.(gemini|codeium|aider|cursorindexing|cline|kilocode)ignore|\.goosehints|opencode\.jsonc?|crush\.jsonc?|copilot-instructions\.md|\.aider.*|claude_desktop_config\.json|managed-settings\.json|\.forenodignore)$/;

// file systems on most laptops ignore case and the way accents are composed, so compare the same way
const fold = (p: string): string => p.normalize('NFKC').toLowerCase();
/** One of these folders, or anything in it. */
const among = (dirs: string[]): RegExp =>
  new RegExp(`(?:${dirs.map((d) => d.replace(/[.]/g, '\\.')).join('|')})(?:/|$)`);
const SECRET_AT = among(SECRET_DIR);
const AGENT_AT = among(AGENT_DIR);
/** The same names come by again and again, and the answer for a name never changes. */
const once = (f: (p: string) => boolean): ((p: string) => boolean) => {
  const known = new Map<string, boolean>();
  return (p) => {
    let a = known.get(p);
    if (a === undefined) {
      if (known.size > 20_000) known.clear();
      known.set(p, (a = f(p)));
    }
    return a;
  };
};

export const isSecret = once((p) => {
  const f = fold(p).replace(/\/+$/, '');
  return (
    SECRET_AT.test('/' + f) ||
    f.split('/').some((s) => SECRET_NAME.test(s)) ||
    /\/proc\/[^/]+\/environ/.test(f)
  );
});
export const isAgentFile = once((p) => {
  const f = fold(p).replace(/\/+$/, '');
  // an editor's settings can let the agent inside it go ahead without asking
  return (
    AGENT_AT.test('/' + f) ||
    AGENT_NAME.test(f.split('/').pop()!) ||
    /(^|\/)\.vscode\/(settings|mcp)\.json$/.test(f)
  );
});
export const isGitInternal = once((p) => /(^|\/)\.(git|gitmodules|hg|svn|jj)(\/|$)/.test(fold(p)));

export interface PathInfo {
  abs: string;
  rel: string | null;
  scope: Scope;
  secret: boolean;
  agent: boolean;
  git: boolean;
  device: boolean;
  /** as the words say, with no link followed */ written: string;
  /** read two ways, because of a link and a "..", and the two are not the same place */ forked: boolean;
}
const DEVICE = new Set(['/dev/null', '/dev/stdout', '/dev/stderr', '/dev/tty']);

export function look(path: string, place: Place, host?: Host): PathInfo {
  const raw = path === '~' ? place.home : path.startsWith('~/') ? place.home + path.slice(1) : path;
  const plain = join(place.cwd, raw);
  const root = place.root ? realOf(place.root, host) : null;
  if (DEVICE.has(plain))
    return {
      abs: plain,
      rel: null,
      scope: 'repo',
      secret: false,
      agent: false,
      git: false,
      device: true,
      written: plain,
      forked: false,
    };
  const home = realOf(place.home, host);
  const at = (p: string): Scope =>
    root && inside(p, root)
      ? 'repo'
      : inside(p, home) || p === home
        ? 'home'
        : /^\/(etc|usr|bin|sbin|system|library|var|private\/etc|private\/var|boot|dev|proc|sys|opt|applications)(\/|$)/i.test(
              p,
            )
          ? 'system'
          : 'outside';
  // a path with ".." in it is read twice: as the words say, and as the system walks it. Both have to stay in the repo.
  const said = realOf(plain, host);
  const abs = /(^|\/)\.\.(\/|$)/.test(raw) ? walked(place.cwd, raw, host) : said;
  const scope = at(abs) === 'repo' ? at(said) : at(abs);
  const rel = scope === 'repo' ? abs.slice(root!.length + 1) || '.' : null;
  // both the path as written and the place it really leads to are checked
  const both = [plain, said, abs, raw];
  return {
    abs,
    rel,
    scope,
    secret: both.some(isSecret),
    agent: both.some(isAgentFile),
    git: both.some(isGitInternal),
    device: false,
    written: plain,
    forked: said !== abs,
  };
}

/** Every path a simple pattern (* and ?) stands for here, or null when nobody can say. */
export function matches(pattern: string, place: Place, host?: Host): string[] | null {
  if (!host?.list || /[[\]{}()|^~#<>\\!@+]|\*\*|(^|\/)\.\.(\/|$)/.test(pattern)) return null;
  let at = [pattern.startsWith('/') ? '/' : place.cwd];
  for (const s of pattern.split('/').filter((x) => x && x !== '.')) {
    if (!/[*?]/.test(s)) {
      at = at.map((d) => join(d, s));
      continue;
    }
    const like = new RegExp(`^${s.replace(/[.$]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'is');
    const next: string[] = [];
    for (const d of at) {
      if (host.kind(d) !== 'dir') continue;
      const names = host.list(d);
      if (!names) return null;
      // some shells are set to take in hidden names as well, so those are looked at too
      next.push(...names.filter((n) => like.test(n)).map((n) => join(d, n)));
      if (next.length > 1000) return null;
    }
    at = next;
  }
  return at;
}

/** `.*` and `.?` also stand for `..`, the folder above. */
export const climbs = (pattern: string): boolean => /(^|\/)\.{1,2}[*?[]/.test(pattern);

/** Could a pattern like `*` or `config/*` match a file that holds secrets? */
export function globMayTouchSecret(pattern: string): boolean {
  const last = pattern.split('/').pop()!;
  const folders = pattern.split('/').slice(0, -1);
  if (climbs(pattern)) return true;
  if (isSecret(pattern.replace(/[*?]/g, 'x'))) return true;
  const ext = /\.([a-z0-9]{1,8})$/i.exec(last)?.[1]?.toLowerCase();
  const safe = new Set([
    'ts',
    'tsx',
    'js',
    'jsx',
    'mjs',
    'cjs',
    'mts',
    'cts',
    'css',
    'scss',
    'less',
    'html',
    'vue',
    'svelte',
    'astro',
    'py',
    'go',
    'rs',
    'rb',
    'java',
    'kt',
    'swift',
    'c',
    'h',
    'cc',
    'cpp',
    'hpp',
    'cs',
    'php',
    'lua',
    'ex',
    'exs',
    'erl',
    'scala',
    'clj',
    'md',
    'mdx',
    'rst',
    'txt',
    'csv',
    'svg',
    'png',
    'jpg',
    'sql',
    'graphql',
    'proto',
    'snap',
  ]);
  const stem = ext ? last.slice(0, -(ext.length + 1)) : last;
  // any folder may be the one called secrets, where a key is kept as plain text
  if (folders.some((s) => /[*?[]/.test(s)) && /^(txt|csv|sql)$/.test(ext ?? '')) return true;
  if (ext && safe.has(ext) && !/secret|credential|token|passw|key/i.test(stem)) return false;
  return true;
}

/** Patterns that say which files a search may open: does one of them name secrets, and does anything keep the search away from them? */
export const spread = (x: string): string[] => {
  const m = /^(.*?)\{([^{}]*)\}(.*)$/.exec(x);
  return m
    ? m[2]!
        .split(',')
        .slice(0, 40)
        .flatMap((o) => spread(`${m[1]}${o}${m[3]}`))
    : [x];
};
export function findsSecrets(patterns: string[]): 'named' | 'open' | 'narrow' {
  const p = patterns.filter((x) => x && !x.startsWith('!')).flatMap(spread);
  if (
    p.some(
      (x) =>
        isSecret(x.replace(/[*?]/g, 'x')) ||
        isSecret(x.replace(/[*?]/g, '')) ||
        (/env|secret|key|pem|cred|ssh|token|passw/i.test(x) && globMayTouchSecret(x)),
    )
  )
    return 'named';
  return p.length && p.every((x) => !globMayTouchSecret(x)) ? 'narrow' : 'open';
}

const TESTS =
  /(^|\/)(tests?|__tests__|specs?|e2e|cypress|__mocks__|__snapshots__|fixtures|testdata)(\/|$)|([._-](test|spec)s?\.[a-z0-9]+|_test\.(go|py|rb|exs)|(^|\/)test_[^/]+\.py|(^|\/)conftest\.py|\.snap)$/i;
const DOCS =
  /(^|\/)(docs?|documentation)\/.*\.(md|mdx|rst|adoc|txt|html)$|\.(md|mdx|rst|adoc)$|(^|\/)(readme|changelog|license|licence|contributing|authors|notice|todo)(\.[a-z]+)?$/i;
const CONFIG =
  /(^|\/)(package(-lock)?\.json|npm-shrinkwrap\.json|pnpm-(lock|workspace)\.yaml|yarn\.lock|bun\.lockb?|deno\.jsonc?|tsconfig[^/]*\.json|jsconfig\.json|[^/]+\.config\.[a-z]+|dockerfile[^/]*|[^/]+\.dockerfile|(docker-)?compose[^/]*\.ya?ml|makefile|gnumakefile|[^/]+\.mk|justfile|taskfile\.ya?ml|rakefile|gemfile(\.lock)?|[^/]+\.gemspec|procfile|brewfile|vagrantfile|jenkinsfile|cmakelists\.txt|[^/]+\.cmake|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|gradle\.properties|pom\.xml|requirements[^/]*\.txt|constraints\.txt|pipfile(\.lock)?|setup\.(py|cfg)|pyproject\.toml|poetry\.lock|uv\.lock|tox\.ini|noxfile\.py|go\.(mod|sum|work)|cargo\.(toml|lock)|build\.rs|composer\.(json|lock)|vercel\.json|netlify\.toml|fly\.toml|wrangler\.(toml|jsonc?)|firebase\.json|serverless\.ya?ml|turbo\.json|nx\.json|lerna\.json|schema\.prisma|renovate\.json|\.[^/]*rc(\.[a-z]+)?|\.(gitignore|gitattributes|editorconfig|nvmrc|node-version|python-version|ruby-version|tool-versions|dockerignore|npmignore|prettierignore|eslintignore|browserslistrc)|[^/]+\.(toml|ini|cfg|conf|ya?ml|properties|plist|tf|hcl|nix|lock|service))$|(^|\/)(\.github|\.gitlab|\.circleci|\.husky|\.vscode|\.idea|\.devcontainer|\.buildkite|migrations?|infra|terraform|k8s|helm|deploy)\//i;
const VENDOR =
  /(^|\/)(node_modules|vendor|\.venv|venv|site-packages|\.yarn|\.pnpm-store|bower_components)(\/|$)/i;

export type EditKind = 'edit.code' | 'edit.tests' | 'edit.docs' | 'edit.config';
/** Which kind of file this is, or null for places nobody edits by hand. */
export function fileKind(rel: string): EditKind | null {
  if (VENDOR.test(rel)) return null;
  if (CONFIG.test(rel) || /\.sql$/i.test(rel)) return 'edit.config';
  if (TESTS.test(rel)) return 'edit.tests';
  if (DOCS.test(rel)) return 'edit.docs';
  return 'edit.code';
}
