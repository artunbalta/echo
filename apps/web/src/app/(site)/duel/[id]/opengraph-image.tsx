import { load } from '@/server/api';
import { card, Envelopes, size } from '@/server/card';

export { size };
export const contentType = 'image/png';
export const alt = 'Six choices, six sealed guesses';
export const dynamic = 'force-dynamic';
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const r = await load<{ lang?: string }>(`/duels/${encodeURIComponent((await params).id)}`);
  const tr = r.data?.lang === 'tr';
  return card({
    title: tr ? 'Beni kim daha iyi tanıyor?' : 'Who knows me better?',
    ask: tr ? 'Sen mi, mühürlü tahmin mi?' : 'You, or a sealed guess?',
    art: <Envelopes n={6} full={6} w={130} />,
    big: 104,
    wide: 660,
  });
}
