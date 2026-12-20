import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { here } from '@/server/lang';
import { load, site } from '@/server/api';
import Duel, { type DuelOf } from '@/components/game/Duel';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('Who knows them better?', 'Onu kim daha iyi tanıyor?'),
    description: t(
      'Six choices a friend made on the last ferry. Forenod sealed its guesses first. Can you beat it?',
      'Bir arkadaşının son vapurda yaptığı altı seçim. Forenod tahminlerini önceden mühürledi. Ondan iyi misin?',
    ),
    robots: { index: false },
  };
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ here?: string }>;
}) {
  const [{ lang }, { id }, env, q] = [await here(), await params, await site(), await searchParams];
  const r = await load<DuelOf>(`/duels/${encodeURIComponent(id)}`);
  if (!r.ok) notFound();
  return <Duel lang={lang} duel={r.data} url={`${env.app}/duel/${r.data.id}`} here={q.here === '1'} />;
}
