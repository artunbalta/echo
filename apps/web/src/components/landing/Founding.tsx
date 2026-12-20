'use client';

import { useState } from 'react';
import { ask } from '@/lib/api';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from './Past';
import s from './Sections.module.css';

export default function Founding({
  lang,
  gate,
}: {
  lang: Lang;
  /** new accounts open by turns */ gate?: boolean;
}) {
  const t = sayIn(lang);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState(false);
  const [bad, setBad] = useState('');
  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      await ask('/waitlist', { email });
      setGot(true);
    } catch (x: any) {
      setBad(
        x.code === 'invalid' || x.status === 400
          ? t('That doesn’t look like an email address.', 'Bu bir e-posta adresine benzemiyor.')
          : x.message,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={s.band} id="founding" aria-labelledby="founding-title">
      <div className={s.two}>
        <h2 id="founding-title">{t('The first five hundred.', 'İlk beş yüz kişi.')}</h2>
        <div>
          <p className={s.lead}>
            {t(
              'Forenod is free to play and free to connect. The first 500 people on the list can have Pro for $9 a month instead of $15, for as long as they stay.',
              'Forenod’u oynamak da bağlamak da ücretsiz. Listedeki ilk 500 kişi Pro’yu ayda 15 yerine 9 dolara alır, kaldıkları sürece.',
            )}
          </p>
          {got ? (
            <p className={s.verdict} role="status">
              {t('You’re on the list.', 'Listedesin.')}
            </p>
          ) : (
            <form className={`mail ${s.join}`} onSubmit={join}>
              <label className="hush" htmlFor="founding-email">
                {t('Your email', 'E-posta adresin')}
              </label>
              <input
                id="founding-email"
                type="email"
                required
                autoComplete="email"
                placeholder={t('Your email', 'E-posta adresin')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button disabled={busy}>{t('Keep my place', 'Yerimi ayır')}</button>
            </form>
          )}
          {gate && !got && (
            <p className="note" style={{ marginTop: 12 }}>
              {t(
                'New accounts open a few at a time. We’ll write when it’s your turn.',
                'Yeni hesaplar azar azar açılıyor. Sıran gelince yazarız.',
              )}{' '}
              <a href="/signin">{t('I have a code', 'Kodum var')}</a>
            </p>
          )}
          {bad && (
            <p className="note" role="alert" style={{ marginTop: 10 }}>
              {bad}
            </p>
          )}
          <a className={s.under} href="/pricing">
            {t('See the prices', 'Fiyatlara bak')} <Right />
          </a>
        </div>
      </div>
    </section>
  );
}
