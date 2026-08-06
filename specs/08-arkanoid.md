# SPEC 08 — Añadir ARKANOID al catálogo

> **Status:** Implemented
> **Depends on:** SPEC 06
> **Date:** 2026-08-06
> **Objective:** Portar el motor de `references/templates/started-games/04-arkanoid/game.js` a `lib/games/arkanoid-engine.ts`, registrarlo en `GamePlayer` y sembrarlo como juego nuevo `arkanoid` en el catálogo.

## Por qué existe este spec

`references/templates/started-games/04-arkanoid/game.js` corresponde temáticamente al juego ya sembrado `bloque-buster` (mismo género breakout, categoría `ARCADE`, color `cyan`, cover `cover-bricks`). Sin embargo, siguiendo el mismo precedente que SPEC 07 (Tetris vs. `caida`), el usuario decidió explícitamente **no** reutilizar `bloque-buster`: este spec siembra `arkanoid` como entrada nueva e independiente del catálogo, dejando `bloque-buster` intacto con su mock actual. Motor portado de `game.js` (~270 líneas) + `levels.js` (5 niveles), JS vanilla sin módulos, con spritesheet PNG y sonidos MP3 cargados asíncronamente.

## Scope

**In:**

- Motor `lib/games/arkanoid-engine.ts` implementando `GameEngineFactory` (`lib/games/types.ts`), portado de `references/templates/started-games/04-arkanoid/game.js` y `levels.js`.
- Registro de `createArkanoidEngine` en `ENGINES` (`components/GamePlayer.tsx`).
- Copia de assets a `public/games/arkanoid/`: `spritesheet-breakout.png`, `ball-bounce.mp3`, `break-sound.mp3`.
- Bloque `.cover-arkanoid` en `app/globals.css`, diseñado con `/frontend-design` (no se reutiliza `.cover-bricks`, que pertenece a `bloque-buster`).
- Migración `supabase/migrations/20260806000000_add_game_arkanoid.sql` con el `INSERT INTO games` de la nueva fila.
- Aplicar la migración al proyecto remoto vía `mcp__supabase__apply_migration` y dejarla versionada en el repo.

**Out of scope (para specs futuros):**

- Cualquier cambio en `lib/supabase/queries.ts`, componentes de listado (`Library`, `Home`, `HallOfFame`, `GameCard`, `GameDetail`) o rutas bajo `app/` — ya son data-driven desde SPEC 06 y recogen el juego nuevo sin tocarlos.
- Autenticación real / asociar puntuaciones a un usuario — sigue fuera de alcance desde SPEC 06.
- Tocar o eliminar la entrada `bloque-buster` ya sembrada — queda intacta con su mock actual hasta que tenga su propio spec de motor.
- Power-ups, multibola u otras mecánicas no presentes en la plantilla original.
- Niveles adicionales más allá de los 5 de `levels.js` — al completar el nivel 5 el juego pasa a `status: 'gameover'` con victoria (ver Data model), sin generar niveles nuevos.

## Data model

```ts
// lib/games/arkanoid-engine.ts
export const createArkanoidEngine: GameEngineFactory = (canvas, onChange) => { ... };
```

Mapeo a `GameSnapshot` (`lib/games/types.ts`, no cambia de forma):

| Campo    | Significado en este juego                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `score`  | Puntaje acumulado: +10 puntos fijos por cada bloque destruido, sin bonus por color/nivel. Sin otras fuentes de puntos.                                                               |
| `lives`  | Vidas reales restantes, inicia en `3`; se pierde una al caer la bola por debajo del canvas, sin reiniciar el nivel actual.                                                           |
| `level`  | Nivel real del motor (1–5, `LEVELS` de `levels.js`), incrementa al destruir todos los bloques del nivel actual; sin techo artificial más allá de 5.                                  |
| `status` | `'playing' \| 'gameover'` — game over cuando `lives` llega a 0. Completar el nivel 5 (todos los bloques destruidos) también mapea a `'gameover'` (victoria), sin un tercer estado.   |
| `paused` | Controlado por `togglePause()` del handle **y** por las teclas `KeyP`/`Escape` internas del motor (se conservan del original), ambas fuentes sincronizadas al mismo estado `paused`. |

Controles: `ArrowLeft`/`ArrowRight` (movimiento de paleta por teclado, `PADDLE_SPEED = 400`), más el `mousemove` original sobre el canvas (mueve la paleta al eje X del cursor, con el mismo escalado `canvas.width / rect.width` que usaba la plantilla) y el `click` del overlay de pausa (men��� de 5 botones para saltar directamente a cualquier nivel 1–5, reutilizando la posición/tamaño de botones del original). `CONTROL_CODES` marca `ArrowLeft`/`ArrowRight` para `preventDefault()`.

HUD: el canvas conserva su HUD interno (Score, Nivel, bolitas de vidas) y los overlays de `GAME OVER` / `¡Completaste el juego!` / `PAUSA` con el menú de niveles, igual que el `game.js` original. El HUD externo de React (`GamePlayer`) también refleja el mismo `GameSnapshot` en paralelo, igual que en Asteroids.

Portado de `references/templates/started-games/04-arkanoid/game.js` y `references/templates/started-games/04-arkanoid/levels.js`.

```sql
-- Nueva migración: 20260806000000_add_game_arkanoid.sql
insert into games (id, title, short, long, cat, cover, color, best, plays)
values (
  'arkanoid',
  'ARKANOID',
  'Rompe muros de bloques a puro rebote.',
  'Controla una paleta y rebota un núcleo de energía para destruir 5 muros de bloques cada vez más rápidos. Cada bloque roto sube el marcador — pierde las 3 vidas y todo termina.',
  'ARCADE',
  'cover-arkanoid',
  'cyan',
  0,
  '0'
);
```

## Implementation plan

1. Copiar los assets a `public/games/arkanoid/`: `spritesheet-breakout.png`, `ball-bounce.mp3`, `break-sound.mp3` (desde `references/templates/started-games/04-arkanoid/assets/`).
2. Crear `lib/games/arkanoid-engine.ts` con el esqueleto: `export const createArkanoidEngine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ... }`, constantes `W = 800`, `H = 600` (coinciden con el canvas original, sin reescalar), listeners de teclado (`ArrowLeft`, `ArrowRight`) con `CONTROL_CODES`, listeners `mousemove`/`click` sobre el canvas, y un `requestAnimationFrame` vacío detrás de la carga async del spritesheet. El archivo debe compilar aunque el juego no haga nada todavía.
3. Portar la lógica de juego dentro del closure siguiendo `references/motor.md` de la skill `spec-juego`: cargar spritesheet/sonidos desde `/games/arkanoid/` (equivalente TS de `loadSpritesheet(cb)`, arrancando el rAF solo dentro del callback), `LEVELS` (5 niveles con `blocks[]`/`speed`, portados de `levels.js`), `initPaddle`, `initBall`, `loadLevel`, `collideAABB`, `update(dt)` (movimiento de paleta por teclado y mouse, física de bola, rebotes en muros/paleta/bloques con reproducción de sonido, explosiones, pérdida de vida, avance de nivel o victoria en nivel 5), y `draw()` (bloques, explosiones, paleta, bola, HUD interno de Score/Nivel/vidas, overlays de GAME OVER/victoria/pausa con menú de 5 botones clicables).
4. Añadir `paused`, `lastSnapshot` y `maybeEmit()` (deduplica el `onChange`), llamado en cada salida temprana de `update()`/`loop()`. Devolver el `GameEngineHandle`: `togglePause` (sincronizado con `KeyP`/`Escape` y el click del menú de pausa), `forceGameOver`, `restart` (equivalente a `loadLevel(1)` + reset de vidas/score), `destroy` (cancela el rAF, quita los listeners de teclado/mouse/click, y es seguro aunque se llame antes de que el spritesheet termine de cargar — flag `destroyed` verificado en el callback de carga).
5. Registrar `createArkanoidEngine` en `ENGINES` (`components/GamePlayer.tsx`). Con esto el juego ya es jugable en `/juegos/arkanoid/jugar`.
6. Diseñar `.cover-arkanoid` en `app/globals.css` con `/frontend-design`, siguiendo el patrón de las portadas existentes (gradiente base + `::after`/`::before` con acento `var(--cyan)`, coherente con `color: 'cyan'` de la fila sembrada). No reutilizar `.cover-bricks` (pertenece a `bloque-buster`).
7. Escribir la migración `supabase/migrations/20260806000000_add_game_arkanoid.sql` con el `INSERT` de la sección Data model, aplicarla con `mcp__supabase__apply_migration`, y verificar con `mcp__supabase__execute_sql` que la fila `arkanoid` quedó como se espera y que `bloque-buster` no fue tocado.

## Acceptance criteria

- [ ] `/juegos/arkanoid/jugar` carga el motor real (ya no cae al mockup estático de `GamePlayer`).
- [ ] Los botones PAUSA, FIN y JUGAR DE NUEVO del HUD de React responden correctamente; `KeyP`/`Escape` y el click en el menú de niveles del overlay de pausa también funcionan, sincronizados con el mismo estado `paused`.
- [ ] El HUD de React (puntuación, vidas, nivel) refleja el `GameSnapshot` en tiempo real, en paralelo al HUD dibujado dentro del canvas.
- [ ] La paleta responde tanto a `ArrowLeft`/`ArrowRight` como al movimiento del mouse sobre el canvas.
- [ ] Destruir un bloque suma exactamente 10 puntos y reproduce el sonido de rotura; los rebotes en muros/paleta reproducen el sonido de rebote.
- [ ] Perder la bola resta una vida sin reiniciar el nivel actual; al llegar a 0 vidas el estado pasa a `gameover`.
- [ ] Destruir todos los bloques de un nivel avanza al siguiente (1 a 5); completar el nivel 5 también mapea a `gameover` (victoria).
- [ ] El overlay de pausa permite saltar a cualquiera de los 5 niveles haciendo click en su botón correspondiente.
- [ ] Guardar la puntuación al final de la partida inserta una fila real en `scores` (verificable con `mcp__supabase__execute_sql`).
- [ ] La puntuación guardada aparece en `/juegos/arkanoid` y en la pestaña correspondiente de `/salon-de-la-fama`.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `arkanoid` reflejan los agregados reales de `game_stats` una vez hay al menos una puntuación.
- [ ] El juego `bloque-buster` sigue existiendo sin cambios: misma tarjeta, mismo mock de `best`/`plays`, sin motor registrado en `ENGINES`.
- [ ] Desmontar la página de juego (salir o navegar fuera) no deja `requestAnimationFrame`, listeners de teclado/mouse, ni audio sonando de fondo — incluso si se desmonta antes de que el spritesheet termine de cargar.
- [ ] `npm run build` completa sin errores de tipos.

## Decisions taken and discarded

- **Sí:** sembrar `arkanoid` como entrada nueva e independiente del catálogo, en vez de reutilizar el slug `bloque-buster` ya sembrado (que temáticamente corresponde al mismo juego). Decisión explícita del usuario en la Fase 2, mismo precedente que SPEC 07 (Tetris vs. `caida`).
- **No:** reutilizar `.cover-bricks` para la nueva entrada. Pertenece a `bloque-buster`; se diseña `.cover-arkanoid` nueva con `/frontend-design`.
- **Sí:** `lives` expone el valor real del motor (inicia en 3, decrece al perder la bola), a diferencia de Tetris que la fijó en 1 por no tener el concepto.
- **Sí:** `level` expone el valor real del motor (1–5, `LEVELS` de `levels.js`), sin generar niveles adicionales tras el 5º; completarlo se trata como fin de partida (`gameover`).
- **Sí:** conservar el HUD interno del canvas (Score/Nivel/vidas + overlays de GAME OVER/victoria/pausa), igual que Asteroids (SPEC 05) y a diferencia de Tetris (SPEC 07). Decisión explícita del usuario en la Fase 2.
- **Sí:** conservar el control de paleta por mouse y el menú de pausa clicable para saltar de nivel, tal cual el original. Decisión explícita del usuario en la Fase 2, a diferencia del patrón por defecto (solo teclado) usado en Asteroids/Tetris.
- **No:** eliminar el atajo de teclado `KeyP`/`Escape` para pausa. A diferencia de Asteroids/Tetris (que lo retiraron para tener una sola fuente de pausa), aquí se conserva sincronizado con `togglePause()` del handle, como consecuencia de conservar también el menú de pausa clicable.
- **Sí:** conservar las reglas de puntuación del motor original tal cual (+10 fijos por bloque, sin bonus), sin ajustes.
- **Sí:** copiar el spritesheet PNG y los dos sonidos MP3 a `public/games/arkanoid/`, conservando audio (a diferencia de Tetris/Asteroids, que no traían assets externos).
- **No:** power-ups, multibola u otras mecánicas no presentes en la plantilla original.

## Identified risks

- **Fuga de `requestAnimationFrame` o listeners si `destroy()` queda incompleto:** cada navegación a `/juegos/arkanoid/jugar` sin limpiar deja un loop corriendo en segundo plano. Mitigación: `destroy()` cancela el rAF guardado y remueve exactamente los mismos listeners de teclado/mouse/click que se añadieron.
- **`onChange` disparado en cada frame si falta la deduplicación:** sin `maybeEmit()` comparando contra `lastSnapshot`, cada `setState` de React corre a 60fps. Mitigación: comparar campo a campo antes de llamar `onChange`.
- **HUD duplicado entre canvas y React:** al conservar el HUD interno del original, Score/Nivel/vidas se ven tanto en el canvas como en el HUD externo de `GamePlayer`. Es una decisión explícita del usuario (igual que Asteroids), no un bug — documentarlo para no "corregirlo" sin revisar este spec.
- **Arranque asíncrono roto si se desmonta antes de cargar:** el spritesheet y los sonidos se cargan de forma asíncrona antes de arrancar el loop; `destroy()` debe guardar un flag `destroyed` y comprobarlo antes de arrancar el `requestAnimationFrame` si la carga resuelve después del desmontaje.
- **Dos fuentes de pausa (`togglePause()` del handle y `KeyP`/`Escape`/click interno) pueden desincronizarse:** al conservar el atajo de teclado y el menú clicable además del control externo, un cambio de `paused` por cualquiera de las tres vías debe actualizar la misma variable de estado interna y disparar `maybeEmit()`, o el HUD externo y el overlay interno podrían mostrar estados de pausa distintos.
- **Confusión con `bloque-buster` por similitud temática:** ambos juegos son visualmente y conceptualmente el mismo tipo de mecánica (breakout). Mitigación: título (`ARKANOID` vs `BLOQUE BUSTER`), cover (`cover-arkanoid` vs `cover-bricks`) distintos, documentados explícitamente en este spec para que no se confunda con una actualización de `bloque-buster`.
