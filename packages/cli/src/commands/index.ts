import { agentOf } from '../agents/index.ts';
import { VERSION, config, setConfig } from '../store.ts';
import { bold, dim, ok, say, t, table, useLang, warn } from '../ui.ts';

export type Flags = Record<string, string | boolean>;
/** --name, --name value, --name=value, --no-name */
export function readArgs(argv: string[]): { words: string[]; f: Flags } {
  const words: string[] = [];
  const f: Flags = {};
  const takes = new Set(['server', 'agent', 'lang', 'for', 'out', 'repo', 'since', 'forget']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--') {
      words.push(...argv.slice(i + 1));
      break;
    }
    if (a === '-y') f.yes = true;
    else if (a === '-h') f.help = true;
    else if (a === '-v') f.version = true;
    else if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split(/=(.*)/s) as [string, string | undefined];
      if (k.startsWith('no-')) f[k.slice(3)] = false;
      else {
        const x =
          v ??
          (takes.has(k) && argv[i + 1] !== undefined && !argv[i + 1]!.startsWith('--') ? argv[++i]! : true);
        // several repositories may be named, one flag each
        f[k] = k === 'repo' && typeof f.repo === 'string' && typeof x === 'string' ? `${f.repo},${x}` : x;
      }
    } else words.push(a);
  }
  return { words, f };
}

function help(): void {
  say(`${bold('forenod')} ${VERSION}  ${dim('It nods before you do.')}`);
  const part = (title: string, rows: [string, string][]) => {
    say();
    say(title);
    table(rows.map(([a, b]) => [`forenod ${a}`, dim(b)]));
  };
  part(t('Start', 'Başlangıç'), [
    ['init', t('sign in and connect your agents', 'giriş yap ve ajanlarını bağla')],
    [
      'rehearse',
      t(
        'see the whole loop in minutes, in a practice folder',
        'bütün döngüyü dakikalar içinde, prova klasöründe gör',
      ),
    ],
    [
      'lookback',
      t(
        'what your agent did lately, counted on this computer',
        'ajanın son zamanda ne yaptı; bu bilgisayarda sayılır',
      ),
    ],
    [
      'lookback --team',
      t(
        'the same for a team: a line of counts from each, added up into one page',
        'ekip için: herkesten sayılardan bir satır, hepsi tek sayfada toplanır',
      ),
    ],
    [
      'lookback github --since <day>',
      t(
        'whether fewer changes go back from your reviews than before that day',
        'incelemelerinden o günden öncesine göre daha az mı değişiklik geri dönüyor',
      ),
    ],
  ]);
  part(t('Every day', 'Her gün'), [
    ['status', t('how things stand', 'durum')],
    ['watch', t('see each guess being sealed and opened', 'her tahminin mühürlenip açılışını izle')],
    ['grants', t('what you have handed over', 'neleri devrettin')],
    ['revoke <type|all>', t('take it back, at once', 'hemen geri al')],
    ['oops', t('the last thing it said yes to was wrong', 'son evet dediği şey yanlıştı')],
    ['pause --for 2h', t('stop for a while', 'bir süre dur')],
    ['resume', t('go on', 'devam et')],
    ['statusline', t('a line in Claude Code', 'Claude Code’da bir satır')],
  ]);
  part(t('Yours', 'Senin'), [
    [
      'learn github',
      t(
        'let your echo learn from your own past reviews; you see what goes before it goes',
        'yankın geçmiş incelemelerinden öğrensin; ne gideceğini gitmeden görürsün',
      ),
    ],
    [
      'learn github --test',
      t(
        'first try it on your own past: the score, and nothing kept or sent',
        'önce kendi geçmişinde dene: yalnız puan, saklanan ve giden bir şey yok',
      ),
    ],
    ['learn --list, --forget', t('see it, or delete it', 'gör ya da sil')],
    [
      'profile',
      t(
        'what agents read about you; --write puts it in CLAUDE.md',
        'ajanların senin hakkında okuduğu; --write onu CLAUDE.md’ye koyar',
      ),
    ],
    [
      'rhythm',
      t(
        'how long before you answer, when you stop it: from times alone, off until you say yes',
        'ne kadar sonra cevap verdiğin, nerede durdurduğun: yalnız zamanlardan, evet diyene kadar kapalı',
      ),
    ],
    ['export', t('take the whole record and check it', 'bütün kaydı al ve denetle')],
    ['verify <file>', t('check a record somebody gave you', 'birinin verdiği kaydı denetle')],
    ['doctor', t('find out what is wrong', 'neyin yanlış gittiğini bul')],
    ['connect <agent>', 'claude-code, codex, cursor'],
    ['disconnect <agent>', t('take Forenod out of one agent', 'Forenod’u bir ajandan çıkar')],
    ['login, logout, sync', ''],
    ['lang tr', t('speak Turkish', 'Türkçe konuş')],
    ['uninstall', t('leave nothing behind', 'geride hiçbir şey bırakma')],
  ]);
}
export async function command(argv: string[]): Promise<number> {
  const { words, f } = readArgs(argv);
  const [cmd, a1] = words;
  if (f.lang === 'tr' || f.lang === 'en') useLang(f.lang);
  if (f.version || cmd === 'version') {
    say(VERSION);
    return 0;
  }
  if (!cmd || f.help || cmd === 'help') {
    help();
    return 0;
  }
  const day = () => import('./everyday.ts');
  const acc = () => import('./account.ts');
  switch (cmd) {
    case 'init':
      return (await acc()).init(f);
    case 'login':
      return (await (await acc()).login(f)) ? (await (await day()).syncCommand({ quiet: true }), 0) : 1;
    case 'logout':
      return (await acc()).logout();
    case 'uninstall':
      return (await acc()).uninstall(f);
    case 'connect':
    case 'disconnect': {
      const a = a1 ? agentOf(a1) : undefined;
      if (!a) {
        warn(
          t(
            `Which agent? forenod ${cmd} claude-code, codex or cursor`,
            `Hangi ajan? forenod ${cmd} claude-code, codex ya da cursor`,
          ),
        );
        return 1;
      }
      const m = await acc();
      if (cmd === 'disconnect') return m.disconnect(a);
      if ((await day()).needSetup()) return 1;
      if (!(await m.connect(a, f))) return 1;
      await m.connectMcp(a, f);
      await m.hello();
      return 0;
    }
    case 'status':
      return (await day()).status();
    case 'grants':
      return (await day()).grants();
    case 'revoke':
      return (await day()).revoke(a1);
    case 'pause':
      return (await day()).pause(f);
    case 'resume':
      return (await day()).resume();
    case 'oops':
      return (await day()).oops();
    case 'export':
      return (await day()).exportRecord(f, a1);
    case 'verify':
      return (await day()).verify(a1);
    case 'sync':
      return (await day()).syncCommand(f);
    case 'statusline':
      return (await day()).statusline(f, process.stdin.isTTY || f.off || f.yes ? null : await stdin(400));
    case 'doctor':
      return (await import('./doctor.ts')).doctor();
    case 'watch':
      return (await import('./watch.ts')).watch();
    case 'rhythm':
      return (await import('./rhythm.ts')).rhythm(a1);
    case 'lookback':
      // the first line may come as the value of --team
      return f.team
        ? (await import('./lookteam.ts')).team(
            [f.team, ...words.slice(1)].filter((x) => typeof x === 'string'),
            f,
          )
        : a1 === 'github'
          ? (await import('./back.ts')).back(f)
          : (await import('./lookback.ts')).lookback(f);
    case 'learn':
      return (await import('./learn.ts')).learn(f, words.slice(1));
    case 'rehearse':
      return (await import('./rehearse.ts')).rehearse(f, a1);
    case 'profile':
      return (await import('./profile.ts')).profile(f);
    case 'lang':
      if (a1 !== 'tr' && a1 !== 'en') {
        say(config()?.lang ?? 'en');
        return 0;
      }
      setConfig((c) => {
        c.lang = a1;
      });
      useLang(a1);
      ok(t('English it is.', 'Türkçe oldu.'));
      return 0;
    default:
      warn(
        t(
          `There is no "${cmd}". forenod help shows what there is.`,
          `"${cmd}" diye bir şey yok. Neler olduğunu forenod help gösterir.`,
        ),
      );
      return 1;
  }
}
/** Whatever is on standard input, without hanging when nothing ever comes. */
export function stdin(patience = 2000): Promise<string> {
  return new Promise((ok) => {
    const b: Buffer[] = [];
    let n = 0;
    const done = () => {
      clearTimeout(t0);
      process.stdin.pause();
      ok(Buffer.concat(b).toString('utf8'));
    };
    let t0 = setTimeout(done, patience);
    process.stdin.on('data', (d: Buffer) => {
      n += d.length;
      if (n > 32_000_000) return done();
      b.push(d);
      clearTimeout(t0);
      t0 = setTimeout(done, patience);
    });
    process.stdin.on('end', done);
    process.stdin.on('error', done);
  });
}
