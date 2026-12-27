'use client';

import { useState } from 'react';
import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from '@/components/landing/Past';
import p from '@/components/Paper.module.css';

/** An email link, GitHub, or a passkey. There are no passwords here. */
export default function SignIn({
  lang,
  next,
  github,
  error,
  email: known,
  gate,
  code: given,
}: {
  lang: Lang;
  next?: string;
  github: boolean;
  error?: string;
  email?: string;
  /** new accounts open by turns */ gate?: boolean;
  /** somebody's turn, from their letter */ code?: string;
}) {
  const t = sayIn(lang);
  const [code, setCode] = useState(given ?? '');
  const [typing, setTyping] = useState(false);
  const [email, setEmail] = useState(known ?? '');
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(error ? oops(error, lang) : '');
  const [sent, setSent] = useState<{ to: string; url?: string; near?: boolean; gate?: boolean } | null>(null);
  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      await f();
    } catch (e: any) {
      if (e?.name !== 'NotAllowedError' && e?.name !== 'AbortError') setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy(false);
    }
  };
  const mail = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await ask<{ sent: boolean; url?: string; gate?: boolean }>('/auth/email', {
        email,
        ...(next ? { next } : {}),
        ...(code.trim() ? { code: code.trim() } : {}),
      });
      setSent({ to: email, url: r.url, near: !r.sent && !r.url && !r.gate, gate: r.gate });
    });
  };
  const key = () =>
    run(async () => {
      if (!browserSupportsWebAuthn()) throw { code: 'passkey_failed' };
      const a = await ask('/auth/passkey/ask', {});
      const response = await startAuthentication({ optionsJSON: a.options });
      const r = await ask<{ next: string }>('/auth/passkey/use', {
        challenge: a.challenge,
        response,
        ...(next ? { next } : {}),
      });
      location.assign(r.next);
    });
  if (sent)
    return (
      <div className="rise" role="status">
        <p className={p.says}>
          {sent.url || sent.near
            ? t('No mail leaves this computer.', 'Bu bilgisayardan posta çıkmaz.')
            : t('Look in your inbox.', 'Gelen kutuna bak.')}
        </p>
        <p className={p.note} style={{ marginTop: 14 }}>
          {sent.gate
            ? t(
                `We wrote to ${sent.to}. If this address has an account, the letter lets you in. If not, it says so.`,
                `${sent.to} adresine yazdık. Bu adresin hesabı varsa mektup seni içeri alır. Yoksa bunu söyler.`,
              )
            : sent.near
              ? t(
                  'The link is in the window where Forenod is running.',
                  'Bağlantı, Forenod’un çalıştığı pencerede yazıyor.',
                )
              : sent.url
                ? t('So here is the link we would have sent.', 'O yüzden göndereceğimiz bağlantı burada.')
                : t(
                    `We sent a link to ${sent.to}. It works once, for twenty minutes.`,
                    `${sent.to} adresine bir bağlantı gönderdik. Bir kez ve yirmi dakika boyunca çalışır.`,
                  )}
        </p>
        <div className={p.actions}>
          {sent.url && (
            <a className="btn" href={sent.url}>
              {t('Open the link', 'Bağlantıyı aç')} <Right />
            </a>
          )}
          <button type="button" className="link" onClick={() => setSent(null)}>
            {t('Another address', 'Başka bir adres')}
          </button>
        </div>
      </div>
    );
  return (
    <div>
      {typing && (
        <label className={`${p.field} rise`} style={{ marginBottom: 12 }}>
          <span>{t('Your code', 'Kodun')}</span>
          <input
            form="signin"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="BCDF-GHJK"
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
        </label>
      )}
      <form id="signin" className="mail" style={{ maxWidth: 'none' }} onSubmit={mail}>
        <label className="hush" htmlFor="email">
          {t('Your email', 'E-posta adresin')}
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email webauthn"
          placeholder={t('Your email', 'E-posta adresin')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button disabled={busy}>{t('Send me a link', 'Bağlantı gönder')}</button>
      </form>
      <div className={p.rows}>
        {gate && !given && !typing && (
          <button type="button" onClick={() => setTyping(true)}>
            <span>
              {t('I have a code', 'Kodum var')}
              <small>{t('New accounts open a few at a time.', 'Yeni hesaplar azar azar açılıyor.')}</small>
            </span>
            <Right />
          </button>
        )}
        {gate && !given && (
          <a href="/agents#founding">
            <span>{t('Keep my place on the list', 'Listede yerimi ayır')}</span>
            <Right />
          </a>
        )}
        {github && (
          <a
            href={`/v1/auth/github/start?${new URLSearchParams({ ...(next ? { next } : {}), ...(code.trim() ? { code: code.trim() } : {}) })}`}
          >
            <span>GitHub</span>
            <Right />
          </a>
        )}
        <button type="button" onClick={key} disabled={busy}>
          <span>{t('A passkey', 'Geçiş anahtarı')}</span>
          <Right />
        </button>
      </div>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
      <p className={p.note} style={{ marginTop: 22 }}>
        {t('For people of 18 and over. By going on you accept the ', '18 yaş ve üstü içindir. Devam ederek ')}
        <a className="link" href="/terms">
          {t('terms', 'koşulları')}
        </a>
        {t(' and the ', ' ve ')}
        <a className="link" href="/privacy">
          {t('privacy notice', 'gizlilik metnini')}
        </a>
        {t('.', ' kabul edersin.')}
      </p>
    </div>
  );
}
