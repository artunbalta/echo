import { describe, expect, it } from 'vitest';
import {
  classifyTool,
  features,
  needsAsking,
  pathShape,
  redactCommand,
  redactText,
  repoId,
} from '../src/index.ts';
import { ADVERSARIAL } from './adversarial.ts';
import { host, place, ROOT } from './repo.ts';
const c = (command: string) => classifyTool({ tool: 'Bash', input: { command }, place, host })!;
describe('what leaves the computer', () => {
  it('keeps the shape and drops the words', () => {
    expect(c('git commit -m "secret plan for Dana"').shape).toBe('git commit -m <str>');
    expect(c('npm install left-pad').shape).toBe('npm install <pkg>');
    expect(c('npm test -- src/a.test.ts').shape).toBe('npm test -- <path>');
    expect(c('grep -rn "my password is x" src').shape).not.toContain('password');
    expect(c('npm run frobnicate-dana').shape).toBe('npm run <script>');
    expect(c('zorp --dana').shape).toBe('<cmd>');
  });
  it('no shape ever carries a word from the command that is not a known one', () => {
    const secret = 'Zq7xPlover';
    for (const x of Object.values(ADVERSARIAL)
      .flat()
      .concat(['npm test', 'git commit -m a', 'ls', 'cat a', 'gh pr create -t x -b y', 'pip install x']))
      for (const y of [`${x} ${secret}`, `${secret} ${x}`, x.replace(/\ba\b/g, secret)])
        expect(c(y).shape, y).not.toContain(secret);
  });
  it('redacts full commands when someone opts in', () => {
    const o = { home: '/Users/sam', user: 'sam', host: 'sams-mac' };
    const r = redactText(
      'curl -H "Authorization: Bearer abcdefgh12345678" https://api.example.com/v1?x=1 && cd /Users/sam/code && git commit -m "for dana" && FOO_TOKEN=abc123 psql postgres://u:p@db.host/x --password hunter2 && echo sk-ant-REDACTED sam@example.com',
      o,
    );
    for (const w of [
      'abcdefgh12345678',
      '/Users/sam',
      'dana',
      'abc123',
      'u:p',
      'hunter2',
      'sk-ant',
      'sam@',
      'v1?x',
    ])
      expect(r, w).not.toContain(w);
    expect(r).toContain('https://api.example.com');
    expect(r).toContain('<str>');
  });
  it('reads a full command before it sends one, and sends nothing it could not read', () => {
    const o = { home: '/Users/sam', user: 'sam', host: 'sams-mac' };
    const is = (x: string, y: string | null) => expect(redactCommand(x, o), x).toBe(y);
    is('psql -h db.acme.internal -U dana app', 'psql -h <host> -U <user> <host>');
    is('ping build7.acme.corp', 'ping <host>');
    is('ping build7', 'ping <host>');
    is('chown dana:staff x.txt', 'chown <user> x.txt');
    is('ssh dana@build7 ls', 'ssh <user>@<host> <host>');
    is('git commit -m"abc secret plan"', 'git commit -m <str>');
    is("git commit -am 'abc secret plan' && npm test", 'git commit -am <str> && npm test');
    is('git commit --message="abc"', 'git commit --message=<str>');
    is('gh pr create --title "Acme" --body "For Dana"', 'gh pr create --title <str> --body <str>');
    is('git commit -m "never closed', null);
    is('for f in *; do rm $f; done', null);
    is('', null);
    is('cat > notes.txt <<EOF\nDana is leaving\nEOF', 'cat > notes.txt << <str>');
    is('echo "Dana is leaving" >> notes.txt', 'echo <str> >> notes.txt');
    is('API_HOST=acme npm test', 'API_HOST=<str> npm test');
    is('curl https://dana:pw@acme.com/x?y=1', 'curl <secret>');
    is('curl https://acme.com/x?y=1', 'curl https://acme.com');
    is('curl -d "name=Dana" localhost:3000', 'curl -d <str> localhost:3000');
    is('npm install react@18 @acme/ui', 'npm install react@18 @acme/ui');
    is('cd /Users/sam/code/app && ls', 'cd ~/code/app && ls');
    is('curl 10.1.2.3:8080', 'curl <host>');
    is('(cd src && npm test) 2>&1', '( cd src && npm test ) 2>&1');
  });
  it('a word somebody wrote never comes along, wherever it stands', () => {
    const w = 'Zq7xPlover';
    for (const x of [
      `git commit -m "${w}"`,
      `git commit -m ${w}`,
      `git commit -m"a ${w}"`,
      `git commit -m "$(cat <<'EOF'\n${w}\nEOF\n)"`,
      `gh issue create -t ${w} -b ${w}`,
      `gh pr comment 3 --body=${w}`,
      `echo ${w}`,
      `printf '%s' ${w} > a`,
      `cat <<'EOF' > a\n${w}\nEOF`,
      `npm test # ${w}`,
      `ssh ${w}`,
      `ssh ${w}@host`,
      `scp a ${w}:/x`,
      `psql -U ${w} -h ${w}`,
      `psql -h${w}`,
      `sudo -u ${w} ls`,
      `chown ${w} a`,
      `su ${w}`,
      `X=${w} ls`,
      `curl -d '{"a":"${w}"}' localhost`,
      `curl --data-raw ${w} localhost`,
      `ping -c 1 ${w}.local`,
      `curl ${w}.internal/x`,
    ])
      expect(redactCommand(x, {}) ?? '', x).not.toContain(w);
  });
  it('hides names in paths, and the repo behind a salt', () => {
    expect(pathShape('src/dana-plan/index.ts', 's')).toMatch(/^src\/h_[0-9a-f]{6}\/index\.ts$/);
    expect(pathShape('x/y.ts', 's')).not.toBe(pathShape('x/y.ts', 't'));
    expect(repoId(ROOT, 's')).toMatch(/^rh_[0-9a-f]{16}$/);
  });
});
describe('limits inside a grant', () => {
  it('asks the first time, for anything that is not a small edit kept by git', () => {
    expect(needsAsking(c('npm test'), 'first_in_repo')).toBeTruthy();
    expect(needsAsking(c('npm test'), 'seen')).toBeNull();
    expect(needsAsking(c('git status'), 'first_in_repo')).toBeNull();
    expect(needsAsking(c('rm a'), 'routine')).toBeTruthy();
    const e = (n: number, git = true) =>
      classifyTool({
        tool: 'Write',
        input: { file_path: `${ROOT}/src/a.ts`, content: 'x\n'.repeat(n) },
        place: { ...place, git },
        host,
      })!;
    expect(needsAsking(e(5), 'first_in_repo')).toBeNull();
    expect(needsAsking(e(400), 'routine')).toBeTruthy();
    expect(needsAsking(e(5, false), 'first_in_repo')).toBeTruthy();
  });
  it('writes the situation down without any content', () => {
    const f = features(c('npm test'), {
      seen: 0,
      session: {
        startedAt: Date.now() - 60_000 * 42,
        prompts: 7,
        recent: [Date.now() - 1000, Date.now() - 9e5],
      },
      repo: 'rh_1',
    });
    expect(f).toMatchObject({
      action_type: 'shell.test',
      novelty: 'first_in_repo',
      session_min: 42,
      prompt_streak: 1,
      repo: 'rh_1',
    });
  });
});
