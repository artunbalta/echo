'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PRICES, SIZES, TRIAL, firstMonth, type PriceId } from '@forenod/api/prices.ts';
import { ask } from '@/lib/api';
import { usd, type TeamSize } from '@/lib/money';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import p from '@/components/Paper.module.css';
import s from './Money.module.css';

/**
 * The sizes a team can take. Each row says what it costs before it is pressed, and what is pressed is asked about once more when it changes
 * something that is running. Growing out of a size cuts nobody off, so being over is only said.
 */
export default function Sizes({
  lang,
  team,
  trying,
  running,
  pro,
  open,
}: {
  lang: Lang;
  team: TeamSize;
  /** its thirty days are still running, and a press ends them */ trying: boolean;
  /** there is a subscription, and a press changes it instead of starting one */ running: boolean;
  /** their own Pro would become the team's */ pro: boolean;
  open: boolean;
}) {
  const t = sayIn(lang);
  const router = useRouter();
  const [sure, setSure] = useState<PriceId | null>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const go = async (price: PriceId) => {
    if ((running || pro) && price !== TRIAL.price && sure !== price) return setSure(price);
    setBusy(true);
    setBad('');
    try {
      if (running) {
        await ask('/billing/change', { price });
        setSure(null);
        router.refresh();
        setBusy(false);
      } else location.assign((await ask('/billing/checkout', { price })).url);
    } catch (e: any) {
      if (e.code === 'sign_in_again' || e.code === 'sign_in')
        return location.assign(`/signin?why=again&next=${encodeURIComponent('/app/billing')}`);
      setBusy(false);
      setBad(oops(e.code, lang, e.message));
    }
  };
  const month = (c: number) => t(`${usd(c, lang)} a month`, `ayda ${usd(c, lang)}`);
  const Month = (c: number) => t(`${usd(c, lang)} a month`, `Ayda ${usd(c, lang)}`);
  const next = team.next ? SIZES.find((z) => z.price === team.next) : null;
  return (
    <div id="sizes">
      {team.over > 0 && (
        <p className={s.over} role="status">
          <b>
            {t(`You are ${team.over} over.`, `Takımda ${team.people} kişisiniz, ${team.over} kişi fazla.`)}
          </b>{' '}
          {next
            ? t(
                `Nobody is cut off. The next size is for up to ${next.size}, ${month(next.amount)}.`,
                `Kimse dışarıda kalmaz. Sonraki büyüklük ${next.size} kişiye kadar, ${month(next.amount)}.`,
              )
            : t(
                'Nobody is cut off. For this many people, write to us.',
                'Kimse dışarıda kalmaz. Bu kadar kişi için bize yaz.',
              )}
        </p>
      )}
      {trying && (
        <p className={p.note} style={{ marginBottom: 20 }}>
          {t(
            'If you take one now, its first month begins today, and the days left of the trial are not carried over.',
            'Şimdi birini alırsan ilk ayı bugün başlar, denemeden kalan günler aktarılmaz.',
          )}
        </p>
      )}
      <div className={s.change}>
        {SIZES.map((z) => {
          const here = running && team.size === z.size;
          const small = team.people > z.size;
          const first = firstMonth(z.price, team.credit);
          const later = team.coming ? team.people + team.coming - z.size : 0;
          return (
            <div key={z.price}>
              <p>
                {t(`Up to ${z.size} people`, `${z.size} kişiye kadar`)}
                <small>
                  {sure === z.price
                    ? running
                      ? t(
                          `${month(z.amount)} from today. The difference is on the next bill.`,
                          `Bugünden başlayarak ${month(z.amount)}. Fark, sonraki faturada.`,
                        )
                      : t(
                          `${month(z.amount)}, less what is left of your Pro. No second subscription.`,
                          `${Month(z.amount)}, Pro’ndan kalan düşülür. İkinci bir abonelik açılmaz.`,
                        )
                    : team.credit > 0 && !here
                      ? t(
                          `${first ? usd(first, lang) : 'Nothing'} for the first month, then ${month(z.amount)}.`,
                          `İlk ay ${first ? usd(first, lang) : 'ücretsiz'}, sonra ${month(z.amount)}.`,
                        )
                      : `${Month(z.amount)}.`}
                  {!small &&
                    later > 0 &&
                    t(
                      ` With everybody you have invited you would be ${later} over.`,
                      ` Davet ettiklerinin hepsi gelirse ${later} kişi fazla olursunuz.`,
                    )}
                </small>
              </p>
              {here ? (
                <i className={s.here}>{t('You are here.', 'Buradasın.')}</i>
              ) : small ? (
                <small>{t(`You are ${team.people}.`, `${team.people} kişisiniz.`)}</small>
              ) : (
                <span>
                  <button type="button" disabled={busy || !open} onClick={() => go(z.price)}>
                    {sure === z.price
                      ? t('Yes, this one', 'Evet, bu')
                      : running
                        ? t('Change to this', 'Buna geç')
                        : t('Take this', 'Bunu al')}
                  </button>
                  {sure === z.price && (
                    <button type="button" disabled={busy} onClick={() => setSure(null)}>
                      {t('No', 'Hayır')}
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
        {team.trial && (
          <div>
            <p>
              {t(`Try it for ${TRIAL.days} days`, `${TRIAL.days} gün dene`)}
              <small>
                {t(
                  `${usd(PRICES.team_trial.amount, lang)} once, for up to ${TRIAL.size} people. It ends by itself. If you go on, it comes off the first month.`,
                  `Bir kez ${usd(PRICES.team_trial.amount, lang)}, ${TRIAL.size} kişiye kadar. Kendiliğinden biter. Sürdürürsen ilk aydan düşülür.`,
                )}
              </small>
            </p>
            <span>
              <button type="button" disabled={busy || !open} onClick={() => go(TRIAL.price)}>
                {t('Try it', 'Dene')}
              </button>
            </span>
          </div>
        )}
      </div>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
