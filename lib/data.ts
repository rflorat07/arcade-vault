// ===== lib/data.ts — tipos compartidos =====

export type GameCategory = 'ARCADE' | 'PUZZLE' | 'SHOOTER' | 'VERSUS';
export type GameColor = 'cyan' | 'magenta' | 'yellow' | 'green';

export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  best: number;
  plays: string;
}

export const CATS: string[] = [
  'TODOS',
  'ARCADE',
  'PUZZLE',
  'SHOOTER',
  'VERSUS',
];

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string;
}
