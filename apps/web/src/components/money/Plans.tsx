'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PRICES, SIZES } from '@forenod/api/prices.ts';
import { ask } from '@/lib/api';
import { usd, type TeamSize } from '@/lib/money';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from '@/components/landing/Past';
import s from './Money.module.css';

export interface Standing {
  manage?: boolean;
  plan: any;
  founding: { place: number } | null;
  team: TeamSize | null;
  practice: boolean;
  open: boolean;
}
/** The three plans. On the pricing page a press leads to signing in; signed in, it leads straight to paying. */
export default function Plans({
  lang,
  now,
  team,
}: {
  lang: Lang;
  now?: Standing;
  /** the person runs a team already */ team?: boolean;
}) {
  const t = sayIn(lang);
  const [year, setYear] = useState(false);
  const [busy, setBusy] = useState('');
  const [bad, setBad] = useState('');
  const founding = now?.founding;
  const has = now?.plan?.name as string | undefined;
  const buy = async (price: string) => {
    if (busy) return;
    setBad('');
    if (!now) return location.assign(`/signin?next=${encodeURIComponent('/app/billing')}`);
    setBusy(price);
    try {
      const r = await ask('/billing/checkout', { price });
      location.assign(r.url);
    } catch (e: any) {
      setBusy('');
      if (e.code === 'sign_in_again' || e.code === 'sign_in')
        return location.assign(`/signin?why=again&next=${encodeURIComponent('/app/billing')}`);
      setBad(oops(e.code, lang, e.message));
    }
  };
  const m = t('a month', 'ayda');
  const Gets = ({ of }: { of: string[] }) => (
    <ul className={s.gets}>
      {of.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
  return (
    <div>
      <div className={s.every} role="group" aria-label={t('How often to pay', 'Ne sıklıkla ödenecek')}>
        <button type="button" aria-pressed={!year} onClick={() => setYear(false)}>
          {t('Monthly', 'Aylık')}
        </button>
        <button type="button" aria-pressed={year} onClick={() => setYear(true)}>
          {t('Yearly, a fifth off', 'Yıllık, beşte bir indirimli')}
        </button>
      </div>
      {bad && (
        <p role="alert" className="note" style={{ margin: '0 0 18px', fontSize: 16, color: '#000' }}>
          {bad}
        </p>
      )}
      <div className={s.plans}>
        <section className={s.plan}>
          <h2>{t('Free', 'Ücretsiz')}</h2>
          <p className={s.price}>
            <b>{usd(0, lang)}</b>
          </p>
          <p className={s.sub}>{t('One person. No card.', 'Tek kişi. Kart istemez.')}</p>
          <Gets
            of={[
              t('The village, and your echo in it', 'Köy ve içindeki yankın'),
              t('One coding tool', 'Bir kodlama aracı'),
              t('300 sealed guesses a month', 'Ayda 300 mühürlü tahmin'),
              t('One action it may do without asking', 'Sormadan yapabileceği bir eylem'),
              t('Your whole record, to keep or check', 'Saklayıp denetleyebileceğin bütün kaydın'),
            ]}
          />
          {has === 'free' ? (
            <p className={s.here}>
              {now?.plan.trial
                ? t('Where you go after the trial.', 'Denemeden sonraki yerin.')
                : t('You are here.', 'Buradasın.')}
            </p>
          ) : !now ? (
            <Link className="btn plain" href="/connect">
              {t('Connect your agent', 'Ajanını bağla')} <Right />
            </Link>
          ) : (
            <p className={s.here}>{t('Yours whenever you stop paying.', 'Ödemeyi bıraktığın an senin.')}</p>
          )}
        </section>
        <section className={s.plan}>
          <h2>Pro</h2>
          <p className={s.price}>
            <b>
              {usd(
                founding && !year
                  ? PRICES.founding.amount
                  : year
                    ? PRICES.pro_year.amount / 12
                    : PRICES.pro_month.amount,
                lang,
              )}
            </b>
            <span>{m}</span>
          </p>
          <p className={s.sub}>
            {founding && !year
              ? t(
                  `Founding price. You are number ${founding.place} on the list.`,
                  `Kurucu fiyatı. Listede ${founding.place}. sıradasın.`,
                )
              : year
                ? t(
                    `${usd(PRICES.pro_year.amount, lang)} once a year.`,
                    `Yılda bir kez ${usd(PRICES.pro_year.amount, lang)}.`,
                  )
                : t(
                    'Your agent asks your echo. Plus tax where you live.',
                    'Ajanın senin yankına sorar. Yaşadığın yerin vergisi eklenir.',
                  )}
          </p>
          <Gets
            of={[
              t('Every tool you use', 'Kullandığın bütün araçlar'),
              t('No limit on guesses', 'Sınırsız tahmin'),
              t('As many actions as it has earned', 'Hak ettiği kadar eylem'),
              t(
                'The whole weekly report: each kind of action, every miss',
                'Haftalık raporun tamamı: her eylem türü, her yanılma',
              ),
              t(
                'Doing things without a word, where you allow it',
                'İzin verdiğin yerde hiç söylemeden yapması',
              ),
              t('Evening scenes drawn from your own work', 'Kendi işinden çıkan akşam sahneleri'),
              t(
                'How you work, written into CLAUDE.md and AGENTS.md',
                'Nasıl çalıştığının CLAUDE.md ve AGENTS.md’ye yazılması',
              ),
            ]}
          />
          {has === 'pro' ? (
            <p className={s.here}>{t('You are here.', 'Buradasın.')}</p>
          ) : has === 'team' ? (
            <p className={s.here}>{t('Your team already has this.', 'Takımında zaten var.')}</p>
          ) : (
            <button
              type="button"
              className="btn"
              disabled={!!busy || (now && !now.open)}
              onClick={() => buy(founding && !year ? 'founding' : year ? 'pro_year' : 'pro_month')}
            >
              {busy.startsWith('pro') || busy === 'founding'
                ? t('One moment…', 'Bir saniye…')
                : t('Take Pro', 'Pro’yu al')}{' '}
              <Right />
            </button>
          )}
        </section>
        <section className={s.plan}>
          <h2>{t('Team', 'Takım')}</h2>
          {/* the same three rows as the landing's team band */}
          <table className={s.sizes}>
            <tbody>
              {SIZES.map((z, i) => (
                <tr key={z.price}>
                  <th scope="row">
                    {i
                      ? t(`Up to ${z.size}`, `${z.size} kişiye kadar`)
                      : t(`Up to ${z.size} people`, `${z.size} kişiye kadar`)}
                  </th>
                  <td>
                    <b>{usd(z.amount, lang)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={s.sub}>
            {t(
              'A month. Everybody’s agent asks your senior’s echo.',
              'Ayda. Herkesin ajanı kıdemlinin yankısına sorar.',
            )}
          </p>
          <Gets
            of={[
              t('Everything in Pro, for each person', 'Herkese Pro’daki her şey'),
              t(
                'You choose which actions may be handed over',
                'Hangi eylemlerin devredilebileceğini sen seçersin',
              ),
              t('A list of everything that was handed over', 'Devredilen her şeyin listesi'),
              t(
                'Totals for the team, never one person’s decisions',
                'Takımın toplamları, kimsenin kararları tek tek değil',
              ),
            ]}
          />
          {has === 'team' && !(now?.plan.ending && !now.manage) ? (
            <p className={s.here}>{t('You are here.', 'Buradasın.')}</p>
          ) : (
            <Link
              className="btn plain"
              href={!now ? '/signin?next=/app/team' : team ? '/app/billing#sizes' : '/app/team'}
            >
              {team ? t('Choose a size', 'Büyüklüğünü seç') : t('Start a team', 'Takım kur')} <Right />
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}
