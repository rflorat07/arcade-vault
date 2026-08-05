// ===== lib/games/types.ts — interfaz genérica de motor de juego =====

export interface GameSnapshot {
  score: number;
  lives: number;
  level: number;
  status: 'playing' | 'gameover';
  paused: boolean;
}

export interface GameEngineHandle {
  togglePause(): void;
  forceGameOver(): void;
  restart(): void;
  destroy(): void;
}

export type GameEngineFactory = (
  canvas: HTMLCanvasElement,
  onChange: (snapshot: GameSnapshot) => void,
) => GameEngineHandle;
