// ===== lib/games/scores.ts — persistencia de puntuación en localStorage =====

const STORAGE_KEY = 'av_scores';

export interface StoredScoreEntry {
  game: string;
  score: number;
  name: string;
  at: number;
}

export function saveScore(entry: StoredScoreEntry): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const scores: StoredScoreEntry[] = stored ? JSON.parse(stored) : [];
    scores.push(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // localStorage no disponible — la puntuación no se persiste
  }
}
