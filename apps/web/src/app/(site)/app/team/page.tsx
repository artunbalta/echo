import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { me, Paper, Arrow } from '@/components/Site';
import Team, { Found } from '@/components/money/Team';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Team', 'Takım') };
}
const OPEN =
  /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail|gmx|aol|yandex|example)\./;
export default async function Page() {
  const [{ lang, t }, who] = [await here(), await me()];
  if (!who.user) redirect('/signin?next=/app/team');
  const u = who.user as any;
  const got = await load('/team');
  if (!got.ok) {
    const d = u.email.split('@')[1] as string;
    return (
      <Paper app on="/app/team">
        <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
          <div>
            <h1>{t('One rule for the whole team.', 'Bütün takıma tek kural.')}</h1>
            <p className={p.lead}>
              {t(
                'You decide which actions may be handed over. Each person’s record stays their own.',
                'Hangi eylemlerin devredilebileceğine sen karar verirsin. Herkesin kaydı kendinde kalır.',
              )}
            </p>
          </div>
          <Found lang={lang} domain={OPEN.test(d) ? null : d} />
        </div>
      </Paper>
    );
  }
  const v = got.data;
  const types = ((await load('/table')).data as any[]).filter((x) => x.grantable !== 'never');
  return (
    <Paper app on="/app/team">
      <div className={p.main} style={{ width: '100%' }}>
        <h1>{v.name}</h1>
        {v.role === 'admin' && v.plan.name !== 'team' ? (
          <>
            <p className={p.lead}>
              {t(
                'The rules start to hold when the team has a plan.',
                'Kurallar, takımın bir planı olunca işlemeye başlar.',
              )}
            </p>
            <div className={p.actions} style={{ marginBottom: 'clamp(30px, 4vw, 60px)' }}>
              <Link className="btn" href="/app/billing">
                {t('Take Team', 'Takım planını al')} <Arrow />
              </Link>
            </div>
          </>
        ) : (
          <p className={p.lead} style={{ marginBottom: 'clamp(30px, 4vw, 60px)' }}>
            {v.role === 'admin'
              ? t(
                  'You set the rules. You don’t see anybody’s decisions unless they let you.',
                  'Kuralları sen koyarsın. Kimsenin kararlarını, o izin vermedikçe görmezsin.',
                )
              : t(
                  'Your team’s rules hold here. Your record is still only yours.',
                  'Burada takımının kuralları geçerli. Kaydın yine yalnız senin.',
                )}
          </p>
        )}
        <Team lang={lang} v={v} mine={u.id} tz={u.tz} now={new Date().toISOString()} types={types} />
      </div>
    </Paper>
  );
}
