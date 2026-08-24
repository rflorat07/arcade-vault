# Game jam — Frogger

**Tema recibido:** "Frogger — Cruza la carretera y el río sin convertirte en papilla."

**Juego elegido:** `ranaria` (RANARIA) — ya sembrado en `supabase/migrations/20260805000000_games_and_scores.sql` (`cat: ARCADE`, `color: green`, `cover: cover-rana`, ya con su CSS en `app/globals.css:840`), sin motor registrado en `ENGINES` (`components/GamePlayer.tsx`). Su descripción larga ya sembrada — "Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo." — es literalmente Frogger, así que se reutiliza el slug en vez de crear uno nuevo, mismo precedente que SPEC 07 (Tetris vs. `caida`, decisión de no reutilizar) y SPEC 09 (Snake vs. `serpentina`, decisión de sí reutilizar). Aquí el fit es tan directo que no reutilizarlo dejaría una fila del catálogo huérfana sin motivo.

## Rúbrica de encaje (Fase 2)

Los tres criterios eliminatorios se cumplen sin ambigüedad para cualquier variante de Frogger:

1. **Canvas 800×600:** grid discreto de 40px (20 columnas × 15 filas) cabe exacto sin reescalar.
2. **Teclado, un jugador, sin red:** movimiento de la rana por flechas, sesión local, sin estado compartido.
3. **Score numérico acumulativo comparable:** puntos por avance de fila/nenúfar alcanzado, siempre mayor-es-mejor — no hay inversión de score ni resultado binario de enfrentamiento (`VERSUS` descartado por diseño).

Desempate del resto de la rúbrica: partida corta (1-3 min por intento), framework-free en rAF (sin dependencias nuevas), cover ya existe (`cover-rana`) así que no consume trabajo de `/frontend-design`, y diversifica dentro de `ARCADE` con una mecánica de grid/timing que ninguno de los 4 motores ya registrados (`asteroids`, `tetris`, `arkanoid`, `serpentina`) cubre.

## Las tres variantes

| #   | Variante       | Archivo                    | Esfuerzo   | Eje que la diferencia                                                                                                       | Riesgo principal                                                                                          |
| --- | -------------- | -------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Arcade puro    | `01-ranaria-arcade.md`     | Bajo       | Solo tráfico infinito, sin río; `lives`/`level` fijos en 1; dificultad continua atada al score                              | Rampa de dificultad mal calibrada (imposible o aburrida)                                                  |
| 2   | Con progresión | `02-ranaria-progresion.md` | Medio      | Frogger clásico completo: río con troncos/tortugas, vidas y niveles reales (5 nenúfares por nivel, progreso permanente)     | Desbalance entre velocidad de niveles altos y timer decreciente                                           |
| 3   | Twist mecánico | `03-ranaria-marea.md`      | Medio/Alto | Marea creciente + banca de riesgo/recompensa: los puntos de un intento solo se confirman si la rana vuelve viva a la orilla | Balance del ritmo de marea (ni trivial ni imposible) y claridad del HUD entre score bancado y "en riesgo" |

## Recomendación

Se recomienda **`02-ranaria-progresion.md`** para implementar primero. Es la que más fielmente cumple la descripción ya sembrada del catálogo (coches + troncos + nenúfares + timer), sigue un patrón de vidas/niveles ya validado en el repo (calcado de `08-arkanoid.md`, SPEC implementado), y ofrece la sesión de juego más reconocible como "Frogger" para alguien que llega a `/biblioteca` sin contexto — maximiza el ratio entre fidelidad al tema de la jam y riesgo de implementación. La variante arcade (`01`) es la apuesta segura si se prioriza velocidad de entrega sobre fidelidad; la variante marea (`03`) es la más interesante mecánicamente pero también la que más playtesting de balance necesita antes de sentirse justa.

## Candidatos descartados en la Fase 2

Antes de confirmar `ranaria`/Frogger como único juego de esta corrida, se evaluaron variaciones de tema alternativas y se descartaron sin llegar a diseñar specs:

- **Runner endless genérico ("cruza sin que te atropellen" sin identidad de rana/nenúfares):** descartado por ser un reskin más débil del mismo Frogger sin aportar nada — la variante `01-ranaria-arcade.md` ya cubre ese extremo de esfuerzo bajo dentro del mismo juego, sin necesidad de un slug o tema aparte.
- **Frogger cooperativo/dos ranas en paralelo:** descartado de raíz por el criterio eliminatorio #3 (`VERSUS` no mapea a `scores.score` de una columna), coherente con `juego-sugerido-duelo-pixel.md` (memoria, descartado 2026-08-06 por el mismo motivo).
- **Slug nuevo en vez de reutilizar `ranaria`:** descartado — el slug ya sembrado encaja de forma tan directa con el tema recibido que crear uno nuevo dejaría una fila huérfana en el catálogo sin motivo real, a diferencia de los casos Tetris/Arkanoid donde sí había una razón explícita para no reutilizar `caida`/`bloque-buster`.

No se reabre ningún slug con veredicto `descartado` en memoria — `ranaria` estaba `pospuesto` (no `descartado`), y el motivo de la pausa ("no diversifica categoría, ya hay 3 ARCADE") sigue siendo cierto hoy, pero queda superado por venir explícitamente pedido por tema de jam: cuando el tema recibido _es_ Frogger, la razón de "buscar más variedad" deja de aplicar como criterio de exclusión.

## Handoff

Elegí una variante → cópiala a `specs/<NN>-ranaria.md` (siguiente número libre de la secuencia global, hoy sería `10-ranaria.md`) → cambia `Status` a `Approved` → `/spec-impl 10-ranaria`.
