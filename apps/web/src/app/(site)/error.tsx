'use client';

import { useEffect, useState } from 'react';
import { pick, sayIn, type Lang } from '@/lib/say';
import { broke } from '@/lib/tell';
import Door from '@/components/ink/Door';
import p from '@/components/Paper.module.css';
import s from '@/components/check/Check.module.css';

export default function Broken({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    setLang(pick(/(?:^|; )lang=(\w+)/.exec(document.cookie)?.[1]));
    console.error(error);
    if (!error.digest) broke(error); /* the server has already counted its own */
  }, [error]);
  const t = sayIn(lang);
  return (
    <main className={p.main}>
      <div className={s.nobody}>
        <Door />
        <div>
          <h1>{t('It won’t open.', 'Açılmıyor.')}</h1>
          <p className={p.lead}>
            {t(
              'Something broke on our side. Nothing of yours is lost, and your agent still asks you as before.',
              'Bizim tarafta bir şey bozuldu. Senden bir şey kaybolmadı; ajanın da eskisi gibi sana sorar.',
            )}
          </p>
          <div className={p.actions}>
            <button type="button" className="btn" onClick={reset}>
              {t('Knock again', 'Bir daha çal')}
            </button>
            <a className="link" href="/">
              {t('Back to the start', 'Başa dön')}
            </a>
            {error.digest && <code>{error.digest}</code>}
          </div>
        </div>
      </div>
    </main>
  );
}
