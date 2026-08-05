# Plantilla para un spec de juego

Este archivo es la referencia que consulta `/spec-juego` al generar specs. Cada sección explica su propósito y trae ya la parte que es igual en cualquier juego nuevo — **no es texto para copiar literal**, es la forma que debe respetar el spec, adaptada a los datos concretos del juego.

---

## Cabecera

```markdown
# SPEC NN — Añadir <TÍTULO DEL JUEGO> al catálogo

> **Status:** Draft
> **Depends on:** SPEC 06
> **Date:** YYYY-MM-DD
> **Objective:** Una sola frase: portar/crear el motor de <juego>, registrarlo y sembrarlo/actualizarlo en el catálogo.
```

Siempre depende de SPEC 06 — es la que dejó el catálogo y el leaderboard data-driven; sin ella no hay dónde enchufar el motor nuevo.

---

## Por qué existe este spec (opcional)

Una frase si el origen no es obvio: de qué plantilla de `references/templates/started-games/` viene, o por qué se escribe desde cero. Omitir si no aporta nada.

---

## Scope

```markdown
## Scope

**In:**

- Motor `lib/games/<slug>-engine.ts` implementando `GameEngineFactory` (`lib/games/types.ts`).
- Registro de `create<X>Engine` en `ENGINES` (`components/GamePlayer.tsx`).
- (Solo si el juego es nuevo) Bloque `.cover-<slug>` en `app/globals.css`, diseñado con `/frontend-design`.
- (Solo si el juego es nuevo) Migración `supabase/migrations/<timestamp>_add_game_<slug>.sql` con el `INSERT INTO games`.
- (Solo si el juego ya existe en el catálogo) Migración `supabase/migrations/<timestamp>_reset_stats_<slug>.sql` con `UPDATE games SET best = 0, plays = '0' WHERE id = '<slug>'`.
- Aplicar la migración al proyecto remoto vía `mcp__supabase__apply_migration` y dejarla versionada en el repo.

**Out of scope (para specs futuros):**

- Cualquier cambio en `lib/supabase/queries.ts`, componentes de listado (`Library`, `Home`, `HallOfFame`, `GameCard`, `GameDetail`) o rutas bajo `app/` — ya son data-driven desde SPEC 06 y recogen el juego nuevo sin tocarlos.
- Autenticación real / asociar puntuaciones a un usuario — sigue fuera de alcance desde SPEC 06.
- <lo que el usuario decidió posponer en la Fase 2: sonido, multijugador, dificultad no portada, etc.>
```

---

## Data model

Siempre estas tres piezas, con los valores reales del juego:

````markdown
## Data model

```ts
// lib/games/<slug>-engine.ts
export const create<X>Engine: GameEngineFactory = (canvas, onChange) => { ... };
```

Mapeo a `GameSnapshot` (`lib/games/types.ts`, no cambia de forma):

| Campo  | Significado en este juego                    |
| ------ | -------------------------------------------- |
| score  | ...                                          |
| lives  | ... (fijo en N si el juego no tiene vidas)   |
| level  | ... (fijo en 1 si el juego no tiene niveles) |
| status | 'playing' \| 'gameover'                      |
| paused | ...                                          |

```sql
-- Solo si el juego es nuevo:
insert into games (id, title, short, long, cat, cover, color, best, plays)
values ('<slug>', '<TITLE>', '<short>', '<long>', '<CAT>', 'cover-<slug>', '<color>', 0, '0');

-- Solo si el juego ya existe en el catálogo:
update games set best = 0, plays = '0' where id = '<slug>';
```
````

Si el juego viene de una plantilla, referencia el archivo de origen: _"Portado de `references/templates/started-games/<carpeta>/game.js`"_.

---

## Implementation plan

Plan canónico de 6 pasos, cada uno dejando el sistema funcional. Omite el paso 5 si el cover ya existe, y ajusta el paso 6 al `INSERT`/`UPDATE` que corresponda:

```markdown
## Implementation plan

1. Crear `lib/games/<slug>-engine.ts` con el esqueleto: `export const create<X>Engine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ... }`, constantes `W = 800`, `H = 600`, listeners de teclado con `CONTROL_CODES`, y un `requestAnimationFrame` vacío. El archivo debe compilar aunque el juego no haga nada todavía.
2. Portar o escribir la lógica de juego dentro del closure: estado, `update(dt)`, `draw()`. Si viene de una plantilla, seguir el checklist de `references/motor.md` de la skill `spec-juego` (mover clases/estado global al closure, tipar, nombrar handlers).
3. Añadir `paused`, `lastSnapshot` y `maybeEmit()` (deduplica el `onChange`), llamado en cada salida temprana de `update()`. Devolver el `GameEngineHandle`: `togglePause`, `forceGameOver`, `restart`, `destroy` (cancela el rAF y quita los listeners).
4. Registrar `create<X>Engine` en `ENGINES` (`components/GamePlayer.tsx`). Con esto el juego ya es jugable en `/juegos/<slug>/jugar`.
5. (Solo si el juego es nuevo) Diseñar `.cover-<slug>` en `app/globals.css` con `/frontend-design`, siguiendo el patrón de las portadas existentes (gradiente base + `::after`/`::before` con `filter: drop-shadow`).
6. Escribir la migración (`INSERT` o `UPDATE` según corresponda), aplicarla con `mcp__supabase__apply_migration`, y verificar con `mcp__supabase__execute_sql` que la fila quedó como se espera.
```

---

## Acceptance criteria

Base reutilizable — añade o quita ítems según lo que decidió el usuario en la Fase 2:

```markdown
## Acceptance criteria

- [ ] `/juegos/<slug>/jugar` carga el motor real (ya no cae al mockup estático de `GamePlayer`).
- [ ] Los botones PAUSA, FIN y JUGAR DE NUEVO responden correctamente.
- [ ] El HUD de React (puntuación, vidas, nivel) refleja el `GameSnapshot` en tiempo real.
- [ ] Guardar la puntuación al final de la partida inserta una fila real en `scores` (verificable con `mcp__supabase__execute_sql`).
- [ ] La puntuación guardada aparece en `/juegos/<slug>` y en la pestaña correspondiente de `/salon-de-la-fama`.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `<slug>` reflejan los agregados reales de `game_stats` una vez hay al menos una puntuación.
- [ ] Desmontar la página de juego (salir o navegar fuera) no deja `requestAnimationFrame` ni listeners de teclado vivos.
- [ ] `npm run build` completa sin errores de tipos.
```

---

## Decisions taken and discarded

Registrar aquí las decisiones tomadas en la Fase 2: mapeo de `GameSnapshot`, reglas de puntuación, controles, qué se dejó fuera de alcance. Formato `**Sí:** ... / **No:** ...` con la razón, igual que cualquier spec del repo.

---

## Identified risks

Riesgos recurrentes en este tipo de spec — incluir los que apliquen:

```markdown
## Identified risks

- **Fuga de `requestAnimationFrame` o listeners si `destroy()` queda incompleto:** cada navegación a `/juegos/<slug>/jugar` sin limpiar deja un loop corriendo en segundo plano. Mitigación: `destroy()` cancela el rAF guardado y remueve exactamente los mismos listeners que se añadieron.
- **`onChange` disparado en cada frame si falta la deduplicación:** sin `maybeEmit()` comparando contra `lastSnapshot`, cada `setState` de React corre a 60fps. Mitigación: comparar campo a campo antes de llamar `onChange`.
- **HUD duplicado entre canvas y React:** si el motor porta el `drawHUD()` original del `game.js`, el marcador se ve dos veces. Mitigación: decidir explícitamente en la Fase 2 si el motor dibuja su propio HUD o lo deja solo al JSX de `GamePlayer`.
- (Solo si hay assets externos) **Arranque asíncrono roto si se desmonta antes de cargar:** `destroy()` debe ser seguro aunque el spritesheet/audio no haya terminado de cargar cuando el componente se desmonta.
```
