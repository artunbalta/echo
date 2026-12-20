'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from '@/components/landing/Past';
import p from '@/components/Paper.module.css';

/** Mail programs open links to look at them, so the link only signs in once a person is really on the page. */
export default function Open({ lang, token }: { lang: Lang; token: string }) {
  const t = sayIn(lang);
  const [bad, setBad] = useState('');
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    ask<{ next: string }>('/auth/email/open', {
      token,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }).then(
      (r) => location.replace(r.next),
      (e) => setBad(oops(e.code, lang, e.message)),
    );
  }, [token, lang]);
  if (!bad) return <h1 aria-live="polite">{t('One moment.', 'Bir saniye.')}</h1>;
  return (
    <>
      <h1>{t('Not this one.', 'Bu olmadı.')}</h1>
      <p className={p.lead}>{bad}</p>
      <div className={p.actions}>
        <Link className="btn" href="/signin">
          {t('Ask for a new link', 'Yeni bağlantı iste')} <Right />
        </Link>
      </div>
    </>
  );
}
