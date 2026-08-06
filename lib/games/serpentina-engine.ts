// ===== lib/games/serpentina-engine.ts — motor de Snake escrito desde cero =====
// Sin plantilla game.js de origen. Sprites de fruta portados de
// references/source-assets/snake-assets/sprites.js (SPRITE_ATLAS.fruits).

import type { GameEngineFactory, GameSnapshot } from './types';

const W = 800;
const H = 600;
const CELL = 24;
const COLS = Math.floor(W / CELL);
const ROWS = Math.floor(H / CELL);
const BOARD_X = Math.floor((W - COLS * CELL) / 2);
const BOARD_Y = Math.floor((H - ROWS * CELL) / 2);

type SpriteRect = { x: number; y: number; w: number; h: number };

// Coordenadas portadas de references/source-assets/snake-assets/sprites.js
// (SPRITE_ATLAS.fruits). Hoja fruits.png: 3790x442px, fondo transparente.
const FRUIT_ATLAS: Record<string, SpriteRect> = {
  banana: { x: 34, y: 136, w: 110, h: 160 },
  orange: { x: 186, y: 136, w: 150, h: 160 },
  grape: { x: 378, y: 136, w: 110, h: 160 },
  garlic: { x: 540, y: 136, w: 130, h: 160 },
  eggplant: { x: 712, y: 136, w: 130, h: 160 },
  strawberry: { x: 894, y: 136, w: 110, h: 160 },
  cherry: { x: 1066, y: 136, w: 110, h: 160 },
  carrot: { x: 1228, y: 136, w: 130, h: 160 },
  mushroom: { x: 1400, y: 136, w: 130, h: 160 },
  broccoli: { x: 1582, y: 136, w: 110, h: 160 },
  watermelon: { x: 1734, y: 136, w: 150, h: 160 },
  pepper: { x: 1906, y: 136, w: 150, h: 160 },
  kiwi: { x: 2068, y: 136, w: 170, h: 160 },
  lemon: { x: 2250, y: 136, w: 140, h: 160 },
  peach: { x: 2432, y: 136, w: 130, h: 160 },
  peanut: { x: 2604, y: 136, w: 130, h: 160 },
  apple: { x: 2786, y: 136, w: 110, h: 160 },
  tomato: { x: 2948, y: 136, w: 130, h: 160 },
  berries: { x: 3110, y: 136, w: 150, h: 160 },
  grapes2: { x: 3302, y: 136, w: 110, h: 160 },
  pineapple: { x: 3454, y: 136, w: 150, h: 160 },
  melon: { x: 3637, y: 136, w: 130, h: 160 },
};
const FRUIT_NAMES = Object.keys(FRUIT_ATLAS);

type Cell = { x: number; y: number };
type Fruit = Cell & { name: string };

const INITIAL_TICK_INTERVAL = 0.15; // segundos por movimiento
const MIN_TICK_INTERVAL = 0.045; // piso al que se aproxima asintóticamente
const TICK_DECAY = 0.94; // acerca tickInterval a MIN_TICK_INTERVAL sin techo brusco

const START_LENGTH = 3;
const POINTS_PER_FRUIT = 10;

const dirsEqual = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const isOpposite = (a: Cell, b: Cell) => a.x === -b.x && a.y === -b.y;

export const createSerpentinaEngine: GameEngineFactory = (canvas, onChange) => {
  const ctx = canvas.getContext('2d')!;

  let destroyed = false;
  let paused = false;
  let lastSnapshot: GameSnapshot | null = null;

  const CONTROL_CODES = new Set([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
  ]);

  const KEY_TO_DIR: Record<string, Cell> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
  };

  function onKeyDown(e: KeyboardEvent) {
    if (CONTROL_CODES.has(e.code)) e.preventDefault();
    const next = KEY_TO_DIR[e.code];
    if (next) queuedDir = next;
  }
  window.addEventListener('keydown', onKeyDown);

  // ===== Carga de assets =====

  let fruitsImg: HTMLImageElement | null = null;
  let fruitsLoaded = false;

  function loadFruitsSheet(cb: () => void) {
    const img = new Image();
    img.onload = () => {
      fruitsImg = img;
      fruitsLoaded = true;
      cb();
    };
    img.onerror = () => console.error('Failed to load fruits spritesheet');
    img.src = '/games/serpentina/fruits.png';
  }

  function maybeEmit() {
    const snapshot: GameSnapshot = {
      score,
      lives: 1,
      level: 1,
      status,
      paused,
    };
    if (
      !lastSnapshot ||
      snapshot.score !== lastSnapshot.score ||
      snapshot.status !== lastSnapshot.status ||
      snapshot.paused !== lastSnapshot.paused
    ) {
      lastSnapshot = snapshot;
      onChange(snapshot);
    }
  }

  // ===== Estado de juego =====

  let snake: Cell[];
  let dir: Cell;
  let queuedDir: Cell;
  let fruit: Fruit;
  let score: number;
  let status: 'playing' | 'gameover';
  let tickInterval: number;
  let tickTimer: number;

  function freeCells(): Cell[] {
    const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
    const free: Cell[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    return free;
  }

  function spawnFruit() {
    const free = freeCells();
    const cell = free[Math.floor(Math.random() * free.length)];
    const name = FRUIT_NAMES[Math.floor(Math.random() * FRUIT_NAMES.length)];
    fruit = { x: cell.x, y: cell.y, name };
  }

  function initGame() {
    const startX = Math.floor(COLS / 2);
    const startY = Math.floor(ROWS / 2);
    snake = [];
    for (let i = 0; i < START_LENGTH; i++) {
      snake.push({ x: startX - i, y: startY });
    }
    dir = { x: 1, y: 0 };
    queuedDir = dir;
    score = 0;
    status = 'playing';
    tickInterval = INITIAL_TICK_INTERVAL;
    tickTimer = 0;
    spawnFruit();
  }

  function moveSnake() {
    if (!isOpposite(queuedDir, dir)) {
      dir = queuedDir;
    }

    const head = snake[0];
    const newHead: Cell = { x: head.x + dir.x, y: head.y + dir.y };

    if (
      newHead.x < 0 ||
      newHead.x >= COLS ||
      newHead.y < 0 ||
      newHead.y >= ROWS
    ) {
      status = 'gameover';
      return;
    }

    const growing = dirsEqual(newHead, fruit);
    const body = growing ? snake : snake.slice(0, -1);
    if (body.some((s) => dirsEqual(s, newHead))) {
      status = 'gameover';
      return;
    }

    snake.unshift(newHead);
    if (growing) {
      score += POINTS_PER_FRUIT;
      tickInterval = Math.max(
        MIN_TICK_INTERVAL,
        MIN_TICK_INTERVAL + (tickInterval - MIN_TICK_INTERVAL) * TICK_DECAY,
      );
      spawnFruit();
    } else {
      snake.pop();
    }
  }

  function update(dt: number) {
    if (paused) {
      maybeEmit();
      return;
    }
    if (status === 'gameover') {
      maybeEmit();
      return;
    }

    tickTimer += dt;
    if (tickTimer >= tickInterval) {
      tickTimer -= tickInterval;
      moveSnake();
    }

    maybeEmit();
  }

  function drawFruit() {
    if (!fruitsLoaded || !fruitsImg) return;
    const sp = FRUIT_ATLAS[fruit.name];
    ctx.drawImage(
      fruitsImg,
      sp.x,
      sp.y,
      sp.w,
      sp.h,
      BOARD_X + fruit.x * CELL,
      BOARD_Y + fruit.y * CELL,
      CELL,
      CELL,
    );
  }

  function drawSnake() {
    snake.forEach((seg, i) => {
      ctx.fillStyle = i === 0 ? '#4ade80' : '#16a34a';
      ctx.fillRect(
        BOARD_X + seg.x * CELL + 1,
        BOARD_Y + seg.y * CELL + 1,
        CELL - 2,
        CELL - 2,
      );
    });
  }

  function drawGrid() {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(BOARD_X + x * CELL, BOARD_Y);
      ctx.lineTo(BOARD_X + x * CELL, BOARD_Y + ROWS * CELL);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(BOARD_X, BOARD_Y + y * CELL);
      ctx.lineTo(BOARD_X + COLS * CELL, BOARD_Y + y * CELL);
      ctx.stroke();
    }
  }

  function drawOverlay(title: string, sub: string) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(title, W / 2, H / 2 - 18);
    ctx.font = '18px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText(sub, W / 2, H / 2 + 22);
  }

  function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    drawGrid();
    drawSnake();
    drawFruit();

    if (status === 'gameover') {
      drawOverlay('GAME OVER', `PUNTAJE: ${score}`);
    }
  }

  let lastTime: number | null = null;
  let rafId: number;

  function loop(ts: number) {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  loadFruitsSheet(() => {
    if (destroyed) return;
    initGame();
    rafId = requestAnimationFrame(loop);
  });

  return {
    togglePause() {
      paused = !paused;
      maybeEmit();
    },
    forceGameOver() {
      status = 'gameover';
      maybeEmit();
    },
    restart() {
      paused = false;
      initGame();
      maybeEmit();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
};
