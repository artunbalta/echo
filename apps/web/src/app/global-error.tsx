'use client';

import { useEffect, useState } from 'react';
import { pick, sayIn, type Lang } from '@/lib/say';
import { broke } from '@/lib/tell';
import p from '@/components/Paper.module.css';
import './(site)/globals.css';

/** When even the frame around the pages breaks. It leans on nothing that could have broken with it. */
export default function Fallen({ error }: { error: Error & { digest?: string } }) {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    setLang(pick(/(?:^|; )lang=(\w+)/.exec(document.cookie)?.[1]));
    if (!error.digest) broke(error);
  }, [error]);
  const t = sayIn(lang);
  return (
    <html lang={lang}>
      <body>
        <main className={p.main}>
          <h1>{t('It won’t open.', 'Açılmıyor.')}</h1>
          <p className={p.lead}>
            {t(
              'Something broke on our side. Nothing of yours is lost, and your agent still asks you as before.',
              'Bizim tarafta bir şey bozuldu. Senden bir şey kaybolmadı; ajanın da eskisi gibi sana sorar.',
            )}
          </p>
          <div className={p.actions}>
            <button type="button" className="btn" onClick={() => location.reload()}>
              {t('Try again', 'Bir daha dene')}
            </button>
            <a className="link" href="/">
              {t('Back to the start', 'Başa dön')}
            </a>
            {error.digest && <code>{error.digest}</code>}
          </div>
        </main>
      </body>
    </html>
  );
}
