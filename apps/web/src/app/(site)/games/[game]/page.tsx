import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { Paper } from '@/components/Site';
import Play from '@/components/games/Play';
import { backOf } from '@/components/games/back';
import { GAMES, MOVED, OLD, isGame } from '@/components/games/list';

type Params = { params: Promise<{ game: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [{ lang }, { game }] = [await here(), await params];
  if (!isGame(game)) return {};
  const g = GAMES[game],
    tr = lang === 'tr' ? 1 : 0;
  return { title: g.name[tr], description: g.line[tr] };
}

export default async function Page({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ back?: string; seed?: string }> }) {
  const [{ lang }, { game }, q] = [await here(), await params, await searchParams];
  // a game of C134 or C135 that lives on in another goes there; one that does not, to all of them
  if (!isGame(game)) {
    const to = MOVED[game] ? `/games/${MOVED[game]}` : OLD.includes(game) ? '/games' : null;
    if (!to) notFound();
    redirect(q.back ? `${to}?back=${encodeURIComponent(q.back)}` : to);
  }
  // a seed of one's own plays the same game again: for whoever checks the rules
  const seed = q.seed && /^\d{1,9}$/.test(q.seed) ? Number(q.seed) : undefined;
  return (
    <Paper on="/games">
      <Play id={game} lang={lang} back={backOf(q.back)} seed={seed} />
    </Paper>
  );
}
