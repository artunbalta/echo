'use client';

import { useEffect, useMemo, useState } from 'react';
import { classifyTool, features, redactCommand, type Host } from '@forenod/taxonomy';
import { sayIn, type Lang } from '@/lib/say';
import s from './App.module.css';
import r from './Settings.module.css';

const host: Host = {
  real: (p) => p,
  kind: () => null,
  read: (p) => (p.endsWith('package.json') ? '{"scripts":{"test":"vitest run"}}' : null),
  branch: () => 'work',
  isBranch: () => true,
};
/** The real program, run here on whatever is typed: what stays, and the few words that go. */
export default function Leaves({ lang, full }: { lang: Lang; full: boolean }) {
  const t = sayIn(lang);
  const [line, setLine] = useState('git commit -m "Raise prices for Acme" src/billing/acme.ts');
  // The hour is this computer's, and the server that drew the page first has its own.
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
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
  const f = c
    ? features(c, {
        seen: 2,
        session: { startedAt: Date.now() - 42 * 60_000, prompts: 6, recent: [] },
        repo: 'rh_9c41…',
      })
    : null;
  return (
    <div>
      <label className={r.type}>
        <span className="hush">{t('A command', 'Bir komut')}</span>
        <input
          value={line}
          onChange={(e) => setLine(e.target.value)}
          maxLength={200}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
      </label>
      {f && c && (
        <dl className={r.goes} aria-live="polite">
          {(
            [
              [t('kind', 'tür'), f.action_type],
              [t('shape', 'biçim'), c.shape],
              [t('can be undone', 'geri alınır mı'), f.reversibility],
              [t('reaches', 'nereye uzanır'), [...new Set([f.blast_radius, f.scope])].join(', ')],
              [t('new here', 'burada yeni mi'), f.novelty],
              [
                t('when', 'ne zaman'),
                here
                  ? t(
                      `${f.weekday} ${f.tod}, ${f.session_min} min in, ${f.prompts_before} asked`,
                      `${f.weekday} ${f.tod}, ${f.session_min}. dakika, ${f.prompts_before} soru`,
                    )
                  : '…',
              ],
              [t('project', 'proje'), f.repo],
              [t('size', 'boy'), f.size],
              ...(full
                ? [
                    [
                      t('text', 'metin'),
                      redactCommand(line, { home: '/home/you', user: 'you' }) ??
                        t('nothing: it can’t be read', 'hiçbir şey: okunamıyor'),
                    ],
                  ]
                : []),
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className={s.quiet} style={{ marginTop: 14 }}>
        {full
          ? t(
              'With full commands on, the text goes too, with secrets, addresses and quoted words taken out.',
              'Tam komutlar açıkken metin de gider; sırlar, adresler ve tırnak içindekiler çıkarılmış olarak.',
            )
          : t(
              'This is all that goes. The command, the message and the file names stay on your computer.',
              'Giden yalnızca bu. Komut, mesaj ve dosya adları bilgisayarında kalır.',
            )}
      </p>
    </div>
  );
}
