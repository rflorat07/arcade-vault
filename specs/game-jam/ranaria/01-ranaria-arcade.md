# SPEC NN — Añadir RANARIA al catálogo (variante arcade)

> **Status:** Draft
> **Depends on:** SPEC 06
> **Date:** 2026-08-24
> **Objective:** Escribir desde cero un motor de cruce de carriles endless (solo tráfico, sin río) en `lib/games/ranaria-engine.ts`, registrarlo en `GamePlayer` y actualizar los stats mock de la fila ya sembrada `ranaria` en el catálogo.

## Por qué existe este spec

Nace del tema de jam "Frogger — cruza la carretera y el río sin convertirte en papilla". El slug `ranaria` ya está sembrado por `supabase/migrations/20260805000000_games_and_scores.sql` (título `RANARIA`, `cat: ARCADE`, `color: green`, `cover: cover-rana`, ya con su CSS en `app/globals.css:840`) y corresponde sin ambigüedad a Frogger — se reutiliza en vez de sembrar un slug nuevo, mismo precedente que SPEC 09 (Snake vs. `serpentina`).

Esta es la variante **arcade puro** de tres: reduce Frogger a su núcleo más barato de construir — solo carriles de coches, sin río, sin vidas ni niveles reales — priorizando velocidad de implementación sobre fidelidad al original. Ver `02-ranaria-progresion.md` (Frogger clásico completo con vidas/niveles reales y río con troncos) y `03-ranaria-marea.md` (mecánica de riesgo/recompensa con marea) para las otras dos variantes de este mismo juego.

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
- El río con troncos/tortugas y las vidas/niveles reales de `02-ranaria-progresion.md` — esta variante no los implementa, es tráfico puro.
- La mecánica de marea/banca de riesgo-recompensa de `03-ranaria-marea.md`.
- Sonido/música.
- Power-ups, bonus temporales, multijugador.

## Data model

```ts
// lib/games/ranaria-engine.ts
export const createRanariaEngine: GameEngineFactory = (canvas, onChange) => { ... };
```

Mapeo a `GameSnapshot` (`lib/games/types.ts`, no cambia de forma):

| Campo    | Significado en este juego                                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `score`  | Puntaje acumulado por avance: +10 puntos fijos por cada fila de carril cruzada hacia adelante (nunca se resta al retroceder, solo se suma la primera vez que se cruza una fila nueva en el intento actual). Sin bonus, sin combo. |
| `lives`  | Fijo en `1` — el juego no tiene el concepto de vidas: un solo impacto con un coche termina la partida.                                                                                                                            |
| `level`  | Fijo en `1` — no hay niveles discretos; la dificultad sube de forma continua (ver `Decisions`).                                                                                                                                   |
| `status` | `'playing' \| 'gameover'` — game over inmediato al colisionar con un coche.                                                                                                                                                       |
| `paused` | Controlado únicamente por `togglePause()` del handle.                                                                                                                                                                             |

Sin plantilla de origen: escrito desde cero siguiendo el patrón de `lib/games/serpentina-engine.ts` (motor sin assets externos, grid discreto, movimiento por celda).

```sql
-- Solo resetea stats, el slug ya existe:
update games set best = 0, plays = '0' where id = 'ranaria';
```

## Implementation plan

1. Crear `lib/games/ranaria-engine.ts` con el esqueleto: `export const createRanariaEngine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ... }`, constantes `W = 800`, `H = 600`, grid de `CELL = 40` (20 columnas × 15 filas), listeners de teclado (`ArrowUp/Down/Left/Right`) con `CONTROL_CODES`, y un `requestAnimationFrame` vacío. El archivo debe compilar aunque el juego no haga nada todavía.
2. Escribir la lógica de juego dentro del closure: posición de la rana en grid (columna/fila), generación procedural de carriles de tráfico (cada fila tiene una dirección alternante izquierda/derecha, una velocidad base y un hueco entre coches aleatorio dentro de un rango), `update(dt)` (mueve coches, detecta colisión AABB rana-coche, mueve la rana un salto discreto por pulsación de flecha con cooldown anti-repetición, suma +10 al cruzar una fila nueva, dispara `gameover` al colisionar, escala la velocidad global de los carriles en función del score acumulado — p. ej. `speedMultiplier = 1 + score / 500`), y `draw()` (fondo de asfalto con líneas de carril, coches como rectángulos de colores, rana como sprite simple, HUD interno mínimo opcional con el score).
3. Añadir `paused`, `lastSnapshot` y `maybeEmit()` (deduplica el `onChange`), llamado en cada salida temprana de `update()`. Devolver el `GameEngineHandle`: `togglePause`, `forceGameOver`, `restart` (reset de posición, carriles y score a 0), `destroy` (cancela el rAF y quita los listeners de teclado).
4. Registrar `createRanariaEngine` en `ENGINES` (`components/GamePlayer.tsx`). Con esto el juego ya es jugable en `/juegos/ranaria/jugar`.
5. (Omitido) `.cover-rana` ya existe en `app/globals.css:840` — no se toca.
6. Escribir la migración `supabase/migrations/<timestamp>_reset_stats_ranaria.sql` con el `UPDATE` de la sección Data model, aplicarla con `mcp__supabase__apply_migration`, y verificar con `mcp__supabase__execute_sql` que la fila `ranaria` quedó con `best = 0` y `plays = '0'`.

## Acceptance criteria

- [ ] `/juegos/ranaria/jugar` carga el motor real (ya no cae al mockup estático de `GamePlayer`).
- [ ] Los botones PAUSA, FIN y JUGAR DE NUEVO del HUD de React responden correctamente.
- [ ] El HUD de React (puntuación, vidas fijas en 1, nivel fijo en 1) refleja el `GameSnapshot` en tiempo real.
- [ ] La rana se mueve exactamente una celda del grid por pulsación de flecha, sin desplazamiento continuo ni diagonal.
- [ ] Cruzar una fila de carril nueva hacia adelante suma exactamente 10 puntos; retroceder a una fila ya cruzada no resta ni vuelve a sumar.
- [ ] Colisionar con cualquier coche termina la partida inmediatamente (`status: 'gameover'`), sin vidas de repuesto.
- [ ] La velocidad de los coches aumenta de forma perceptible a medida que el score crece (verificable comparando la velocidad al inicio vs. tras cruzar ~20 filas).
- [ ] Guardar la puntuación al final de la partida inserta una fila real en `scores` (verificable con `mcp__supabase__execute_sql`).
- [ ] La puntuación guardada aparece en `/juegos/ranaria` y en la pestaña correspondiente de `/salon-de-la-fama`.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `ranaria` reflejan los agregados reales de `game_stats` una vez hay al menos una puntuación.
- [ ] Desmontar la página de juego (salir o navegar fuera) no deja `requestAnimationFrame` ni listeners de teclado vivos.
- [ ] `npm run build` completa sin errores de tipos.

## Decisions taken and discarded

- **Sí:** reutilizar el slug `ranaria` ya sembrado en vez de crear uno nuevo — corresponde sin ambigüedad a Frogger, mismo precedente que SPEC 09 (Snake).
- **Sí:** `lives` fijo en `1` y `level` fijo en `1` — es la variante de menor esfuerzo, sin HUD interno de vidas/nivel, siguiendo el patrón de `lib/games/tetris-engine.ts` para juegos sin ese concepto.
- **No:** incluir el río con troncos/tortugas del Frogger original — se deja fuera de esta variante para mantener el esfuerzo bajo; vive en `02-ranaria-progresion.md`.
- **Sí:** dificultad continua atada al score (`speedMultiplier = 1 + score / 500`) en vez de niveles discretos — evita mantener una tabla de niveles, coherente con `level` fijo.
- **Sí:** grid discreto de 40px (20×15 celdas en 800×600) con movimiento por pulsación, no analógico — es el modelo de interacción canónico de Frogger y simplifica la detección de colisión a comparación de celda.
- **No:** cooldown de invencibilidad tras spawnear — un solo impacto siempre termina la partida, consistente con `lives` fijo en 1.
- **Sí:** sin HUD interno del canvas más allá de un score opcional — el HUD de React ya cubre score/vidas/nivel, evitando duplicación (a diferencia de Arkanoid, SPEC 08).
- **No:** assets externos (sprites/sonido) — coches y rana se dibujan con primitivas `ctx.fillRect`/`ctx.arc`, igual que Tetris/Asteroids.

## Identified risks

- **Fuga de `requestAnimationFrame` o listeners si `destroy()` queda incompleto:** cada navegación a `/juegos/ranaria/jugar` sin limpiar deja un loop corriendo en segundo plano. Mitigación: `destroy()` cancela el rAF guardado y remueve exactamente los mismos listeners de teclado que se añadieron.
- **`onChange` disparado en cada frame si falta la deduplicación:** sin `maybeEmit()` comparando contra `lastSnapshot`, cada `setState` de React corre a 60fps aunque solo cambien las posiciones de los coches (que no forman parte del snapshot). Mitigación: comparar campo a campo antes de llamar `onChange`.
- **Colisión injusta por movimiento discreto vs. coches continuos:** si el AABB de colisión no compensa el tamaño de celda vs. el ancho real del coche, la rana puede "morir" sin solaparse visualmente. Mitigación: usar el mismo rectángulo para colisión y dibujo.
- **Rampa de dificultad demasiado agresiva o nula:** si `speedMultiplier` crece sin techo, el juego se vuelve imposible pasado cierto score; si no crece lo suficiente, pierde el atractivo arcade. Mitigación: acotar el multiplicador con un máximo razonable (p. ej. ×3) determinado en playtesting durante la implementación.
