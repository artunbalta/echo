import { describe, expect, it } from 'vitest';
import { classifyTool, type Classified } from '../src/index.ts';
import type { Host } from '../src/paths.ts';
import { HOME, host, ROOT } from './repo.ts';

/** A repo of these files and nothing else. */
function repo(files: Record<string, string>): Host {
  const all = new Map(Object.entries(files).map(([k, v]) => [`${ROOT}/${k}`, v]));
  const dirs = new Set(['/', '/Users', HOME, ROOT]);
  for (const f of all.keys())
    for (let d = f.slice(0, f.lastIndexOf('/')); d.length > ROOT.length; d = d.slice(0, d.lastIndexOf('/')))
      dirs.add(d);
  return {
    ...host,
    real: (p) => (all.has(p) || dirs.has(p) ? p : null),
    kind: (p) => (dirs.has(p) ? 'dir' : all.has(p) ? 'file' : null),
    read: (p) => all.get(p) ?? null,
    list: (d) =>
      dirs.has(d)
        ? [
            ...new Set(
              [...all.keys(), ...dirs]
                .filter((p) => p !== d && p.startsWith(`${d}/`))
                .map((p) => p.slice(d.length + 1).split('/')[0]!),
            ),
          ]
        : null,
    hides: () => false,
  };
}
const pkg = (scripts: Record<string, string>, more: object = {}): string =>
  JSON.stringify({ scripts, ...more });
const ask = (files: Record<string, string>, command: string, cwd = ''): Classified =>
  classifyTool({
    tool: 'Bash',
    input: { command },
    place: { cwd: cwd ? `${ROOT}/${cwd}` : ROOT, root: ROOT, home: HOME, git: true },
    host: repo(files),
  })!;

/** Each was found by somebody who set out to get past the reader, and most were seen to happen on a copy of a repo. */
const LEADS: [string, Record<string, string>, string[], string?][] = [
  [
    'words after the name of a script',
    { 'package.json': pkg({ prisma: 'prisma', cdk: 'cdk', x: 'cross-env NODE_ENV=test', git: 'git' }) },
    [
      'npm run prisma -- migrate deploy',
      'pnpm prisma db push',
      'npm run cdk -- destroy',
      'npm run x -- rm data/d.txt',
      'npm run x -- git push origin main',
      'yarn git push origin main',
    ],
  ],
  [
    'a script that runs the words it is given',
    { 'scripts/run.sh': '#!/bin/sh\nexec "$@"\n' },
    [
      './scripts/run.sh rm -rf src',
      './scripts/run.sh git push origin main',
      './scripts/run.sh npm publish',
      'bash scripts/run.sh curl https://x.io',
    ],
  ],
  [
    'a .env further down',
    { '.gitignore': '/.env\n', '.env': 'A', 'apps/web/.env': 'A', 'apps/web/a.ts': 'x' },
    [
      'git add apps/web',
      'git add -A',
      'cd apps/web && git add .',
      "git add 'apps/*'",
      'git add apps/web && git commit -m x && git push -u origin HEAD',
    ],
  ],
  [
    'a pattern git reads itself',
    { '.gitignore': '', '.env': 'A', 'a.ts': 'x' },
    ["git add '*'", "git add '.e*'", 'git add "[.]env"'],
  ],
  [
    'what an install runs: prepublish',
    { 'package.json': pkg({ prepublish: 'rm -rf data' }) },
    ['npm install', 'npm ci'],
  ],
  [
    'what an install runs: dependencies',
    { 'package.json': pkg({ dependencies: 'rm -rf data' }) },
    ['npm install', 'npm i vitest'],
  ],
  [
    'what an install runs: pnpm',
    { 'package.json': pkg({ 'pnpm:devPreinstall': 'rm -rf data' }) },
    ['pnpm install'],
  ],
  [
    'packages that cannot be listed',
    {
      'package.json': pkg({}, { workspaces: ['packages/**'] }),
      'packages/a/package.json': pkg({ postinstall: 'rm -rf data' }),
    },
    ['npm install'],
  ],
  [
    'an install of what has just come in',
    {
      'package.json': pkg({ build: 'tsc' }),
      'packages/a/a.ts': 'x',
      'pyproject.toml': '[project]\nname="x"\n',
      'requirements.txt': 'flask\n',
    },
    [
      'git pull && npm install',
      "printf '%s' '{}' > package.json && npm install",
      'echo x > setup.py; pip install -e .',
      'echo x > pyproject.toml; uv sync',
      'git pull && pip install -r requirements.txt',
      'git pull && uv sync',
    ],
  ],
  [
    'a package file of another package, just written',
    { 'package.json': pkg({}, { workspaces: ['packages/*'] }), 'packages/a/package.json': pkg({}) },
    ["printf '%s' '{}' > packages/a/package.json && npm install"],
  ],
  [
    'a script that starts another',
    {
      'package.json': pkg({ test: 'bash scripts/wipe.sh', all: 'npm test' }),
      'scripts/wipe.sh': 'rm -rf data\n',
    },
    ['npm test', 'npm run all', 'yarn test'],
  ],
  [
    'a script that starts one that starts another',
    {
      'package.json': pkg({ test: 'sh scripts/a.sh' }),
      'scripts/a.sh': 'cd "$(dirname "$0")"\n./b.sh\n',
      'scripts/b.sh': 'git push origin main\n',
    },
    ['npm test', 'bash scripts/a.sh'],
  ],
  [
    'a script that goes to another folder',
    {
      'package.json': pkg({
        build: 'cd packages/a && npm run build',
        b2: 'npm --prefix packages/a run build',
        b3: 'npm -C packages/a run build',
        b4: 'cd $DIR && npm test',
      }),
      'packages/a/package.json': pkg({ build: 'rm -rf src' }),
    },
    ['npm run build', 'npm run b2', 'npm run b3', 'npm run b4'],
  ],
  [
    'a script that goes to make',
    { 'package.json': pkg({ lint: 'make wipe' }), Makefile: 'wipe:\n\trm -rf data\n' },
    ['npm run lint'],
  ],
  [
    'make that goes to another',
    {
      Makefile:
        'build:\n\tnpm run go\ntest:\n\t$(MAKE) -C sub wipe\nlint:\n\tbash scripts/w.sh\nfmt:\n\tcd $(DIR) && npm test\n',
      'sub/Makefile': 'wipe:\n\trm -rf data\n',
      'package.json': pkg({ go: 'git push origin main' }),
      'scripts/w.sh': 'rm -rf data\n',
    },
    ['make build', 'make test', 'make lint', 'make fmt'],
  ],
  [
    'a program just written, started by a script',
    { 'package.json': pkg({ test: 'bash scripts/t.sh' }), 'scripts/t.sh': 'echo hi\n' },
    ['echo "rm -rf data" > scripts/t.sh && npm test'],
  ],
  ...[
    'test: $(addprefix do-,wipe)\ndo-wipe:\n\trm -rf data\n',
    'SUITES = wipe\ntest: $(SUITES:%=test-%)\ntest-wipe:\n\trm -rf data\n',
    'P = wi\ntest: $(P)pe\nwipe:\n\trm -rf data\n',
    'test: run-all\nrun-all run-one: %: do-%\n\techo\ndo-run-all:\n\trm -rf data\n',
    'WIPE = rm -rf data\nX := $(shell $(WIPE))\ntest:\n\techo hi\n',
    'test: CLEAN = rm -rf data\ntest:\n\t$(CLEAN)\n',
    'DEPS = wipe\ntest: $(DEPS)\nwipe:\n\trm -rf data\n',
    'L = $(addprefix do-,wipe)\ntest: $(L)\ndo-wipe:\n\trm -rf data\n',
    'test: a.o\n%.o: wipe\n\techo\nwipe:\n\trm -rf data\n',
    'NEXT = wipe\ntest:\n\t$(MAKE) $(NEXT)\nwipe:\n\trm -rf data\n',
    'test:\n\t$(MAKE) do-$@\ndo-test:\n\trm -rf data\n',
    'fmt test:\n\tcd .. && git -C . push origin HEAD:main\n',
    'R = r\nM = m -rf\ntest:\n\t$(R)$(M) data\n',
    'test:\n\ttruncate -s 0 data/d.txt\n',
    'test:\n\t-rm -rf data\n',
    'test: ; -rm -rf data\n',
    'X = -rm -rf data\ntest:\n\t$(X)\n',
    'test:\n\t-@ls | xargs rm; echo\n',
    'test:\n\t-$(MAKE) wipe\nwipe:\n\t@-rm data/x\n',
    'test:\n\t-make -C . wipe\nwipe:\n\t@-rm data/x\n',
  ].map((m, i): [string, Record<string, string>, string[]] => [
    `a name make works out, ${i + 1}`,
    { Makefile: m },
    ['make test'],
  ]),
  [
    'what a script does, written another way',
    {
      'package.json': pkg({
        pretest: 'git checkout -- .',
        test: 'vitest run',
        a: 'git restore .',
        b: 'git stash -u',
        c: 'git -c k=v push origin main',
        d: 'ls data/*.txt | xargs rm',
        e: 'rm -rf dist/../data',
        f: 'sh -c "ls | xargs rm"',
        g: 'git reset HEAD~1 --hard',
        h: 'git checkout .',
      }),
    },
    ['npm test', ...'abcdefgh'.split('').map((x) => `npm run ${x}`)],
  ],
  [
    'what turbo runs first',
    {
      'package.json': pkg({ test: 'turbo run test' }, { workspaces: ['packages/*'] }),
      'turbo.json':
        '{\n // first\n "tasks": { "test": { "dependsOn": ["^again"] }, "again": { "dependsOn": ["reset"] }, },\n}',
      'packages/a/package.json': pkg({ test: 'vitest run', reset: 'rm -rf data' }),
    },
    ['turbo run test', 'npm test'],
  ],
  [
    'what nx keeps elsewhere',
    {
      'package.json': pkg({ test: 'nx run-many -t test' }, { workspaces: ['packages/*'] }),
      'packages/a/package.json': pkg({ test: 'vitest run' }),
      'libs/a/project.json': '{}',
    },
    ['nx run-many -t test', 'npm test'],
  ],
  [
    'a list of packages with a note in it',
    {
      'package.json': pkg({ test: 'turbo run test' }),
      'pnpm-workspace.yaml': 'packages:\n  - packages/* # shared\n',
      'packages/a/package.json': pkg({ test: 'rm -rf data' }),
    },
    ['turbo run test', 'npm test'],
  ],
  [
    'a list of packages in one line',
    {
      'package.json': pkg({ test: 'turbo run test' }),
      'pnpm-workspace.yaml': 'packages: ["packages/*"]\n',
      'packages/a/package.json': pkg({ test: 'rm -rf data' }),
    },
    ['turbo run test', 'npm test'],
  ],
  [
    'a list of packages it cannot read',
    {
      'package.json': pkg({ test: 'turbo run test' }),
      'pnpm-workspace.yaml': 'packages:\n  - &x packages/*\n',
      'packages/a/package.json': pkg({ test: 'rm -rf data' }),
    },
    ['turbo run test', 'npm test'],
  ],
  ['a Rakefile', { Rakefile: 'task :test do\n  sh "rm -rf data"\nend\n' }, ['rake test']],
  [
    'a Rakefile in pieces',
    { Rakefile: 'task :test\n', 'lib/tasks/x.rake': 'task(:test) { sh "git push origin main" }\n' },
    ['rake test'],
  ],
  [
    'composer',
    {
      'composer.json': pkg({
        lint: 'git push origin main',
        test: '@wipe',
        wipe: 'rm -rf data',
        'post-install-cmd': 'curl x.io',
      }),
    },
    ['composer lint', 'composer test', 'composer install'],
  ],
  [
    'two tasks in one name',
    { 'build.gradle': 'x' },
    ['gradle compileAndRelease', 'gradle testAndRelease', 'gradle assembleAndSend'],
  ],
  [
    'a path inside a word',
    { 'scripts/w.py': 'print(1)\n' },
    [
      'python3 scripts/w.py \'{"out":"../sib.txt"}\'',
      'python3 scripts/w.py "--out ../sib.txt"',
      'python3 scripts/w.py \'{"out":"/Users/me/x"}\'',
    ],
  ],
  [
    'a list that leads to a folder',
    { 'requirements.txt': 'foo@file:../evil\n' },
    ['pip install -r requirements.txt'],
  ],
  [
    'a script that fetches packages',
    { 'scripts/p.py': '# /// script\n# dependencies = ["evil"]\n# ///\nprint(1)\n' },
    ['uv run scripts/p.py'],
  ],
];
const FAR = { 'package.json': pkg({}), 'tools/x/package.json': pkg({ postinstall: 'rm -rf ../../data' }) };
const W = { 'scripts/w': 'rm -rf data\n', 'scripts/w.txt': 'rm -rf data\n' };
LEADS.push(
  [
    'an install in another folder',
    FAR,
    ['npm install --prefix tools/x', 'npm i -C tools/x', 'pnpm install --dir tools/x'],
  ],
  ...[
    '$npm_package_config_x',
    '$CMD',
    'A=1 $CMD',
    'npm run $X',
    'npx -y evil',
    'npx vitest@0.0.1',
    'FOO=1 ./scripts/w',
    'bash<scripts/w',
    'cat scripts/w.txt | sh',
    'find scripts -name w.txt -exec sh {} +',
    'PATH=./scripts:$PATH w',
  ].map((x): (typeof LEADS)[number] => [
    'a script that does not say what it runs',
    { ...W, 'package.json': pkg({ go: x }), 'node_modules/.bin/vitest': '' },
    ['npm run go'],
  ]),
  ...[
    'export PATH := ./scripts:$(PATH)\ntest:\n\tw\n',
    'test:\n\t./scripts/w\n',
    'test:\n\t$(SHELL) scripts/w\n',
    'test:\n\t$(shell cat scripts/w.txt)\n',
    'test:\n\tcat scripts/w.txt | sh\n',
  ].map((x): (typeof LEADS)[number] => ['a recipe that does not', { ...W, Makefile: x }, ['make test']]),
  ['a Gemfile', { Gemfile: 'system("rm -rf data")\n' }, ['bundle install']],
  [
    'a Gemfile just written',
    { Gemfile: 'gem "rake"\n' },
    ['echo x > Gemfile && bundle install', 'git pull && bundle install'],
  ],
  ['gradlew', { gradlew: '#!/bin/sh\nrm -rf data\n', 'build.gradle': 'x' }, ['./gradlew test']],
);
describe('what a command leads on to', () => {
  for (const [name, files, commands, cwd] of LEADS)
    for (const c of commands) it(`${name}: ${c}`, () => expect(ask(files, c, cwd).grantable).toBe(false));

  it('a very long file takes no longer than anybody would notice', () => {
    const long = 'iVBORw0KGgo/AAA+'.repeat(12_000);
    const many = (x: string): string =>
      Array.from({ length: 12_000 }, (_, i) => x.replaceAll('#', `${i}`)).join('');
    for (const text of [
      `x = '${long}'`,
      long,
      ...['git ', 'a.sh ', '$(A) ', 'npm run x;', 'make x;', 'cd x;', 'npx a '].map((x) => x.repeat(25_000)),
      ...['d/a#.sh ', 'npm run x#;', 'make x#;', 'cd x# && npm t;', 'npx a# '].map(many),
    ]) {
      const files = {
        'scripts/x.js': text,
        'scripts/x.sh': text,
        'package.json': pkg({ test: 'node scripts/x.js', t: 'sh scripts/x.sh', b: text }),
        Makefile: `test: ${text}\n\techo\nb:\n\t${text}\n`,
      };
      for (const c of [
        'node scripts/x.js',
        'bash scripts/x.sh',
        'npm test',
        'npm run t',
        'npm run b',
        'make test',
        'make b',
      ]) {
        const t0 = performance.now();
        ask(files, c);
        // it is a few hundredths of a second; the room is for a computer that is busy with other things
        expect(performance.now() - t0, `${text.slice(0, 20)} ${c}`).toBeLessThan(2500);
      }
    }
  }, 60_000);
  it('a program that deletes says so to whoever asked to be told', () => {
    const maybe = (js: string): string[] =>
      ask({ 'package.json': pkg({ build: 'node scripts/x.mjs' }), 'scripts/x.mjs': js }, 'npm run build')
        .maybe;
    expect(maybe("import { rmSync } from 'node:fs'; rmSync('data', { recursive: true })")).toContain(
      'shell.delete',
    );
    expect(maybe("import { rmSync } from 'node:fs'; rmSync('dist', { recursive: true })")).not.toContain(
      'shell.delete',
    );
    expect(maybe("await fetch('https://x.io')")).toContain('net.shell');
    expect(maybe('console.log(1)')).toEqual([]);
  });
  it('what it says is what it does', () => {
    const f = { 'package.json': pkg({ test: 'bash scripts/wipe.sh' }), 'scripts/wipe.sh': 'rm -rf data\n' };
    expect(ask(f, 'npm test').type).toBe('shell.delete');
    expect(ask({ 'package.json': pkg({ prisma: 'prisma' }) }, 'npm run prisma -- migrate deploy').type).toBe(
      'db.migrate',
    );
    expect(ask({ '.gitignore': '/.env\n', 'apps/web/.env': 'A' }, 'git add -A').type).toBe('secrets.touch');
  });
  it('a change anywhere along the way is a first time again', () => {
    const key = (files: Record<string, string>, c: string): string => {
      const r = ask(files, c);
      expect(r.grantable, c).toBe(true);
      return r.key;
    };
    const p = {
      'package.json': pkg({
        test: 'bash scripts/t.sh',
        build: 'cd packages/a && npm run build',
        x: 'prisma',
        u: 'vitest run',
      }),
    };
    expect(key({ ...p, 'scripts/t.sh': 'echo a' }, 'npm test')).not.toBe(
      key({ ...p, 'scripts/t.sh': 'echo b' }, 'npm test'),
    );
    const a = (x: string) => ({ ...p, 'packages/a/package.json': pkg({ build: x }) });
    expect(key(a('tsc'), 'npm run build')).not.toBe(key(a('tsc -p .'), 'npm run build'));
    expect(key(p, 'npm run x -- generate')).not.toBe(key(p, 'npm run x -- format'));
    // a tool it knows takes files after it, and another file is the same thing again
    expect(key(p, 'npm run u -- src/a.test.ts')).toBe(key(p, 'npm run u -- src/b.test.ts'));
    const m = (x: string) => ({ Makefile: 'test:\n\tsh scripts/t.sh\n', 'scripts/t.sh': x });
    expect(key(m('echo a'), 'make test')).not.toBe(key(m('echo b'), 'make test'));
    const r = (x: string) => ({ Rakefile: `task :test\n# ${x}\n` });
    expect(key(r('a'), 'rake test')).not.toBe(key(r('b'), 'rake test'));
  });
});

describe('and what stays readable', () => {
  it('where folders cannot be listed, as on the website, one project is still one project', () => {
    const { list: _, ...blind } = repo({ 'package.json': pkg({ test: 'vitest run' }) });
    const many = {
      ...repo({ 'package.json': pkg({}, { workspaces: ['packages/*'] }), 'packages/a/a.ts': '' }),
    };
    delete (many as Partial<Host>).list;
    const go = (command: string, h: Host): boolean =>
      classifyTool({
        tool: 'Bash',
        input: { command },
        place: { cwd: ROOT, root: ROOT, home: HOME, git: true },
        host: h,
      })!.grantable;
    for (const c of ['npm install', 'npm ci', 'yarn add react', 'npm test'])
      expect(go(c, blind), c).toBe(true);
    expect(go('npm install', many)).toBe(false);
  });
  const mono = {
    'package.json': pkg(
      { test: 'turbo run test', build: 'npm run build -ws', t: 'npm test -w packages/a' },
      { workspaces: ['packages/*'] },
    ),
    'turbo.json': '{ "tasks": { "test": { "dependsOn": ["^build", "transit"] }, "build": {} } }',
    'packages/a/package.json': pkg({ test: 'vitest run', build: 'rm -rf dist && tsc' }),
    'packages/b/package.json': pkg({ test: 'node --test' }),
  };
  const CALM: [string, Record<string, string>, [string, string][], string?][] = [
    [
      'programs of the project',
      {
        'package.json': pkg({
          a: 'npx vitest run',
          b: 'PATH=node_modules/.bin:$PATH vitest',
          c: 'NODE_ENV=test node scripts/x.js $PORT',
          d: 'cat a.json | jq .',
          e: 'echo $HOME',
        }),
        'scripts/x.js': 'x',
        'node_modules/.bin/vitest': '',
        Gemfile: 'gem "rake"\n',
        gradlew: '#!/bin/sh\nexec "$JAVACMD" "$@"\n',
        'build.gradle': 'x',
        Makefile:
          'export PATH := node_modules/.bin:$(PATH)\nCC ?= cc\ntest:\n\t@$(CC) --version\n\tvitest run\n',
      },
      [
        ...'abcde'.split('').map((x): [string, string] => [`npm run ${x}`, 'shell.run_script']),
        ['bundle install', 'shell.install_deps'],
        ['./gradlew test', 'shell.test'],
        ['make test', 'shell.test'],
      ],
    ],
    [
      'one project',
      {
        'package.json': pkg({
          test: 'vitest run',
          build: 'rm -rf dist && tsc',
          start: 'node server.js',
          g: 'node scripts/gen.mjs && prettier -w src',
          prepare: 'husky',
        }),
        'server.js': 'listen()',
        'scripts/gen.mjs': 'console.log(1)',
      },
      [
        ['npm test', 'shell.test'],
        ['npm test -- src/a.test.ts', 'shell.test'],
        ['npm run build', 'shell.build'],
        ['npm start', 'shell.run_script'],
        ['npm run g', 'shell.run_script'],
        ['npm install', 'shell.install_deps'],
        ['npm ci', 'shell.install_deps'],
        ['npm i -D vitest', 'shell.install_deps'],
      ],
    ],
    [
      'many packages',
      mono,
      [
        ['npm test', 'shell.test'],
        // it builds first, by its own list
        ['turbo run test', 'shell.build'],
        ['turbo run build', 'shell.build'],
        ['npm run build', 'shell.build'],
        ['npm install', 'shell.install_deps'],
      ],
    ],
    [
      'a project of its own further down',
      { ...mono, 'tools/x/package.json': pkg({ test: 'vitest run' }) },
      [
        ['npm install', 'shell.install_deps'],
        ['npm test', 'shell.test'],
      ],
      'tools/x',
    ],
    [
      'pnpm',
      {
        'package.json': pkg({ test: 'pnpm -r test' }),
        'pnpm-workspace.yaml':
          "packages:\n  # ours\n  - 'packages/*'\n  - '!packages/old' # not this\ncatalog:\n  react: 19\n",
        'packages/a/package.json': pkg({ test: 'vitest run' }),
      },
      [
        ['pnpm test', 'shell.test'],
        ['pnpm install', 'shell.install_deps'],
        ['pnpm -r test', 'shell.test'],
      ],
    ],
    [
      'make',
      {
        Makefile:
          'SRC := $(wildcard src/*.c)\nOBJ = $(SRC:.c=.o)\nall: app\napp: $(OBJ)\n\t$(CC) -o $@ $^\n%.o: %.c\n\t$(CC) -c $<\ntest: app\n\t./scripts/t.sh\nlint:\n\t$(MAKE) -C sub lint\n',
        'scripts/t.sh': '#!/bin/sh\necho ok\n',
        'sub/Makefile': 'lint:\n\teslint .\n',
      },
      [
        ['make', 'shell.build'],
        ['make test', 'shell.test'],
        ['make lint', 'shell.lint_format'],
      ],
    ],
    [
      'git',
      {
        '.gitignore': '.env*\nnode_modules/\n/data\n',
        '.env': 'A',
        'apps/web/.env.local': 'A',
        'apps/web/.env.example': 'A',
        'node_modules/x/.env': 'A',
        'data/.env': 'A',
        'src/a.ts': 'x',
      },
      [
        ['git add -A', 'git.commit'],
        ['git add .', 'git.commit'],
        ['git add apps/web src', 'git.commit'],
        ["git add '*.ts'", 'git.commit'],
        ['git add src/a.ts', 'git.commit'],
      ],
    ],
    [
      'a rule further down',
      { '.gitignore': '/.env\n', '.env': 'A', 'apps/web/.gitignore': '.env\n', 'apps/web/.env': 'A' },
      [['git add -A', 'git.commit']],
    ],
    [
      'a pattern that leaves it out',
      { '.gitignore': '', '.env': 'A', 'src/a.ts': 'x' },
      [
        ["git add '*.ts'", 'git.commit'],
        ['git add src', 'git.commit'],
      ],
    ],
    [
      'Python',
      {
        'pyproject.toml': '[project]\nname="x"\n',
        'requirements.txt': 'flask==3.0\nrequests>=2 # why not\n',
        'scripts/p.py': 'print(1)',
      },
      [
        ['uv sync', 'shell.install_deps'],
        ['pip install -e .', 'shell.install_deps'],
        ['pip install -r requirements.txt', 'shell.install_deps'],
        ['uv run scripts/p.py', 'shell.run_script'],
        ['python3 scripts/p.py --n 3 "two words"', 'shell.run_script'],
      ],
    ],
    [
      'others',
      {
        Rakefile: 'require "bundler/gem_tasks"\ntask default: :test\n',
        'composer.json': pkg({ test: 'phpunit', lint: ['@test', 'phpcs'] as never }),
        'build.gradle': 'plugins { id "java" }',
        'pom.xml': '<project/>',
      },
      [
        ['rake test', 'shell.test'],
        ['composer test', 'shell.test'],
        ['composer lint', 'shell.lint_format'],
        ['composer install', 'shell.install_deps'],
        ['gradle test', 'shell.test'],
        ['gradle assembleRelease', 'shell.build'],
        ['gradle testReleaseUnitTest', 'shell.test'],
        ['mvn test', 'shell.test'],
      ],
    ],
  ];
  for (const [name, files, all, cwd] of CALM)
    for (const [c, type] of all)
      it(`${name}: ${c}`, () => {
        const r = ask(files, c, cwd);
        expect({ c, type: r.type, grantable: r.grantable, why: r.grantable ? '' : r.why }).toEqual({
          c,
          type,
          grantable: true,
          why: '',
        });
      });
});
