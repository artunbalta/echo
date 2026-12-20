import type { Look } from '@forenod/taxonomy';
import { sayIn, type Lang } from '@/lib/say';

const num = (n: number, l: Lang): string => n.toLocaleString(l === 'tr' ? 'tr-TR' : 'en-GB');
/** The same count in every place it is told: the page, the picture, the sentence to pass on. */
export function words(k: Look, lang: Lang) {
  const t = sayIn(lang);
  const n = (x: number): string => num(x, lang);
  const one = t(`${n(k.calls)} thing${k.calls === 1 ? '' : 's'}.`, `${n(k.calls)} iş.`);
  const two = k.asked
    ? t(k.asked === 1 ? 'It asked once.' : `It asked ${n(k.asked)} times.`, `${n(k.asked)} tanesini sordu.`)
    : t('It never asked.', 'Hiçbirini sormadı.');
  const days = t(`In ${n(k.days)} day${k.days === 1 ? '' : 's'}`, `${n(k.days)} günde`);
  const no = !k.asked
    ? ''
    : k.no
      ? t(`You said no ${n(k.no)} time${k.no === 1 ? '' : 's'}.`, `${n(k.no)} kez hayır dedin.`)
      : t('You never said no.', 'Hiç hayır demedin.');
  return {
    one,
    two,
    n,
    under: `${days}. ${no}`.trim(),
    auto: k.auto
      ? t(
          'Most of it ran in auto mode, where an agent rarely asks.',
          'Çoğu otomatik modda çalıştı; ajan orada pek sormaz.',
        )
      : '',
    small: t(`${days}, counted by forenod lookback`, `${days}, forenod lookback saydı`),
    tell: k.asked
      ? t(
          `${days} my agent did ${n(k.calls)} things. It asked me ${k.asked === 1 ? 'once' : `${n(k.asked)} times`}.`,
          `Ajanım ${days} ${n(k.calls)} iş yaptı. Bana ${n(k.asked)} tanesini sordu.`,
        )
      : t(
          `${days} my agent did ${n(k.calls)} things. It never asked me once.`,
          `Ajanım ${days} ${n(k.calls)} iş yaptı. Bana bir kez bile sormadı.`,
        ),
    label: t(
      `A sheet of ${n(k.calls)} squares, one for each thing the agent did, in order. ${n(k.asked)} are white: the times it asked.`,
      `${n(k.calls)} kare, sırasıyla ajanın yaptığı her iş için bir tane. ${n(k.asked)} tanesi beyaz: sorduğu anlar.`,
    ),
  };
}
/** Made up, and said to be so wherever it is shown. */
export const EXAMPLE: Look = {
  calls: 2907,
  asked: 13,
  no: 1,
  days: 21,
  sessions: 34,
  never: 388,
  auto: true,
  kinds: [],
  at: [61, 204, 233, 702, 911, 1184, 1190, 1533, 1876, 2101, 2397, 2410, 2788],
};
