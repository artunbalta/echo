import { card, Ferry, size } from '@/server/card';

export { size };
export const contentType = 'image/png';
export const alt = 'The Last Ferry. A game that guesses your choices first.';
export const dynamic = 'force-dynamic';
export default () =>
  card({
    title: 'The Last Ferry',
    ask: 'It guesses before you choose.',
    art: <Ferry />,
    big: 118,
    wide: 600,
  });
