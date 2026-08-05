// ===== lib/games/scores.ts — persistencia de puntuación en Supabase =====

import { createClient } from '@/lib/supabase/client';

export interface ScoreEntry {
  game: string;
  score: number;
  name: string;
}

export async function saveScore(entry: ScoreEntry): Promise<boolean> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from('scores').insert({
      game_id: entry.game,
      name: entry.name,
      score: entry.score,
    });
    return !error;
  } catch {
    return false;
  }
}
