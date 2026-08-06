# SPEC 09 — Añadir SERPENTINA (Snake) al catálogo

> **Status:** Implementado
> **Depends on:** SPEC 06
> **Date:** 2026-08-06
> **Objective:** Escribir desde cero el motor de Snake en `lib/games/serpentina-engine.ts`, registrarlo en `GamePlayer` y actualizar los stats mock de la fila ya sembrada `serpentina` en el catálogo.

## Por qué existe este spec

No hay plantilla de código de referencia en `references/templates/started-games/` para Snake — el motor se escribe desde cero siguiendo el patrón de `lib/games/asteroids-engine.ts`. Sí hay assets de sprites en `references/source-assets/snake-assets/` (`fruits.png`, hoja de 3790×442px con fondo transparente, y `sprites.js`, un atlas de coordenadas con 21 frutas). El slug `serpentina` ya está sembrado por `supabase/migrations/20260805000000_games_and_scores.sql` (título `SERPENTINA`, `cat: ARCADE`, `color: green`, `cover: cover-snake`) y corresponde temáticamente y sin ambigüedad a Snake — a diferencia de SPEC 07/08 (Tetris/Arkanoid vs. caida/bloque-buster), aquí el usuario confirmó reutilizar el slug existente en vez de sembrar uno nuevo.

## Scope

**In:**

- Motor `lib/games/serpentina-engine.ts` implementando `GameEngineFactory` (`lib/games/types.ts`), escrito desde cero (sin plantilla `game.js` de origen).
- Registro de `createSerpentinaEngine` en `ENGINES` (`components/GamePlayer.tsx`).
- Copia de `fruits.png` a `public/games/serpentina/fruits.png` (desde `references/source-assets/snake-assets/fruits.png`). Las coordenadas de `sprites.js` se portan como constante TS (`FRUIT_ATLAS`) dentro del motor, no se copia `sprites.js` tal cual.
- Migración `supabase/migrations/<timestamp>_reset_stats_serpentina.sql` con `UPDATE games SET best = 0, plays = '0' WHERE id = 'serpentina'`.
- Aplicar la migración al proyecto remoto vía `mcp__supabase__apply_migration` y dejarla versionada en el repo.

**Out of scope (para specs futuros):**

- Cualquier cambio en `lib/supabase/queries.ts`, componentes de listado (`Library`, `Home`, `HallOfFame`, `GameCard`, `GameDetail`) o rutas bajo `app/` — ya son data-driven desde SPEC 06 y recogen los stats actualizados sin tocarlos.
- Autenticación real / asociar puntuaciones a un usuario — sigue fuera de alcance desde SPEC 06.
- `.cover-snake` — ya existe en `app/globals.css:717`, no se toca ni se rediseña.
- `INSERT` de una fila nueva en `games` — el slug `serpentina` ya existe, este spec solo resetea `best`/`plays` a 0.
- Sonido/música.
- Muros u obstáculos internos adicionales a los bordes del tablero.
- Multijugador / modo versus.

## Data model

```ts
// lib/games/serpentina-engine.ts
export const createSerpentinaEngine: GameEngineFactory = (canvas, onChange) => { ... };
```

Mapeo a `GameSnapshot` (`lib/games/types.ts`, no cambia de forma):

| Campo    | Significado en este juego                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `score`  | Puntaje acumulado: +10 puntos fijos por cada fruta comida. Sin otras fuentes de puntos.                                                       |
| `lives`  | Fijo en `1` mientras `status === 'playing'`; sin concepto de vidas — chocar contra el borde o contra el propio cuerpo es game over inmediato. |
| `level`  | Fijo en `1`; Snake no tiene niveles numerados, la dificultad sube por la velocidad del tick, no por nivel.                                    |
| `status` | `'playing' \| 'gameover'` — game over al colisionar la cabeza con un borde del tablero o con cualquier segmento del propio cuerpo.            |
| `paused` | Controlado únicamente por `togglePause()` del handle; sin atajo de teclado interno.                                                           |

Sprites de comida: 21 frutas del atlas (`banana`, `orange`, `grape`, `garlic`, `eggplant`, `strawberry`, `cherry`, `carrot`, `mushroom`, `broccoli`, `watermelon`, `pepper`, `kiwi`, `lemon`, `peach`, `peanut`, `apple`, `tomato`, `berries`, `grapes2`, `pineapple`, `melon`), coordenadas portadas de `references/source-assets/snake-assets/sprites.js` como constante `FRUIT_ATLAS: Record<string, {x,y,w,h}>` dentro del motor. Cada vez que se genera comida nueva se elige una fruta al azar del atlas (`ctx.drawImage` con el recorte correspondiente sobre `fruits.png`), evitando spawnear sobre una celda ocupada por el cuerpo de la serpiente.

```sql
-- Solo actualiza stats, no inserta fila nueva:
update games set best = 0, plays = '0' where id = 'serpentina';
```

Motor escrito desde cero, sin plantilla `game.js` de origen (a diferencia de SPEC 05/07/08).

## Implementation plan

1. Copiar `references/source-assets/snake-assets/fruits.png` a `public/games/serpentina/fruits.png`.
2. Crear `lib/games/serpentina-engine.ts` con el esqueleto: `export const createSerpentinaEngine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ... }`, constantes `W = 800`, `H = 600`, `CELL` (tamaño de celda de la grilla, tablero centrado dentro del canvas de 800×600), la constante `FRUIT_ATLAS` portada de `sprites.js`, listeners de teclado (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`) con `CONTROL_CODES` marcando las 4 flechas para `preventDefault()`, y un `requestAnimationFrame` vacío detrás de la carga async de `fruits.png` (`img.onload` arranca el rAF, siguiendo el patrón de carga asíncrona de `references/motor.md` usado en Arkanoid). El archivo debe compilar aunque el juego no haga nada todavía.
3. Portar/escribir la lógica de juego dentro del closure: estado de la serpiente como array de segmentos `{x, y}` en coordenadas de grilla, dirección actual y dirección en cola (evita giros de 180° en el mismo tick), `spawnFruit()` (elige celda libre al azar + fruta al azar de `FRUIT_ATLAS`), `update(dt)` acumulando tiempo hasta el próximo tick de movimiento (`tickInterval` que decrece gradualmente sin techo mínimo brusco cada vez que se come una fruta, para la aceleración progresiva), detección de colisión con bordes y con el propio cuerpo (game over), crecimiento del cuerpo al comer, y `draw()` (grilla, cuerpo de la serpiente, cabeza distinguible, fruta actual dibujada con `drawImage` sobre el recorte de `FRUIT_ATLAS`).
4. Añadir `paused`, `lastSnapshot` y `maybeEmit()` (deduplica el `onChange`), llamado en cada salida temprana de `update()`/`loop()`. Devolver el `GameEngineHandle`: `togglePause`, `forceGameOver`, `restart` (reinicia serpiente, score, tickInterval), `destroy` (cancela el rAF, quita el listener de teclado, y es seguro aunque se llame antes de que `fruits.png` termine de cargar — flag `destroyed` verificado en el `onload`).
5. Registrar `createSerpentinaEngine` en `ENGINES` (`components/GamePlayer.tsx`). Con esto el juego ya es jugable en `/juegos/serpentina/jugar`.
6. Escribir la migración `supabase/migrations/<timestamp>_reset_stats_serpentina.sql` con el `UPDATE` de la sección Data model, aplicarla con `mcp__supabase__apply_migration`, y verificar con `mcp__supabase__execute_sql` que la fila `serpentina` quedó con `best = 0` y `plays = '0'`.

## Acceptance criteria

- [ ] `/juegos/serpentina/jugar` carga el motor real (ya no cae al mockup estático de `GamePlayer`).
- [ ] Los botones PAUSA, FIN y JUGAR DE NUEVO del HUD de React responden correctamente.
- [ ] El HUD de React (puntuación) refleja el `GameSnapshot` en tiempo real; `lives` y `level` se mantienen fijos en 1 mientras se juega.
- [ ] Las 4 flechas mueven la serpiente sin scrollear la página; no se permite un giro de 180° instantáneo (p. ej. ir a la derecha y presionar izquierda de inmediato).
- [ ] Comer una fruta suma exactamente 10 puntos, la serpiente crece un segmento, y aparece una fruta nueva en una celda libre con un sprite aleatorio del atlas.
- [ ] La velocidad de movimiento aumenta gradualmente conforme se comen frutas, sin techo artificial brusco.
- [ ] Chocar contra un borde del tablero o contra el propio cuerpo pasa el estado a `gameover` de inmediato.
- [ ] Guardar la puntuación al final de la partida inserta una fila real en `scores` (verificable con `mcp__supabase__execute_sql`).
- [ ] La puntuación guardada aparece en `/juegos/serpentina` y en la pestaña correspondiente de `/salon-de-la-fama`.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `serpentina` reflejan los agregados reales de `game_stats` una vez hay al menos una puntuación (sustituyendo al mock `7820`/`9.1K`).
- [ ] Desmontar la página de juego (salir o navegar fuera) no deja `requestAnimationFrame` ni listeners de teclado vivos, incluso si se desmonta antes de que `fruits.png` termine de cargar.
- [ ] `npm run build` completa sin errores de tipos.

## Decisions taken and discarded

- **Sí:** reutilizar el slug ya sembrado `serpentina` en vez de sembrar uno nuevo — a diferencia de SPEC 07/08 (Tetris/Arkanoid vs. caida/bloque-buster), el usuario confirmó que aquí no hay ambigüedad temática ni de nombre que justifique una entrada independiente.
- **No:** `INSERT` de fila nueva ni diseño de cover nuevo — `serpentina` y `.cover-snake` ya existen; el spec solo resetea `best`/`plays` a 0.
- **Sí:** la comida se dibuja con sprites reales del atlas `fruits.png` (21 frutas, elegida al azar en cada spawn), en vez de un cuadrado sólido o una fruta fija — aprovecha los assets provistos en `references/source-assets/snake-assets/`.
- **Sí:** `lives` fijo en `1` y `level` fijo en `1` — Snake no tiene concepto de vidas múltiples ni de niveles numerados; la dificultad se expresa solo a través de la velocidad del tick.
- **Sí:** velocidad progresiva (el intervalo de tick decrece gradualmente al comer), sin techo mínimo brusco.
- **Sí:** solo flechas de dirección como control, todas marcadas en `CONTROL_CODES` para `preventDefault()`; sin esquema WASD alternativo.
- **No:** sonido, muros/obstáculos internos, multijugador — pospuesto explícitamente por el usuario en la Fase 2.
- **Sí:** copiar solo `fruits.png` a `public/games/serpentina/`; las coordenadas de `sprites.js` se portan como constante TypeScript tipada dentro del motor en vez de copiar el archivo JS del atlas tal cual (evita cargar un script global adicional).

## Identified risks

- **Fuga de `requestAnimationFrame` o listener de teclado si `destroy()` queda incompleto:** cada navegación a `/juegos/serpentina/jugar` sin limpiar deja un loop corriendo en segundo plano. Mitigación: `destroy()` cancela el rAF guardado y remueve el listener de teclado.
- **`onChange` disparado en cada frame si falta la deduplicación:** sin `maybeEmit()` comparando contra `lastSnapshot`, cada `setState` de React corre a 60fps aunque la serpiente se mueva mucho más lento (por tick). Mitigación: comparar campo a campo antes de llamar `onChange`.
- **Arranque asíncrono roto si se desmonta antes de cargar:** `fruits.png` se carga de forma asíncrona antes de arrancar el loop; `destroy()` debe guardar un flag `destroyed` y comprobarlo en el `onload` antes de arrancar el `requestAnimationFrame` si la carga resuelve después del desmontaje.
- **Spawn de fruta sobre una celda ocupada:** si `spawnFruit()` no excluye las celdas ocupadas por el cuerpo, la fruta puede aparecer inalcanzable o superpuesta a la serpiente. Mitigación: calcular el conjunto de celdas libres (grilla menos cuerpo) antes de elegir la posición al azar.
- **Confusión con la fila mock existente de `serpentina`:** al reutilizar el slug, si el `UPDATE` no se aplica o se aplica sobre el `id` equivocado, la tarjeta seguiría mostrando `best: 7820`/`plays: '9.1K'` como si fueran datos reales. Mitigación: verificar con `mcp__supabase__execute_sql` tras aplicar la migración.
