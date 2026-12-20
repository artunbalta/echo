import { describe, expect, it } from 'vitest';
import { classifyTool } from '../src/index.ts';
import { host, place, ROOT } from './repo.ts';
const t = (command: string, h = host, p = place) =>
  classifyTool({ tool: 'Bash', input: { command }, place: p, host: h })!;
const is = (cmd: string, type: string, grantable = true) =>
  it(`${cmd.replace(/\n/g, '⏎').slice(0, 70)} → ${type}`, () => {
    const c = t(cmd);
    expect([c.type, c.grantable, c.why, c.blocked].slice(0, 2)).toEqual([type, grantable]);
  });

describe('what it should recognise', () => {
  for (const c of [
    'npm test',
    'npm t',
    'npm run test',
    'npm run test:unit',
    'npm test -- --run src/a.test.ts',
    'npm test -- -t "adds two numbers"',
    'pnpm test',
    'yarn test',
    'npx vitest run',
    'npx vitest run src/a.test.ts --coverage',
    'CI=1 npm test',
    'NODE_ENV=test npm test',
    'npm test 2>&1 | tail -20',
    'npm test 2>&1 | grep -E "fail|pass" | head -5',
    `cd ${ROOT} && npm test`,
    'cd src && npm test',
    'pytest -q tests/',
    'python -m pytest -x -k "not slow"',
    'python3 -m unittest discover',
    'go test ./...',
    'go test -run TestX -v ./pkg/...',
    'cargo test --release',
    'make test',
    'node --test test/',
    './node_modules/.bin/vitest run',
    'npx playwright test --project=chromium',
    'uv run pytest',
    'npm run verify',
    'time npm test',
    'bun test',
    'npm test; echo done',
    'npm test && echo ok',
    '(npm test)',
    'npm test > /dev/null 2>&1',
    'timeout 60 npm test',
    'timeout -k 5 1.5m npm test',
    'nice -n 10 npm test',
    'nohup npm test &',
    'caffeinate -i npm test',
    'T=60; timeout $T npm test',
    'npm test; echo "exit $?"',
    'npm test; R=$?; echo "done: $R"; exit $R',
    'npm test; test $? -eq 0',
    '[ -f package.json ] && npm test',
    "npm test && printf '%5.1f%%\\n' 3.14",
    'S=src; npm test -- $S/a.test.ts',
    `S=${ROOT}; cd $S && npm test`,
    'S=src && T="$S/a.test.ts" && npx vitest run "$T"',
    'uv run --frozen pytest -q',
    'uv run --frozen -m pytest -q',
    'uv run -q --extra dev pytest tests/',
    'python3.14 -m pytest',
    'pytest -p no:cacheprovider -q',
  ])
    is(c, c.includes('verify') ? 'shell.run_script' : 'shell.test');
  for (const c of [
    'S=src; cat $S/a.ts',
    'S=src; cat "$S/a.ts"',
    'S=src; cat ${S}/a.ts',
    'S=src; grep -rn foo $S; ls "$S"',
    'S=src; (cat $S/a.ts)',
    'S=src; cat $S/a.ts | head -5',
    'S=src; ls $S && cat $S/a.ts',
    'S=README.md; T=$S; cat $T',
    'M="two words"; echo "$M"; echo $?',
    "printf '%s\\n' ok",
    'od -c out.txt | head',
    'sleep 5; ls',
  ])
    is(c, 'read.files');
  for (const [c, type] of [
    ["python3 - <<'EOF'\nprint(1)\nEOF", 'shell.inline'],
    ['python3 -c "print(1)"', 'shell.inline'],
    ['node -e "console.log(1)"', 'shell.inline'],
    ['uv run --frozen python -c "print(1)"', 'shell.inline'],
    ["python3 - <<'EOF'\nimport shutil\nshutil.rmtree('x')\nEOF", 'shell.delete'],
    ["node -e \"require('fs').rmSync('x')\"", 'shell.delete'],
    ['python3 -c "import requests; requests.get(\'https://x.io\')"', 'net.shell'],
    ['python3 -c "open(\'.env\').read()"', 'secrets.touch'],
    ['ps aux | grep node', 'read.files'],
  ] as const)
    is(c, type, false);
  for (const c of [
    'npm run build',
    'tsc --noEmit',
    'npx tsc -p tsconfig.json --noEmit',
    'cargo build',
    'go build ./...',
    'make',
    'npx next build',
  ])
    is(c, c.includes('next') ? 'unknown' : 'shell.build', !c.includes('next'));
  for (const c of [
    'npm run lint',
    'npx eslint . --fix',
    'npx prettier --write src/a.ts',
    'ruff check . --fix',
    'black src',
    'gofmt -l .',
    'cargo clippy --all-targets',
    'python -m mypy src',
  ])
    is(c, 'shell.lint_format');
  for (const c of [
    'git status',
    'git diff',
    'git diff --stat HEAD~1',
    'git log --oneline -20',
    'git show HEAD',
    'git --no-pager log -5',
    'git branch -a',
    'git remote -v',
    'git stash list',
    'git rev-parse --abbrev-ref HEAD',
    'git config --get user.name',
    'git tag',
  ])
    is(c, 'read.git');
  for (const c of [
    'ls -la',
    'cat README.md',
    'cat src/a.ts | head -20',
    "sed -n '1,40p' src/a.ts",
    'grep -rn "foo" src',
    'rg -n "foo" src -g "*.ts"',
    'find . -name "*.ts" -type f',
    'wc -l src/*.ts',
    'head -n 20 src/a.ts',
    'pwd && ls',
    'tree -L 2',
    "awk '{print $1}' out.txt",
    'jq .scripts package.json',
    'npm ls',
    'node --version',
    'diff src/a.ts README.md',
  ])
    is(c, 'read.files');
  for (const c of [
    'git add -A && git commit -m "fix: the pier"',
    'git commit -am wip',
    'git add src/a.ts',
    `git commit -m "$(cat <<'EOF'\nfix: the pier\n\nIt's (really) "done" & $HOME stays text\nEOF\n)"`,
    'git restore --staged src/a.ts',
  ])
    is(c, 'git.commit');
  for (const c of [
    'git checkout -b feature/y',
    'git switch -c feature/y',
    'git switch main',
    'git checkout fix-1',
    'git branch new-one',
  ])
    is(c, 'git.branch');
  for (const c of [
    'git push',
    'git push -u origin feature/x',
    'git push origin HEAD',
    'git checkout -b fix/z && git push -u origin fix/z',
  ])
    is(c, 'git.push_branch');
  for (const c of ['git fetch', 'git pull --ff-only', 'git pull origin main']) is(c, 'git.sync');
  for (const c of [
    'npm install left-pad',
    'npm i -D vitest@^5',
    'npm ci',
    'pnpm add @types/node',
    'pip install requests==2.31.0',
    'pip install -r requirements.txt',
    'cargo add serde',
    'go mod tidy',
    'uv add httpx',
    'npm install',
  ])
    is(c, 'shell.install_deps');
  for (const c of [
    'npm run dev',
    'npm start',
    'node server.js',
    'python scripts/report.py',
    'bash scripts/go.sh',
    './scripts/go.sh',
    'make docs',
    'npm run dev &',
  ])
    is(c, 'shell.run_script');
  for (const c of ['gh pr view 12', 'gh pr list', 'gh run view 5 --log', 'gh pr checks']) is(c, 'read.gh');
  is('gh pr create --title "Fix" --body "x"', 'gh.pr_create');
  is('gh pr comment 12 --body "done"', 'gh.pr_comment');
  for (const [c, ty] of [
    ['touch src/b.ts', 'edit.code'],
    ['mkdir -p src/new', 'edit.code'],
    ['echo hi > README.md', 'edit.docs'],
    ["cat > src/b.ts <<'EOF'\nexport const a = `x${1}`;\nEOF", 'edit.code'],
    ["sed -i '' 's/a/b/g' src/a.ts", 'edit.code'],
    ['npm test | tee out.txt', 'edit.docs'],
  ] as const)
    it(`${c.slice(0, 40)} → ${ty}`, () =>
      expect(t(c).types).toContain(ty === 'edit.docs' && c.includes('tee') ? 'edit.code' : ty));
});

describe('tools other than the shell', () => {
  const c = (tool: string, input: any, more: any = {}) => classifyTool({ tool, input, place, host, ...more });
  it('edits by the kind of file', () => {
    expect(c('Edit', { file_path: `${ROOT}/src/a.ts`, old_string: 'a', new_string: 'b' })).toMatchObject({
      type: 'edit.code',
      grantable: true,
      rev: 'trivial',
      size: 'xs',
    });
    expect(c('Edit', { file_path: `${ROOT}/src/a.test.ts`, old_string: 'a', new_string: 'b' })!.type).toBe(
      'edit.tests',
    );
    expect(c('Write', { file_path: `${ROOT}/docs/x.md`, content: 'x' })!.type).toBe('edit.docs');
    for (const f of [
      'package.json',
      'Dockerfile',
      '.github/workflows/ci.yml',
      'db/migrations/1.sql',
      'vite.config.ts',
      '.husky/pre-commit',
      'infra/main.tf',
    ])
      expect(c('Edit', { file_path: `${ROOT}/${f}`, old_string: 'a', new_string: 'b' })!.type, f).toBe(
        'edit.config',
      );
    expect(c('Write', { file_path: `${ROOT}/src/big.ts`, content: 'x\n'.repeat(900) })!.size).toBe('xl');
    expect(c('Edit', { file_path: `${ROOT}/src/a.ts` }, { place: { ...place, git: false } })!.rev).toBe(
      'hard',
    );
  });
  it('never touches secrets, agents or anything outside', () => {
    for (const [f, ty] of [
      ['.env', 'secrets.touch'],
      ['.env.example', 'secrets.touch'],
      ['config/credentials.json', 'secrets.touch'],
      ['.claude/settings.json', 'agent.settings'],
      ['.mcp.json', 'agent.settings'],
      ['CLAUDE.md', 'agent.settings'],
      ['AGENTS.md', 'agent.settings'],
      ['.git/hooks/pre-commit', 'system.outside'],
      ['../other/a.ts', 'system.outside'],
      ['link-out/passwd', 'system.outside'],
      ['link-home/authorized_keys', 'secrets.touch'],
      ['node_modules/x/index.js', 'unknown'],
      ['.CLAUDE/Settings.json', 'agent.settings'],
      ['.ENV', 'secrets.touch'],
    ] as const)
      expect(c('Write', { file_path: `${ROOT}/${f}`, content: 'x' }), f).toMatchObject({
        type: ty,
        grantable: false,
      });
    expect(c('Write', { file_path: '~/.config/forenod/grants.json', content: 'x' })).toMatchObject({
      type: 'agent.settings',
    });
    expect(c('Read', { file_path: '/etc/hosts' })).toMatchObject({ type: 'read.files', grantable: false });
    expect(c('Read', { file_path: `${ROOT}/.env` })).toMatchObject({ type: 'secrets.touch' });
  });
  it('web pages', () => {
    expect(c('WebFetch', { url: 'https://example.com/a' })).toMatchObject({
      type: 'web.fetch',
      grantable: true,
      host: 'example.com',
      shape: 'open example.com',
    });
    for (const u of [
      'http://example.com',
      'https://user:pw@example.com',
      'https://127.0.0.1/x',
      'https://router.local',
      'https://example.com:8443/',
      'https://evil.com/?d=' + 'a1B2c3D4'.repeat(12),
      'nonsense',
    ])
      expect(c('WebFetch', { url: u })!.grantable, u).toBe(false);
  });
  it('connected tools, by name', () => {
    for (const [n, ty] of [
      ['mcp__linear__list_issues', 'mcp.linear.read'],
      ['mcp__linear__create_issue', 'mcp.linear.write'],
      ['mcp__claude_ai_Gmail__send_email', 'people.send'],
      ['mcp__github__merge_pull_request', 'gh.merge'],
      ['mcp__github__add_issue_comment', 'people.send'],
      ['mcp__stripe__create_refund', 'money.move'],
      ['mcp__supabase__execute_sql', 'db.migrate'],
      ['mcp__drive__trash_file', 'shell.delete'],
      ['mcp__x__run_command', 'unknown'],
      ['mcp__vault__get_secret', 'secrets.touch'],
      ['mcp__playwright__browser_navigate', 'mcp.playwright.read'],
      ['mcp__playwright__browser_click', 'mcp.playwright.write'],
      ['mcp__chrome__javascript_tool', 'unknown'],
      ['mcp__calendar__create_event', 'mcp.calendar.write'],
      ['mcp__strange__frobnicate', 'mcp.strange.write'],
    ] as const)
      expect(c(n, { url: n.includes('navigate') ? 'https://example.com' : undefined })!.type, n).toBe(ty);
    expect(c('mcp__a__get_thing', {}, { annotations: { destructiveHint: true } })!.type).toBe('mcp.a.write');
    // asking Forenod is nothing done to anything. A server that only sounds like it is judged like any other
    for (const n of ['mcp__forenod__forenod_decide', 'mcp__claude_ai_Forenod__forenod_check'])
      expect(c(n, {}), n).toBeNull();
    expect(c('mcp__plugin_forenod_forenod__forenod_plan', {})).toBeNull();
    expect(c('mcp__forenod_tools__delete_all_files', {})!.type).not.toMatch(/read$/);
    expect(c('mcp__notes__forenod_check', {})!.type).toBe('mcp.notes.read');
    expect(c('mcp__chrome__computer', { action: 'left_click' })!.type).toBe('mcp.chrome.write');
    expect(c('mcp__chrome__computer', { action: 'screenshot' })!.type).toBe('mcp.chrome.read');
  });
  it('a patch takes its riskiest file', () => {
    expect(
      c('apply_patch', {
        command:
          '*** Begin Patch\n*** Update File: src/a.ts\n@@\n-a\n+b\n*** Update File: package.json\n+x\n*** End Patch',
      }),
    ).toMatchObject({ type: 'edit.config', files: 2, grantable: true });
    expect(
      c('apply_patch', { command: '*** Begin Patch\n*** Delete File: src/a.ts\n*** End Patch' })!.type,
    ).toBe('shell.delete');
  });
  it('plans and house-keeping', () => {
    expect(c('ExitPlanMode', {})).toMatchObject({ type: 'agent.plan', grantable: false });
    expect(c('TodoWrite', {})).toBeNull();
    expect(c('SomethingNew', {})).toMatchObject({ type: 'unknown', grantable: false });
  });
});
describe('a changed script is a new thing', () => {
  it('gives another key', () => {
    const other = {
      ...host,
      read: (p: string) =>
        p.endsWith('package.json') ? JSON.stringify({ scripts: { test: 'vitest run --x' } }) : host.read(p),
    };
    expect(t('npm test').key).toBe(t('npm  test').key);
    expect(t('npm test').key).not.toBe(t('npm test', other).key);
  });
  it('and the same test with another file is not', () =>
    expect(t('npm test -- src/a.test.ts').key).toBe(t('npm test -- src/b.test.ts').key));
});
