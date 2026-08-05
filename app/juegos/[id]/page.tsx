import { notFound } from 'next/navigation';
import { getGame, getTopScores } from '@/lib/supabase/queries';
import { GameDetail } from '@/components/GameDetail';

export default async function GameDetailPage(props: PageProps<'/juegos/[id]'>) {
  const { id } = await props.params;
  const game = await getGame(id);
  if (!game) notFound();

  const scores = await getTopScores(id, 10);

  return <GameDetail game={game} scores={scores} />;
}
