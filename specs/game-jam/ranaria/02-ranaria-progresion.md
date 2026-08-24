# SPEC NN — Añadir RANARIA al catálogo (variante progresión)

> **Status:** Draft
> **Depends on:** SPEC 06
> **Date:** 2026-08-24
> **Objective:** Escribir desde cero un motor de Frogger clásico completo (carriles de tráfico + río con troncos/tortugas, vidas y niveles reales) en `lib/games/ranaria-engine.ts`, registrarlo en `GamePlayer` y actualizar los stats mock de la fila ya sembrada `ranaria` en el catálogo.

## Por qué existe este spec

Nace del tema de jam "Frogger — cruza la carretera y el río sin convertirte en papilla". El slug `ranaria` ya está sembrado por `supabase/migrations/20260805000000_games_and_scores.sql` (título `RANARIA`, `cat: ARCADE`, `color: green`, `cover: cover-rana`, ya con su CSS en `app/globals.css:840`) y su descripción larga ya menciona explícitamente "coches a toda velocidad" y "troncos a la deriva en el río" — esta variante es la que más fielmente cumple esa descripción sembrada, reutilizando el slug igual que SPEC 09 (Snake vs. `serpentina`).

Esta es la variante **con progresión** de tres: implementa el Frogger clásico completo — río con troncos/tortugas además del tráfico, vidas reales que decrecen, y niveles reales que avanzan al llenar los 5 nenúfares (patrón calcado de Arkanoid, SPEC 08). Ver `01-ranaria-arcade.md` (solo tráfico, sin río, sin vidas/niveles reales — esfuerzo bajo) y `03-ranaria-marea.md` (mecánica de riesgo/recompensa con marea, sin niveles discretos) para las otras dos variantes de este mismo juego.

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
- La variante arcade puro sin río, sin vidas/niveles reales de `01-ranaria-arcade.md`.
- La mecánica de marea/banca de riesgo-recompensa de `03-ranaria-marea.md`.
- Sonido/música.
- Power-ups, bonus temporales, multijugador.

## Data model

```ts
// lib/games/ranaria-engine.ts
export const createRanariaEngine: GameEngineFactory = (canvas, onChange) => { ... };
```

Mapeo a `GameSnapshot` (`lib/games/types.ts`, no cambia de forma):

| Campo    | Significado en este juego                                                                                                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `score`  | Puntaje acumulado: +10 por cada fila cruzada hacia adelante en el intento actual (igual que la variante arcade), +50 fijos al ocupar un nenúfar vacío, +bonus de tiempo restante (`floor(timeLeft) * 2`) al completar el nivel entero (los 5 nenúfares llenos). |
| `lives`  | Vidas reales, inicia en `3`; se pierde una al colisionar con un coche, caer al agua (fuera de tronco/tortuga o tortuga sumergida), o agotar el timer del intento — la rana vuelve a la fila de salida sin resetear los nenúfares ya llenos.                     |
| `level`  | Nivel real, inicia en `1`; avanza al llenar los 5 nenúfares del nivel actual. Cada nivel sube la velocidad de carriles/río y reduce el timer inicial (p. ej. `timer = max(20, 60 - level * 5)`). Sin techo — sigue subiendo indefinidamente.                    |
| `status` | `'playing' \| 'gameover'` — game over cuando `lives` llega a 0.                                                                                                                                                                                                 |
| `paused` | Controlado por `togglePause()` del handle.                                                                                                                                                                                                                      |

Sin plantilla de origen: escrito desde cero siguiendo el patrón de vidas/niveles de `lib/games/arkanoid-engine.ts`.

```sql
-- Solo resetea stats, el slug ya existe:
update games set best = 0, plays = '0' where id = 'ranaria';
```

## Implementation plan

1. Crear `lib/games/ranaria-engine.ts` con el esqueleto: `export const createRanariaEngine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ... }`, constantes `W = 800`, `H = 600`, grid de `CELL = 40` (20 columnas × 15 filas: 5 filas de tráfico, 1 fila de banda central segura, 5 filas de río, 1 fila de nenúfares, filas de salida/relleno), listeners de teclado (`ArrowUp/Down/Left/Right`) con `CONTROL_CODES`, y un `requestAnimationFrame` vacío. El archivo debe compilar aunque el juego no haga nada todavía.
2. Escribir la lógica de juego dentro del closure: posición de la rana en grid, generación de carriles de tráfico (igual que la variante arcade), generación de carriles de río (troncos de longitud variable y tortugas que se sumergen periódicamente, cada carril con dirección y velocidad propia), 5 nenúfares fijos en la fila superior con estado ocupado/vacío, timer del intento actual, `update(dt)` (mueve coches/troncos/tortugas, arrastra a la rana con la velocidad del tronco/tortuga cuando está montada, detecta colisión con coche o caída al agua, detecta llegada a un nenúfar vacío, decrementa el timer y resta una vida al agotarse, avanza de nivel al llenar los 5 nenúfares), y `draw()` (asfalto, río, troncos/tortugas, nenúfares con su estado, rana, HUD interno con score/vidas como iconos de rana/nivel/barra de timer, overlays de `GAME OVER` y de nivel completado).
3. Añadir `paused`, `lastSnapshot` y `maybeEmit()` (deduplica el `onChange`), llamado en cada salida temprana de `update()`. Devolver el `GameEngineHandle`: `togglePause`, `forceGameOver`, `restart` (reset completo de vidas, nivel, score y nenúfares), `destroy` (cancela el rAF y quita los listeners de teclado).
4. Registrar `createRanariaEngine` en `ENGINES` (`components/GamePlayer.tsx`). Con esto el juego ya es jugable en `/juegos/ranaria/jugar`.
5. (Omitido) `.cover-rana` ya existe en `app/globals.css:840` — no se toca.
6. Escribir la migración `supabase/migrations/<timestamp>_reset_stats_ranaria.sql` con el `UPDATE` de la sección Data model, aplicarla con `mcp__supabase__apply_migration`, y verificar con `mcp__supabase__execute_sql` que la fila `ranaria` quedó con `best = 0` y `plays = '0'`.

## Acceptance criteria

- [ ] `/juegos/ranaria/jugar` carga el motor real (ya no cae al mockup estático de `GamePlayer`).
- [ ] Los botones PAUSA, FIN y JUGAR DE NUEVO del HUD de React responden correctamente.
- [ ] El HUD de React (puntuación, vidas, nivel) refleja el `GameSnapshot` en tiempo real, en paralelo al HUD dibujado dentro del canvas.
- [ ] La rana se mueve exactamente una celda del grid por pulsación de flecha; al montar un tronco/tortuga se desplaza horizontalmente con su velocidad sin input adicional.
- [ ] Cruzar una fila de carril nueva hacia adelante suma exactamente 10 puntos; ocupar un nenúfar vacío suma exactamente 50 puntos.
- [ ] Colisionar con un coche, caer al agua sin tronco/tortuga bajo la rana, o agotar el timer del intento resta exactamente una vida y devuelve la rana a la fila de salida sin vaciar los nenúfares ya ocupados.
- [ ] Llenar los 5 nenúfares de un nivel suma el bonus de tiempo restante, reinicia los nenúfares a vacío y avanza `level` en 1 con velocidad de carriles/río mayor y timer inicial menor.
- [ ] Llegar a 0 vidas termina la partida (`status: 'gameover'`).
- [ ] Guardar la puntuación al final de la partida inserta una fila real en `scores` (verificable con `mcp__supabase__execute_sql`).
- [ ] La puntuación guardada aparece en `/juegos/ranaria` y en la pestaña correspondiente de `/salon-de-la-fama`.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `ranaria` reflejan los agregados reales de `game_stats` una vez hay al menos una puntuación.
- [ ] Desmontar la página de juego (salir o navegar fuera) no deja `requestAnimationFrame` ni listeners de teclado vivos.
- [ ] `npm run build` completa sin errores de tipos.

## Decisions taken and discarded

- **Sí:** reutilizar el slug `ranaria` ya sembrado en vez de crear uno nuevo — su descripción larga ya menciona coches y troncos explícitamente, es la variante más fiel a lo sembrado.
- **Sí:** `lives` y `level` expuestos reales (patrón Arkanoid, SPEC 08), a diferencia de la variante arcade puro que los fija en 1.
- **Sí:** el timer por intento (no por nivel completo) obliga a mantener presión constante — se eligió sobre un timer único por nivel para que perder una vida no signifique perder también el progreso de tiempo de los nenúfares ya llenos.
- **Sí:** conservar HUD interno del canvas (score/vidas/nivel/timer + overlays), igual que Arkanoid y Asteroids — con río y tráfico simultáneos el jugador necesita feedback inmediato sin depender del HUD externo.
- **No:** resetear los nenúfares ya ocupados al perder una vida — solo se resetean al completar el nivel o al game over total, para que perder una vida no se sienta como retroceder todo el nivel.
- **Sí:** las tortugas se sumergen periódicamente (ciclo visible antes de sumergirse) en vez de ser siempre sólidas — añade el segundo peligro característico de Frogger sin necesitar más carriles.
- **No:** cocodrilos disfrazados de nenúfar u otras variantes de peligro del río — se deja fuera para no inflar el alcance de esta variante ya media; posible extensión futura de este mismo spec, no de esta jam.
- **No:** assets externos (sprites/sonido) — todo se dibuja con primitivas de canvas, igual que Tetris/Asteroids/Serpentina.

## Identified risks

- **Fuga de `requestAnimationFrame` o listeners si `destroy()` queda incompleto:** cada navegación a `/juegos/ranaria/jugar` sin limpiar deja un loop corriendo en segundo plano. Mitigación: `destroy()` cancela el rAF guardado y remueve exactamente los mismos listeners de teclado que se añadieron.
- **`onChange` disparado en cada frame si falta la deduplicación:** sin `maybeEmit()` comparando contra `lastSnapshot`, cada `setState` de React corre a 60fps aunque solo cambien posiciones de coches/troncos (que no forman parte del snapshot). Mitigación: comparar campo a campo antes de llamar `onChange`.
- **HUD duplicado entre canvas y React:** al conservar el HUD interno (score/vidas/nivel/timer), se ve dos veces junto al HUD externo de `GamePlayer`. Es una decisión explícita documentada arriba (igual que Arkanoid), no un bug a "corregir" sin revisar este spec.
- **Rana "flotando" sobre un tronco que sale del canvas:** si el tronco desaparece por el borde antes de que la rana salte a tierra firme, la rana debe caer al agua igualmente — mitigación: la detección de colisión/soporte se recalcula cada frame contra la posición actual del tronco, no se cachea al momento de montar.
- **Desbalance de dificultad entre niveles:** si `timer = max(20, 60 - level * 5)` baja demasiado rápido frente al aumento de velocidad de carriles/río, niveles altos pueden volverse imposibles de completar. Mitigación: ambos parámetros se ajustan en playtesting durante la implementación, no son valores cerrados en este spec.
