import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { load, site } from '@/server/api';
import { me } from '@/components/Site';
import Game from '@/components/game/Game';
import type { Kind, Result } from '@/components/game/types';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('The Last Ferry', 'Son Vapur'),
    description: t(
      'A few small decisions on a ferry. I seal a guess before each one, and learn how you decide.',
      'Vapurda birkaç küçük karar. Her birinden önce tahminimi mühürlüyorum ve nasıl karar verdiğini öğreniyorum.',
    ),
  };
}
const ASKED = ['back', 'turn', 'daily', 'more'] as const;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<(typeof ASKED)[number] | 'r', string>>>;
}) {
  const [{ lang }, q, who, env] = [await here(), await searchParams, await me(), await site()];
  const kind: Kind = ASKED.find((k) => q[k] !== undefined) ?? 'onboarding';
  // anybody can play on; what is about their own week or their own agent needs to know whose it is
  if (kind !== 'onboarding' && kind !== 'more' && !who.user)
    redirect(`/signin?next=${encodeURIComponent(`/play?${kind}=1`)}`);
  const past =
    q.r && (await cookies()).has('forenod')
      ? await load<Result>(`/game/result?session=${encodeURIComponent(q.r)}`)
      : null;
  return (
    <>
      {/* a friend's reply, a return ticket and the letters of the first Last Ferry open where they were written */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "if(/^#(reply|ticket|letters|compare|invite)/.test(location.hash))location.replace('/echo/first'+location.hash)",
        }}
      />
      <Game
        key={kind}
        lang={lang}
        kind={kind}
        github={!!env.github}
        who={who.user ? { email: who.user.email!, linked: !!who.linked } : null}
        finished={past?.ok ? past.data : null}
      />
    </>
  );
}
