# SPEC 07 — Añadir TETRIS al catálogo

> **Status:** Implementado
> **Depends on:** SPEC 06
> **Date:** 2026-08-05
> **Objective:** Portar el motor de `references/templates/started-games/03-tetris/game.js` a `lib/games/tetris-engine.ts`, registrarlo en `GamePlayer` y sembrarlo como juego nuevo `tetris` en el catálogo.

## Por qué existe este spec

`references/templates/started-games/03-tetris/game.js` corresponde temáticamente al juego ya sembrado `caida` (mismo `cover-tetro`, categoría `PUZZLE`, color `magenta`). Sin embargo, el usuario decidió explícitamente **no** reutilizar `caida`: este spec siembra `tetris` como entrada nueva e independiente del catálogo, dejando `caida` intacto con su mock actual. Motor escrito desde cero en TypeScript siguiendo la forma de `lib/games/asteroids-engine.ts`, portando la lógica de `game.js` (~305 líneas, JS vanilla sin módulos).

## Scope

**In:**

- Motor `lib/games/tetris-engine.ts` implementando `GameEngineFactory` (`lib/games/types.ts`), portado de `references/templates/started-games/03-tetris/game.js`.
- Registro de `createTetrisEngine` en `ENGINES` (`components/GamePlayer.tsx`).
- Bloque `.cover-tetris` en `app/globals.css`, diseñado con `/frontend-design` (no se reutiliza `.cover-tetro`, que pertenece a `caida`).
- Migración `supabase/migrations/20260805013000_add_game_tetris.sql` con el `INSERT INTO games` de la nueva fila.
- Aplicar la migración al proyecto remoto vía `mcp__supabase__apply_migration` y dejarla versionada en el repo.

**Out of scope (para specs futuros):**

- Cualquier cambio en `lib/supabase/queries.ts`, componentes de listado (`Library`, `Home`, `HallOfFame`, `GameCard`, `GameDetail`) o rutas bajo `app/` — ya son data-driven desde SPEC 06 y recogen el juego nuevo sin tocarlos.
- Autenticación real / asociar puntuaciones a un usuario — sigue fuera de alcance desde SPEC 06.
- Tocar o eliminar la entrada `caida` ya sembrada — queda intacta con su mock actual hasta que tenga su propio spec de motor.
- Sonido/música — la plantilla original no trae audio.
- Wall kicks avanzados (sistema SRS completo) — se conserva el kick simple `[0, ±1, ±2]` del motor original.
- Hold piece / almacenar pieza — no existe en el motor original.

## Data model

```ts
// lib/games/tetris-engine.ts
export const createTetrisEngine: GameEngineFactory = (canvas, onChange) => { ... };
```

Mapeo a `GameSnapshot` (`lib/games/types.ts`, no cambia de forma):

| Campo    | Significado en este juego                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `score`  | Puntaje acumulado: líneas limpiadas (`LINE_SCORES = [0,100,300,500,800] × level`), hard drop (+2/celda de caída), soft drop (+1/fila). |
| `lives`  | Fijo en `1` mientras `status === 'playing'`; no representa un concepto real del juego (una sola pieza activa a la vez, sin vidas).     |
| `level`  | Nivel real del motor, sin techo: `floor(lines / 10) + 1`. Determina también `dropInterval = max(100, 1000 - (level-1)*90)`.            |
| `status` | `'playing' \| 'gameover'` — game over quire que `spawn()` colisione al nacer la siguiente pieza.                                       |
| `paused` | Controlado únicamente por `togglePause()` del handle; no hay atajo de teclado interno (`KeyP` del original se elimina).                |

Portado de `references/templates/started-games/03-tetris/game.js`.

```sql
-- Nueva migración: 20260805013000_add_game_tetris.sql
insert into games (id, title, short, long, cat, cover, color, best, plays)
values (
  'tetris',
  'TETRIS',
  'Encaja piezas antes de que el techo te aplaste.',
  'Piezas geométricas caen desde la oscuridad. Rótalas, encájalas y limpia líneas para sobrevivir — la velocidad aumenta sin piedad cada 10 líneas.',
  'PUZZLE',
  'cover-tetris',
  'cyan',
  0,
  '0'
);
```

## Implementation plan

1. Crear `lib/games/tetris-engine.ts` con el esqueleto: `export const createTetrisEngine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ... }`, constantes `W = 800`, `H = 600`, `BLOCK = 30`, `COLS = 10`, `ROWS = 20` (tablero de 300×600 dentro del canvas de 800×600, centrado horizontalmente), listeners de teclado con `CONTROL_CODES` (`ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp`, `KeyX`, `Space`), y un `requestAnimationFrame` vacío. El archivo debe compilar aunque el juego no haga nada todavía.
2. Portar la lógica de juego dentro del closure siguiendo `references/motor.md` de la skill `spec-juego`: `createBoard`, `randomPiece`, `collide`, `rotateCW`/`tryRotate` (kicks `[0,-1,1,-2,2]`), `merge`, `clearLines` (con `LINE_SCORES` × `level`), `ghostY`, `hardDrop`/`softDrop`/`lockPiece`, `spawn`, `draw` (tablero + ghost + pieza actual, centrados en el canvas de 800×600) y el preview de "siguiente pieza" dibujado en el propio canvas a la derecha del tablero (reemplaza el `#next-canvas` del DOM original). Se elimina toda referencia a `document.getElementById`, al HUD DOM (`#score`/`#lines`/`#level`) y al overlay DOM (`#overlay`) — no hay dibujo de HUD dentro del canvas (ver Decisions taken and discarded), solo tablero, ghost, pieza y preview.
3. Añadir `paused`, `lastSnapshot` y `maybeEmit()` (deduplica el `onChange`), llamado en cada salida temprana de `update()`/`loop()`. Devolver el `GameEngineHandle`: `togglePause`, `forceGameOver`, `restart` (equivalente a `init()`), `destroy` (cancela el rAF y quita los listeners `keydown`). No se registra ningún listener para `KeyP` — la pausa solo se dispara vía `togglePause()`.
4. Registrar `createTetrisEngine` en `ENGINES` (`components/GamePlayer.tsx`). Con esto el juego ya es jugable en `/juegos/tetris/jugar`.
5. Diseñar `.cover-tetris` en `app/globals.css` con `/frontend-design`, siguiendo el patrón de las portadas existentes (gradiente base + `::after`/`::before` con acento `var(--cyan)`, coherente con `color: 'cyan'` de la fila sembrada). No reutilizar `.cover-tetro` (pertenece a `caida`).
6. Escribir la migración `supabase/migrations/20260805013000_add_game_tetris.sql` con el `INSERT` de la sección Data model, aplicarla con `mcp__supabase__apply_migration`, y verificar con `mcp__supabase__execute_sql` que la fila `tetris` quedó como se espera y que `caida` no fue tocada.

## Acceptance criteria

- [ ] `/juegos/tetris/jugar` carga el motor real (ya no cae al mockup estático de `GamePlayer`).
- [ ] Los botones PAUSA, FIN y JUGAR DE NUEVO responden correctamente; la tecla `P` ya no tiene efecto dentro del canvas.
- [ ] El HUD de React (puntuación, nivel) refleja el `GameSnapshot` en tiempo real; el campo `lives` se mantiene fijo en 1 mientras se juega.
- [ ] Romper una línea suma exactamente `100/300/500/800 × level` puntos según líneas limpiadas simultáneamente; hard drop suma 2 puntos por celda de caída; soft drop suma 1 punto por fila.
- [ ] El nivel sube cada 10 líneas (`floor(lines/10)+1`) y la velocidad de caída aumenta en consecuencia, sin techo.
- [ ] El canvas dibuja el tablero, la pieza fantasma (ghost) y el preview de la siguiente pieza; no dibuja score/lines/level ni overlays de pausa/game over (esos vienen del HUD externo de React).
- [ ] Guardar la puntuación al final de la partida inserta una fila real en `scores` (verificable con `mcp__supabase__execute_sql`).
- [ ] La puntuación guardada aparece en `/juegos/tetris` y en la pestaña correspondiente de `/salon-de-la-fama`.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `tetris` reflejan los agregados reales de `game_stats` una vez hay al menos una puntuación.
- [ ] El juego `caida` sigue existiendo sin cambios: misma tarjeta, mismo mock de `best`/`plays`, sin motor registrado en `ENGINES`.
- [ ] Desmontar la página de juego (salir o navegar fuera) no deja `requestAnimationFrame` ni listeners de teclado vivos.
- [ ] `npm run build` completa sin errores de tipos.

## Decisions taken and discarded

- **Sí:** sembrar `tetris` como entrada nueva e independiente del catálogo, en vez de reutilizar el slug `caida` ya sembrado (que temáticamente corresponde al mismo juego). Decisión explícita del usuario al responder la pregunta de mapeo de slug en la Fase 2, y confirmada al pedir usar "Tetris" como nombre del juego.
- **No:** reutilizar `.cover-tetro` para la nueva entrada. Pertenece a `caida`; se diseña `.cover-tetris` nueva con `/frontend-design`.
- **Sí:** `lives` fijo en `1` mientras `status === 'playing'`, ya que el motor no tiene concepto de vidas (una sola pieza activa, game over al no poder spawnear la siguiente).
- **Sí:** `level` expone el valor real del motor (`floor(lines/10)+1`), sin techo artificial, para que el HUD externo coincida con la dificultad real (velocidad de caída) que percibe quien juega.
- **Sí:** el canvas no dibuja HUD propio (score/lines/level) ni overlays de pausa/game over — a diferencia de Asteroids (SPEC 05), que sí mantuvo su HUD interno por decisión explícita del usuario en ese spec. Aquí el usuario decidió lo contrario: el HUD/modal externo de React es la única fuente visual de esos datos, y el canvas solo dibuja tablero + ghost + pieza + preview de siguiente pieza.
- **Sí:** eliminar el atajo de teclado `KeyP` para pausa del motor original. La pausa se controla exclusivamente vía `togglePause()` del `GameEngineHandle`, evitando dos fuentes de verdad (mismo patrón que Asteroids eliminó el reinicio por `Space` en gameover).
- **Sí:** conservar las reglas de puntuación del motor original tal cual (`LINE_SCORES`, +2/celda en hard drop, +1/fila en soft drop), sin ajustes.
- **Sí:** tablero de 300×600 (celda de 30px, sin escalar) centrado horizontalmente dentro del canvas de 800×600, con el preview de siguiente pieza dibujado a la derecha del tablero. Evita alterar la lógica de colisiones/dimensiones del motor original al portarlo al lienzo más ancho.
- **No:** incluir hold piece o wall kicks tipo SRS. No existen en el motor original y ampliarlos es una decisión de diseño de juego fuera del alcance de portar la plantilla.
- **No:** sonido/música. La plantilla original no trae audio.

## Identified risks

- **Fuga de `requestAnimationFrame` o listeners si `destroy()` queda incompleto:** cada navegación a `/juegos/tetris/jugar` sin limpiar deja un loop corriendo en segundo plano. Mitigación: `destroy()` cancela el rAF guardado y remueve exactamente los mismos listeners que se añadieron.
- **`onChange` disparado en cada frame si falta la deduplicación:** sin `maybeEmit()` comparando contra `lastSnapshot`, cada `setState` de React corre a 60fps. Mitigación: comparar campo a campo antes de llamar `onChange`.
- **Confusión con `caida` por similitud temática:** ambos juegos son visualmente y conceptualmente el mismo tipo de mecánica (piezas que caen y encajan). Mitigación: título (`TETRIS` vs `CAÍDA`), color (`cyan` vs `magenta`) y cover distintos, documentados explícitamente en este spec para que no se confunda con una actualización de `caida`.
- **Unidades de `dropInterval` en milisegundos, no segundos:** a diferencia de `asteroids-engine.ts` (que trabaja `update(dt)` en segundos), el `game.js` original de Tetris acumula `dropAccum` en milisegundos directamente desde `requestAnimationFrame`. Mitigación: mantener esa convención en ms de forma consistente dentro del motor portado, documentado en el código, sin mezclarla con segundos.
