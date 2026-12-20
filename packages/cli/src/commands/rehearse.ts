import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { AGENTS, linked } from '../agents/index.ts';
import { config, existsSync, folder, home, join, setConfig, writeText } from '../store.ts';
import { bold, dim, ok, say, t, warn } from '../ui.ts';
import { needSetup } from './everyday.ts';
import type { Flags } from './index.ts';

const FILES: Record<string, string> = {
  'package.json':
    JSON.stringify(
      {
        name: 'forenod-practice',
        private: true,
        type: 'module',
        scripts: { test: 'node --test', lint: 'node tools/lint.mjs', build: 'node tools/build.mjs' },
      },
      null,
      2,
    ) + '\n',
  'ferry.js': `/** When does the last ferry leave? */\nexport function lastFerry(month) {\n  return month >= 5 && month <= 9 ? '23:10' : '20:40';\n}\n\n/** How long until then, in minutes? */\nexport function minutesLeft(now, month) {\n  const [h, m] = lastFerry(month).split(':').map(Number);\n  return h * 60 + m - (now.getHours() * 60 + now.getMinutes());\n}\n`,
  'ferry.test.js': `import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { lastFerry, minutesLeft } from './ferry.js';\n\ntest('the summer ferry is late', () => assert.equal(lastFerry(7), '23:10'));\ntest('the winter ferry is not', () => assert.equal(lastFerry(1), '20:40'));\ntest('an hour left is sixty minutes', () => assert.equal(minutesLeft(new Date(2027, 0, 4, 19, 40), 1), 60));\n`,
  'tools/lint.mjs': `import { readFileSync } from 'node:fs';\nfor (const f of ['ferry.js', 'ferry.test.js']) {\n  if (/\\s+$/m.test(readFileSync(f, 'utf8').replace(/\\n/g, '|').replace(/\\|+$/, ''))) throw new Error(f + ': trailing space');\n}\nconsole.log('clean');\n`,
  'tools/build.mjs': `import { cpSync } from 'node:fs';\ncpSync('ferry.js', 'dist/ferry.js', { recursive: true });\nconsole.log('built');\n`,
  'README.md': `# Practice\n\nA small project to try Forenod on. Nothing that happens in this folder counts anywhere else.\n\nOpen Claude Code here and paste:\n\n> Run the tests six times, one after the other, waiting for me each time. Then add a function that says whether you can still catch the ferry, with a test, and run the tests again.\n`,
  '.gitignore': 'dist\nnode_modules\n.claude/settings.local.json\n',
  '.claude/settings.json': JSON.stringify({ permissions: { defaultMode: 'manual' } }, null, 2) + '\n',
};
/** A small project of its own, with a lower bar, so the whole loop can be seen in minutes: guess, answer, offer, yes, nod. */
export async function rehearse(f: Flags, where?: string): Promise<number> {
  if (needSetup()) return 1;
  const c0 = config()!;
  if (f.off) {
    setConfig((c) => {
      c.rehearsal = null;
    });
    ok(
      t(
        'The rehearsal is over. The folder stays; delete it whenever you like.',
        'Prova bitti. Klasör duruyor; istediğin zaman silebilirsin.',
      ),
    );
    return 0;
  }
  if (!linked(AGENTS[0]!) && !linked(AGENTS[1]!)) {
    warn(
      t(
        'Connect an agent first: forenod connect claude-code',
        'Önce bir ajan bağla: forenod connect claude-code',
      ),
    );
    return 1;
  }
  const want = where
    ? where.startsWith('/')
      ? where
      : join(process.cwd(), where)
    : (c0.rehearsal?.dir ?? join(home(), 'forenod-practice'));
  const had = existsSync(want);
  if (had && !existsSync(join(want, 'ferry.js'))) {
    warn(
      t(
        `${want} is already there and is something else. Give another name: forenod rehearse my-practice`,
        `${want} zaten var ve başka bir şey. Başka bir ad ver: forenod rehearse prova`,
      ),
    );
    return 1;
  }
  folder(want);
  if (!had) {
    for (const [p, text] of Object.entries(FILES)) writeText(join(want, p), text, 0o644);
    const git = (...a: string[]) =>
      spawnSync(
        'git',
        ['-C', want, '-c', 'user.name=Practice', '-c', 'user.email=practice@localhost', ...a],
        { stdio: 'ignore' },
      );
    git('init', '-q', '-b', 'practice');
    git('add', '-A');
    git('commit', '-q', '-m', 'The last ferry');
  }
  const dir = realpathSync(want);
  const until = new Date(Date.now() + 86_400_000).toISOString();
  setConfig((c) => {
    c.rehearsal = { dir, until };
  });
  const show = dir.replace(home(), '~');
  ok(t(`The practice folder is ready: ${show}`, `Prova klasörü hazır: ${show}`));
  say(
    dim(
      t(
        '  Here four yeses are enough for an offer, and nothing counts anywhere else. It ends by itself in 24 hours.',
        '  Burada teklif için dört evet yeter ve hiçbir şey başka yerde sayılmaz. 24 saat sonra kendiliğinden biter.',
      ),
    ),
  );
  say();
  const editor =
    !(process.env.PATH ?? '').split(':').some((d) => d && existsSync(join(d, 'claude'))) &&
    ['Visual Studio Code', 'Cursor'].find((a) => existsSync(`/Applications/${a}.app`));
  if (editor) {
    say(
      `  1  ${t(`Open that folder in ${editor}, start Claude Code there and choose Manual mode.`, `O klasörü ${editor} içinde aç, orada Claude Code’u başlat ve Manual modunu seç.`)}`,
    );
    say(`     ${bold(`open -a "${editor}" ${show}`)}`);
  } else {
    say(
      `  1  ${t('Open Claude Code in that folder, in manual mode.', 'Claude Code’u o klasörde, manuel modda aç.')}`,
    );
    say(`     ${bold(`cd ${show} && claude --permission-mode manual`)}`);
    say(
      dim(
        t(
          '     In VS Code: open the folder, then Claude Code, and choose Manual mode.',
          '     VS Code’da: klasörü aç, sonra Claude Code’u, ve Manual modunu seç.',
        ),
      ),
    );
  }
  say(`  2  ${t('Paste this, and say yes each time:', 'Şunu yapıştır ve her seferinde evet de:')}`);
  say(
    `     ${bold(t('Run the tests six times, one after the other, waiting for me each time.', 'Testleri altı kez, tek tek çalıştır; her seferinde beni bekle.'))}`,
  );
  say(
    `  3  ${t('After the fourth yes an offer is waiting. Allow it:', 'Dördüncü evetten sonra bir teklif çıkar. İzin ver:')} ${bold(`${config()!.app}/app`)}`,
  );
  say(
    `  4  ${t('Ask for the tests once more. This time Forenod nods before you do.', 'Testleri bir kez daha iste. Bu kez Forenod senden önce baş sallar.')}`,
  );
  say();
  say(
    dim(
      t(
        '  Watch it happen in another window: forenod watch',
        '  Başka bir pencerede canlı izle: forenod watch',
      ),
    ),
  );
  return 0;
}
