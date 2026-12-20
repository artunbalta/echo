'use client';

/**
 * Your echo, at the top of /app: how well it knows you, drawn the way the landing draws it (how wrong it was, where
 * the point is), and the one thing to do about it: keep playing. All of it is read out of this browser, where it is,
 * and nothing of it is sent.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Loss, { dots, type LossCurve } from '@/components/live/Loss';
import Shadow from '@/components/live/Shadow';
import { read, sayMyself } from '@/components/live/reading';
import type { Cast } from '@/lib/brain/cast';
import { walked, type Walked } from '@/lib/brain/kept';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { sayIn, type Lang } from '@/lib/say';
import v from '@/components/live/live.module.css';
import s from './Yours.module.css';

const NONE: LossCurve = { me: new Float32Array(0), general: new Float32Array(0), n: new Uint16Array(0) };

export default function Yours({ lang, arrow }: { lang: Lang; arrow: React.ReactNode }) {
  const t = sayIn(lang);
  /** undefined until this browser has been read */
  const [is, setIs] = useState<Walked | null>();
  const [cast, setCast] = useState<Cast | null>(null);
  useEffect(() => {
    const look = () => void walked().then(setIs, () => setIs(null));
    look();
    // the world may be open beside this, and go on learning
    addEventListener('focus', look);
    return () => removeEventListener('focus', look);
  }, []);
  const kept = is === undefined ? undefined : is ? 'kept' : 'fresh';
  useEffect(() => {
    if (!kept) return;
    let w: Worker | null = null;
    try {
      w = new Worker(new URL('./yours.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Cast | null>) => (setCast(e.data), w?.terminate());
      w.onerror = () => w?.terminate();
      w.postMessage(kept);
    } catch {
      // without it, the point is not drawn; the rest is
    }
    return () => w?.terminate();
  }, [kept, is]);
  const said = sayMyself(read(is?.kept ?? null), lang);
  const curve = is?.kept.curve ?? NONE;
  return (
    <div className={`${v.live} ${s.yours}`} data-yours={is === undefined ? 'reading' : is ? 'known' : 'none'}>
      <p className={s.head}>{said.head}</p>
      <div className={s.two}>
        <div className={s.loss}>
          <h3>{t('How wrong it was', 'Ne kadar yanıldığı')}</h3>
          <Loss
            curve={curve}
            lang={lang}
            tall={dots(curve) > 1 ? 0.45 : 0.2}
            names={{ me: t('your point', 'senin noktan'), general: t('anybody', 'herhangi biri') }}
            frame={
              dots(curve) > 0
                ? t('The next dots come as you play.', 'Sonraki noktalar sen oynadıkça gelir.')
                : t('Your first dots come as you play.', 'İlk noktaların sen oynarken gelir.')
            }
          />
        </div>
        <div className={s.point}>
          <h3>{t('Where your point is', 'Noktan nerede')}</h3>
          <Shadow cast={cast} name={t('you', 'sen')} lang={lang} />
        </div>
        <p className={s.go}>
          <Link className="btn" href={OPEN_VILLAGE_PATH} prefetch={false}>
            {is ? t('Keep playing', 'Oynamaya devam et') : t('Play', 'Oyna')} {arrow}
          </Link>
          <Link className="link" href="/games" prefetch={false}>
            {t('Or a game', 'Ya da bir oyun')}
          </Link>
        </p>
      </div>
    </div>
  );
}
