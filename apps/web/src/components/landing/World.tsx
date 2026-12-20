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
              'Your echo takes the body and goes on the way you would: your pace, your detours, your stops. Any key takes it back.',
              'Yankın bedeni alır, senin gideceğin gibi devam eder: senin hızın, senin dolanman, senin durman. Herhangi bir tuş geri alır.',
            )}
          </p>
        </div>
        <div>
          <h3>{t('Leave. It stays.', 'Sen git. O kalsın.')}</h3>
          <p>
            {t(
              'In a room with friends it can keep your place, if you say yes once. The room gets a copy for as long as that lasts. The door tells everybody that some inside may be echoes, and nobody which.',
              'Arkadaşlarınla bir odadaysan, bir kez evet dersen yerini tutar. Oda bunun için bir kopya alır, iş bitince siler. Kapıda içeridekilerden bazılarının yankı olabileceği söylenir, hangisi olduğu söylenmez.',
            )}
          </p>
        </div>
        <div>
          <h3>{t('“Not me.”', '“Ben değilim.”')}</h3>
          <p>
            {t(
              'You come back to a short list of what it did. Press “not me” beside a line and it moves away from that. Nothing it does on its own teaches it who you are.',
              'Dönünce ne yaptığını kısa bir listede görürsün. Bir satırın yanındaki “ben değilim”e bas, oradan uzaklaşır. Kendi yaptıkları ona senin kim olduğunu öğretmez.',
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
