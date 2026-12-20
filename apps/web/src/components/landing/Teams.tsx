import Link from 'next/link';
import { PRICES, SIZES } from '@forenod/api/prices.ts';
import { usd } from '@/lib/money';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from './Past';
import b from './Sections.module.css';
import s from './Teams.module.css';

/** What a team pays for: four steps, and the same three sizes as the pricing page. */
export default function Teams({ lang, command }: { lang: Lang; command: string }) {
  const t = sayIn(lang),
    month = t('a month', 'ayda');
  const steps = [
    t('It learns from their reviews.', 'İncelemelerinden öğrenir.'),
    t('An agent reaches a fork.', 'Bir ajan yol ayrımına gelir.'),
    t('Sure, it says so. Unsure, it asks.', 'Eminse söyler. Değilse sorar.'),
    t('On Friday, one page.', 'Cuma günü, tek sayfa.'),
  ];
  // the same sizes and numbers as the pricing page, from the one list the bills come from
  const pro = usd(PRICES.pro_month.amount, lang);
  const prices = SIZES.map((z, i) => [
    i
      ? t(`Up to ${z.size}`, `${z.size} kişiye kadar`)
      : t(`Up to ${z.size} people`, `${z.size} kişiye kadar`),
    usd(z.amount, lang),
  ]);
  return (
    <section className={b.band} id="teams" aria-labelledby="teams-title">
      <div className={b.top}>
        <h2 id="teams-title">
          {t('Your senior, before the code is written.', 'Kıdemlin, daha kod yazılmadan.')}
        </h2>
        <p>
          {t(
            'Agents guess at every fork. Let them guess like your senior.',
            'Ajanlar her yol ayrımında tahmin eder. Kıdemlin gibi tahmin etsinler.',
          )}
        </p>
      </div>
      <ol className={s.steps}>
        {steps.map((head, i) => (
          <li key={head}>
            <span aria-hidden="true">{i + 1}</span>
            <h3>{head}</h3>
          </li>
        ))}
      </ol>
      <div className={s.offer}>
        <div>
          <h3>
            {t(
              `Thirty days, ${usd(PRICES.team_trial.amount, lang)}.`,
              `Otuz gün, ${usd(PRICES.team_trial.amount, lang)}.`,
            )}
          </h3>
          <p>{t('Off your first month if you stay.', 'Kalırsan ilk aydan düşülür.')}</p>
          <p>
            {t(
              'First, free: it guesses your own old reviews.',
              'Önce bedava: kendi eski incelemelerini tahmin eder.',
            )}
            <code>{command}</code>
          </p>
        </div>
        <div>
          <table>
            <caption>{t('Team', 'Takım')}</caption>
            <tbody>
              {prices.map(([who, much]) => (
                <tr key={who}>
                  <th scope="row">{who}</th>
                  <td>
                    <b>{much}</b> {month}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Link className={b.under} href="/pricing" prefetch={false}>
            {t(
              `For one person: free, or Pro at ${pro} a month`,
              `Tek kişi için: ücretsiz, ya da Pro ayda ${pro}`,
            )}{' '}
            <Right />
          </Link>
        </div>
      </div>
    </section>
  );
}
