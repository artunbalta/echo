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
/** A friend's reply, a return ticket and the letters of the first Last Ferry open where they were written. */
const WRITTEN_THERE = '/^#(reply|ticket|letters|compare|invite)/.test(location.hash)';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<(typeof ASKED)[number] | 'r', string>>>;
}) {
  const q = await searchParams;
  const kind: Kind = ASKED.find((k) => q[k] !== undefined) ?? 'onboarding';
  // Play is the world or a game (2026-12-20, and on the live site again, C136): the sixteen questions are not
  // asked any more, nor five more of them. An agent's own questions, the day's three and a result already had stay.
  if (kind === 'more') redirect('/games');
  const past =
    q.r && (await cookies()).has('forenod')
      ? await load<Result>(`/game/result?session=${encodeURIComponent(q.r)}`)
      : null;
  if (kind === 'onboarding' && !past?.ok) return <Away />;
  const [{ lang }, who, env] = [await here(), await me(), await site()];
  // what is about their own week or their own agent needs to know whose it is
  if (kind !== 'onboarding' && !who.user) redirect(`/signin?next=${encodeURIComponent(`/play?${kind}=1`)}`);
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `if(${WRITTEN_THERE})location.replace('/echo/first'+location.hash)`,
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

/**
 * Where the ferry's first sixteen were. The address is still in old links and in what an agent says once, so it is
 * kept and goes on: to the games, or, for a link from the first Last Ferry, to where that was written. The fragment
 * never reaches a server, so this is said in the page.
 */
async function Away() {
  const { t } = await here();
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `location.replace(${WRITTEN_THERE}?'/echo/first'+location.hash:'/games')`,
        }}
      />
      <p data-play-away style={{ padding: '48px 6vw', fontSize: 20 }}>
        <a className="link" href="/games">
          {t('The games', 'Oyunlar')}
        </a>
      </p>
    </>
  );
}
