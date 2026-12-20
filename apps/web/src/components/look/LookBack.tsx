'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { nameOf, openLook, type Look } from '@forenod/taxonomy';
import { sayIn, type Lang } from '@/lib/say';
import { tell } from '@/lib/tell';
import { Copy } from '@/components/Copy';
import type { Where } from '@/components/Connect';
import p from '@/components/Paper.module.css';
import Field from './Field';
import { poster } from './paint';
import { EXAMPLE, words } from './words';
import s from './Look.module.css';

const Arrow = ({ down }: { down?: boolean }) => (
  <svg data-arrow="" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d={down ? 'M12 2v18M4 13l8 8 8-8' : 'M2 12h19M13 4l8 8-8 8'}
      stroke="currentColor"
      strokeWidth="1.7"
    />
  </svg>
);

/** The same for a team, added up by hand: no page of ours is in between. */
function Team({ lang, where }: { lang: Lang; where: Where }) {
  const t = sayIn(lang);
  const run = where.local ? 'forenod' : 'npx forenod';
  return (
    <section className={p.part}>
      <h2>{t('For a whole team', 'Bütün bir ekip için')}</h2>
      <div className={s.two}>
        <div>
          <p className={p.lead}>
            {t(
              'Each of you runs one command and gets a short line of counts. One of you adds the lines up into one page: how many things your agents did without asking, and how many of them reached other people.',
              'Herkes tek komut çalıştırır ve sayılardan oluşan kısa bir satır alır. Biriniz satırları tek sayfada toplar: ajanlarınız sormadan kaç iş yaptı, kaçı başkalarına ulaştı.',
            )}
          </p>
          <p className={`${p.note} ${s.free}`}>
            {t(
              'Free, and without an account. Nothing is sent: the lines go from hand to hand, and the page is made on your own computer.',
              'Ücretsiz, hesap istemez. Hiçbir şey gönderilmez: satırlar elden ele geçer, sayfa kendi bilgisayarında yapılır.',
            )}
          </p>
        </div>
        <div className={s.lines}>
          <Copy lang={lang} text={`${run} lookback --team`} />
          <Copy lang={lang} text={`${run} lookback --team ${t('<line> <line> …', '<satır> <satır> …')}`} />
        </div>
      </div>
    </section>
  );
}

/** What the agent did without asking. The count comes in behind the # of the address and goes nowhere from here. */
export default function LookBack({ lang, where }: { lang: Lang; where: Where }) {
  const t = sayIn(lang);
  const [look, setLook] = useState<Look | null | undefined>(undefined);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const read = (): void => setLook(openLook(location.hash));
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);
  useEffect(() => {
    if (look) tell('lookback_opened');
  }, [look]);

  if (!look)
    return (
      <div className={p.main} style={look === undefined ? { visibility: 'hidden' } : undefined}>
        <h1>{t('What did it do without asking?', 'Sormadan neler yaptı?')}</h1>
        <div className={s.two}>
          <p className={p.lead}>
            {t(
              'Claude Code keeps a history on your computer. One command counts it there and draws it here. Nothing is sent.',
              'Claude Code bilgisayarında bir geçmiş tutar. Tek komut onu orada sayar, burada çizer. Hiçbir şey gönderilmez.',
            )}
          </p>
          <div className={s.lines}>
            {where.local && <Copy lang={lang} text={where.install} />}
            <Copy lang={lang} text={where.local ? 'forenod lookback' : 'npx forenod lookback'} />
          </div>
        </div>
        <Field look={EXAMPLE} label={words(EXAMPLE, lang).label} />
        <p className={s.under}>
          {t(
            'An example. Each square is one thing an agent did, in order. The white ones are the times it asked.',
            'Bir örnek. Her kare ajanın yaptığı bir iş, sırasıyla. Beyazlar, sorduğu anlar.',
          )}
        </p>
        <Team lang={lang} where={where} />
      </div>
    );

  const w = words(look, lang);
  const save = async (): Promise<void> => {
    const b = await poster(look, w);
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'forenod-lookback.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    tell('lookback_saved');
  };
  const take = async (): Promise<void> => {
    await navigator.clipboard.writeText(w.tell).catch(() => {});
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  };
  return (
    <div className={p.main}>
      <h1>
        {w.one}
        <br />
        {w.two}
      </h1>
      <Field look={look} label={w.label} />
      <p className={s.under}>{sheetWords(look, t)}</p>
      <div className={s.two}>
        <div>
          <p className={p.lead}>
            {w.under} {w.auto}
          </p>
          <div className={s.do}>
            <button type="button" className="btn" onClick={save}>
              {t('Save the picture', 'Resmi kaydet')} <Arrow down />
            </button>
            <button type="button" className={s.take} onClick={take}>
              {done ? t('Copied', 'Kopyalandı') : t('Copy it as a sentence', 'Cümle olarak kopyala')}
            </button>
          </div>
          <p className={p.note}>
            {t(
              'Drawn in your browser from the address it was opened with. Nothing was sent.',
              'Açıldığı adresten, tarayıcında çizildi. Hiçbir şey gönderilmedi.',
            )}
          </p>
        </div>
        <div>
          {look.kinds.length > 0 && (
            <ul className={s.kinds}>
              {look.kinds.slice(0, 6).map((k) => (
                <li key={k.type}>
                  <span>{nameOf(k.type, lang)}</span>
                  <span className="num">{w.n(k.n)}</span>
                  <small>
                    {k.asked
                      ? t(
                          k.asked === 1 ? 'asked once' : `asked ${w.n(k.asked)} times`,
                          `${w.n(k.asked)} kez sordu`,
                        )
                      : t('never asked', 'hiç sormadı')}
                  </small>
                  <i style={{ width: `${Math.max(0.4, (k.n / look.kinds[0]!.n) * 100)}%` }} />
                </li>
              ))}
            </ul>
          )}
          {look.never > 0 && (
            <>
              <p className={s.never}>
                {t(
                  `Forenod never says yes by itself to ${w.n(look.never)} of these: deleting, leaving the project, sending, or anything it cannot read.`,
                  `Forenod bunların ${w.n(look.never)} tanesine kendi başına asla evet demez: silmek, projenin dışına çıkmak, göndermek ya da okuyamadığı bir şey.`,
                )}
              </p>
              <Link className={s.on} href="/app/ask-first">
                {t('Choose what it asks first', 'Neyi önce soracağını seç')} <Arrow />
              </Link>
            </>
          )}
        </div>
      </div>
      <Team lang={lang} where={where} />
    </div>
  );
}
/** Thousands of squares are only specks, so they are called that. */
const sheetWords = (l: Look, t: (en: string, tr: string) => string): string => {
  const one = l.calls > 4000 ? t('Each speck', 'Her nokta') : t('Each square', 'Her kare');
  if (!l.asked) return t(`${one} is one thing it did, in order.`, `${one} yaptığı bir iş, sırasıyla.`);
  if (!l.at.length)
    return t(
      `${one} is one thing it did. The white ones are the times it asked you: too many to keep their places, so they are spread evenly.`,
      `${one} yaptığı bir iş. Beyazlar, sana sorduğu anlar. Yerleri tutulamayacak kadar çok oldukları için eşit aralıkla dağıtıldı.`,
    );
  return t(
    `${one} is one thing it did, in order. The white ones are the times it asked you.`,
    `${one} yaptığı bir iş, sırasıyla. Beyazlar, sana sorduğu anlar.`,
  );
};
