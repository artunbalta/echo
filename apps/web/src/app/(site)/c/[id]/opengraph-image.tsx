import { load } from '@/server/api';
import { card, Envelopes, Faces, size } from '@/server/card';

export { size };
export const contentType = 'image/png';
export const alt = 'How many choices Forenod called';
export const dynamic = 'force-dynamic';
/** In the language of whoever shared it. A number, and nothing about them. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const r = await load<{ called: number; of: number; lang: string }>(
    `/shares/${encodeURIComponent((await params).id)}`,
  );
  if (!r.ok) return card({ title: 'It nods before you do.', art: <Faces /> });
  const { called: k, of: n, lang } = r.data;
  const tr = lang === 'tr';
  return card({
    title: tr ? `Forenod ${n} seçimimin ${k} tanesini bildi.` : `Forenod called ${k} of ${n} of my choices.`,
    ask: tr ? 'Seninkileri bilebilir mi?' : 'Can it call yours?',
    art: <Envelopes n={Math.min(16, n)} full={Math.min(16, k)} w={n <= 6 ? 130 : n <= 9 ? 104 : 88} />,
    big: 92,
    wide: 590,
  });
}
