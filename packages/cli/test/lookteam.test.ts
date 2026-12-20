import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packLine } from '@forenod/taxonomy/line.ts';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { command } from '../src/commands/index.ts';
import { look } from '../src/commands/lookback.ts';
import { LOOK_RULES, addUp, countsOf, lineFrom, page, readLine, sheet } from '../src/commands/lookteam.ts';

// Every history in here is invented, in the shape Claude Code writes its own.

const root = realpathSync(mkdtempSync(join(tmpdir(), 'forenod-look-')));
const was = { ...process.env };
const cwd = process.cwd();
const DAY = 86_400_000;
interface Did {
  id?: string;
  tool?: string;
  input?: Record<string, unknown>;
  run?: string;
  /** who decided it. Null when the history does not say, undefined for an answer that never came */ by?:
    'config' | 'hook' | 'user_temporary' | 'user_reject' | null;
  no?: string;
  out?: string;
  error?: boolean;
  days?: number;
  branch?: string;
  silent?: boolean;
}
let made = 0;
/** One session as it is written: what was asked for, and under it what came back and who had decided. */
const session = (all: Did[]): string =>
  all
    .flatMap((d) => {
      const id = d.id ?? `toolu_${++made}`;
      const at = new Date(Date.now() - (d.days ?? 1) * DAY).toISOString();
      const here = { timestamp: at, cwd: root, gitBranch: d.branch ?? 'feat/x' };
      const ask = { type: 'tool_use', id, name: d.tool ?? 'Bash', input: d.input ?? { command: d.run } };
      const by = d.by === undefined ? 'config' : d.by;
      const back = {
        ...here,
        ...(by
          ? {
              permissionDecision: {
                decision: by === 'user_reject' || d.no ? 'reject' : 'accept',
                source: by,
              },
            }
          : {}),
        ...(d.no ? { toolDenialKind: d.no } : {}),
        message: {
          content: [{ type: 'tool_result', tool_use_id: id, content: d.out ?? 'ok', is_error: !!d.error }],
        },
      };
      return [{ ...here, message: { content: [ask] } }, ...(d.silent ? [] : [back])];
    })
    .map((x) => JSON.stringify(x))
    .join('\n');
/** A home of somebody, with their sessions and what their helper agents did. */
function home(name: string, all: Did[], helpers: Did[] = [], again: Did[] = []): string {
  const at = join(root, name, '.claude/projects/app');
  mkdirSync(join(at, 's1/subagents'), { recursive: true });
  writeFileSync(join(at, 's1.jsonl'), session(all));
  if (helpers.length) writeFileSync(join(at, 's1/subagents/agent-1.jsonl'), session(helpers));
  if (again.length) writeFileSync(join(at, 's2.jsonl'), session(again));
  return join(root, name);
}
const histories = (h: string): string => join(h, '.claude/projects');
const count = (h: string) => countsOf(look({ dir: histories(h), days: 30, exact: true }));
async function run(h: string, ...argv: string[]): Promise<{ code: number; text: string }> {
  process.env.HOME = h;
  process.env.FORENOD_HOME = join(h, '.forenod');
  let text = '';
  const write = vi.spyOn(process.stdout, 'write').mockImplementation((s) => ((text += String(s)), true));
  try {
    return { code: await command(argv), text };
  } finally {
    write.mockRestore();
  }
}
const lineIn = (text: string): string => text.split('\n').find((l) => l.startsWith('forenod-look-'))!;

const SECRET = 'acme-payroll';
let ece = '',
  can = '';
beforeAll(() => {
  delete process.env.CLAUDE_CONFIG_DIR;
  // nothing in here may speak to anybody
  vi.stubGlobal('fetch', () => {
    throw new Error('it tried to reach the network');
  });
  ece = home(
    'ece',
    [
      { tool: 'Read', input: { file_path: `${root}/${SECRET}.ts` } },
      { run: 'npm test' },
      { run: 'git push origin main', branch: 'main' },
      { run: `gh pr create --title ${SECRET} --body b` },
      { run: 'git push -u origin HEAD' },
      { run: 'npm run deploy' },
      // asked, and asked and refused
      { run: 'gh pr comment 1 --body hi', by: 'user_temporary' },
      { run: 'rm -rf dist', by: 'user_reject', no: 'user-rejected', error: true },
      // a rule and a hook stopped these, so they were never done
      { run: 'npm publish', by: 'config', no: 'rule-denied', error: true },
      { run: 'npm publish', by: 'hook', no: 'hook-denied', error: true },
      // tried, and it did not go through
      { run: 'gh pr merge 3', error: true },
      { run: 'git push origin main 2>&1 | tail -2', out: ' ! [rejected]  main -> main (fetch first)' },
      // an older history that does not say, one with no answer, and one from before the thirty days
      { run: 'git push origin main', by: null },
      { run: 'git push origin main', silent: true },
      { run: 'gh pr merge 9', days: 31 },
    ],
    [{ id: 'toolu_twice', run: 'gh issue create -t a -b b' }],
    // a session taken up again, with what was already in the other one
    [{ id: 'toolu_twice', run: 'gh issue create -t a -b b' }],
  );
  can = home('can', [{ run: 'npm test' }, { run: 'vercel --prod' }]);
});
afterEach(() => {
  process.chdir(cwd);
  for (const k of ['HOME', 'FORENOD_HOME']) process.env[k] = was[k];
});
afterAll(() => {
  vi.unstubAllGlobals();
  rmSync(root, { recursive: true, force: true });
});

describe('what the agents did without asking', () => {
  test('only what ran with nobody asked, and only what went through reached anybody', () => {
    expect(count(ece)).toMatchObject({
      sessions: 2,
      // read, test, push to main, pull request, branch, deploy script, failed merge, failed push, issue
      alone: 9,
      looked: 1,
      asked: 2,
      no: 1,
      unsaid: 1,
      cut: 0,
      main: 1,
      pr: 1,
      said: 1,
      merge: 0,
      release: 0,
      deploy: 0,
      branch: 1,
      maybe: 1,
    });
    expect(count(can)).toMatchObject({ alone: 2, deploy: 1, asked: 0, unsaid: 0 });
  });
  test('when there is more than time to read, it says so', () => {
    expect(look({ dir: histories(ece), budget: -1 })).toMatchObject({ cut: true, calls: 0 });
  });
  test('a person sees their own count and a line with nothing but numbers in it', async () => {
    const { code, text } = await run(ece, 'lookback', '--team');
    expect(code).toBe(0);
    expect(text).toContain('Without asking you, your agents did 9 things. 1 of these things only looked');
    expect(text).toContain('3 reached other people.');
    expect(text).toContain('They asked you 2 times, and you said no 1 time.');
    expect(text).toContain('For 1 more the history does not say');
    expect(text).not.toContain(SECRET);
    const line = lineIn(text);
    expect(readLine(line)!.c).toEqual(count(ece));
    // it is the same history tomorrow, and another one is another
    expect(readLine(lineFrom(count(ece), histories(ece)))!.own).toBe(readLine(line)!.own);
    expect(readLine(lineFrom(count(can), histories(can)))!.own).not.toBe(readLine(line)!.own);
    expect(line.length).toBeLessThan(80);
  });
  test('without a history there is nothing to hand on', async () => {
    const { code, text } = await run(join(root, 'nobody'), 'lookback', '--team');
    expect(code).toBe(0);
    expect(text).toContain('There is no history here');
    expect(lineIn(text)).toBeUndefined();
    const old = home('old', [{ run: 'npm test', by: null }]);
    expect((await run(old, 'lookback', '--team')).text).toContain('does not say what was asked');
  });
});

describe('adding the lines up', () => {
  const lines = (): string[] => [ece, can].map((h) => lineFrom(count(h), histories(h)));
  const desk = (): string => {
    const d = mkdtempSync(join(root, 'desk-'));
    process.chdir(d);
    return d;
  };
  test('into one page, on this computer', async () => {
    const d = desk();
    const { code, text } = await run(can, 'lookback', '--team', ...lines());
    expect(code).toBe(0);
    expect(text).toContain('11 things without asking. 4 reached other people.');
    expect(text).toContain('Counted on 2 computers');
    const html = readFileSync(join(d, 'forenod-team-lookback.html'), 'utf8');
    expect(html).toContain('<h1>11 things without asking.<br>4 reached other people.</h1>');
    for (const x of ['Pull requests opened', 'Pushes to the main branch', 'Deploys'])
      expect(html).toContain(`<span>${x}</span><span>1</span>`);
    expect(html).not.toContain('Pull requests merged');
    // nothing to load, nothing that runs, nobody's name
    expect(html).not.toMatch(/<script|<link|<img|url\((?!#)|https?:|@import/i);
    expect(html).not.toContain(SECRET);
    expect(html).toContain('nobody’s own count is shown');
    // the same again takes the place of the page it made, and the Turkish one says the same
    expect((await run(can, 'lookback', '--team', ...lines(), '--lang', 'tr')).code).toBe(0);
    const tr = readFileSync(join(d, 'forenod-team-lookback.html'), 'utf8');
    expect(tr).toContain('<h1>Sormadan 11 iş.<br>4 tanesi başkalarına ulaştı.</h1>');
    await run(can, 'lookback', '--lang', 'en');
  });
  test('the same history is counted once, with its newest count', async () => {
    desk();
    const c = count(ece);
    const older = lineFrom({ ...c, day: c.day - 3, alone: 800 }, histories(ece));
    for (const all of [
      [older, ...lines()],
      [...lines(), older],
    ]) {
      const { text } = await run(can, 'lookback', '--team', ...all);
      expect(text).toContain('11 things without asking');
      expect(text).toContain('1 line was of a history that is already in it');
    }
  });
  test('a line that lost a letter, that was made up, or that other rules counted is not added', async () => {
    const d = desk();
    const [a, b] = lines() as [string, string];
    const bad = async (x: string, why: RegExp): Promise<void> => {
      const { code, text } = await run(can, 'lookback', '--team', a, x);
      expect(code).toBe(1);
      expect(text).toMatch(why);
    };
    await bad(b.slice(0, -1), /Line 2 is not whole/);
    await bad('hello', /Line 2 is not whole/);
    // more looked at than was done
    await bad(lineFrom({ ...count(can), looked: 50 }, histories(can)), /Line 2 is not whole/);
    await bad(packLine('look', LOOK_RULES + 1, 1, [1, 2, 3]), /another version/);
    expect(existsSync(join(d, 'forenod-team-lookback.html'))).toBe(false);
  });
  test('a file that is not its own is left alone', async () => {
    const d = desk();
    writeFileSync(join(d, 'forenod-team-lookback.html'), 'mine');
    const { code, text } = await run(can, 'lookback', '--team', ...lines());
    expect(code).toBe(1);
    expect(text).toContain('left alone');
    expect(readFileSync(join(d, 'forenod-team-lookback.html'), 'utf8')).toBe('mine');
    expect((await run(can, 'lookback', '--team', ...lines(), '--out', 'other.html')).code).toBe(0);
    expect(existsSync(join(d, 'other.html'))).toBe(true);
  });
  test('days that are not the same are said, and a history that was cut short too', () => {
    const c = count(ece);
    const r = addUp([
      { own: 1, c },
      { own: 2, c: { ...c, day: c.day - 9, cut: 1 } },
    ]);
    expect(r).toMatchObject({ computers: 2, twice: 0, from: c.day - 39, to: c.day, cut: 1 });
    expect(page(r)).toContain('Not all on the same day');
    expect(page(r)).toContain('On 1 of the computers there was more history');
  });
  test('the sheet holds every thing once, few or many', () => {
    // a small one is drawn square by square, so its last row says how many there are
    const few = sheet(30, 2);
    expect(few).toContain('url(#s)');
    expect(few.match(/stroke="#000"/g)).toHaveLength(1);
    const many = sheet(40_000, 300);
    expect(many).not.toContain('pattern');
    expect(many.length).toBeLessThan(20_000);
    expect(sheet(5, 0)).not.toContain('#fff');
  });
});
