'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLive } from '@/components/app/live';
import { sayIn, type Lang } from '@/lib/say';
import { agentName, nameOf } from '@/lib/work';
import { Right } from '@/components/landing/Past';
import Door from '@/components/ink/Door';
import p from '@/components/Paper.module.css';
import s from './Connect.module.css';

/** The door opens the moment the computer knocks. */
export default function Knock({
  lang,
  linked,
}: {
  lang: Lang;
  linked: { name: string; agents: string[] }[];
}) {
  const t = sayIn(lang);
  const [come, setCome] = useState<{ name: string; agents: string[] } | null>(linked[0] ?? null);
  const [asked, setAsked] = useState('');
  const up = useLive((m) => {
    if (m.kind === 'connected') setCome({ name: m.name, agents: m.agents ?? [] });
    else if (m.kind === 'sealed' && m.type) {
      setAsked(m.type);
      setCome((c) => c ?? { name: '', agents: [m.agent ?? 'claude_code'] });
    }
  });
  const who = come?.agents.map((a) => agentName(a)).join(', ');
  return (
    <div className={s.knock} data-linked={!!come} role="status">
      <Door open={!!come} />
      <div>
        <p className={p.says}>
          {asked
            ? t('It asked its first question.', 'İlk sorusunu sordu.')
            : come
              ? t('It’s connected.', 'Bağlandı.')
              : t('Nobody has knocked yet.', 'Kapıyı henüz çalan yok.')}
        </p>
        <p className={p.note}>
          {asked
            ? nameOf(asked, lang)
            : come
              ? `${come.name}${who ? ` · ${who}` : ''}`
              : up
                ? t('Run the two commands. This page will know.', 'İki komutu çalıştır. Bu sayfa haber alır.')
                : t('Listening', 'Dinliyor')}
        </p>
        {come && (
          <div className={p.actions}>
            <Link className="btn" href="/app">
              {t('Go to today', 'Bugüne git')} <Right />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
