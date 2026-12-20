'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { nameOf } from '@/lib/work';
import { Right } from '@/components/landing/Past';
import p from '@/components/Paper.module.css';
import s from './Money.module.css';

export function Portal({ lang, text, plain }: { lang: Lang; text: string; plain?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  return (
    <>
      <button
        type="button"
        className={plain ? 'link' : 'btn'}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setBad('');
          try {
            location.assign((await ask('/billing/portal', {})).url);
          } catch (e: any) {
            setBusy(false);
            setBad(oops(e.code, lang, e.message));
          }
        }}
      >
        {text} {!plain && <Right />}
      </button>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </>
  );
}
const usd = (n: number, lang: Lang): string =>
  lang === 'tr' ? `${n.toLocaleString('tr-TR')} $` : `$${n.toLocaleString('en-US')}`;
/** What can be changed without leaving the page: how often to pay and, for a team, for how many. Each one says what it costs before it is pressed. */
export function Change({
  lang,
  cycle,
  founding,
  seats,
  taken,
}: {
  lang: Lang;
  cycle: string | null;
  founding: boolean;
  seats: number | null;
  taken: number | null;
}) {
  const t = sayIn(lang);
  const router = useRouter();
  const year = cycle === 'year';
  const team = seats !== null;
  const least = Math.max(3, taken ?? 3);
  const [n, setN] = useState(seats ?? 1);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const go = async (body: object) => {
    setBusy(true);
    setBad('');
    try {
      await ask('/billing/change', body);
      setSure(false);
      router.refresh();
    } catch (e: any) {
      if (e.code === 'sign_in_again')
        return location.assign(`/signin?why=again&next=${encodeURIComponent('/app/billing')}`);
      setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy(false);
    }
  };
  const a = team ? n : 1;
  const cost = (y: boolean) =>
    y
      ? t(`${usd((team ? 288 : 144) * a, lang)} a year`, `yılda ${usd((team ? 288 : 144) * a, lang)}`)
      : t(`${usd((team ? 30 : 15) * a, lang)} a month`, `ayda ${usd((team ? 30 : 15) * a, lang)}`);
  return (
    <div id="change" className={s.change}>
      {team && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (n !== seats) void go({ seats: n });
          }}
        >
          <label htmlFor="seats">
            {t('People', 'Kişi')}
            <small>
              {n === seats
                ? t(`${taken} of ${seats} seats are in use.`, `${seats} yerin ${taken} tanesi dolu.`)
                : `${cost(year)}. ${t('The difference is on the next bill.', 'Fark, sonraki faturada.')}`}
            </small>
          </label>
          <span>
            <input
              id="seats"
              type="number"
              min={least}
              max={500}
              value={n}
              onChange={(e) => setN(Math.max(1, Math.min(500, Math.floor(Number(e.target.value)) || 1)))}
              onBlur={() => setN((x) => Math.max(least, x))}
            />
            {n !== seats && <button disabled={busy || n < least}>{t(`Change to ${n}`, `${n} yap`)}</button>}
          </span>
        </form>
      )}
      {founding ? (
        <div>
          <p>
            {t('You pay every month.', 'Her ay ödüyorsun.')}
            <small>
              {t(
                'The founding price is yours for as long as you stay.',
                'Kaldığın sürece kurucu fiyatı senin.',
              )}
            </small>
          </p>
        </div>
      ) : (
        <div>
          <p>
            {year
              ? t('You pay once a year.', 'Yılda bir ödüyorsun.')
              : t('You pay every month.', 'Her ay ödüyorsun.')}
            <small>
              {sure
                ? year
                  ? t(
                      `${cost(false)}, starting today. What is left of the year pays for the months to come.`,
                      `Bugünden başlayarak ${cost(false)}. Yıldan kalan, gelecek ayları öder.`,
                    )
                  : t(
                      `${cost(true)}, starting today, less what is left of this month.`,
                      `Bugünden başlayarak ${cost(true)}, bu aydan kalan düşülür.`,
                    )
                : year
                  ? ''
                  : t('Yearly is a fifth less.', 'Yıllık ödeme beşte bir daha ucuz.')}
            </small>
          </p>
          <span>
            {sure ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => go({ price: `${team ? 'team' : 'pro'}_${year ? 'month' : 'year'}` })}
                >
                  {year ? t('Yes, monthly', 'Evet, aylık') : t('Yes, yearly', 'Evet, yıllık')}
                </button>
                <button type="button" disabled={busy} onClick={() => setSure(false)}>
                  {t('No', 'Hayır')}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setSure(true)}>
                {year ? t('Pay monthly', 'Aylık öde') : t('Pay yearly', 'Yıllık öde')}
              </button>
            )}
          </span>
        </div>
      )}
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
/** Their team pays for them and their own Pro still runs: it can be let go. */
export function Own({ lang, ends, until }: { lang: Lang; ends: boolean; until: string | null }) {
  const t = sayIn(lang);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  return (
    <div className={s.change}>
      <div>
        <p>
          {t('Your own Pro is still running.', 'Kendi Pro’n hâlâ sürüyor.')}
          <small>
            {ends
              ? until
                ? t(`It ends on ${until}.`, `${until} günü bitiyor.`)
                : t('It ends by itself.', 'Kendiliğinden bitiyor.')
              : t('Your team already pays for you.', 'Takımın zaten senin için ödüyor.')}
          </small>
        </p>
        {!ends && (
          <span>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setBad('');
                try {
                  await ask('/billing/end-own', {});
                  router.refresh();
                } catch (e: any) {
                  setBad(oops(e.code, lang, e.message));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t('Let it end', 'Bitsin')}
            </button>
          </span>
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
/** Back on the free plan one action stays on, and the person says which. */
export function Keep({
  lang,
  grants,
}: {
  lang: Lang;
  grants: { id: string; type: string; status: string }[];
}) {
  const t = sayIn(lang);
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [bad, setBad] = useState('');
  return (
    <div>
      <div
        className={p.rows}
        role="radiogroup"
        aria-label={t('The action that stays on', 'Açık kalacak eylem')}
      >
        {grants.map((g) => (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={g.status === 'active'}
            disabled={!!busy || g.status === 'active'}
            onClick={async () => {
              setBusy(g.id);
              setBad('');
              try {
                await ask(`/grants/${g.id}/keep`, {});
                router.refresh();
              } catch (e: any) {
                setBad(oops(e.code, lang, e.message));
              } finally {
                setBusy('');
              }
            }}
          >
            <span>
              {nameOf(g.type, lang)}
              <small>{g.status === 'active' ? t('On', 'Açık') : t('Waiting', 'Bekliyor')}</small>
            </span>
            <span>
              {g.status === 'active' ? t('stays on', 'açık kalıyor') : t('Keep this one', 'Bunu tut')}
            </span>
          </button>
        ))}
      </div>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
/** The page Stripe would show, when there is no Stripe. It never asks for a card. */
export function Pay({ lang, id, back }: { lang: Lang; id: string; back: string }) {
  const t = sayIn(lang);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  return (
    <div>
      <div className={p.actions}>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setBad('');
            try {
              location.assign((await ask(`/practice/checkout/${id}`, {})).url);
            } catch (e: any) {
              setBusy(false);
              setBad(oops(e.code, lang, e.message));
            }
          }}
        >
          {t('Pretend I paid', 'Ödemişim gibi yap')} <Right />
        </button>
        <a className="link" href={back}>
          {t('Go back', 'Geri dön')}
        </a>
      </div>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
export function Acts({
  lang,
  customer,
  ending,
  late,
  over,
}: {
  lang: Lang;
  customer: string;
  ending: boolean;
  late: boolean;
  over: boolean;
}) {
  const t = sayIn(lang);
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [bad, setBad] = useState('');
  const row = (act: string, name: string, small: string) => (
    <button
      key={act}
      type="button"
      disabled={!!busy}
      onClick={async () => {
        setBusy(act);
        setBad('');
        try {
          await ask(`/practice/portal/${customer}`, { act });
          router.refresh();
        } catch (e: any) {
          setBad(oops(e.code, lang, e.message));
        } finally {
          setBusy('');
        }
      }}
    >
      <span>
        {name}
        <small>{small}</small>
      </span>
      <Right />
    </button>
  );
  return (
    <div>
      <div className={p.rows}>
        {!over &&
          (ending
            ? row(
                'resume',
                t('Keep the subscription', 'Aboneliği sürdür'),
                t('Takes back the cancellation.', 'İptali geri alır.'),
              )
            : row(
                'cancel',
                t('Cancel at the end of the period', 'Dönem sonunda iptal et'),
                t('Pro stays until then.', 'O güne kadar Pro sürer.'),
              ))}
        {!over &&
          (late
            ? row(
                'recover',
                t('The card works again', 'Kart yeniden geçsin'),
                t('The late payment goes through.', 'Geciken ödeme alınır.'),
              )
            : row(
                'fail',
                t('Let the next payment fail', 'Sonraki ödeme geçmesin'),
                t(
                  'Starts the seven days of grace and sends the letter.',
                  'Yedi günlük süreyi başlatır, mektubu yollar.',
                ),
              ))}
        {!over &&
          row(
            'end',
            t('End it now', 'Şimdi bitsin'),
            t(
              'Back to the free plan. One action stays on.',
              'Ücretsiz plana dönersin. Bir eylem açık kalır.',
            ),
          )}
        {over && (
          <div>
            <span>{t('This subscription has ended.', 'Bu abonelik bitti.')}</span>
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
