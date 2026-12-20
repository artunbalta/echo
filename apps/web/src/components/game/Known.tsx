import { sayIn, type Lang } from '@/lib/say';
import type { Portrait } from './types';
import s from './Known.module.css';

/** What comes first mostly, then what turns it around: one thing that changed their mind, or a situation in which something else goes first. */
export function Whens({ is, lang }: { is: Portrait; lang: Lang }) {
  const t = sayIn(lang);
  const usual = is.rules.filter((r) => r.id === 'mostly'),
    others = is.rules.filter((r) => r.id !== 'mostly');
  const rule = (r: Portrait['rules'][number]) => (
    <div key={r.id}>
      <dt>{r.when}</dt>
      <dd>
        <b>
          {t('first ', 'önce ')}
          {r.first[0]}
        </b>
        {r.first.slice(1).map((x) => (
          <span key={x}>
            {t('then ', 'sonra ')}
            {x}
          </span>
        ))}
      </dd>
    </div>
  );
  return (
    <div>
      <dl className={s.whens}>
        {usual.map(rule)}
        {is.bends.slice(0, 2).map((x) => (
          <div key={x.id}>
            <dt>{x.when}</dt>
            <dd>
              <b>{x.now}</b>
              <span>{t(`instead of ${x.was}`, `${x.was} yerine`)}</span>
              <span>{x.title}</span>
            </dd>
          </div>
        ))}
        {others.map(rule)}
      </dl>
      {is.bends.length + others.length === 0 && (
        <p className={s.yet}>
          {t(
            'As you play I learn which situations change this.',
            'Hangi durumda değiştiğini oynadıkça öğrenirim.',
          )}
        </p>
      )}
    </div>
  );
}
/** Every direction somebody is known in so far, with the choices that say so. It has no end, so it has no full marks either. */
export function Directions({ known, lang }: { known: Portrait['known']; lang: Lang }) {
  return (
    <ol className={s.known} lang={lang}>
      {known.map((k) => (
        <li key={k.key}>
          <b>{k.name}</b>
          <p>
            {k.from.map((f) => (
              <span key={f.title + f.chose}>
                {f.title}: <em>{f.chose}</em>
              </span>
            ))}
          </p>
        </li>
      ))}
    </ol>
  );
}
/** “I know you in 12 directions so far. There is no last one.” */
export const waysText = (n: number, lang: Lang): string => {
  const k = Math.round(n);
  return sayIn(lang)(
    k < 1
      ? 'I hardly know you yet.'
      : `I know you in ${k} ${k === 1 ? 'direction' : 'directions'} so far. There is no last one.`,
    k < 1 ? 'Seni daha tanımıyorum.' : `Seni şimdilik ${k} yönden tanıyorum. Sonu yok.`,
  );
};
