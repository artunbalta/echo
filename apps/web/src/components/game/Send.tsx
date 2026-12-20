'use client';

import { useEffect, useRef, useState } from 'react';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { Icon } from './Shell';
import s from './Game.module.css';

export async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const a = document.createElement('textarea');
    a.value = text;
    a.style.position = 'fixed';
    a.style.opacity = '0';
    document.body.append(a);
    a.select();
    document.execCommand('copy');
    a.remove();
  }
}
/** A link and three ways to hand it on. */
export function Ways({ url, text, lang }: { url: string; text: string; lang: Lang }) {
  const t = sayIn(lang);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const u = encodeURIComponent(url),
    w = encodeURIComponent(text);
  return (
    <div className={`${s.ways} rise`}>
      <code>{url.replace(/^https?:\/\//, '')}</code>
      <div>
        <button
          type="button"
          className="link"
          onClick={async () => {
            await copy(url);
            setDone(true);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setDone(false), 1600);
          }}
        >
          {done ? t('Copied', 'Kopyalandı') : t('Copy link', 'Bağlantıyı kopyala')}
        </button>
        <a
          className="link"
          target="_blank"
          rel="noreferrer"
          href={`https://x.com/intent/post?text=${w}&url=${u}`}
        >
          X
        </a>
        <a className="link" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${w}%20${u}`}>
          WhatsApp
        </a>
      </div>
    </div>
  );
}
/** Side by side: the friend takes this phone and guesses here. */
export function Pass({ url, lang }: { url: string; lang: Lang }) {
  const t = sayIn(lang);
  return (
    <a className={`${s.pass} rise`} href={`${new URL(url).pathname}?here=1`} data-pass>
      <b>{t('Pass this phone', 'Aynı telefonda oyna')}</b>
      <small>{t('Play side by side.', 'Yan yanaysanız telefonu uzat.')}</small>
      <Icon />
    </a>
  );
}
/** The link is made when it is asked for, never before. */
export function Send({
  lang,
  label,
  make,
  text,
  note,
  pass,
}: {
  lang: Lang;
  label: string;
  make: () => Promise<string>;
  text: string;
  note?: string;
  /** the friend is right here: the same page, on this phone */ pass?: boolean;
}) {
  const t = sayIn(lang);
  const [url, setUrl] = useState('');
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  const press = async () => {
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      setUrl(await make());
    } catch (e) {
      const x = e as Refused;
      setBad(oops(x.code, lang, x.message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={s.send}>
      <button type="button" onClick={press} disabled={busy || !!url} aria-expanded={!!url}>
        <span>{label}</span>
        {!url && <Icon />}
      </button>
      {url && pass && <Pass url={url} lang={lang} />}
      {url && pass && <h3 className={s.by}>{t('Send a private link', 'Bağlantıyla davet et')}</h3>}
      {url && <Ways url={url} text={text} lang={lang} />}
      {url && note && <p className={s.small}>{note}</p>}
      {bad && (
        <p className={s.small} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
