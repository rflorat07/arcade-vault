---
name: spec-juego
description: Diseña el spec para añadir un juego jugable a Arcade Vault, portando una plantilla de references/templates/started-games/ o escribiendo el motor desde cero. Cubre motor, registro en GamePlayer, portada CSS y migración del catálogo. Úsala antes de escribir el código de un juego nuevo.
disable-model-invocation: true
argument-hint: 'slug del juego o carpeta de references/templates/started-games/'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(grep:*)
---

# /spec-juego — Diseñador de specs para juegos nuevos

## Session context

Fecha de hoy (úsala para la cabecera del spec, nunca la adivines):
!`date +%F`

Specs que ya existen:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ todavía no existe"`

Plantillas disponibles para portar:
!`ls references/templates/started-games/ 2>/dev/null || echo "No hay carpeta references/templates/started-games/"`

Motores ya implementados:
!`ls lib/games/*.ts 2>/dev/null || echo "No hay motores todavía"`

Motores ya registrados en GamePlayer:
!`grep -n "createAsteroidsEngine\|ENGINES" components/GamePlayer.tsx 2>/dev/null || echo "components/GamePlayer.tsx no existe"`

Migraciones ya aplicadas:
!`ls supabase/migrations/ 2>/dev/null || echo "No hay migraciones todavía"`

---

Esta skill produce el spec para incorporar **un juego jugable** al catálogo de Arcade Vault. **No escribe código.** Tu trabajo es determinar el origen del juego, detectar si ya está sembrado en el catálogo, hacer las preguntas que faltan, y guardar el spec en `specs/`.

## Por qué esta skill es distinta de `/spec`

Desde SPEC 06 la plataforma es data-driven: biblioteca, ficha de juego, Salón de la Fama y el guardado de puntuación leen `games`/`scores`/`game_stats` en Supabase. Añadir un juego jugable ya **no** toca rutas, `lib/supabase/queries.ts` ni los componentes de listado — solo 4 puntos de integración concretos. `/spec` no conoce esta forma; esta skill sí, y por eso genera specs de juego más rápido y más consistentes que ir sección por sección a mano. Lee `references/integracion.md` (en esta misma carpeta) para el detalle exacto de esos 4 puntos y de lo que nunca hay que tocar.

## Fases

Sigue las fases en orden. **Nunca te saltes la Fase 2.** Responde en el idioma del prompt inicial.

### Fase 1 — Contexto y origen del juego

1. Lee `CLAUDE.md`/`AGENTS.md` si existen.
2. Si hay specs previos en la lista de arriba, lee los dos más recientes para heredar numeración, idioma y vocabulario de estados (`Draft`/`Borrador`, etc.).
3. Resuelve `$ARGUMENTS` a un **slug** (ver `## Arguments` más abajo). Si viene vacío, pregunta por el nombre o carpeta del juego.
4. **Determina el origen.** ¿`$ARGUMENTS` nombra o coincide con una carpeta de `references/templates/started-games/`? Si sí:
   - Lee el `game.js` completo de esa carpeta (y `levels.js`/`assets/spritesheet.js`/sonidos si existen).
   - El spec describirá **portar** esa plantilla. Lee `references/motor.md` para el checklist exacto de transformación.
     Si no hay plantilla correspondiente: el spec describirá un motor **escrito desde cero**, calcado del patrón de `lib/games/asteroids-engine.ts` (también documentado en `references/motor.md`).
5. **Determina si el juego ya existe en el catálogo.** Los 9 ids ya sembrados por `supabase/migrations/20260805000000_games_and_scores.sql` son: `bloque-buster`, `caida`, `serpentina`, `gloton`, `invasores`, `rocas`, `asteroids`, `ranaria`, `duelo-pixel`. Presta atención especial: por su temática, `03-tetris` corresponde al juego ya sembrado `caida`, y `04-arkanoid` corresponde a `bloque-buster` — confírmalo con el usuario en vez de asumirlo a ciegas si el nombre de la carpeta no calza obvio con ningún id.
   - **Si el slug ya existe en el catálogo:** el juego ya tiene fila en `games` (con mock de `best`/`plays`), ya tiene cover CSS, y probablemente ya aparece en `ENGINES` con el motor placeholder inexistente (cae al mockup estático de `GamePlayer`). El spec **no** propone `INSERT` ni cover nuevo — propone un `UPDATE games SET best = 0, plays = '0' WHERE id = '<slug>'` para que los agregados reales de `game_stats` sustituyan al mock en cuanto haya la primera puntuación real.
   - **Si el slug es nuevo:** el spec cubre los 4 puntos de integración completos: motor, registro, cover, `INSERT` en `games`.

### Fase 2 — Preguntas

Usa `AskUserQuestion` en bloques de 3 a 5, con tu recomendación marcada primero. No sigas a la Fase 3 sin cerrar estas categorías:

- **Metadatos de catálogo** (solo si el juego es nuevo): `title`, `short`, `long`, `cat` — debe ser uno de `ARCADE`/`PUZZLE`/`SHOOTER`/`VERSUS` (así lo exige el `CHECK` de la migración) —, `color` — uno de `cyan`/`magenta`/`yellow`/`green`. Si el juego ya existe, omite esta categoría: los metadatos ya están sembrados.
- **Mapeo al `GameSnapshot`.** El contrato (`lib/games/types.ts`) es fijo: `score`, `lives`, `level`, `status: 'playing'|'gameover'`, `paused`. Pregunta qué significa cada campo en este juego concreto. Ejemplos reales: Tetris no tiene vidas (¿`lives` fijo en 1, o se omite el HUD de vidas?); Arkanoid no tiene niveles infinitos (¿`level` es el número de nivel de `levels.js`, o queda fijo en 1?).
- **Controles.** Qué teclas usa el juego y cuáles deben entrar en `CONTROL_CODES` (las que necesitan `preventDefault()` para no hacer scroll de la página, p. ej. flechas y espacio).
- **Assets externos.** Si la plantilla trae PNG/MP3 (como `04-arkanoid`), dónde viven en `public/` y cómo se retrasa el arranque del `requestAnimationFrame` hasta que terminen de cargar.
- **Reglas de puntuación.** Qué acción suma cuántos puntos — esto alimenta criterios de aceptación verificables ("romper un bloque suma exactamente 10 puntos").
- **Fuera de alcance.** Cualquier cosa que el usuario mencione y convenga posponer (multijugador, sonido, dificultad progresiva no portada, etc.).

Si detectas que el usuario quiere abrir algo grande (p. ej. "y que además tenga modo torneo"), señala que eso merece su propio spec y pregunta si queda fuera de este.

### Fase 3 — Escribir el spec

Lee `template.md` (en esta misma carpeta) — define la forma exacta a seguir, con las secciones ya orientadas a un spec de juego (motor, registro, cover, migración).

Si la Fase 2 quedó completa sin nada por asumir, escribe el spec entero de una sola vez y pasa directo a la Fase 4 — no muestres borrador por confirmar. Si algo quedó impreciso, desarrolla sección por sección, mostrando cada una y esperando confirmación antes de seguir (mismo criterio que usa `/spec`).

### Fase 4 — Guardar el spec

1. Número siguiente: el mayor número existente en `specs/` + 1, con dos dígitos. Si `specs/` está vacía, empieza en `01-`.
2. Slug kebab-case (normalmente el mismo slug del juego, p. ej. `caida-tetris` si hace falta distinguirlo del feature genérico).
3. Fecha: la del session context de arriba. Nunca la inventes.
4. Escribe el archivo en `specs/NN-slug.md`. No pidas permiso para el nombre — anúncialo en la confirmación final. Solo pregunta si el archivo destino ya existe.
5. Estado `Draft` (o el equivalente que usen los specs existentes de este repo). Nunca lo marques `Approved` tú.
6. Confirma al usuario: ruta del archivo, recordatorio de que está en `Draft`, y que el siguiente paso es `/spec-impl NN-slug`. **Para ahí.** No propongas implementar, no escribas código.

## Hard rules

- **Nunca escribas código ni toques Supabase durante esta skill.** Solo el `.md` del spec al final.
- **Nunca propongas implementar después de guardar.** Tu trabajo termina al escribir el archivo.
- **El plan de implementación generado solo cubre los 4 puntos de integración aplicables — nada más de la app.** Si el spec que estás por escribir menciona tocar `lib/supabase/queries.ts`, `components/Library.tsx`, `components/HallOfFame.tsx` o las rutas bajo `app/juegos/`, es un error: eso ya es data-driven desde SPEC 06 y no requiere cambios.
- **El canvas siempre es 800×600.** Está hardcodeado en `components/GamePlayer.tsx` (`<canvas width={800} height={600}>`) y debe coincidir con `W`/`H` del motor.
- **La migración del catálogo siempre queda versionada en `supabase/migrations/`**, además de aplicarse con `mcp__supabase__apply_migration` (mismo patrón que dejó SPEC 06) — nunca solo `execute_sql` sin dejar rastro en el repo.
- **El paso de la portada siempre invoca `/frontend-design`** para el bloque `.cover-<slug>` — lo exige `CLAUDE.md` para cualquier trabajo de UI.
- **Nunca asumas decisiones que el usuario no confirmó.** Si falta información, pregúntala en la Fase 2.

## Arguments

`$ARGUMENTS` puede ser un **slug de juego** (`serpentina`, `caida`) o el **nombre de una carpeta** de `references/templates/started-games/` (`03-tetris`, `04-arkanoid`). Resuélvelo así:

- Si coincide con el nombre de una carpeta de plantillas (con o sin el prefijo numérico), trátalo como esa plantilla y determina a qué slug de catálogo corresponde (Fase 1, paso 5).
- Si no coincide con ninguna carpeta, trátalo directamente como el slug del juego a crear o actualizar.
- Si viene vacío, pregunta si se parte de una plantilla existente o de un juego nuevo desde cero, mostrando la lista de plantillas disponibles del session context.

## Comportamiento esperado

```
/spec-juego 03-tetris

  Fase 1  →  Encuentra references/templates/started-games/03-tetris/game.js
             Detecta que corresponde al slug ya sembrado "caida"
             → el spec propondrá UPDATE, no INSERT; sin cover nuevo
  Fase 2  →  Pregunta mapeo de GameSnapshot (sin vidas), controles, reglas de puntuación
  Fase 3  →  Escribe el spec completo (ya con toda la info) siguiendo template.md
  Fase 4  →  Guarda specs/07-caida-tetris.md en Draft
             Recuerda: siguiente paso es /spec-impl 07-caida-tetris

/spec-juego pixel-runner   (juego nuevo, sin plantilla, sin fila en catálogo)

  Fase 1  →  No hay carpeta de plantilla con ese nombre → motor desde cero
             Slug no está en los 9 ids sembrados → juego nuevo
  Fase 2  →  Pregunta título/short/long/cat/color, mapeo de GameSnapshot,
             controles, reglas de puntuación
  Fase 3  →  Escribe el spec completo
  Fase 4  →  Guarda specs/07-pixel-runner.md en Draft
```
