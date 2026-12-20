'use client';

import { useState } from 'react';
import { copy } from '@/components/game/Send';
import { sayIn, type Lang } from '@/lib/say';
import p from '@/components/Paper.module.css';
import s from './Connect.module.css';

/** The sentence that hands a job over, put together from what is typed here. Nothing typed leaves the page. */
export default function AsYou({ lang, job, rest }: { lang: Lang; job: string; rest: string }) {
  const t = sayIn(lang);
  const [text, setText] = useState('');
  const [done, setDone] = useState('');
  const take = async (what: string, key: string) => {
    await copy(what);
    setDone(key);
    setTimeout(() => setDone(''), 1500);
  };
  const slash = '/mcp__forenod__as_me';
  return (
    <div className={s.asYou}>
      <label className={p.field}>
        <span>{t('What should it do?', 'Ne yapsın?')}</span>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={job}
          maxLength={400}
          autoComplete="off"
          data-1p-ignore
        />
      </label>
      <blockquote>
        <b>{text.trim() || job}</b>
        {rest}
      </blockquote>
      <div className={s.take}>
        <button className="btn" type="button" onClick={() => take(`${text.trim() || job}\n\n${rest}`, 'all')}>
          {done === 'all' ? t('Copied', 'Kopyalandı') : t('Copy it for your agent', 'Ajanın için kopyala')}
        </button>
        <span>
          {t('In Claude Code: ', 'Claude Code’da: ')}
          <button type="button" onClick={() => take(`${slash} ${text.trim()}`.trim(), 'slash')}>
            <code>{done === 'slash' ? t('copied', 'kopyalandı') : slash}</code>
          </button>
        </span>
      </div>
    </div>
  );
}
