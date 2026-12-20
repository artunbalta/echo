import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { load, site } from '@/server/api';
import { me, Paper } from '@/components/Site';
import Settings from '@/components/app/Settings';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Settings', 'Ayarlar') };
}
export default async function Page() {
  const [{ lang, t }, who, env] = [await here(), await me(), await site()];
  if (!who.user) redirect('/signin?next=/app/settings');
  const [over, con, prof, keys, wire, walks] = await Promise.all([
    load('/overview'),
    load('/connections'),
    load('/profile'),
    load('/auth/passkeys'),
    load('/record/wire'),
    load('/walks'),
  ]);
  return (
    <Paper app on="/app/settings">
      <div className={p.main} style={{ width: '100%' }}>
        <h1 style={{ marginBottom: 'clamp(30px, 4vw, 64px)' }}>{t('Settings', 'Ayarlar')}</h1>
        <Settings
          lang={lang}
          now={over.data.now}
          user={who.user as any}
          settings={who.settings}
          fresh={!!who.fresh}
          baseline={!!env.anthropic}
          blankMail={env.local && !env.resend}
          devices={over.data.devices}
          connections={con.data}
          passkeys={keys.data}
          profile={prof.data}
          wire={wire.ok ? wire.data : []}
          walks={walks.ok ? walks.data : []}
        />
      </div>
    </Paper>
  );
}
