'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Game } from '@/lib/data';
import type {
  GameEngineFactory,
  GameEngineHandle,
  GameSnapshot,
} from '@/lib/games/types';
import { saveScore } from '@/lib/games/scores';
import { useAuth } from '@/components/AuthProvider';
import { createAsteroidsEngine } from '@/lib/games/asteroids-engine';
import { createTetrisEngine } from '@/lib/games/tetris-engine';
import { createArkanoidEngine } from '@/lib/games/arkanoid-engine';
import { createSerpentinaEngine } from '@/lib/games/serpentina-engine';

const ENGINES: Record<string, GameEngineFactory> = {
  asteroids: createAsteroidsEngine,
  tetris: createTetrisEngine,
  arkanoid: createArkanoidEngine,
  serpentina: createSerpentinaEngine,
};

export function GamePlayer({
  game,
  engine,
}: {
  game: Game;
  engine?: GameEngineFactory;
}) {
  const resolvedEngine = engine ?? ENGINES[game.id];

  if (!resolvedEngine) {
    return (
      <div className="av-player fade-in">
        <div className="player-hud">
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <div className="hud-stat">
              <div className="l">Jugador</div>
              <div className="v" style={{ color: 'var(--ink)' }}>
                INVITADO
              </div>
            </div>
            <div className="hud-stat">
              <div className="l">Puntuación</div>
              <div className="v">0</div>
            </div>
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">♥ ♥ ♥</div>
            </div>
            <div className="hud-stat level">
              <div className="l">Nivel</div>
              <div className="v">01</div>
            </div>
          </div>
          <div className="hud-actions">
            <button className="btn yellow">PAUSA</button>
            <button className="btn magenta">FIN</button>
            <Link href={`/juegos/${game.id}`} className="btn ghost">
              SALIR
            </Link>
          </div>
        </div>

        <div className="crt">
          <div className="crt-screen">
            <div className="game-arena">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          </div>
          <div className="crt-bottom">
            <span className="led">SEÑAL OK</span>
            <span>{game.title} · CRT-83 · 60 HZ</span>
            <span>CARGA · 1MB</span>
          </div>
        </div>
      </div>
    );
  }

  return <EngineGamePlayer game={game} engine={resolvedEngine} />;
}

function EngineGamePlayer({
  game,
  engine,
}: {
  game: Game;
  engine: GameEngineFactory;
}) {
  const { user } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<GameEngineHandle | null>(null);

  const [snapshot, setSnapshot] = useState<GameSnapshot>({
    score: 0,
    lives: 3,
    level: 1,
    status: 'playing',
    paused: false,
  });
  const [name, setName] = useState(
    (user?.name ?? 'INVITADO').toUpperCase().slice(0, 10),
  );
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;
    const handle = engine(canvasRef.current, setSnapshot);
    handleRef.current = handle;
    return () => {
      handle.destroy();
      handleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { score, lives, level, status, paused } = snapshot;

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: 'var(--ink)' }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString('es-ES')}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{'♥ '.repeat(lives).trim() || '—'}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, '0')}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            className="btn yellow"
            onClick={() => handleRef.current?.togglePause()}
          >
            {paused ? 'REANUDAR' : 'PAUSA'}
          </button>
          <button
            className="btn magenta"
            onClick={() => handleRef.current?.forceGameOver()}
          >
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          <canvas
            ref={canvasRef}
            width={800}
            height={600}
            className="game-canvas"
          />
          {paused && status !== 'gameover' && (
            <div
              className="crt-content"
              style={{ background: 'rgba(0,0,0,0.6)', zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: 'var(--ink-dim)',
                    marginTop: 10,
                    letterSpacing: '0.16em',
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {status === 'gameover' && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString('es-ES')}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) =>
                    setName(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                />
                <button
                  className="btn yellow"
                  onClick={async () => {
                    const ok = await saveScore({ game: game.id, score, name });
                    if (ok) setSaved(true);
                  }}
                >
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button
                className="btn"
                onClick={() => {
                  handleRef.current?.restart();
                  setSaved(false);
                }}
              >
                JUGAR DE NUEVO
              </button>
              <Link href="/" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
