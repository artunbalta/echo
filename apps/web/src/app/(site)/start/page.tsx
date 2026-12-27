import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { back } from '@/lib/desk/back';
import { invited } from '@/lib/desk/company';
import { whoIs } from '@/lib/desk/keep';
import { Paper } from '@/components/Site';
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
  if (who) redirect(to ? '/dashboard?davet=' + encodeURIComponent(code) : '/dashboard');
  const way: Way = token ? 'new' : q.in !== undefined ? 'in' : 'up';
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{to ? t(`Join ${to.name}.`, `${to.name} seni bekliyor.`) : way === 'new' ? t('A new password.', 'Yeni bir şifre.') : way === 'in' ? t('Welcome back.', 'Yeniden hoş geldin.') : t('You just talk.', 'Sen sadece anlat.')}</h1>
          <p className={p.lead}>
            {to
              ? t('Your own memory stays yours. The company knows only what you tell it.', 'Kendi hafızan sende kalır. Şirket yalnız ona anlattığını bilir.')
              : way === 'up'
                ? t('Tell it about yourself once, for five minutes. It fills in the rest.', 'Kendini bir kez, beş dakika anlat. Gerisini o doldurur.')
                : way === 'in'
                  ? t('Your desk is as you left it.', 'Masan bıraktığın gibi.')
                  : t('Your other sessions will be closed.', 'Öbür cihazlardaki oturumların kapanır.')}
          </p>
          {way === 'up' && !to && <p style={{ marginTop: 22 }}><Link className="link" href="/dashboard?ornek" prefetch={false}>{t('Look at an example first', 'Önce bir örneğe bak')}</Link></p>}
          {lang === 'en' && way === 'up' && <p className="note" style={{ marginTop: 8 }}>The desk speaks Turkish for now.</p>}
        </div>
        <Start lang={lang} way={way} token={token} invite={to ? { code, name: to.name } : undefined} />
      </div>
    </Paper>
  );
}
