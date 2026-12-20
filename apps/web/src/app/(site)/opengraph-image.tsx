import { card, Faces, size } from '@/server/card';

export { size };
export const contentType = 'image/png';
export const alt = 'Forenod. It nods before you do.';
export const dynamic = 'force-dynamic';
export default () =>
  card({
    title: 'It nods before you do.',
    ask: 'Your agents ask too much.',
    art: <Faces />,
    big: 112,
    wide: 640,
  });
