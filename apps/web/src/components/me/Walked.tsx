'use client';

/**
 * What the village has learned of somebody, on the page about them. It is read out of this browser's own record, since it is
 * nowhere else: the page that comes from the server does not know of it, not even that there is any.
 *
 * As the whole page where nothing else is known of them, and as one part of it (`part`) where their choices are.
 */
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { read, sayMyself } from '@/components/live/reading';
import { walked, type Walked as Known } from '@/lib/brain/kept';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { sayIn, type Lang } from '@/lib/say';
import { LEAST_TICKS } from '@/lib/which/link';
import p from '@/components/Paper.module.css';
import s from './Me.module.css';

export default function Walked({ lang, arrow, part }: { lang: Lang; arrow: ReactNode; part?: boolean }) {
  const t = sayIn(lang);
  /** undefined until this browser has been looked at */
  const [is, setIs] = useState<Known | null>();
  useEffect(() => {
    const look = () => void walked().then(setIs, () => setIs(null));
    look();
    // the village may be open beside this, and go on learning
    addEventListener('focus', look);
    return () => removeEventListener('focus', look);
  }, []);
  const said = sayMyself(read(is?.kept ?? null), lang);
  const minutes = Math.floor((is?.kept.ticks ?? 0) / 600);
  const from = is && (
    <p className={p.note}>
      {minutes
        ? t(
            `From ${minutes === 1 ? 'one minute' : `${minutes} minutes`} in the village${is.days > 1 ? `, on ${is.days} days` : ''}. The record of it is in this browser and nowhere else.`,
            `Köyde${is.days > 1 ? ` ${is.days} günde` : ''} geçen ${minutes} dakikadan. Kaydı yalnız bu tarayıcıda.`,
          )
        : t(
            'From less than a minute in the village. The record of it is in this browser and nowhere else.',
            'Köyde geçen bir dakikadan azından. Kaydı yalnız bu tarayıcıda.',
          )}
    </p>
  );
  const doors = (
    <p className={p.actions}>
      <Link className="btn" href={OPEN_VILLAGE_PATH} prefetch={false}>
        {is ? t('Back to the world', 'Dünyaya dön') : t('Enter the world', 'Dünyaya gir')} {arrow}
      </Link>
      {is && (
        <Link className="link" href="/walk" prefetch={false}>
          {t('The walk I learned from', 'Öğrendiğim yürüyüş')}
        </Link>
      )}
      {is && is.kept.ticks >= LEAST_TICKS && (
        <Link className="link" href="/which" prefetch={false}>
          {t('Can a friend tell your echo?', 'Arkadaşın yankını ayırabilir mi?')}
        </Link>
      )}
    </p>
  );
  const hold = is === undefined ? { visibility: 'hidden' as const } : undefined;
  if (part)
    return (
      <section
        className={`${p.part} ${s.pair}`}
        id="village"
        style={hold}
        data-walked={is ? minutes : undefined}
      >
        <div>
          <h2>{t('In the village.', 'Köyde.')}</h2>
          <p className={p.lead}>
            {is
              ? t(
                  'How you walk, look and stop. Nobody asked you anything.',
                  'Nasıl yürüdüğün, baktığın, durduğun. Kimse bir şey sormadı.',
                )
              : t(
                  'Walk about there, the way you really would. I learn how you move, and it shows here.',
                  'Orada biraz dolaş, gerçekte nasılsan öyle. Nasıl hareket ettiğini öğrenirim, burada görünür.',
                )}
          </p>
        </div>
        <div className={s.village}>
          {is && <p className={p.says}>{said.head}</p>}
          {is && <p>{said.long}</p>}
          {from}
          {doors}
        </div>
      </section>
    );
  return (
    <div className={`${p.main} ${s.none}`} style={hold} data-walked={is ? minutes : undefined}>
      <h1>{said.head}</h1>
      <p className={p.lead}>{said.long}</p>
      {from}
      {doors}
      <p className={p.note}>
        <Link href="/connect#past">
          {t('Or let me read your past reviews', 'Ya da geçmiş incelemelerini okuyayım')}
        </Link>
      </p>
    </div>
  );
}
