import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { load, site } from '@/server/api';
import { me, Paper } from '@/components/Site';
import SignIn from '@/components/door/SignIn';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Sign in', 'Giriş') };
}
const inside = (n?: string) => (n && /^\/(?![/\\])/.test(n) ? n : undefined);
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    error?: string;
    why?: string;
    /** from a letter: it's your turn */ code?: string;
  }>;
}) {
  const [{ lang, t }, env, q, who] = [await here(), await site(), await searchParams, await me()];
  const next = inside(q.next);
  if (who.user && !q.why && !q.error) redirect(next ?? '/app');
  const code = q.code && /^[A-Za-z -]{8,12}$/.test(q.code) ? q.code : undefined;
  const good = !!code && !!(await load(`/codes/${encodeURIComponent(code)}`)).data?.ok;
  const gate = env.inviteOnly && !who.user;
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>
            {good
              ? t('Come in.', 'İçeri gel.')
              : q.why === 'save'
                ? t('Save my record.', 'Kaydımı sakla.')
                : q.why === 'again'
                  ? t('Is it still you?', 'Hâlâ sen misin?')
                  : t('Sign in.', 'Giriş yap.')}
          </h1>
          <p className={p.lead}>
            {good
              ? t(
                  'It’s your turn. Where shall we send the link?',
                  'Sıra sende. Bağlantıyı nereye gönderelim?',
                )
              : q.why === 'save'
                ? t('What you just played becomes the start of it.', 'Az önce oynadığın, kaydın başı olur.')
                : q.why === 'again'
                  ? t(
                      'Handing something to an agent takes a fresh sign-in.',
                      'Bir ajana izin vermek için yeni bir giriş gerekir.',
                    )
                  : t(
                      'No password. A link, or a key you already have.',
                      'Parola yok. Bir bağlantı ya da zaten sende olan bir anahtar.',
                    )}
          </p>
        </div>
        <SignIn
          lang={lang}
          next={next}
          github={!!env.github}
          error={q.error ?? (q.code && !good ? 'code_used' : undefined)}
          gate={gate}
          code={good ? code : undefined}
          email={q.why === 'again' ? (who.user?.email ?? undefined) : undefined}
        />
      </div>
    </Paper>
  );
}
