'use client';

import { useMemo, useState } from 'react';
import { classifyTool, nameOf, type Blast, type Host, type Reversibility } from '@forenod/taxonomy';
import { sayIn, type Lang } from '@/lib/say';
import s from './Check.module.css';

const host: Host = {
  real: (p) => p,
  kind: () => null,
  read: (p) => (p.endsWith('package.json') ? '{"scripts":{"test":"vitest run"}}' : null),
  branch: () => 'work',
  isBranch: () => true,
};
const UNDO: Record<Reversibility, [string, string]> = {
  trivial: ['nothing to undo', 'geri alınacak bir şey yok'],
  easy: ['easy to undo', 'geri alması kolay'],
  hard: ['hard to undo', 'geri alması zor'],
  irreversible: ['can’t be undone', 'geri alınamaz'],
};
const REACH: Record<Blast, [string, string]> = {
  file: ['one file', 'tek dosya'],
  repo: ['inside the project', 'projenin içinde'],
  machine: ['on this computer', 'bu bilgisayarda'],
  remote: ['reaches the network', 'ağa çıkar'],
  other_people: ['reaches other people', 'başkalarına ulaşır'],
};
/** Cut where a shell would cut, with the gaps kept so the line reads as it was typed. */
const cut = (line: string): string[] =>
  line.match(/\s+|(?:"(?:[^"\\]|\\.)*"?|'[^']*'?|\\.|[^\s"'\\])+/g) ?? [];
/** The real program on whatever is typed. Words it keeps on the computer are inked over; the others are the ones that go. */
export default function Blackout({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const i = lang === 'tr' ? 1 : 0;
  const [line, setLine] = useState('git commit -m "Raise prices for Acme" src/billing/acme.ts');
  const c = useMemo(
    () =>
      line.trim()
        ? classifyTool({
            tool: 'Bash',
            input: { command: line },
            place: { cwd: '/repo', root: '/repo', home: '/home/you', git: true },
            host,
          })
        : null,
    [line],
  );
  const words = useMemo(() => {
    const goes = (c?.shape ?? '').split(/\s+/).filter((w) => w && !/^<[a-z_]+>$/.test(w));
    let at = 0;
    return cut(line).map((w) => {
      if (/^\s+$/.test(w)) return { w, gap: true, out: false };
      const out = w === goes[at];
      if (out) at++;
      return { w, gap: false, out };
    });
  }, [line, c]);
  let n = 0;
  return (
    <div className={s.black}>
      <label>
        <span className="hush">{t('A command', 'Bir komut')}</span>
        <span aria-hidden="true">$</span>
        <input
          value={line}
          onChange={(e) => setLine(e.target.value)}
          maxLength={140}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
        />
      </label>
      <p className={s.inked} aria-live="polite">
        <span className="hush">
          {t('What would leave: ', 'Çıkacak olan: ')}
          {c?.shape.replace(/<[a-z_]+>/g, t('something', 'bir şey'))}
        </span>
        <span aria-hidden="true">
          {words.map((x, k) =>
            x.gap ? (
              ' '
            ) : (
              <span
                key={`${k}${x.out}`}
                data-ink={x.out ? undefined : ''}
                style={{ ['--n' as string]: x.out ? 0 : n++ }}
              >
                {x.w}
              </span>
            ),
          )}
        </span>
      </p>
      <p className={s.adds}>
        {c ? (
          <>
            <b>{nameOf(c.type, lang)}</b>, {UNDO[c.rev][i]}, {REACH[c.blast][i]}.
          </>
        ) : (
          t('Type a command.', 'Bir komut yaz.')
        )}
      </p>
      <p className={s.stay}>{t('The black stays with you.', 'Siyah olan sende kalır.')}</p>
    </div>
  );
}
