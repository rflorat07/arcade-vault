import { Home } from '@/components/Home';
import { getGames } from '@/lib/supabase/queries';

export default async function Page() {
  const games = await getGames();
  return <Home games={games} />;
}
