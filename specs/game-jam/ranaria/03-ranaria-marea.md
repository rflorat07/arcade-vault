# SPEC NN — Añadir RANARIA al catálogo (variante marea)

> **Status:** Draft
> **Depends on:** SPEC 06
> **Date:** 2026-08-24
> **Objective:** Escribir desde cero un motor de Frogger con mecánica de riesgo/recompensa por marea creciente (banca de puntos al volver a la orilla) en `lib/games/ranaria-engine.ts`, registrarlo en `GamePlayer` y actualizar los stats mock de la fila ya sembrada `ranaria` en el catálogo.

## Por qué existe este spec

Nace del tema de jam "Frogger — cruza la carretera y el río sin convertirte en papilla". El slug `ranaria` ya está sembrado por `supabase/migrations/20260805000000_games_and_scores.sql` (título `RANARIA`, `cat: ARCADE`, `color: green`, `cover: cover-rana`, ya con su CSS en `app/globals.css:840`) — se reutiliza igual que en las otras dos variantes, mismo precedente que SPEC 09 (Snake vs. `serpentina`).

Esta es la variante **twist mecánico** de tres: en vez de que cada nenúfar alcanzado sea un progreso permanente (como en `02-ranaria-progresion.md`), aquí los puntos de un intento se acumulan como "en riesgo" y solo se confirman ("se bancan") si la rana consigue volver viva a la orilla de salida antes de que una marea creciente inunde el río entero. Es push-your-luck: seguir avanzando por más nenúfares suma más puntos en riesgo, pero también alarga el camino de vuelta contra una marea que no se detiene. Ver `01-ranaria-arcade.md` (solo tráfico, sin río, esfuerzo bajo) y `02-ranaria-progresion.md` (Frogger clásico con niveles y vidas reales, progreso permanente por nenúfar) para las otras dos variantes de este mismo juego.

## Scope

**In:**

- Motor `lib/games/ranaria-engine.ts` implementando `GameEngineFactory` (`lib/games/types.ts`), escrito desde cero (sin plantilla de origen en `references/templates/started-games/`).
- Registro de `createRanariaEngine` en `ENGINES` (`components/GamePlayer.tsx`).
- Migración `supabase/migrations/<timestamp>_reset_stats_ranaria.sql` con `UPDATE games SET best = 0, plays = '0' WHERE id = 'ranaria'`.
- Aplicar la migración al proyecto remoto vía `mcp__supabase__apply_migration` y dejarla versionada en el repo.

**Out of scope (para specs futuros):**

- Cualquier cambio en `lib/supabase/queries.ts`, componentes de listado (`Library`, `Home`, `HallOfFame`, `GameCard`, `GameDetail`) o rutas bajo `app/` — ya son data-driven desde SPEC 06 y recogen los stats actualizados sin tocarlos.
- Autenticación real / asociar puntuaciones a un usuario — sigue fuera de alcance desde SPEC 06.
- `.cover-rana` — ya existe en `app/globals.css:840`, no se toca ni se rediseña.
- `INSERT` de una fila nueva en `games` — el slug `ranaria` ya existe, este spec solo resetea `best`/`plays` a 0.
- La variante arcade puro sin río de `01-ranaria-arcade.md`.
- Los niveles reales con nenúfares permanentemente ocupados de `02-ranaria-progresion.md` — aquí el progreso por nenúfar nunca es permanente, siempre está sujeto a la marea.
- Sonido/música.
- Power-ups, bonus temporales, multijugador.

## Data model

```ts
// lib/games/ranaria-engine.ts
export const createRanariaEngine: GameEngineFactory = (canvas, onChange) => { ... };
```

Mapeo a `GameSnapshot` (`lib/games/types.ts`, no cambia de forma):

| Campo    | Significado en este juego                                                                                                                                                                                                                                                                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `score`  | Puntaje **bancado** (confirmado) acumulado entre intentos: solo aumenta cuando la rana vuelve viva a la orilla de salida, sumando en ese momento todo lo acumulado en el intento actual (+10 por fila de tráfico cruzada, +30 por cada nenúfar del río tocado en ese intento). Los puntos "en riesgo" del intento en curso no forman parte de `score` hasta bancarse (se muestran solo en el HUD interno del canvas). |
| `lives`  | Vidas reales, inicia en `3`; se pierde una al colisionar con un coche, caer al agua sin soporte, o ser alcanzada por la marea antes de volver a la orilla — en los tres casos se pierden también todos los puntos en riesgo del intento (no bancados).                                                                                                                                                                |
| `level`  | Fijo en `1` — no hay niveles discretos; la dificultad sube de forma continua atada a los ciclos de marea completados (ver `Decisions`), igual de espíritu que la rampa continua de la variante arcade.                                                                                                                                                                                                                |
| `status` | `'playing' \| 'gameover'` — game over cuando `lives` llega a 0.                                                                                                                                                                                                                                                                                                                                                       |
| `paused` | Controlado por `togglePause()` del handle.                                                                                                                                                                                                                                                                                                                                                                            |

Sin plantilla de origen: escrito desde cero, reutilizando el grid/carriles de `01-ranaria-arcade.md` como base y añadiendo el estado de marea (`tideLevel: number`, `unbankedScore: number`) por encima.

```sql
-- Solo resetea stats, el slug ya existe:
update games set best = 0, plays = '0' where id = 'ranaria';
```

## Implementation plan

1. Crear `lib/games/ranaria-engine.ts` con el esqueleto: `export const createRanariaEngine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ... }`, constantes `W = 800`, `H = 600`, grid de `CELL = 40` (20 columnas × 15 filas, con la fila de salida marcada como "orilla segura"), listeners de teclado (`ArrowUp/Down/Left/Right`) con `CONTROL_CODES`, y un `requestAnimationFrame` vacío. El archivo debe compilar aunque el juego no haga nada todavía.
2. Escribir la lógica de juego dentro del closure: posición de la rana en grid, carriles de tráfico y de río (troncos/tortugas, igual base que `02-ranaria-progresion.md`), estado `tideLevel` (0 a 1, sube de forma constante mientras la rana está fuera de la orilla de salida, se resetea a 0 al volver a bancar), `unbankedScore` (acumulado del intento en curso), `update(dt)` (mueve coches/troncos/tortugas y `tideLevel`, detecta colisión con coche/agua sin soporte → resta vida y pierde `unbankedScore`, detecta `tideLevel >= 1` mientras la rana no está en la orilla → mismo efecto de "atrapada por la marea", detecta llegada de la rana a la fila de salida → banca `unbankedScore` dentro de `score` real, lo resetea a 0 y resetea `tideLevel`), y `draw()` (asfalto, río con nivel de agua visualmente más alto según `tideLevel`, troncos/tortugas, rana, HUD interno con `unbankedScore` "en riesgo" claramente diferenciado del `score` bancado, barra de marea, overlay de `GAME OVER`).
3. Añadir `paused`, `lastSnapshot` y `maybeEmit()` (deduplica el `onChange`, comparando solo los campos del `GameSnapshot` — `unbankedScore`/`tideLevel` no forman parte de él y no disparan `onChange` por sí solos), llamado en cada salida temprana de `update()`. Devolver el `GameEngineHandle`: `togglePause`, `forceGameOver`, `restart` (reset completo de vidas, score bancado, `unbankedScore` y `tideLevel`), `destroy` (cancela el rAF y quita los listeners de teclado).
4. Registrar `createRanariaEngine` en `ENGINES` (`components/GamePlayer.tsx`). Con esto el juego ya es jugable en `/juegos/ranaria/jugar`.
5. (Omitido) `.cover-rana` ya existe en `app/globals.css:840` — no se toca.
6. Escribir la migración `supabase/migrations/<timestamp>_reset_stats_ranaria.sql` con el `UPDATE` de la sección Data model, aplicarla con `mcp__supabase__apply_migration`, y verificar con `mcp__supabase__execute_sql` que la fila `ranaria` quedó con `best = 0` y `plays = '0'`.

## Acceptance criteria

- [ ] `/juegos/ranaria/jugar` carga el motor real (ya no cae al mockup estático de `GamePlayer`).
- [ ] Los botones PAUSA, FIN y JUGAR DE NUEVO del HUD de React responden correctamente.
- [ ] El HUD de React (puntuación bancada, vidas, nivel fijo en 1) refleja el `GameSnapshot` en tiempo real; el HUD interno del canvas muestra además `unbankedScore` y una barra de marea que ninguno de los dos otros valores del `GameSnapshot` expone.
- [ ] Cruzar una fila de tráfico nueva hacia adelante suma exactamente 10 puntos a `unbankedScore`; tocar un nenúfar del río nuevo en el intento actual suma exactamente 30 puntos a `unbankedScore`.
- [ ] `score` (el campo del `GameSnapshot`) solo aumenta en el instante exacto en que la rana pisa la fila de orilla de salida con vidas > 0, y lo hace sumando el `unbankedScore` completo del intento en curso.
- [ ] `tideLevel` sube de forma continua y perceptible mientras la rana está fuera de la orilla, y se resetea a 0 en el mismo instante en que se banca el score.
- [ ] Colisionar con un coche, caer al agua sin soporte, o dejar que `tideLevel` llegue a 1 mientras la rana sigue fuera de la orilla resta exactamente una vida y pone `unbankedScore` a 0 sin tocar el `score` ya bancado.
- [ ] Llegar a 0 vidas termina la partida (`status: 'gameover'`), sin bancar el `unbankedScore` pendiente del último intento.
- [ ] Guardar la puntuación al final de la partida inserta una fila real en `scores` con el `score` bancado, nunca con puntos en riesgo pendientes (verificable con `mcp__supabase__execute_sql`).
- [ ] La puntuación guardada aparece en `/juegos/ranaria` y en la pestaña correspondiente de `/salon-de-la-fama`.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `ranaria` reflejan los agregados reales de `game_stats` una vez hay al menos una puntuación.
- [ ] Desmontar la página de juego (salir o navegar fuera) no deja `requestAnimationFrame` ni listeners de teclado vivos.
- [ ] `npm run build` completa sin errores de tipos.

## Decisions taken and discarded

- **Sí:** reutilizar el slug `ranaria` ya sembrado en vez de crear uno nuevo, mismo criterio que las otras dos variantes.
- **Sí:** `score` del `GameSnapshot` es siempre el valor bancado/confirmado, nunca el "en riesgo" — mantiene la semántica de leaderboard (`scores.score`) como progreso irreversible, sin necesitar ajustar el esquema de Supabase para exponer un segundo número.
- **Sí:** `unbankedScore`/`tideLevel` viven solo en el estado interno del motor y se dibujan en el HUD del canvas, sin pasar por `GameSnapshot` — evita inflar la interfaz genérica de `lib/games/types.ts` por una mecánica de un solo juego.
- **Sí:** `lives` real (empieza en 3) — necesario para que el riesgo tenga consecuencias graduales en vez de terminar la partida al primer fallo, a diferencia de la variante arcade puro.
- **No:** `level` real con niveles discretos — a diferencia de `02-ranaria-progresion.md`, aquí el eje de progresión es la marea y el push-your-luck, no una escalera de niveles; añadir niveles reales encima diluiría el foco del twist.
- **Sí:** perder `unbankedScore` completo (no parcial) al fallar un intento — es lo que hace la decisión de "seguir avanzando vs. volver" real; un descuento parcial suavizaría demasiado el riesgo.
- **Sí:** la marea sube de forma constante mientras la rana está fuera de la orilla, sin pausarse aunque la rana esté momentáneamente segura sobre un nenúfar o tronco — mantiene presión de tiempo constante, es la fuente principal de tensión de esta variante.
- **No:** posibilidad de bancar parcialmente sin volver del todo a la orilla (p. ej. un nenúfar "banco intermedio") — se descarta para mantener el ciclo simple de ida-y-vuelta; posible extensión futura, no de esta jam.
- **No:** assets externos (sprites/sonido) — todo se dibuja con primitivas de canvas, igual que las otras dos variantes.

## Identified risks

- **Fuga de `requestAnimationFrame` o listeners si `destroy()` queda incompleto:** cada navegación a `/juegos/ranaria/jugar` sin limpiar deja un loop corriendo en segundo plano. Mitigación: `destroy()` cancela el rAF guardado y remueve exactamente los mismos listeners de teclado que se añadieron.
- **`onChange` disparado en cada frame si falta la deduplicación:** especialmente sensible aquí porque `tideLevel` cambia cada frame pero no forma parte del `GameSnapshot` — sin `maybeEmit()` comparando solo los campos reales del snapshot, es fácil confundirse y disparar `onChange` en cada tick de marea. Mitigación: comparar únicamente `score`/`lives`/`level`/`status`/`paused` contra `lastSnapshot`.
- **HUD duplicado o inconsistente entre canvas y React:** el `unbankedScore`/`tideLevel` solo existen en el HUD interno; si no queda claro visualmente que ese número es distinto del `score` de React (que puede mostrarse en 0 mientras el jugador ya acumuló 200 puntos en riesgo), el jugador puede interpretar mal su progreso. Mitigación: diferenciar tipográficamente ambos números en el HUD interno del canvas.
- **Marea injusta si sube durante la pausa:** si `tideLevel` sigue avanzando mientras `paused === true`, un jugador que pausa para leer el HUD puede perder el intento sin haber podido reaccionar. Mitigación: `update(dt)` debe retornar temprano (sin avanzar `tideLevel` ni ninguna otra física) cuando `paused` está activo, igual que el resto de física del motor.
- **Balance del ritmo de marea:** si sube demasiado rápido, ningún intento profundo en el río es viable; si sube demasiado lento, el riesgo desaparece y la variante colapsa a la arcade pura. Mitigación: la velocidad de subida se ajusta en playtesting durante la implementación, no es un valor cerrado en este spec.
