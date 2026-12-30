import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { back } from '@/lib/desk/back';
import { invited } from '@/lib/desk/company';
import { whoIs } from '@/lib/desk/keep';
import { sells } from '@/lib/desk/paid';
import { asksPlan, chosen, DESK } from '@/lib/desk/plans';
import { Paper } from '@/components/Site';
import Plan from '@/components/door/Plan';
import Start, { type Way } from '@/components/door/Start';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Start', 'Başla'), robots: { index: false, follow: true } };
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ lang, t }, q, jar] = [await here(), await searchParams, await cookies()];
  const token = typeof q.yeni === 'string' ? q.yeni : undefined, code = typeof q.davet === 'string' ? q.davet : '', db = back();
  const [who, to] = await Promise.all([db && !token ? whoIs(new Request('http://masa', { headers: { cookie: jar.toString() } }), db) : null, db && code ? invited(db, code).catch(() => null) : null]);
  const plan = to ? null : chosen(q.plan), open = sells();
  // They have an account and stand at the one question between it and the desk (C191). It is in the address, so a reload or Stripe's way back finds it again.
  if (who && q.plan !== undefined && asksPlan({ plan: who.plan, sells: open }, plan, !!to))
    return (
      <Paper>
        <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
          <div>
            <h1>{t('How shall we begin?', 'Nasıl başlayalım?')}</h1>
            <p className={p.lead}>{t(`Your first ${DESK.free.credits} tellings are free. You can move to Pro any time, and nothing is lost.`, `İlk ${DESK.free.credits} anlatışın ücretsiz. Pro’ya istediğin an geçersin, hiçbir şey kaybolmaz.`)}</p>
          </div>
          <Plan lang={lang} />
        </div>
      </Paper>
    );
  if (who) redirect(to ? '/dashboard?davet=' + encodeURIComponent(code) : '/dashboard');
  const way: Way = token ? 'new' : q.in !== undefined ? 'in' : q.unuttum !== undefined ? 'lost' : 'up';
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{to ? t(`Join ${to.name}.`, `${to.name} seni bekliyor.`) : way === 'new' ? t('A new password.', 'Yeni bir şifre.') : way === 'in' ? t('Welcome back.', 'Yeniden hoş geldin.') : way === 'lost' ? t('Forgot your password?', 'Şifreni mi unuttun?') : t('You just talk.', 'Sen sadece anlat.')}</h1>
          <p className={p.lead}>
            {to
              ? t('Your own memory stays yours. The company knows only what you tell it.', 'Kendi hafızan sende kalır. Şirket yalnız ona anlattığını bilir.')
              : way === 'up'
                ? t('Tell it about yourself once, for five minutes. It fills in the rest.', 'Kendini bir kez, beş dakika anlat. Gerisini o doldurur.')
                : way === 'in'
                  ? t('Your desk is as you left it.', 'Masan bıraktığın gibi.')
                  : way === 'lost'
                    ? t('We send you a link, and you choose a new one.', 'Sana bir bağlantı göndeririz, yenisini seçersin.')
                  : t('Your other sessions will be closed.', 'Öbür cihazlardaki oturumların kapanır.')}
          </p>
          {way === 'up' && !to && <p style={{ marginTop: 22 }}><Link className="link" href="/dashboard?ornek" prefetch={false}>{t('Look at an example first', 'Önce bir örneğe bak')}</Link></p>}
        </div>
        {/* Which of them it is stands in the address, so that every link to one of them opens that one. */}
        <Start key={way} lang={lang} way={way} token={token} invite={to ? { code, name: to.name } : undefined} plan={plan === 'free' || open ? (plan ?? undefined) : undefined} />
      </div>
    </Paper>
  );
}
