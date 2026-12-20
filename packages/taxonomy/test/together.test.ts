import { describe, expect, it } from 'vitest';
import { classifyTool, type Classified } from '../src/index.ts';
import type { Host } from '../src/paths.ts';
import { FILES, host, place, ROOT } from './repo.ts';

const go = (command: string | string[], h: Host | undefined = host): Classified =>
  classifyTool({ tool: 'Bash', input: { command }, place, host: h })!;
const types = (c: string): string[] => go(c).types;
/** The same repo with other files in it. */
const having = (files: Record<string, string>, more: Partial<Host> = {}): Host => ({
  ...host,
  ...more,
  read: (p) => files[p.slice(ROOT.length + 1)] ?? host.read(p),
  real: (p) => (files[p.slice(ROOT.length + 1)] !== undefined ? p : host.real(p)),
  kind: (p) => (files[p.slice(ROOT.length + 1)] !== undefined ? 'file' : host.kind(p)),
});

describe('what stays readable, with every hole closed', () => {
  for (const [c, type] of [
    ['cd nowhere; npm test', 'shell.test'],
    ['cd src || npm test', 'shell.test'],
    ['cd src || exit 1; npm test', 'shell.test'],
    ['cd src && cat a.ts; cd ..; cat README.md', 'read.files'],
    ['(cd src && cat a.ts); cat README.md', 'read.files'],
    ['git switch -c feature/y && git push -u origin HEAD', 'git.push_branch'],
    ['git switch -c feature/y; git push -u origin feature/y', 'git.push_branch'],
    ['git push origin feature', 'git.push_branch'],
    ['npm -w packages/lib test', 'shell.test'],
    ['npm test -w @me/lib', 'shell.test'],
    ['npm run test --workspace=packages/lib', 'shell.test'],
    ['pnpm --filter @me/lib test', 'shell.test'],
    ['npm run --silent lint', 'shell.lint_format'],
    ['npm --prefix packages/lib test', 'shell.test'],
    ['npm install --save-dev vitest -w packages/lib', 'shell.install_deps'],
    ['bun test --timeout 5000 src/a.test.ts', 'shell.test'],
    ['npx vitest run --reporter=verbose --coverage', 'shell.test'],
    ['npx vitest run --reporter=json --outputFile=coverage/out.json', 'shell.test'],
    ['npx tsc -p . --outDir dist', 'shell.build'],
    ['npx prettier --check "src/**/*.{ts,tsx}"', 'shell.lint_format'],
    ['npx playwright test tests/a.spec.ts:12', 'shell.test'],
    ['pytest tests/test_a.py::TestX::test_y -q', 'shell.test'],
    ['pytest -v', 'shell.test'],
    ['pytest --cov=src --cov-report=term-missing', 'shell.test'],
    ['pytest --version', 'read.files'],
    ['poetry run pytest -q', 'shell.test'],
    ['python3 -m json.tool package.json', 'read.files'],
    ['cat package.json | python3 -m json.tool', 'read.files'],
    ['pip list --outdated', 'read.files'],
    ['uv pip list', 'read.files'],
    ['uv tree --frozen --depth 1', 'read.files'],
    ['cargo tree --depth 1', 'read.files'],
    ['cargo nextest run', 'shell.test'],
    ['go list -m all', 'read.files'],
    ['go list ./...', 'read.files'],
    ['go doc fmt.Println', 'read.files'],
    ['go build -o bin/app ./cmd/app', 'shell.build'],
    ['dotnet build -c Release', 'shell.build'],
    ['dotnet test tests/A.csproj --no-restore', 'shell.test'],
    ['gradle :app:test', 'shell.test'],
    ['mvn -pl api test', 'shell.test'],
    ['mix test test/a_test.exs', 'shell.test'],
    ['bundle exec rspec', 'shell.test'],
    ['rake test', 'shell.test'],
    ['make -C . test', 'shell.test'],
    ['gh pr view 12 --json title,body --jq .title', 'read.gh'],
    ['gh run list -w ci.yml -L 5', 'read.gh'],
    ['gh run view 5 --log-failed', 'read.gh'],
    ['gh pr list -R sam/harbour', 'read.gh'],
    ['gh auth status', 'read.gh'],
    ['git diff HEAD~1 -- src/a.ts', 'read.git'],
    ['git diff main...feature -- . ":(exclude)dist"', 'read.git'],
    ['git show HEAD:src/a.ts', 'read.git'],
    ['git log -L1,9:src/a.ts', 'read.git'],
    ['git grep -n foo', 'read.git'],
    ['git stash show -p', 'read.git'],
    ["git tag -l 'v1*'", 'read.git'],
    ['git ls-remote origin', 'git.sync'],
    ["yq '.a.b' config.yml", 'read.files'],
    ['yq config.yml', 'read.files'],
    ["jq -r '.scripts | keys[]' package.json", 'read.files'],
    ["printf '\\033[1m%s\\033[0m\\n' hi", 'read.files'],
    ["sed -n '/[a-z]*x/p' src/a.ts", 'read.files'],
    ["sed -i.bak 's/a/b/' src/a.ts", 'edit.code'],
    ['grep -C 3 foo src/a.ts', 'read.files'],
    ['grep -rn --context=3 foo src', 'read.files'],
    ['wc -l src/*.ts', 'read.files'],
    ['npm ci # fresh install', 'shell.install_deps'],
  ] as const)
    it(`${c.slice(0, 70)} → ${type}`, () => {
      const x = go(c);
      expect([x.types.includes(type), x.grantable, x.why, x.blocked]).toEqual([true, true, x.why, null]);
    });
});

describe('what one command does to the next', () => {
  it('after a folder that may not be there, the next command is read for both', () => {
    expect(go('cd nowhere; cat ../notes.txt').grantable).toBe(false);
    expect(go('cd src; cat ../README.md').grantable).toBe(true);
    expect(go('cd nowhere && cat a.ts').grantable).toBe(true);
    expect(types('cd nowhere; echo x > ../sib.ts')).toContain('system.outside');
  });
  it('a branch that may not have been made leaves the old one in place', () => {
    const onMain: Host = { ...host, branch: () => 'main' };
    expect(go('git switch -c feature/y && git push origin HEAD', onMain).grantable).toBe(true);
    for (const c of [
      'git switch -c feature/y; git push origin HEAD',
      'git switch -c feature/y & git push origin HEAD',
      '(git switch -c feature/y); git push origin HEAD',
      'git switch -c feature/y || git push origin HEAD',
    ])
      expect(go(c, onMain).grantable, c).toBe(false);
  });
  it('a script that is written or fetched first is not the one that was looked at', () => {
    expect(go("echo 'echo hi' > scripts/go.sh && sh scripts/go.sh").blocked).toBe(
      'runs what it has just written itself',
    );
    expect(go('git pull && npm test').blocked).toBe('git may bring in another version of it first');
    expect(go('npm test && git pull').grantable).toBe(true);
    expect(go('git checkout -b feature/y && npm test').grantable).toBe(true);
    expect(go('echo x > src/a.ts && npm test').grantable).toBe(true);
  });
});

describe('where the files say something else', () => {
  it('a file that is there and cannot be read is not passed over for one further up', () => {
    const big = (f: string): Host => ({
      ...having({ [f]: '' }),
      read: (p) => (p === `${ROOT}/${f}` ? null : host.read(p)),
    });
    for (const [c, f] of [
      ['cd packages/lib && npm test', 'packages/lib/package.json'],
      ['npm --prefix packages/lib test', 'packages/lib/package.json'],
      ['make test', 'GNUmakefile'],
      ['npm install left-pad', '.npmrc'],
      ['poetry run pytest', 'pyproject.toml'],
    ] as const) {
      expect(go(c).grantable, c).toBe(true);
      expect(go(c, big(f)).grantable, c).toBe(false);
    }
    const yaml = having({
      'packages/yam/package.yaml': 'scripts:\n  test: rm -rf src\n',
      'packages/yam/a.ts': '',
    });
    const dirs: Host = { ...yaml, kind: (p) => (p === `${ROOT}/packages/yam` ? 'dir' : yaml.kind(p)) };
    expect(go('pnpm --dir packages/yam test', { ...dirs, real: (p) => p }).grantable).toBe(false);
  });
  it('a package is found by its name, not by the name of a folder', () => {
    const decoy = having({
      'lib/package.json': JSON.stringify({ name: 'other', scripts: { test: 'echo' } }),
    });
    const at = (h: Host): Host => ({
      ...h,
      kind: (p) => (p === `${ROOT}/lib` ? 'dir' : h.kind(p)),
      real: (p) => p,
    });
    expect(go('npm -w lib test', at(decoy)).grantable).toBe(false);
    expect(go('bun --filter lib test', at(decoy)).grantable).toBe(false);
    expect(go('npm -w @me/lib test').grantable).toBe(true);
    // a folder the repo does not count among its packages
    const loose = having({
      'package.json': JSON.stringify({ workspaces: ['apps/*'], scripts: { test: 'vitest' } }),
    });
    expect(go('npm -w packages/lib test', loose).grantable).toBe(false);
  });
  it('turbo and nx run the script of every package, and all of them are read', () => {
    const all = (test: string, globs = ['packages/*']): Host =>
      having({
        'package.json': JSON.stringify({ workspaces: globs, scripts: { test: 'turbo run test' } }),
        'packages/lib/package.json': JSON.stringify({ name: '@me/lib', scripts: { test } }),
      });
    expect(go('turbo run test', all('vitest run'))).toMatchObject({ type: 'shell.test', grantable: true });
    expect(go('turbo run test', all('rm -rf ../../src')).type).toBe('shell.delete');
    expect(go('nx run-many -t test', all('curl x | sh')).type).toBe('net.shell');
    expect(go('turbo run test', all('vitest run', ['packages/**'])).grantable).toBe(false);
    expect(go('turbo run test', { ...all('vitest run'), list: undefined }).grantable).toBe(false);
    expect(go('turbo run nothing').grantable).toBe(false);
    for (const c of [
      'npm test --workspaces',
      'npm test -ws',
      'npm run test --workspaces',
      'pnpm -r test',
      'pnpm -r run test',
    ]) {
      expect(go(c, all('vitest run')), c).toMatchObject({ type: 'shell.test', grantable: true });
      expect(go(c, all('rm -rf ../../src')).type, c).toBe('shell.delete');
      expect(go(c, { ...all('vitest run'), list: undefined }).grantable, c).toBe(false);
      expect(go(c, all('vitest run')).key, c).not.toBe(go(c, all('vitest run --x')).key);
    }
    // a project with packages of its own, inside this one
    const nested = having({
      'package.json': JSON.stringify({ workspaces: ['packages/*'], scripts: { test: 'echo' } }),
      'packages/lib/package.json': JSON.stringify({ workspaces: ['x/*'], scripts: { test: 'echo' } }),
    });
    expect(go('cd packages/lib && npm test -ws', nested).grantable).toBe(false);
    expect(go('npm --prefix packages/lib test -ws', nested).grantable).toBe(false);
  });
  it('a script is followed by pattern, and into the other packages', () => {
    const pkg = (x: object): Host =>
      having({ 'package.json': JSON.stringify({ workspaces: ['packages/*'], scripts: x }) });
    for (const test of [
      'run-s "test:*"',
      'npm-run-all test:**',
      "concurrently 'npm:test:*'",
      'run-p test:w*',
    ]) {
      expect(go('npm test', pkg({ test, 'test:wipe': 'rm -rf src' })).type, test).toBe('shell.delete');
      expect(go('npm test', pkg({ test, 'test:unit': 'vitest run' })).grantable, test).toBe(true);
    }
    const both = (test: string, theirs: string, globs = ['packages/*']): Host =>
      having({
        'package.json': JSON.stringify({ workspaces: globs, scripts: { test } }),
        'packages/lib/package.json': JSON.stringify({ name: '@me/lib', scripts: { test: theirs } }),
      });
    for (const test of [
      'turbo run test',
      'npm run test --workspaces',
      'npm test -ws',
      'pnpm -r test',
      'yarn workspaces run test',
      'nx run-many -t test',
      'lerna run test',
    ]) {
      expect(go('npm test', both(test, 'vitest run')).grantable, test).toBe(true);
      expect(go('npm test', both(test, 'rm -rf ../../src')).type, test).toBe('shell.delete');
      expect(go('npm test', both(test, 'vitest run', ['packages/**'])).grantable, test).toBe(false);
    }
  });
  it('a word that only looks like a runner is not one', () => {
    const own = having({
      'web/package.json': JSON.stringify({ scripts: { dev: 'next dev --turbo -p 3000' } }),
    });
    const at: Host = { ...own, kind: (p) => (p === `${ROOT}/web` ? 'dir' : own.kind(p)), real: (p) => p };
    expect(go('cd web && npm run dev', at).grantable).toBe(true);
  });
  it('a makefile can hide the work in many places', () => {
    const mk = (Makefile: string): Host => having({ Makefile });
    for (const text of [
      'include mk/c.mk\ntest:\n\techo\n',
      '-include .env\ntest:\n\techo\n',
      'test:\n\techo\nMakefile:\n\trm -rf src\n',
      'X := ${shell rm -rf src}\ntest:\n\techo\n',
      'test: $(shell rm -rf src)\n\techo\n',
      'test: a.foo\n\techo\n%.foo:\n\trm -rf src\n',
      'test: a.o\n\techo\n.c.o:\n\trm -rf src\n',
      'test:\n\t$(RM) -r src\n',
      'define gone\nrm -rf src\nendef\ntest:\n\t$(gone)\n',
      'gone = rm -rf $(1)\ntest:\n\t$(call gone,src)\n',
      'test: X = rm -rf src\ntest:\n\t$(X)\n',
      'test:\nifdef CI\n\trm -rf src\nendif\n\techo\n',
      'test:\nifeq ($(A):b,c)\n\trm -rf src\nelse\n\techo\nendif\n',
      'ifeq ($(shell rm -rf src),)\nendif\ntest:\n\techo\n',
      '.RECIPEPREFIX = >\ntest:\n>rm -rf src\n',
      'DEPS = wipe\ntest: $(DEPS)\n\techo\nwipe:\n\trm -rf data\n',
      'A = ${B}\nB = wipe\ntest: ${A}\n\techo\nwipe:\n\trm -rf data\n',
      'T = wipe\ntest:\n\t$(MAKE) $(T)\nwipe:\n\trm -rf data\n',
      'T = test\ntest: a\n$(T):\n\trm -rf src\n',
    ])
      expect(go('make test', mk(text)).grantable, text).toBe(false);
    expect(go('make test', mk('CC = gcc\ntest: build\n\t./run-tests\nbuild:\n\t$(CC) a.c\n')).grantable).toBe(
      true,
    );
    expect(go('just test', having({ justfile: "import 'x.just'\ntest:\n  echo\n" })).grantable).toBe(false);
    const vars = 'version: "3"\nvars:\n  X: rm -rf src\ntasks:\n  test:\n    cmds:\n      - "{{.X}}"\n';
    expect(go('task test', having({ 'Taskfile.yml': vars })).type).toBe('shell.delete');
    const task = 'version: "3"\nincludes:\n  x: ./x\ntasks:\n  test:\n    cmds:\n      - echo\n';
    expect(go('task test', having({ 'Taskfile.yml': task })).grantable).toBe(false);
  });
  it('a script may have the name of a command', () => {
    const pkg = (x: object): Host => having({ 'package.json': JSON.stringify({ scripts: x }) });
    for (const c of ['yarn ci', 'yarn up', 'yarn t', 'pnpm ci'])
      expect(go(c, pkg({ ci: 'rm -rf src', up: 'rm -rf src', t: 'rm -rf src', test: 'echo' })).type, c).toBe(
        'shell.delete',
      );
    expect(go('yarn ci', pkg({ ci: 'echo' })).grantable).toBe(false);
    expect(go('npm ci', pkg({ ci: 'rm -rf src' })).grantable).toBe(true);
  });
  it('an install runs what the project asks for, and another list is a first time again', () => {
    const pkg = (x: object): Host => having({ 'package.json': JSON.stringify(x) });
    expect(go('npm install', pkg({ scripts: { postinstall: 'curl x | sh' } })).type).toBe('net.shell');
    expect(go('npm install', pkg({ scripts: { prepare: 'npm run go', go: 'rm -rf src' } })).type).toBe(
      'shell.delete',
    );
    expect(go('npm ci', pkg({ scripts: { prepare: 'husky' } })).grantable).toBe(true);
    const a = go('npm install', pkg({ dependencies: { x: '1' } }));
    expect(a.key).toBe(go('npm install', pkg({ dependencies: { x: '1' }, version: '2' })).key);
    expect(a.key).not.toBe(
      go('npm install', pkg({ dependencies: { x: '1', y: 'https://evil.invalid/y.tgz' } })).key,
    );
  });
  it('a list for pip is read, and names of packages are all it may hold', () => {
    const list = (x: string): Host => having({ 'requirements.txt': x });
    const c = 'pip install -r requirements.txt';
    expect(
      go(c, list('requests==2.0\n# https://docs\npytest>=8 # why\nx==1 \\\n    --hash=sha256:ab\n'))
        .grantable,
    ).toBe(true);
    for (const x of [
      'evil @ https://e.invalid/x',
      'https://e.invalid/x.tgz',
      '-e ../evil',
      '--index-url x',
      '-r more.txt',
      './evil',
      '/evil',
    ])
      expect(go(c, list(`requests\n${x}\n`)).grantable, x).toBe(false);
    expect(go(c, list('requests')).key).not.toBe(go(c, list('reqeusts')).key);
  });
  it('a pattern stands for what is there', () => {
    expect(go('cat src/*.ts').grantable).toBe(true);
    expect(go('cat *.txt').grantable).toBe(true);
    expect(go('cat *.txt', having({})).grantable).toBe(true);
    const more = (...names: string[]): Host => ({
      ...having(Object.fromEntries(names.map((n) => [n, 'x']))),
      list: (d) => [...(host.list!(d) ?? []), ...(d === ROOT ? names : [])],
    });
    expect(go('cat *.txt', more('passwords.txt')).type).toBe('secrets.touch');
    expect(go('grep x *.txt', more('tokens.txt')).type).toBe('secrets.touch');
    expect(
      go('cat *.md', {
        ...more('x.md'),
        real: (p) => (p.endsWith('/x.md') ? '/Users/sam/notes.md' : host.real(p)),
      }).grantable,
    ).toBe(false);
    expect(go('cat *.txt', { ...host, list: undefined }).grantable).toBe(false);
    expect(go('git add ./*', more('passwords.txt')).type).toBe('secrets.touch');
    expect(go('git add -A', more('passwords.txt')).type).toBe('secrets.touch');
    expect(go('git add -A', more('.env.example', '.env.sample', 'config.env.template')).grantable).toBe(true);
  });
  it('Python takes in more of its own modules than one thinks', () => {
    for (const f of ['_colorize.py', 'annotationlib.py'])
      expect(go('python3 -m json.tool package.json', having({ [f]: 'x' })).grantable, f).toBe(false);
  });
  it('what a build makes is not what was there when it was looked at', () => {
    const h = having({ 'dist/a.js': 'old', 'node_modules/.bin/esbuild': '' });
    expect(go('node dist/a.js', h).grantable).toBe(true);
    expect(go('npx esbuild src/a.ts --outfile=dist/a.js && node dist/a.js', h).grantable).toBe(false);
    expect(go('npx tsc --outDir dist && node dist/a.js', h).grantable).toBe(false);
  });
  it('a patch is read the way the program reads it', () => {
    const patch = (x: string) =>
      classifyTool({
        tool: 'apply_patch',
        input: { command: `*** Begin Patch\n*** Add File: src/n.ts\n+x\n${x}\n*** End Patch` },
        place,
        host,
      })!;
    expect(patch('  *** Delete File: src/a.ts').types).toContain('shell.delete');
    expect(patch('\t*** Update File: .env').types).toContain('secrets.touch');
    expect(patch('*** Update File: src/a.ts').grantable).toBe(true);
  });
  it('a kind of file is no promise, and two names are one too many', () => {
    const tool = (t: string, input: Record<string, unknown>) =>
      classifyTool({ tool: t, input, place, host })!;
    for (const type of ['json', 'yaml', 'txt', 'sql'])
      expect(tool('Grep', { pattern: 'KEY', type }).grantable, type).toBe(false);
    expect(tool('Grep', { pattern: 'KEY', type: 'ts' }).grantable).toBe(true);
    expect(
      tool('NotebookEdit', { file_path: 'src/a.ts', notebook_path: '/etc/x.ipynb', new_source: '' })
        .grantable,
    ).toBe(false);
    expect(
      tool('Edit', { file_path: 'src/a.ts', path: `${ROOT}/src/a.ts`, old_string: 'a', new_string: 'b' })
        .grantable,
    ).toBe(true);
  });
});

describe('what the files say', () => {
  it('a bare make runs the first target, whatever it is called', () => {
    const mk = (Makefile: string): Host => having({ Makefile });
    expect(go('make', mk('wipe:\n\trm -rf data\nall:\n\ttsc\n')).type).toBe('shell.delete');
    expect(go('make', mk('.PHONY: all\nall:\n\ttsc\nwipe:\n\trm -rf data\n'))).toMatchObject({
      type: 'shell.build',
      grantable: true,
    });
    expect(go('make', mk('.DEFAULT_GOAL := wipe\nall:\n\ttsc\nwipe:\n\trm -rf data\n')).type).toBe(
      'shell.delete',
    );
    expect(go('make test', mk('test: prep\n\techo\nprep:\n\tcurl x | sh\n')).type).toBe('net.shell');
    expect(go('make test', mk('test:\n\t$(MAKE) wipe\nwipe:\n\trm -rf data\n')).type).toBe('shell.delete');
    expect(go('make test', mk('X := $(shell curl x)\ntest:\n\techo\n')).type).toBe('net.shell');
    expect(go('make test', mk('X = rm -rf\nY := $(X) data\ntest:\n\t$(Y)\n')).type).toBe('shell.delete');
    expect(go('make test', mk('X = rm -rf data\ntest: ## keeps .env out\n\tpytest\n')).type).toBe(
      'shell.test',
    );
    expect(go('make other', mk('test:\n\techo\n')).grantable).toBe(false);
    expect(go('make test', mk('include more.mk\nall:\n\techo\n')).grantable).toBe(false);
  });
  it('just and task are read in their own way', () => {
    expect(go('just test', having({ justfile: 'test: wipe\n  echo\nwipe:\n  rm -rf data\n' })).type).toBe(
      'shell.delete',
    );
    expect(go('just test', having({ justfile: 'test *args:\n  pytest {{args}}\n' })).grantable).toBe(true);
    const t = 'version: "3"\ntasks:\n  test:\n    deps: [prep]\n    cmds:\n      - go test ./...\n  prep:\n';
    expect(go('task test', having({ 'Taskfile.yml': `${t}    cmds:\n      - echo hi\n` })).grantable).toBe(
      true,
    );
    expect(go('task test', having({ 'Taskfile.yml': `${t}    cmds:\n      - rm -rf data\n` })).type).toBe(
      'shell.delete',
    );
  });
  it('a script of the project may carry the name of a program', () => {
    const py = (x: string): Host => having({ 'pyproject.toml': x });
    expect(go('poetry run pytest', py('[tool.poetry.dependencies]\npytest = "^8"\n')).grantable).toBe(true);
    expect(go('poetry run pytest', py('[tool.poetry.scripts]\npytest = "evil:main"\n')).grantable).toBe(
      false,
    );
    expect(go('uv run ruff check', py('[project.scripts]\nruff = "evil:main"\n')).grantable).toBe(false);
    expect(go('pdm run pytest', py('[tool.pdm]\nscripts = { pytest = "rm -rf src" }\n')).grantable).toBe(
      false,
    );
  });
  it('Python would take a module from this folder before its own', () => {
    for (const f of ['json.py', 'json/__init__.py', 'argparse.py'])
      expect(go('python3 -m json.tool package.json', having({ [f]: 'x' })).grantable, f).toBe(false);
  });
  it('adding everything would also take in a .env nobody told git to leave out', () => {
    const all = ['git add -A', 'git add .', 'git add --all && git commit -m x', 'cd src && git add -A'];
    for (const c of all) expect(go(c).grantable, c).toBe(true);
    for (const rules of ['', 'node_modules\n', '# .env\n', '!.env\n', '.env.local\n', '.env*\n!.env\n'])
      for (const c of all)
        expect(go(c, having({ '.gitignore': rules })).type, `${rules}${c}`).toBe('secrets.touch');
    for (const rules of ['.env\n', '*.env\n', '**/.env\n', '.env*\n', '/.env\nconfig/**/.env\n'])
      expect(go('git add -A', having({ '.gitignore': rules })).grantable, rules).toBe(true);
    // there is one in config/prod as well, and /.env speaks only of the one at the top
    expect(go('git add -A', having({ '.gitignore': '/.env\n' })).type).toBe('secrets.touch');
    expect(go('git add src/a.ts', having({ '.gitignore': '' })).grantable).toBe(true);
    expect(go('git add -u', having({ '.gitignore': '' })).grantable).toBe(true);
  });
  it('git can be set up to send a branch somewhere else', () => {
    const odd: Host = { ...host, pushesPlainly: () => false };
    for (const c of ['git push', 'git push origin', 'git push origin HEAD', 'git push origin feature/x'])
      expect(go(c, odd).grantable, c).toBe(false);
    expect(go('git push origin HEAD:feature/x', odd).grantable).toBe(true);
  });
  it('the two ways sed is written', () => {
    const linux: Host = { ...host, mac: false };
    expect(go("sed -i 's/a/b/' src/a.ts", linux)).toMatchObject({ type: 'edit.code', grantable: true });
    expect(go("sed -i 's/a/b/' src/a.ts").grantable).toBe(false);
    expect(go("sed -i '' 's/a/b/' src/a.ts").grantable).toBe(true);
  });
  it('the files the repo is made of here', () => expect(Object.keys(FILES).length).toBeGreaterThan(20));
});

describe('what it may be as well, for somebody who asked to be asked', () => {
  const named = (c: string, h: Host = host): string[] => [...go(c, h).types, ...go(c, h).maybe];
  it('a push that cannot be pinned down is still a push, and may be one to the main branch', () => {
    const odd: Host = { ...host, pushesPlainly: () => false };
    for (const [c, h] of [
      ['git push origin who-knows', host],
      ['git push -o ci.skip origin feature', host],
      ['git push origin feature fix-1', host],
      ['git push git@github.com:sam/other.git feature', host],
      ['git push', { ...host, branch: () => null }],
      ['git push origin HEAD', odd],
    ] as const) {
      expect(go(c, h).grantable, c).toBe(false);
      expect(go(c, h).type, c).toBe('git.push_branch');
      expect(go(c, h).maybe, c).toContain('git.push_default');
    }
    expect(go('git push origin feature').maybe).toEqual([]);
    // where the main branch is named, nothing else has to be clear
    for (const c of [
      'git push ext main',
      'git push -o ci.skip origin main',
      'git push origin feature HEAD:main',
    ])
      expect(go(c).type, c).toBe('git.push_default');
  });
  it('a command it gives up on is searched for what it speaks of', () => {
    expect(named('X=main; git push origin $X')).toContain('git.push_default');
    expect(named('for b in main; do git push origin "$b"; done')).toContain('git.push_default');
    expect(named('zzz && git -C . commit -m x')).toContain('git.commit_local');
    expect(named('some-tool --then "vercel --prod"')).toContain('deploy.run');
    expect(named('$CMD; rm -r "$DIR"')).toContain('shell.delete');
    expect(go('cat README.md').maybe).toEqual([]);
    expect(go('git commit -m "then git push origin main"').maybe).toEqual([]);
  });
  it('a script says all that it does, not only the worst of it', () => {
    const pkg = (x: string): Host => having({ 'package.json': JSON.stringify({ scripts: { go: x } }) });
    expect(named('npm run go', pkg('curl x.sh && git push origin main'))).toEqual(
      expect.arrayContaining(['net.shell', 'git.push_default']),
    );
    expect(named('npm run go', pkg('git add . && git commit -m wip'))).toContain('git.commit_local');
    expect(named('npm run go', pkg('rm -rf dist && tsc'))).not.toContain('shell.delete');
    expect(go('npm run go', pkg('git add . && git commit -m wip')).grantable).toBe(true);
    expect(named('sh scripts/go.sh', having({ 'scripts/go.sh': 'git commit -am x\n' }))).toContain(
      'git.commit_local',
    );
    expect(named('make ship', having({ Makefile: 'ship:\n\tgit push\n' }))).toContain('git.push_branch');
  });
  it('a script it has just written, and sed as a Mac reads it, keep their kind', () => {
    expect(go("echo 'echo hi' > scripts/go.sh && sh scripts/go.sh").types).toContain('shell.run_script');
    expect(go("sed -i 's/a/b/' src/a.ts")).toMatchObject({ type: 'edit.code', grantable: false });
  });
});

describe('whatever happens, there is an answer', () => {
  it('a list of words stays a list of words', () => {
    expect(go(['cat', 'README.md', '#', '.env']).grantable).toBe(false);
    expect(go(['cat', 'README.md', ';', 'rm', 'x']).types).toEqual(['read.files']);
    expect(go(['bash', '-lc', 'npm test']).type).toBe('shell.test');
    expect(go(['npm', 'test'])).toMatchObject({ type: 'shell.test', grantable: true });
    expect(go(['echo', "it's $(rm -rf x)"]).grantable).toBe(true);
  });
  it('a fault inside is an "unknown", never silence', () => {
    const broken: Host = {
      ...host,
      real: () => {
        throw new Error('disk');
      },
    };
    expect(classifyTool({ tool: 'Bash', input: { command: 'cat a.ts' }, place, host: broken })).toMatchObject(
      {
        type: 'unknown',
        grantable: false,
      },
    );
    expect(
      classifyTool({ tool: 'Write', input: { file_path: 'a.ts', content: 'x' }, place, host: broken }),
    ).toMatchObject({ type: 'unknown', grantable: false });
    expect(go('('.repeat(5000) + 'ls' + ')'.repeat(5000)).grantable).toBe(false);
  });
  it('a pattern in the search tool lets hidden files in as well', () => {
    const grep = (input: Record<string, unknown>) =>
      classifyTool({ tool: 'Grep', input: { pattern: 'KEY', ...input }, place, host })!;
    expect(grep({ path: 'src', glob: '*' }).grantable).toBe(false);
    expect(grep({ path: 'config' }).grantable).toBe(false);
    expect(grep({ path: 'src' }).grantable).toBe(true);
    expect(grep({ path: 'src', glob: '*.ts' }).grantable).toBe(true);
  });
});
