import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { me, Paper } from '@/components/Site';
import { usd } from '@/lib/money';
import { count, longDay, agentName } from '@/lib/work';
import Plans from '@/components/money/Plans';
import { Change, Keep, Own, Portal } from '@/components/money/Manage';
import Sizes from '@/components/money/Sizes';
import p from '@/components/Paper.module.css';
import s from '@/components/money/Money.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Plan', 'Plan') };
}
export default async function Page({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const [{ lang, t }, q, who] = [await here(), await searchParams, await me()];
  if (!who.user) redirect('/signin?next=/app/billing');
  const b = (await load('/billing')).data;
  const { plan, used } = b;
  const d = (x: string) => longDay(x, lang, (who.user as any).tz);
  const { limits } = plan;
  const tries = plan.name === 'team' && plan.trial; // a team's thirty days, paid once; the trial of Pro is another one
  const runs = plan.org?.role === 'admin';
  const title = plan.grace
    ? t('The payment didn’t go through.', 'Ödeme geçmedi.')
    : q.done && plan.name !== 'free'
      ? t('Thank you.', 'Teşekkürler.')
      : tries
        ? t('Your team is trying it.', 'Takımın deniyor.')
        : plan.trial
          ? t('Pro, for now.', 'Şimdilik Pro.')
          : plan.name === 'free'
            ? t('You’re on Free.', 'Ücretsiz plandasın.')
            : plan.name === 'team'
              ? t(`Team, up to ${plan.size}.`, `Takım, ${plan.size} kişiye kadar.`)
              : t('You’re on Pro.', 'Pro’dasın.');
  const lead = plan.grace
    ? t(
        `Nothing changes until ${d(plan.grace)}. After that one action stays on and the others wait.`,
        `${d(plan.grace)} gününe kadar hiçbir şey değişmez. Sonra bir eylem açık kalır, ötekiler bekler.`,
      )
    : q.done && plan.name === 'free'
      ? t(
          'Waiting for the payment to be confirmed. Refresh in a moment.',
          'Ödemenin onayı bekleniyor. Birazdan yenile.',
        )
      : tries
        ? t(
            `It ends by itself on ${d(plan.trial.ends)}.${b.team?.credit ? ` If you go on, the ${usd(b.team.credit, lang)} you paid comes off the first month.` : ''}`,
            `${d(plan.trial.ends)} günü kendiliğinden biter.${b.team?.credit ? ` Sürdürürsen ödediğin ${usd(b.team.credit, lang)} ilk aydan düşülür.` : ''}`,
          )
        : plan.trial
          ? t(
              `You earned two actions, so Pro is on until ${d(plan.trial.ends)}. There is nothing to cancel.`,
              `İki eylem hak ettin, o yüzden ${d(plan.trial.ends)} gününe kadar Pro açık. İptal edilecek bir şey yok.`,
            )
          : plan.ending && plan.periodEnd
            ? t(
                `It ends on ${d(plan.periodEnd)}. Until then nothing changes.`,
                `${d(plan.periodEnd)} günü bitiyor. O güne kadar hiçbir şey değişmez.`,
              )
            : plan.name !== 'free' && plan.periodEnd
              ? t(
                  `${plan.founding ? 'Founding price. ' : ''}The next payment is on ${d(plan.periodEnd)}.`,
                  `${plan.founding ? 'Kurucu fiyatı. ' : ''}Sonraki ödeme ${d(plan.periodEnd)} günü.`,
                )
              : t('This is what you have used this month.', 'Bu ay kullandıkların.');
  const bar = (n: number, of: number | null) =>
    of === null ? undefined : (
      <div className={s.bar} style={{ '--at': `${Math.min(100, (100 * n) / of)}%` } as React.CSSProperties} />
    );
  const note = (!b.open || b.practice) && (
    <p className={p.note} style={{ marginBottom: 20 }}>
      {b.open
        ? t(
            'There is no Stripe key on this computer, so paying is practice here. No card, no money.',
            'Bu bilgisayarda Stripe anahtarı yok, o yüzden ödeme burada bir prova. Kart da yok, para da.',
          )
        : t('Payments aren’t set up yet.', 'Ödemeler henüz kurulmadı.')}
    </p>
  );
  return (
    <Paper app on="/app/billing">
      <div className={p.main} style={{ width: '100%' }}>
        <h1>{title}</h1>
        <p className={p.lead}>{lead}</p>
        {b.manage && (
          <div className={p.actions}>
            <Portal
              lang={lang}
              text={
                plan.grace
                  ? t('Update the card', 'Kartı güncelle')
                  : plan.name === 'free'
                    ? t('Past payments', 'Eski ödemeler')
                    : t('Card, invoices, cancelling', 'Kart, faturalar, iptal')
              }
              plain={plan.name === 'free'}
            />
          </div>
        )}
        <div className={s.used}>
          <div>
            <b>
              {limits.seals === null
                ? count(used.seals, lang)
                : t(
                    `${count(used.seals, lang)} of ${limits.seals}`,
                    `${limits.seals} üzerinden ${count(used.seals, lang)}`,
                  )}
            </b>
            <span>{t('guesses sealed this month', 'bu ay mühürlenen tahmin')}</span>
            {bar(used.seals, limits.seals)}
          </div>
          <div>
            <b>
              {limits.grants === null
                ? used.grants.active
                : t(
                    `${used.grants.active} of ${limits.grants}`,
                    `${limits.grants} üzerinden ${used.grants.active}`,
                  )}
            </b>
            <span>
              {t('actions it does without asking', 'sormadan yaptığı eylem')}
              {used.grants.paused
                ? t(`, ${used.grants.paused} waiting`, `, ${used.grants.paused} bekliyor`)
                : ''}
            </span>
            {bar(used.grants.active, limits.grants)}
          </div>
          <div>
            <b>
              {limits.tools === null
                ? used.tools.length
                : t(
                    `${used.tools.length} of ${limits.tools}`,
                    `${limits.tools} üzerinden ${used.tools.length}`,
                  )}
            </b>
            <span>
              {used.tools.map((x: string) => agentName(x)).join(', ') || t('no tool yet', 'henüz araç yok')}
            </span>
            {bar(used.tools.length, limits.tools)}
          </div>
        </div>
        {b.change && plan.name === 'pro' && (
          <Change key={plan.cycle} lang={lang} cycle={plan.cycle} founding={plan.founding} />
        )}
        {b.own && <Own lang={lang} ends={b.own.ends} until={b.own.periodEnd ? d(b.own.periodEnd) : null} />}
        {b.waiting.length > 0 && limits.grants !== null && (
          <section className={p.part}>
            <h2>{t('One action stays on. Which?', 'Bir eylem açık kalıyor. Hangisi?')}</h2>
            <div style={{ marginTop: 24 }}>
              <Keep lang={lang} grants={b.waiting} />
            </div>
          </section>
        )}
        {b.team && (
          <section className={p.part}>
            <h2 style={{ marginBottom: 'clamp(18px, 2vw, 32px)' }}>
              {tries
                ? t('If you go on', 'Sürdürürsen')
                : plan.name === 'team'
                  ? t('For how many people', 'Kaç kişi için')
                  : t(`For ${plan.org.name}`, `${plan.org.name} için`)}
            </h2>
            {note}
            <Sizes
              lang={lang}
              team={b.team}
              trying={!!tries}
              running={b.change && plan.name === 'team'}
              pro={plan.name === 'pro' || !!b.own}
              open={b.open}
            />
          </section>
        )}
        {plan.name === 'free' && (
          <section className={p.part}>
            <h2 style={{ marginBottom: 'clamp(24px, 2.6vw, 42px)' }}>
              {plan.trial
                ? t('To keep it', 'Sürdürmek için')
                : b.team
                  ? t('For you alone', 'Yalnız senin için')
                  : t('The plans', 'Planlar')}
            </h2>
            {!b.team && note}
            <Plans lang={lang} now={b} team={runs} />
          </section>
        )}
      </div>
    </Paper>
  );
}
