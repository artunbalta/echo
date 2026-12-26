import type { Metadata } from 'next';
import { here } from '@/server/lang';
import { Arrow, Paper } from '@/components/Site';
import { backOf } from '@/components/games/back';
import Evidence from '@/components/games/Evidence';
import Thumb from '@/components/games/Thumb';
import { FAMILIES, GAMES, IDS } from '@/components/games/list';
import { playable } from '@/lib/human';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import s from '@/components/games/Games.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('Games', 'Oyunlar'),
    description: t(
      'Thirteen games made from the tasks research uses to see how people decide. Ten of them teach your echo.',
      'Araştırmanın insanların nasıl karar verdiğini görmek için kullandığı görevlerden yapılmış on üç oyun. On tanesi yankına öğretir.',
    ),
  };
}

/** Empty cells that close a family's last row, one set for each width the grid has (4, 3 or 2 across). */
function fill(n: number, family: string) {
  return ([4, 3, 2] as const)
    .map((across) => [across, (across - (n % across)) % across] as const)
    .filter(([, span]) => span > 0)
    .map(([across, span]) => (
      <i
        key={`${family}-gap-${across}`}
        aria-hidden
        className={`${s.gap} ${s[`gap${across}`]}`}
        style={{ gridColumn: `span ${span}` }}
      />
    ));
}

export default async function Page({ searchParams }: { searchParams: Promise<{ back?: string }> }) {
  const [{ lang, t }, q] = [await here(), await searchParams];
  const back = backOf(q.back),
    tr = lang === 'tr' ? 1 : 0;
  return (
    <Paper on="/games">
      <div className={s.all}>
        <div className={s.top}>
          <div>
            <h1>{t('Games from research.', 'Araştırmadan oyunlar.')}</h1>
            <p>
              {t(
                'Each is a task researchers use to see how people decide, made into a game. Ten of them teach your echo, which learns you best in the village.',
                'Her biri araştırmacıların insanların nasıl karar verdiğini görmek için kullandığı bir görev, oyun olarak. On tanesi yankına öğretir; yankın seni en iyi köyde öğrenir.',
              )}
            </p>
          </div>
          <a className="btn" href={back ?? OPEN_VILLAGE_PATH}>
            {back ? t('Back to the world', 'Dünyaya dön') : t('Walk into the village', 'Köye gir')} <Arrow />
          </a>
        </div>
        {playable() && (
          <a className={s.together} href="/human" data-human-link>
            <b>{t('Who’s human?', 'Kim insan?')}</b>
            <span>
              {t(
                'With friends, in the village. Everyone looks alike: find yours before they find you.',
                'Arkadaşlarla, köyde. Herkes birbirine benziyor: onlar seni bulmadan sen onları bul.',
              )}
            </span>
            <Arrow />
          </a>
        )}
        <div className={s.grid}>
          {FAMILIES.map((f) => [
            <div key={f.id} className={s.family} data-family={f.id}>
              <h2>{f.name[tr]}</h2>
              <p>{f.line[tr]}</p>
            </div>,
            ...IDS.filter((id) => GAMES[id].family === f.id).map((id) => {
              const g = GAMES[id];
              return (
                <a
                  key={id}
                  className={s.card}
                  data-card={id}
                  href={`/games/${id}${back ? `?back=${encodeURIComponent(back)}` : ''}`}
                >
                  <Thumb id={id} lang={lang} />
                  <b>{g.name[tr]}</b>
                  <span>{g.line[tr]}</span>
                  <small>{g.from[tr]}</small>
                </a>
              );
            }),
            ...fill(IDS.filter((id) => GAMES[id].family === f.id).length, f.id),
          ])}
        </div>
      </div>
      <Evidence lang={lang} />
    </Paper>
  );
}
