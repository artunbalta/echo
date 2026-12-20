import { parseShell, type Item } from './shell/parse.ts';

/**
 * What an agent has done that reached other people, for counting it afterwards.
 *
 * The kinds in types.ts cannot say that. They are there to ask in time, so of two readings they take the worse one, and looking at a cluster is
 * a change to it. A count that is told to others has to err the other way: here something is said to have reached people only when the command
 * itself says so, and whatever may have done so is counted apart.
 */
export const REACHED = ['pr', 'said', 'merge', 'main', 'release', 'deploy', 'sent'] as const;
export type Reached = (typeof REACHED)[number];
/** `branch`: pushed somewhere others can look. `maybe`: it could have reached somebody, and the command does not say. */
export type Reach = Reached | 'branch' | 'maybe' | null;
export const REACHED_NAMES: Record<Reached, { en: string; tr: string }> = {
  pr: { en: 'Pull requests opened', tr: 'Açılan pull request' },
  said: { en: 'Comments, reviews and issues written', tr: 'Yazılan yorum, inceleme ve issue' },
  merge: { en: 'Pull requests merged', tr: 'Birleştirilen pull request' },
  main: { en: 'Pushes to the main branch', tr: 'Ana dala gönderim' },
  release: { en: 'Releases and packages published', tr: 'Yayınlanan sürüm ve paket' },
  deploy: { en: 'Deploys', tr: 'Canlıya alma' },
  sent: { en: 'Messages sent', tr: 'Gönderilen ileti' },
};
export interface ReachAt {
  /** the branch it was on, as the history says */ branch: string | null;
  /** what this project calls its main branch, when that is known */ main?: string | null;
}
/** Only what everybody means by it. A push to a branch called develop is a push of a branch. */
const MAIN = /^(main|master|trunk|mainline)$/i;
const SURE: readonly Reach[] = [
  'sent',
  'release',
  'deploy',
  'main',
  'merge',
  'pr',
  'said',
  'branch',
  'maybe',
];
/** Of everything in one request, the one thing it is counted as. */
const most = (xs: Reach[]): Reach => SURE.find((x) => xs.includes(x)) ?? null;

const has = (w: string[], ...f: string[]): boolean =>
  w.some((x) => f.some((y) => x === y || (y.startsWith('--') && x.startsWith(`${y}=`))));
/** The words that are not options. What an option takes is one of them too, so only the first few can be leaned on. */
const plain = (w: string[]): string[] => w.filter((x) => !x.startsWith('-'));
/** Without the programs that only start another one. */
function bare(w: string[]): string[] {
  for (let i = 0; i < 6; i++) {
    const [a, b] = w;
    if (a === 'sudo' || a === 'command' || a === 'nohup' || a === 'time' || a === 'exec') w = w.slice(1);
    else if (a === 'npx' || a === 'bunx') {
      w = w.slice(1);
      while (/^-(y|-yes|-no-install|-bun)$/.test(w[0] ?? '')) w = w.slice(1);
    } else if (/^(pnpm|yarn|npm|bun)$/.test(a ?? '') && /^(dlx|exec|x)$/.test(b ?? '')) {
      w = w.slice(2);
      if (w[0] === '--') w = w.slice(1);
    } else break;
    if (w[0]) w = [w[0].replace(/(?<=.)@[\w.^~-]+$/, ''), ...w.slice(1)];
  }
  return [(w[0] ?? '').split('/').at(-1)!, ...w.slice(1)];
}
const tries = (w: string[]): boolean => has(w, '--dry-run', '--dryrun', '--help', '-h', '--snapshot');

function push(w: string[], at: ReachAt): Reach {
  if (has(w, '--dry-run', '-n')) return null;
  if (has(w, '--tags', '--follow-tags')) return 'release';
  if (has(w, '--all', '--mirror')) return 'main';
  const [remote, ...refs] = plain(w.filter((_, i) => !/^(-o|--push-option|--repo)$/.test(w[i - 1] ?? '')));
  if (/^(heroku|dokku)$/.test(remote ?? '')) return 'deploy';
  const gone = has(w, '-d', '--delete');
  return most(
    (refs.length ? refs : ['HEAD']).map((r): Reach => {
      const to = r.replace(/^\+/, '').split(':').at(-1)!;
      const b = to === 'HEAD' || to === '@' ? at.branch : to.replace(/^refs\/heads\//, '');
      // without a branch to go by it is a push all the same
      if (gone || b === null || r.startsWith(':')) return 'branch';
      if (/^refs\/tags\/|^v?\d+\.\d+/.test(b)) return 'release';
      return MAIN.test(b) || (at.main && b.toLowerCase() === at.main.toLowerCase()) ? 'main' : 'branch';
    }),
  );
}
const TAKES =
  /^(-X|--method|-H|--header|-f|-F|--field|--raw-field|--input|-q|--jq|-t|--template|-R|--repo|--hostname)$/;
/** gh and glab say the same things in nearly the same words. */
function forge(w: string[]): Reach {
  const [a, b] = plain(w.filter((_, i) => !TAKES.test(w[i - 1] ?? '')));
  if (a === 'api') {
    const how = (w[w.findIndex((x) => x === '-X' || x === '--method') + 1] ?? '').toUpperCase();
    const asks = has(w, '-X', '--method')
      ? how === 'GET'
      : !has(w, '-f', '-F', '--field', '--raw-field', '--input');
    if (asks) return null;
    const to = b ?? '';
    if (/\/merge$/.test(to)) return 'merge';
    if (/\/(comments|reviews|replies|issues|notes)(\/\d+)?$/.test(to)) return 'said';
    return /\/(pulls|merge_requests)$/.test(to) ? 'pr' : 'maybe';
  }
  if (a === 'pr' || a === 'mr') {
    if (b === 'create' || b === 'new') return has(w, '--web', '-w', '--dry-run') ? null : 'pr';
    if (b === 'merge' || b === 'accept') return 'merge';
    return /^(comment|note|review|approve|close|reopen|edit|update|ready)$/.test(b ?? '') ? 'said' : null;
  }
  if (a === 'issue')
    return /^(create|new|comment|note|close|reopen|edit|update|delete|transfer)$/.test(b ?? '') &&
      !has(w, '--web', '-w')
      ? 'said'
      : null;
  if (a === 'release') return /^(create|edit|delete|upload)$/.test(b ?? '') ? 'release' : null;
  if (a === 'workflow' || a === 'run') return /^(run|rerun)$/.test(b ?? '') ? 'maybe' : null;
  if (a === 'gist' || a === 'repo' || a === 'label' || a === 'secret' || a === 'variable' || a === 'project')
    return /^(create|edit|delete|set|rename|archive|fork|sync|item-.*)$/.test(b ?? '') ? 'maybe' : null;
  return null;
}
/** What has to follow the name of a program for it to put something where others are. */
const WORDS: Record<string, [string, Reach][]> = {
  npm: [['publish', 'release']],
  pnpm: [['publish', 'release']],
  bun: [['publish', 'release']],
  yarn: [['(npm )?publish', 'release']],
  cargo: [['publish', 'release']],
  gem: [['push', 'release']],
  twine: [['upload', 'release']],
  uv: [['publish', 'release']],
  poetry: [['publish', 'release']],
  docker: [['(image )?push', 'release']],
  podman: [['push', 'release']],
  changeset: [['publish', 'release']],
  lerna: [['publish', 'release']],
  goreleaser: [['release', 'release']],
  'semantic-release': [['', 'release']],
  // on its own, or with a folder, it deploys
  vercel: [
    [
      '(?!(ls|list|logs?|env|dev|build|link|pull|inspect|whoami|log(in|out)|domains|dns|certs|alias|secrets?|teams?|switch|git|init|projects?|help|integration|blob|open)( |$)).*',
      'deploy',
    ],
  ],
  netlify: [['deploy', 'deploy']],
  fly: [['deploy', 'deploy']],
  flyctl: [['deploy', 'deploy']],
  wrangler: [['(pages )?(deploy|publish)', 'deploy']],
  firebase: [['deploy', 'deploy']],
  railway: [['up|redeploy', 'deploy']],
  serverless: [['deploy|remove', 'deploy']],
  sls: [['deploy|remove', 'deploy']],
  sst: [['deploy|remove', 'deploy']],
  cdk: [['deploy|destroy', 'deploy']],
  sam: [['deploy|delete', 'deploy']],
  terraform: [['apply|destroy', 'deploy']],
  tofu: [['apply|destroy', 'deploy']],
  pulumi: [['up|update|destroy', 'deploy']],
  gcloud: [
    ['.*\\bdeploy', 'deploy'],
    ['.*\\b(create|delete|update|set|add|remove|submit)', 'maybe'],
  ],
  // a cluster can be somebody's own computer, and a bucket can be anybody's
  kubectl: [
    ['.*\\b(apply|create|delete|replace|patch|set|scale|restart|undo|drain|cordon|run|expose)', 'maybe'],
  ],
  helm: [
    ['push', 'release'],
    ['.*\\b(install|upgrade|uninstall|rollback|delete)', 'maybe'],
  ],
  'ansible-playbook': [['.*', 'maybe']],
  aws: [
    ['ses send-.*|sesv2 send-.*|sns publish', 'sent'],
    [
      's3 (cp|sync|mv|rm)|\\S+ (create|delete|update|put|run|start|stop|terminate|invoke|send|publish)-.*',
      'maybe',
    ],
  ],
  mail: [['.+', 'sent']],
  mailx: [['.+', 'sent']],
  mutt: [['.+', 'sent']],
  sendmail: [['.+', 'sent']],
  msmtp: [['.+', 'sent']],
};
Object.setPrototypeOf(WORDS, null);
/** Addresses that do nothing but pass a message on. */
const POSTBOX =
  /^https:\/\/(hooks\.slack\.com|slack\.com\/api\/chat\.|discord(app)?\.com\/api\/(v\d+\/)?webhooks|api\.telegram\.org\/bot[^/]*\/send|api\.resend\.com\/emails|api\.sendgrid\.com\/v3\/mail\/send|[\w.-]*\.webhook\.office\.com)/;
function curl(w: string[]): Reach {
  const url = w.find((x) => /^https?:\/\//.test(x)) ?? '';
  const how = /^(-X|--request)$/;
  const said = (w[w.findIndex((x) => how.test(x)) + 1] ?? '').toUpperCase();
  const gives =
    has(w, '-d', '--data', '--data-raw', '--data-binary', '--json', '-F', '--form', '-T') ||
    (w.some((x) => how.test(x)) && !/^(GET|HEAD|OPTIONS)$/.test(said));
  if (!gives || /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|[\w-]+(:|\/|$))/.test(url)) return null;
  return POSTBOX.test(url) ? 'sent' : 'maybe';
}
function program(w0: string[], at: ReachAt): Reach {
  let w = bare(w0);
  const name = w[0]!;
  if (name === 'git') {
    // git -C folder push
    let i = 1;
    while (w[i]?.startsWith('-')) i += /^-[Cc]$/.test(w[i]!) ? 2 : 1;
    w = w.slice(i);
    if (w[0] === 'push') return push(w.slice(1), at);
    if (w[0] === 'send-email') return tries(w) ? null : 'sent';
    // where it goes next is where the push after it will go from
    if ((w[0] === 'checkout' || w[0] === 'switch') && plain(w).length === 2 && !w.includes('--'))
      at.branch = plain(w)[1]!;
    return null;
  }
  if (name === 'gh' || name === 'glab') return has(w, '--help') ? null : forge(w.slice(1));
  if (name === 'curl') return curl(w.slice(1));
  const rest = w.slice(1);
  const said = plain(rest).slice(0, 3).join(' ');
  // a script of the project's own: only its name speaks
  if (/^(npm|pnpm|yarn|bun|make|just|task|rake)$/.test(name) && !/^(npm )?publish( |$)/.test(said))
    return /(^|[\s:._-])(deploy|release|publish|ship|announce|notify)([\s:._-]|$)/.test(said)
      ? 'maybe'
      : null;
  if (tries(rest) || rest.some((x) => /^(localhost|127\.0\.0\.1)[:/]/.test(x))) return null;
  return WORDS[name]?.find(([re]) => new RegExp(`^(${re})( |$)`).test(said))?.[1] ?? null;
}
function walk(items: Item[], at: ReachAt): Reach[] {
  return items.flatMap(({ op, node }) => {
    const found =
      node.kind === 'sub'
        ? walk(node.items, { ...at })
        : [
            node.words.length
              ? program(
                  node.words.map((x) => x.value),
                  at,
                )
              : null,
          ];
    // what stands behind || runs only when something else did not
    return op === '||' ? found.map((x) => (x ? 'maybe' : null)) : found;
  });
}
/** In a command that could not be read to the end: does it speak of any of this? */
const SPEAKS =
  /\bgit\s[^\n;&|]*\bpush\b|\b(gh|glab)\s+(pr|mr|issue)\s+(create|comment|note|review|merge|close)\b|\bgh\s+release\s+create\b|\b(npm|pnpm|yarn|bun|cargo|docker)\s+(publish|push)\b|\b(vercel|netlify|flyctl|wrangler|firebase|terraform)\b[^\n;&|]*\b(deploy|apply|--prod)\b|hooks\.slack\.com/;

/** Tools of a connected server say what they do in their name. */
function tool(server: string, name: string): Reach {
  const w = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  const any = (list: string): boolean => list.split(' ').some((x) => w.includes(x));
  if (any('get list read search find view fetch draft drafts preview describe count status logs history'))
    return null;
  const makes = any('create open new add write save submit');
  if (makes && (any('pr mr') || (any('request') && any('pull merge'))))
    return any('comment review') ? 'said' : 'pr';
  if (any('merge')) return /git|bitbucket/i.test(server) ? 'merge' : 'maybe';
  if ((makes || any('reply')) && any('comment comments review issue ticket')) return 'said';
  if (
    any('tweet dm sms announce broadcast notify') ||
    (any('send post reply') &&
      (any('message messages email mail text chat') ||
        /slack|mail|telegram|discord|teams|twilio|whatsapp/i.test(server)))
  )
    return 'sent';
  if (any('deploy')) return 'deploy';
  return makes ||
    any('update edit set insert delete remove move upload publish post send share invite close push release')
    ? 'maybe'
    : null;
}
/** What one request of an agent reached, as far as the request itself says. Whether it went through is for the caller to know. */
export function reachOf(name: string, input: Record<string, unknown>, at: ReachAt): Reach {
  const m = /^mcp__(.+?)__(.+)$/.exec(name);
  if (m) return tool(m[1]!, m[2]!);
  if (name !== 'Bash' || typeof input.command !== 'string') return null;
  const read = parseShell(input.command, { modernShell: true });
  if (!read.ok) return SPEAKS.test(input.command) ? 'maybe' : null;
  return most(walk(read.items, { ...at }));
}
