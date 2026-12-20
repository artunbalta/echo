// Builds the one file people install. `node packages/cli/build.mjs` makes it for this computer; `--all` for every platform it is offered on.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname,
  repo = join(here, '../..'),
  out = join(repo, 'release'),
  pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const PLATFORMS = {
  'darwin-arm64': 'bun-darwin-arm64',
  'darwin-x64': 'bun-darwin-x64',
  'linux-x64': 'bun-linux-x64',
  'linux-arm64': 'bun-linux-arm64',
};
const all = process.argv.includes('--all'),
  mine = `${process.platform}-${process.arch}`,
  want = all ? Object.keys(PLATFORMS) : [mine];
const bun = [process.env.BUN, '/opt/homebrew/bin/bun', `${process.env.HOME}/.bun/bin/bun`, 'bun'].find(
  (b) => b && spawnSync(b, ['--version']).status === 0,
);
if (!bun) {
  console.error('This needs bun to compile with: https://bun.sh');
  process.exit(1);
}
const keys = process.env.FORENOD_RELEASE_KEYS ?? '';
const work = join(out, 'work');
rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, 'package', 'bin'), { recursive: true });
// bun leaves a copy of itself where it is run, so it is run in the work folder, which goes at the end
for (const p of want) {
  if (!PLATFORMS[p]) {
    console.error(`There is no build for ${p}.`);
    process.exit(1);
  }
  const file = join(work, `forenod-${p}`);
  execFileSync(
    bun,
    [
      'build',
      '--compile',
      '--minify',
      '--bytecode',
      '--format=esm',
      `--target=${PLATFORMS[p]}`,
      `--define=__FORENOD_KEYS__=${JSON.stringify(keys)}`,
      '--no-compile-autoload-dotenv',
      '--no-compile-autoload-bunfig',
      join(here, 'src/main.ts'),
      '--outfile',
      file,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'], cwd: work },
  );
  chmodSync(file, 0o755);
  if (p.startsWith('darwin') && process.platform === 'darwin')
    spawnSync('codesign', ['--force', '--sign', '-', file]);
  console.log(`${p}  ${(statSync(file).size / 1e6).toFixed(0)} MB`);
}
// One package that carries the program itself. (On npm the same files are split into one small package per platform; see docs/RELEASE.md.)
const dir = join(work, 'package');
for (const p of want) cpSync(join(work, `forenod-${p}`), join(dir, 'bin', `forenod-${p}`));
cpSync(join(here, 'npm/forenod.js'), join(dir, 'bin', 'forenod'));
cpSync(join(here, 'npm/install.mjs'), join(dir, 'install.mjs'));
cpSync(join(here, 'npm/README.md'), join(dir, 'README.md'));
if (existsSync(join(repo, 'LICENSE-cli'))) cpSync(join(repo, 'LICENSE-cli'), join(dir, 'LICENSE'));
writeFileSync(
  join(dir, 'package.json'),
  JSON.stringify(
    {
      name: 'forenod',
      version: pkg.version,
      description: pkg.description,
      license: 'MIT',
      bin: { forenod: 'bin/forenod' },
      scripts: { postinstall: 'node install.mjs' },
      files: ['bin', 'install.mjs', 'README.md', 'LICENSE'],
      os: [...new Set(want.map((p) => p.split('-')[0]))],
      cpu: [...new Set(want.map((p) => p.split('-')[1]))],
      engines: { node: '>=18' },
    },
    null,
    2,
  ) + '\n',
);
const tgz = execFileSync('npm', ['pack', '--pack-destination', out, '--silent'], {
  cwd: dir,
  encoding: 'utf8',
}).trim();
for (const p of want) cpSync(join(work, `forenod-${p}`), join(out, `forenod-${p}`));
rmSync(work, { recursive: true, force: true });
console.log(`release/${tgz}  ${(statSync(join(out, tgz)).size / 1e6).toFixed(0)} MB`);
