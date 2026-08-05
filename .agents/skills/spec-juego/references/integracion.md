# Referencia: los 4 puntos de integración y lo que ya es automático

Léelo al escribir la sección `Scope`/`Implementation plan` del spec (Fase 3 de `spec-juego`). Es la lista cerrada de lo que un juego nuevo debe tocar — y, más importante, la lista de lo que **no** debe tocar porque SPEC 06 ya lo dejó data-driven.

## Los 4 puntos de integración

| #   | Qué              | Dónde                                                                                                   | Notas                                                                                                                                                                                      |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Motor del juego  | `lib/games/<slug>-engine.ts`                                                                            | Implementa `GameEngineFactory` (`lib/games/types.ts`). Ver `references/motor.md`.                                                                                                          |
| 2   | Registro         | `components/GamePlayer.tsx`, objeto `ENGINES` (línea ~15)                                               | Una línea: `<slug>: create<X>Engine`. Sin esto el juego cae al mockup estático del CRT.                                                                                                    |
| 3   | Portada          | `app/globals.css`, sección `/* ===== Cover art generators (pure CSS) ===== */` (~línea 669 en adelante) | Solo si el juego es **nuevo** — si ya existe en el catálogo, su cover ya está. Arte 100% CSS, sin imágenes.                                                                                |
| 4   | Fila de catálogo | `supabase/migrations/<timestamp>_<descripcion>_<slug>.sql`                                              | `INSERT` si es nuevo, `UPDATE` de `best`/`plays` a 0 si ya existía con mock. Aplicar con `mcp__supabase__apply_migration` y dejar el SQL versionado en el repo (mismo patrón que SPEC 06). |

## Lo que nunca hay que tocar (ya es automático)

Desde SPEC 06, estos consumidores leen `games`/`scores`/`game_stats` por su cuenta y recogen cualquier fila nueva sin cambios de código:

- `lib/supabase/queries.ts` (`getGames`, `getGame`, `getTopScores`, `getTopScoresForGames`) — no necesita saber que existe un juego nuevo.
- `app/page.tsx`, `app/biblioteca/page.tsx`, `app/salon-de-la-fama/page.tsx`, `app/juegos/[id]/page.tsx`, `app/juegos/[id]/jugar/page.tsx` — Server Components que ya iteran sobre lo que devuelva Supabase.
- `components/Library.tsx`, `components/Home.tsx`, `components/GameCard.tsx`, `components/GameDetail.tsx`, `components/HallOfFame.tsx` — reciben `games`/`scores` como props, no importan nada hardcodeado.
- `lib/games/scores.ts` (`saveScore`) — ya inserta en `scores` para cualquier `game_id` que exista en `games`.
- El "Mejor global"/"Partidas" de la tarjeta y la ficha — se calculan de `game_stats` (`MAX(score)`/`COUNT(*)`) automáticamente en cuanto hay filas en `scores` para ese `game_id`.

Si un spec de juego propone editar cualquiera de los archivos de arriba, es una señal de que algo se está malentendiendo — repórtalo como una desviación del patrón data-driven, no lo incluyas en el plan.

## Anatomía de un bloque `.cover-<slug>`

Ejemplo real, `.cover-asteroids` (`app/globals.css:815-838`):

```css
.cover-asteroids {
  background: radial-gradient(circle at 50% 50%, #0a0a30, #000);
}
.cover-asteroids::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 22% 30%, #888 0 18px, transparent 19px),
    radial-gradient(circle at 88% 22%, var(--cyan) 0 2px, transparent 3px);
}
.cover-asteroids::before {
  content: '▲';
  position: absolute;
  left: 48%;
  top: 44%;
  color: var(--cyan);
  font-size: 22px;
  text-shadow: 0 0 8px var(--cyan);
}
```

Patrón a seguir para un cover nuevo:

1. La clase base `.cover-<slug>` fija un fondo (gradiente radial o lineal) — el "ambiente" del juego.
2. `.cover-<slug>::after` añade textura o elementos repetidos (`content: ''; position: absolute; inset: 0;` + gradientes en capas). Usa las variables de color neón del tema (`var(--cyan)`, `var(--magenta)`, `var(--yellow)`, `var(--green)`) coherentes con el `color` sembrado en `games`.
3. Opcionalmente `.cover-<slug>::before` añade un glifo o icono central (`content: '<carácter>'`) con `text-shadow` a juego para el efecto de brillo neón.
4. El `<div>` que lo consume ya existe en `GameCard.tsx`, `GameDetail.tsx` y `Home.tsx` (`<div className={'cover-bg ' + game.cover} />`) — no hace falta tocar esos componentes, solo añadir la clase CSS.

Genera este bloque invocando `/frontend-design` (obligatorio por `CLAUDE.md` para cualquier trabajo de UI), dándole como contexto el `cat`/`color`/temática del juego.

## Esquema de las tablas relevantes

De `supabase/migrations/20260805000000_games_and_scores.sql`:

```sql
create table games (
  id text primary key,
  title text not null,
  short text not null,
  long text not null,
  cat text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover text not null,
  color text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  best integer not null default 0,
  plays text not null default '0',
  created_at timestamptz not null default now()
);

create table scores (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references games (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 10),
  score integer not null check (score >= 0),
  created_at timestamptz not null default now()
);
```

Consecuencias directas para el spec:

- `cat` y `color` del juego nuevo **deben** ser uno de los valores permitidos por el `CHECK` — no inventar categorías o colores nuevos sin antes decidir si se amplía el `CHECK` (eso sería un spec aparte, no de este).
- `id` es texto libre (el slug) y es la PK — no hay autoincremental, así que el slug debe quedar decidido antes de escribir el `INSERT`.
- `scores.name` tiene tope de 10 caracteres — ya coincide con el límite que impone el input del modal en `GamePlayer.tsx`, no hace falta relajarlo ni endurecerlo.

Nombre de archivo de migración: `YYYYMMDDHHMMSS_snake_case_descriptivo.sql` (mismo formato que `20260805000000_games_and_scores.sql`). Usa la fecha/hora real de creación, no una inventada.
