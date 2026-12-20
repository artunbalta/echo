import type { Metadata } from 'next';
import Link from 'next/link';
import { ctx, teams } from '@forenod/api';
import { here } from '@/server/lang';
import { me, Paper, Arrow } from '@/components/Site';
import { Join } from '@/components/money/Team';
import p from '@/components/Paper.module.css';

export const metadata: Metadata = { title: 'Join a team', robots: { index: false }, referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const [{ lang, t }, q, who, c] = [await here(), await searchParams, await me(), await ctx()];
  const token = /^finv_[\w-]{10,200}$/.test(q.t ?? '') ? q.t! : '';
  const i = token ? await teams.peekInvite(c, token) : null;
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{i ? i.name : t('This invitation is gone.', 'Bu davet artık yok.')}</h1>
          <p className={p.lead}>
            {i
              ? t(
                  'They set which actions may be handed over. Your record, and every decision in it, stays yours.',
                  'Hangi eylemlerin devredilebileceğini onlar belirler. Kaydın ve içindeki her karar sende kalır.',
                )
              : t(
                  'It has been used, or is more than two weeks old. Ask for a new one.',
                  'Kullanılmış ya da iki haftadan eski. Yenisini iste.',
                )}
          </p>
        </div>
        {!i && (
          <div>
            <Link className="btn plain" href={who.user ? '/app' : '/'}>
              {who.user ? t('My dashboard', 'Panelim') : t('What is Forenod?', 'Forenod nedir?')} <Arrow />
            </Link>
          </div>
        )}
        {i &&
          (who.user ? (
            <Join lang={lang} token={token} team={i.name} />
          ) : (
            <div>
              <Link className="btn" href={`/signin?next=${encodeURIComponent(`/team/join?t=${token}`)}`}>
                {t('Sign in to join', 'Katılmak için giriş yap')} <Arrow />
              </Link>
            </div>
          ))}
      </div>
    </Paper>
  );
}
