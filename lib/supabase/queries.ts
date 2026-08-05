import { createClient } from '@/lib/supabase/server';
import type { Game, ScoreRow } from '@/lib/data';

interface GameRow {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Game['cat'];
  cover: string;
  color: Game['color'];
  best: number;
  plays: string;
}

interface GameStatsRow {
  game_id: string;
  best: number;
  plays: number;
}

function toGame(row: GameRow, stats: GameStatsRow | undefined): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    cat: row.cat,
    cover: row.cover,
    color: row.color,
    best: stats ? stats.best : row.best,
    plays: stats ? String(stats.plays) : row.plays,
  };
}

export async function getGames(): Promise<Game[]> {
  const supabase = await createClient();
  const [{ data: games }, { data: stats }] = await Promise.all([
    supabase.from('games').select('*'),
    supabase.from('game_stats').select('*'),
  ]);

  const statsByGameId = new Map(
    ((stats as GameStatsRow[] | null) ?? []).map((s) => [s.game_id, s]),
  );

  return ((games as GameRow[] | null) ?? []).map((row) =>
    toGame(row, statsByGameId.get(row.id)),
  );
}

export async function getGame(id: string): Promise<Game | null> {
  const supabase = await createClient();
  const [{ data: game }, { data: stats }] = await Promise.all([
    supabase.from('games').select('*').eq('id', id).maybeSingle(),
    supabase.from('game_stats').select('*').eq('game_id', id).maybeSingle(),
  ]);

  if (!game) return null;

  return toGame(game as GameRow, (stats as GameStatsRow | null) ?? undefined);
}

interface ScoreDbRow {
  game_id: string;
  name: string;
  score: number;
  created_at: string;
}

function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

function toScoreRows(rows: ScoreDbRow[]): ScoreRow[] {
  return rows.map((row, i) => ({
    rank: i + 1,
    name: row.name,
    score: row.score,
    date: formatDate(row.created_at),
  }));
}

export async function getTopScores(
  gameId: string,
  limit = 12,
): Promise<ScoreRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('scores')
    .select('*')
    .eq('game_id', gameId)
    .order('score', { ascending: false })
    .limit(limit);

  return toScoreRows((data as ScoreDbRow[] | null) ?? []);
}

export async function getTopScoresForGames(
  gameIds: string[],
  limit = 12,
): Promise<Record<string, ScoreRow[]>> {
  const results = await Promise.all(
    gameIds.map(
      async (gameId) => [gameId, await getTopScores(gameId, limit)] as const,
    ),
  );

  return Object.fromEntries(results);
}
