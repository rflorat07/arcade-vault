import { Library } from '@/components/Library';
import { getGames } from '@/lib/supabase/queries';

export default async function Biblioteca() {
  const games = await getGames();
  return <Library games={games} />;
}
