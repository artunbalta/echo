import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { Arrow, me, Paper } from '@/components/Site';
import Asked from '@/components/echo/Asked';
import Lend, { Stop } from '@/components/echo/Lend';
import type { MyEcho } from '@/components/echo/types';
import { day, s as many } from '@/lib/work';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Your echo at work', 'Yankın takımda') };
}
/** Their echo, lent to their team: to whom, for what, every question it was asked, and the way to end it. */
export default async function Page() {
  const [{ lang, t }, who] = [await here(), await me()];
  if (!who.user) redirect('/signin?next=/app/echo');
  const tz = (who.user as any).tz as string;
  const e = (await load<MyEcho>(`/echo?lang=${lang}`)).data;
  const lent = e.loan;
  const team = e.team?.name ?? '';
  if (!e.team || !e.team.paid || (!e.others.length && !lent))
    return (
      <Paper app on="/app/team">
        <div className={p.main}>
          <h1>{t('Lend your echo to your team.', 'Yankını takımına ödünç ver.')}</h1>
          <p className={p.lead}>
            {!e.team
              ? t(
                  'Their agents can then ask which way you would go, before the code is written. You aren’t in a team yet.',
                  'O zaman onların ajanları, kod yazılmadan önce senin hangisini seçeceğini sorabilir. Henüz bir takımda değilsin.',
                )
              : !e.team.paid
                ? t(
                    'Their agents can then ask which way you would go, before the code is written. It starts when the team has a plan.',
                    'O zaman onların ajanları, kod yazılmadan önce senin hangisini seçeceğini sorabilir. Takımın bir planı olunca başlar.',
                  )
                : t(
                    'There is nobody in the team to lend it to yet.',
                    'Takımda henüz ödünç verebileceğin kimse yok.',
                  )}
          </p>
          <div className={p.actions}>
            <Link className="btn" href={e.team && !e.team.paid ? '/pricing' : '/app/team'}>
              {e.team && !e.team.paid ? t('See the plans', 'Planlara bak') : t('Your team', 'Takımın')}{' '}
              <Arrow />
            </Link>
          </div>
          {e.asked.length > 0 && (
            <section className={p.part}>
              <h2>{t('What it was asked before', 'Daha önce sorulanlar')}</h2>
              <Asked rows={e.asked} lang={lang} tz={tz} />
            </section>
          )}
        </div>
      </Paper>
    );
  const n = e.asked.length,
    answered = e.asked.filter((x) => x.state === 'answered' || x.state === 'own').length;
  const quiet = !!lent?.quiet && !lent.rests,
    from = (l: 'en' | 'tr') => day(lent!.quiet_until!, l, tz);
  return (
    <Paper app on="/app/team">
      <div className={p.main}>
        <h1>
          {lent
            ? lent.rests
              ? t('Your echo is resting.', 'Yankın dinleniyor.')
              : quiet
                ? t(`Your echo keeps score at ${team}.`, `Yankın ${team} takımında puan tutuyor.`)
                : t(`Your echo answers at ${team}.`, `Yankın ${team} takımına cevap veriyor.`)
            : t(`Lend your echo to ${team}.`, `Yankını ${team} takımına ödünç ver.`)}
        </h1>
        <p className={p.lead}>
          {lent
            ? quiet
              ? n
                ? t(
                    `It was asked ${many(n, 'question')} as @${lent.handle} and told nobody anything. Every one of them is yours to settle. It starts to answer on ${from('en')}.`,
                    `@${lent.handle} adıyla ${n} soru soruldu, kimseye bir şey demedi. Hepsine sen karar verirsin. ${from('tr')} günü cevap vermeye başlar.`,
                  )
                : t(
                    `Nobody has asked it anything yet. Their agents ask it as “${lent.handle}”. Until ${from('en')} it only keeps score, and every question comes to you.`,
                    `Henüz kimse bir şey sormadı. Ajanlar ona “${lent.handle}” adıyla sorar. ${from('tr')} gününe kadar yalnız puan tutar, her soru sana gelir.`,
                  )
              : n
                ? t(
                    `It was asked ${many(n, 'question')} as @${lent.handle}. It answered ${answered} and passed ${n - answered} on to you.`,
                    `@${lent.handle} adıyla ${n} soru soruldu. ${answered} tanesine cevap verdi, ${n - answered} tanesini sana iletti.`,
                  )
                : t(
                    `Nobody has asked it anything yet. Their agents ask it as “${lent.handle}”.`,
                    `Henüz kimse bir şey sormadı. Ajanlar ona “${lent.handle}” adıyla sorar.`,
                  )
            : t(
                'Their agents ask which way you would go, before the code is written. Where it is sure, it answers. Where it isn’t, you do.',
                'Onların ajanları, kod yazılmadan önce senin hangisini seçeceğini sorar. Emin olduğunda o cevap verir. Olmadığında sen.',
              )}
        </p>
        {lent && (
          <div className={p.actions}>
            {e.waiting > 0 && (
              <Link className="btn" href="/play?turn=1">
                {t(
                  e.waiting === 1 ? 'Settle the one that waits' : `Settle the ${e.waiting} that wait`,
                  `Bekleyen ${e.waiting} soruya karar ver`,
                )}{' '}
                <Arrow />
              </Link>
            )}
            <Stop lang={lang} paused={lent.status === 'paused'} />
          </div>
        )}
        {n > 0 && (
          <section className={p.part} id="asked">
            <h2>
              {lent
                ? t('What it was asked', 'Neler soruldu')
                : t('What it was asked before', 'Daha önce sorulanlar')}
            </h2>
            <Asked rows={e.asked} lang={lang} tz={tz} />
          </section>
        )}
        <section className={p.part} id="how">
          <Lend key={`${lent?.id ?? 'new'}`} lang={lang} e={e} tz={tz} />
        </section>
      </div>
    </Paper>
  );
}
