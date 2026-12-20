import { card, size, Village } from '@/server/card';

export { size };
export const contentType = 'image/png';
export const alt = 'Forenod. It learns you. Then it acts like you.';
export const dynamic = 'force-dynamic';
export default async () =>
  card({
    title: ['It learns you.', 'Then it acts', 'like you.'],
    ask: 'Walk into a living village.',
    art: await Village(),
    big: 96,
    wide: 600,
  });
