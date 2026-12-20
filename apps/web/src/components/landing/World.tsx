import Link from 'next/link';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { sayIn, type Lang } from '@/lib/say';
import { Arrow } from '@/components/Site';
import b from './Sections.module.css';
import s from './World.module.css';

/** The world itself, and what happens in it when somebody stops walking. */
export default function World({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  return (
    <section className={s.world} id="world" aria-labelledby="world-title">
      <div className={s.scene}>
        <video
          src="/film/village.mp4"
          poster="/film/village.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
        />
        <div className={s.over}>
          <h2 id="world-title">{t('Walk in. Then let go.', 'Gir. Sonra bırak.')}</h2>
          <Link href={OPEN_VILLAGE_PATH} prefetch={false}>
            {t('Enter the world', 'Dünyaya gir')} <Arrow />
          </Link>
        </div>
      </div>
      <div className={`${b.band} ${s.three}`}>
        <div>
          <h3>
            <kbd>O</kbd> {t('It plays.', 'O oynar.')}
          </h3>
          <p>
            {t(
              'It walks the way you would. Any key takes it back.',
              'Senin yürüyeceğin gibi yürür. Herhangi bir tuş geri alır.',
            )}
          </p>
        </div>
        <div>
          <h3>{t('Leave. It stays.', 'Sen git. O kalsın.')}</h3>
          <p>
            {t(
              'In a room with friends, it keeps your place if you say yes.',
              'Arkadaşlarınla bir odada, evet dersen yerini tutar.',
            )}
          </p>
        </div>
        <div>
          <h3>{t('“Not me.”', '“Ben değilim.”')}</h3>
          <p>
            {t(
              'Press it beside anything it did, and it moves away from that.',
              'Yaptığı bir şeyin yanında bas, oradan uzaklaşır.',
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
