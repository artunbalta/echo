'use client';

import { useEffect, useState } from 'react';
import { HUMAN } from '@echo/shared';
import { sayIn, type Lang } from '@/lib/say';
import { ask, keepName, nameKept, why } from './ask';
import p from '@/components/Paper.module.css';
import s from './Human.module.css';

/** Ask, and go where the answer says. */
function useAsk(lang: Lang) {
  const t = sayIn(lang);
  const [busy, setBusy] = useState(false),
    [bad, setBad] = useState<string | null>(null);
  const go = async (what: 'open' | 'enter' | 'buy', body: { name?: string; [k: string]: unknown }) => {
    if (busy) return;
    setBusy(true);
    setBad(null);
    const r = await ask(what, body);
    if (r.to) {
      if (body.name) keepName(body.name.trim());
      return window.location.assign(r.to);
    }
    setBad(why(r.error!, t));
    setBusy(false);
  };
  return { t, busy, bad, go };
}

export function Open({ lang, seats }: { lang: Lang; seats: number }) {
  const { t, busy, bad, go } = useAsk(lang),
    [name, setName] = useState('');
  useEffect(() => setName(nameKept()), []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void go('open', { name });
      }}
    >
      <label className={p.field}>
        <span>{t('Your name, as your friends know you', 'Arkadaşlarının bildiği adın')}</span>
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={HUMAN.nameMax}
          autoComplete="given-name"
          required
        />
      </label>
      <button className="btn" type="submit" disabled={busy} data-human-open>
        {busy
          ? t('Opening…', 'Açılıyor…')
          : t(`Open a game for up to ${seats}`, `${seats} kişiye kadar oyun aç`)}
      </button>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </form>
  );
}

export function Enter({ lang }: { lang: Lang }) {
  const t = sayIn(lang),
    [code, setCode] = useState('');
  return (
    <form
      className={s.enter}
      onSubmit={(e) => {
        e.preventDefault();
        // a whole link pasted here is as good as its code
        const is = code.trim().split('/').filter(Boolean).pop();
        if (is) window.location.assign(`/human/${encodeURIComponent(is)}`);
      }}
    >
      <label htmlFor="human-code">{t('A friend’s code', 'Arkadaşının kodu')}</label>
      <div className="mail">
        <input
          id="human-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
        />
        <button type="submit">{t('Come in', 'İçeri gir')}</button>
      </div>
    </form>
  );
}

/** The game this browser is in. Whoever opened it takes the pass they have by now back into it. */
export function Back({ lang, code, host }: { lang: Lang; code: string; host: boolean }) {
  const { t, busy, go } = useAsk(lang);
  const text = t(`Back to your game, ${code}`, `Oyununa dön: ${code}`);
  return host ? (
    <button
      className="btn plain"
      type="button"
      disabled={busy}
      data-human-back
      onClick={() => void go('open', { code })}
    >
      {text}
    </button>
  ) : (
    <a className="btn plain" href={`/human/${code}`} data-human-back>
      {text}
    </a>
  );
}

export function Buy({
  lang,
  kind,
  how,
  price,
  write,
}: {
  lang: Lang;
  kind: 'evening' | 'team';
  how: 'open' | 'practice' | 'closed';
  price: string;
  write: string;
}) {
  const { t, busy, bad, go } = useAsk(lang);
  return (
    <span className={s.buy}>
      <b>{price}</b>
      {how === 'closed' ? (
        <a className="btn small plain" href={write}>
          {t('Write to us', 'Bize yaz')}
        </a>
      ) : (
        <button
          className="btn small"
          type="button"
          disabled={busy}
          data-human-buy={kind}
          onClick={() => void go('buy', { kind })}
        >
          {how === 'practice' ? t('Try it, no money', 'Dene, para yok') : t('Buy', 'Satın al')}
        </button>
      )}
      {bad && (
        <small role="alert" className={s.no}>
          {bad}
        </small>
      )}
    </span>
  );
}

/** When it is over, by the reader's own clock. */
export function Until({ at, lang }: { at: number; lang: Lang }) {
  const t = sayIn(lang),
    [is, setIs] = useState('');
  useEffect(
    () =>
      setIs(
        new Date(at).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        }),
      ),
    [at, lang],
  );
  return <span>{is && t(`Until ${is}.`, `${is} tarihine kadar.`)}</span>;
}

export function PassLink({ lang, token }: { lang: Lang; token: string }) {
  const t = sayIn(lang),
    [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="link"
      onClick={async () => {
        await navigator.clipboard.writeText(
          `${window.location.origin}/api/human/pass?p=${encodeURIComponent(token)}`,
        );
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied
        ? t('Copied', 'Kopyalandı')
        : t('Copy the pass for another computer', 'Geçişi başka bilgisayar için kopyala')}
    </button>
  );
}
