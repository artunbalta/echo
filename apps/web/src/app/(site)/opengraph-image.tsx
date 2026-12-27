import { card, Lives, size } from '@/server/card';

export { size };
export const contentType = 'image/png';
export const alt = 'Forenod. Your life is now simulated. You just talk.';
export const dynamic = 'force-dynamic';
export default async () =>
  card({
    title: ['Your life is', 'now simulated.'],
    ask: 'You just talk.',
    art: <Lives />,
    big: 92,
    wide: 620,
  });
