import { HallOfFame } from '@/components/HallOfFame';
import { getGames, getTopScoresForGames } from '@/lib/supabase/queries';

export default async function HallOfFamePage() {
  const games = await getGames();
  const scoresByGame = await getTopScoresForGames(
    games.map((g) => g.id),
    12,
  );
  return <HallOfFame games={games} scoresByGame={scoresByGame} />;
}
