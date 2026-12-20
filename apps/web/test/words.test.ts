import { describe, expect, it } from 'vitest';
import { askedOf, recordPath, recordUrl, skippedText, tell, whyText, type Line } from '../src/lib/events';
import { agreed, needText, type Need } from '../src/lib/work';

const line = (type: string, data: object, o: Partial<Line> = {}): Line => ({
  n: 1,
  id: 'evt_1',
  type,
  ts: '2027-01-04T10:00:00Z',
  source: { agent: 'claude_code' },
  data,
  prev: '',
  hash: 'ab',
  ...o,
});

describe('the reasons of a guess, in plain words', () => {
  it('say what the person had answered, what the situation says, and what moved it', () => {
    expect(whyText('own 41/43; people 0.94; first; hard', 'en')).toEqual([
      'You had said yes 41 of 43 times.',
      'Anyone in that situation: about 94%.',
      'It was new in that project.',
      'It is hard to undo.',
    ]);
    expect(whyText('own 0/0; people 0.7; game', 'tr')).toEqual([
      'Bunu daha önce cevaplamamıştın.',
      'Aynı durumda herhangi biri: %70 kadar.',
      'Vapurdaki seçimlerinin de payı vardı.',
    ]);
    expect(whyText('own 1/1', 'en')).toEqual(['You had answered this once, with a yes.']);
    expect(whyText('own 0/1', 'tr')).toEqual(['Bunu bir kez cevaplamıştın: hayır.']);
  });
  it('begin with the kind that decided, when a request held several', () =>
    expect(whyText('own 12/14; people 0.7; by git.push_branch', 'en')[0]).toBe(
      'It held several things. I went by the one you like least: push a branch.',
    ));
  it('are left out where a seal has none, or holds something this page does not know', () => {
    for (const x of [undefined, null, '', '; ;', 'own x; people; colour blue'])
      expect(whyText(x, 'en')).toEqual([]);
  });
});

describe('what the agent decided for somebody', () => {
  it('is a sentence somebody would say, for one decision as for many', () => {
    const say = (taken: number, settled: number, same: number) =>
      (['en', 'tr'] as const).map((l) => agreed({ taken, settled, same }, l));
    expect(say(1, 1, 1)).toEqual([
      'It has decided one thing for you. You would have done the same.',
      'Senin yerine bir karar verdi. Sen de öyle yapardın.',
    ]);
    expect(say(1, 1, 0)).toEqual([
      'It has decided one thing for you. You would have gone another way.',
      'Senin yerine bir karar verdi. Sen başka yoldan giderdin.',
    ]);
    expect(say(3, 1, 0)).toEqual([
      'It has decided three things for you. You have looked at one, and would have gone another way.',
      'Senin yerine üç karar verdi. Birine baktın, orada sen başka yoldan giderdin.',
    ]);
    expect(say(4, 4, 4)).toEqual([
      'It has decided four things for you. You have looked at four, and would have done the same every time.',
      'Senin yerine dört karar verdi. Baktığın dört kararın hepsini sen de öyle verirdin.',
    ]);
    expect(say(5, 2, 0)).toEqual([
      'It has decided five things for you. You have looked at two, and would have gone another way each time.',
      'Senin yerine beş karar verdi. Baktığın iki kararda sen başka yoldan giderdin.',
    ]);
    expect(say(12, 9, 1)).toEqual([
      'It has decided 12 things for you. Of the nine you have looked at, one was what you would have done.',
      'Senin yerine 12 karar verdi. Baktığın dokuz kararın bir tanesini sen de öyle verirdin.',
    ]);
  });
});

describe('a question that got no seal', () => {
  it('has its own reason, the same everywhere', () => {
    expect(skippedText('month', 'en')).toContain('month’s limit');
    expect(skippedText('tools', 'en')).toContain('one agent');
    expect(skippedText('too_late', 'en')).toContain('answered first');
    expect(new Set(['month', 'tools', 'too_late'].map((w) => skippedText(w, 'tr'))).size).toBe(3);
    expect(
      tell(line('prediction.skipped', { why: 'too_late' }, { source: { agent: 'baseline' } }), 'en'),
    ).toBe('Claude’s guess came after your answer, so it doesn’t count');
    expect(tell(line('prediction.skipped', { why: 'tools' }), 'en')).toBe(skippedText('tools', 'en'));
  });
});

describe('lines of the record', () => {
  it('tell a guess sealed on the computer from one sealed by the server, and from the one behind an automatic answer', () => {
    const said = [
      line('prediction.sealed', { sealed_by: 'server' }),
      line('prediction.sealed', { sealed_by: 'local' }),
      line('prediction.sealed', { sealed_by: 'local' }, { auto: true }),
      line('prediction.sealed', { sealed_by: 'server' }, { source: { agent: 'baseline' } }),
    ];
    for (const l of ['en', 'tr'] as const) expect(new Set(said.map((e) => tell(e, l))).size).toBe(4);
  });
  it('tell what auto mode did without asking, and what it turned down by itself', () => {
    expect(
      tell(
        line('agent.context', {
          counts: { 'read.files': 40, 'read.git': 7 },
          refused: { 'shell.delete': 2 },
        }),
        'en',
      ),
    ).toBe('Claude Code worked without asking: 47 calls, and said no to 2 by itself');
    expect(tell(line('agent.context', { counts: {}, refused: { 'shell.delete': 1 } }), 'tr')).toBe(
      'Claude Code 1 tanesini kendisi reddetti',
    );
    expect(tell(line('agent.context', { counts: { 'read.git': 1 } }), 'en')).toBe(
      'Claude Code worked without asking: 1 call',
    );
  });
});

describe('what an offer still needs', () => {
  const need = (kind: Need['kind'], left = 4): Need[] => [{ kind, left }];
  it('has words for every need, in both languages', () => {
    const kinds: Need['kind'][] = [
      'decisions',
      'approvals',
      'days',
      'accuracy',
      'sealed',
      'sure',
      'shadow_days',
      'shadow_n',
    ];
    for (const l of ['en', 'tr'] as const) {
      const said = kinds.map((k) => needText(need(k), 'act_and_tell', l));
      expect(new Set(said).size).toBe(kinds.length);
      for (const x of said) expect(x).not.toMatch(/^(Ready|Hazır)$/);
    }
  });
  it('says nothing at all when nothing is told, as in a sealed pilot', () =>
    expect(needText([], null, 'en', { n: 40, yes: 10 })).toBe(''));
});

describe('looking through the record', () => {
  it('keeps what is asked in the address, and asks the server the same', () => {
    const a = askedOf({ show: 'seals', type: 'git.commit,shell.test', agent: 'codex', outcome: 'missed' });
    expect(recordUrl(a)).toBe('/app/record?show=seals&type=git.commit,shell.test&agent=codex&outcome=missed');
    expect(recordPath(a, 120)).toBe(
      '/record?before=120&limit=60&kinds=prediction.sealed,prediction.revealed,prediction.skipped&type=git.commit,shell.test&agent=codex&outcome=missed',
    );
    expect(recordUrl(askedOf({}))).toBe('/app/record');
  });
  it('takes nothing from an address that is not a name', () =>
    expect(askedOf({ show: 'x', type: 'a b,<script>,git.commit', agent: ['x'], outcome: 'drop' })).toEqual({
      show: 'all',
      types: ['git.commit'],
      agent: '',
      outcome: '',
    }));
});
