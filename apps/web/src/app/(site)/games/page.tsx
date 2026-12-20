import type { Metadata } from 'next';
import { here } from '@/server/lang';
import { Arrow, Paper } from '@/components/Site';
import { backOf } from '@/components/games/back';
import { Stage } from '@/components/games/draw';
import { GAMES, IDS, type GameId } from '@/components/games/rules';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import s from '@/components/games/Games.module.css';

/** What a game first shows that is something: past a first moment of nothing, as Stop!'s blank before its first shape. */
function first(id: GameId) {
  const g = GAMES[id],
    st = g.start(1),
    ask = g.ask(st);
  return ask && !ask.answers.length ? g.answer(st, -1) : st;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('Games', 'Oyunlar'),
    description: t(
      'Twenty small games beside the village. Each asks what the village asks, and your echo learns from your answers.',
      'Köyün yanında yirmi küçük oyun. Her biri köyün sorduğunu sorar, yankın da cevaplarından öğrenir.',
    ),
  };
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
            <h1>{t('Twenty small games.', 'Yirmi küçük oyun.')}</h1>
            <p>
              {t(
                'Each asks what the village asks, and your echo learns from it. It learns you best in the village.',
                'Her biri köyün sorduğunu sorar, yankın da ondan öğrenir. Seni en iyi köyde öğrenir.',
              )}
            </p>
          </div>
          <a className="btn" href={back ?? OPEN_VILLAGE_PATH}>
            {back ? t('Back to the world', 'Dünyaya dön') : t('Walk into the village', 'Köye gir')} <Arrow />
          </a>
        </div>
        <div className={s.grid}>
          {IDS.map((id) => {
            const g = GAMES[id];
            return (
              <a
                key={id}
                className={s.card}
                href={`/games/${id}${back ? `?back=${encodeURIComponent(back)}` : ''}`}
              >
                <Stage id={id} st={first(id)} label="" />
                <b>{g.name[tr]}</b>
                <span>{g.line[tr]}</span>
              </a>
            );
          })}
        </div>
      </div>
    </Paper>
  );
}
