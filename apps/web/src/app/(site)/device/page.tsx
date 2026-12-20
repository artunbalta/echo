import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { me, Paper } from '@/components/Site';
import Device from '@/components/door/Device';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Connect a computer', 'Bilgisayar bağla'), robots: { index: false } };
}
export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const [{ lang, t }, q, who] = [await here(), await searchParams, await me()];
  const code = q.code && /^[A-Za-z]{4}-?[A-Za-z]{4}$/.test(q.code) ? q.code : undefined;
  if (!who.user) redirect(`/signin?next=${encodeURIComponent(`/device${code ? `?code=${code}` : ''}`)}`);
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>
            {code
              ? t('Is this the same code?', 'Kod aynı mı?')
              : t('Connect this computer.', 'Bu bilgisayarı bağla.')}
          </h1>
          <p className={p.lead}>
            {code
              ? t(
                  'Say yes only if your own terminal shows it, right now.',
                  'Yalnızca şu an kendi terminalinde görünüyorsa evet de.',
                )
              : t('Type the code your terminal is showing.', 'Terminalinde görünen kodu yaz.')}
          </p>
        </div>
        <Device lang={lang} code={code} who={who.user.email!} />
      </div>
    </Paper>
  );
}
