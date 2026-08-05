# SPEC 06 — Catálogo de juegos y leaderboard reales en Supabase

> **Status:** Approved
> **Depends on:** SPEC 04, SPEC 05
> **Date:** 2026-08-05
> **Objective:** Reemplazar el array estático `GAMES` y las puntuaciones inventadas (`seededScores`) por tablas reales `games` y `scores` en Supabase, conectando la biblioteca, la ficha de cada juego, el Salón de la Fama y el guardado de puntuación de `GamePlayer` a datos reales en vez de mocks.

## Por qué existe este spec

SPEC 04 dejó los clientes de Supabase (`lib/supabase/client.ts` y `lib/supabase/server.ts`) configurados pero sin ningún consumidor. SPEC 05 conectó Asteroids a un motor jugable real, pero su puntuación se guarda solo en `localStorage` (`lib/games/scores.ts`, clave `av_scores`) y nunca se muestra en ningún lado: el Salón de la Fama (`components/HallOfFame.tsx`) y la ficha de cada juego (`components/GameDetail.tsx`) siguen mostrando rankings 100% inventados vía `seededScores()`, y la biblioteca (`components/Library.tsx`, `components/Home.tsx`) sigue leyendo el array hardcodeado `GAMES` de `lib/data.ts`. Este spec cierra ese círculo: crea las tablas reales en el proyecto Supabase ya conectado, siembra los 9 juegos actuales para no perder la biblioteca, y hace que el guardado de puntuación de Asteroids (el único juego con motor real hoy) alimente un leaderboard que sí se ve en pantalla.

## Scope

**In:**

- Crear la migración `supabase/migrations/20260805000000_games_and_scores.sql` con las tablas `games` y `scores`, una vista `game_stats` de agregados, índices, RLS y las políticas correspondientes (ver Data model). Aplicarla al proyecto remoto ya conectado (`airistgacjaehtptlbxq`) vía la herramienta MCP `apply_migration`, y dejar el mismo SQL versionado en el repo.
- Sembrar la tabla `games` con los 9 juegos que hoy existen en `GAMES` (`lib/data.ts`), con los mismos valores de `title`, `short`, `long`, `cat`, `cover`, `color`, `best` y `plays`, para que la biblioteca se vea igual que antes del spec.
- Crear `lib/supabase/queries.ts` con funciones de lectura server-side: `getGames()`, `getGame(id)`, `getTopScores(gameId, limit)` y `getTopScoresForGames(gameIds, limit)`.
- `best` y `plays` de cada juego se calculan a partir de `game_stats` (agregado real de `scores`) cuando existen filas para ese juego; si no hay ninguna, se usa el valor sembrado en `games.best`/`games.plays` como respaldo. Hoy esto solo aplica a `asteroids`; los otros 8 seguirán mostrando su valor mock sembrado hasta que tengan motor jugable.
- Reescribir `lib/data.ts` para eliminar el array `GAMES`, la función `seededScores()` y la lista `PLAYERS` (ya no se usan). Se conservan los tipos `Game`, `GameCategory`, `GameColor`, `ScoreRow` y la lista `CATS`.
- Reescribir `lib/games/scores.ts`: `saveScore()` deja de escribir en `localStorage` y pasa a insertar una fila en la tabla `scores` vía `lib/supabase/client.ts`, devolviendo `Promise<boolean>` (`true` si se guardó, `false` si falló).
- Actualizar `components/GamePlayer.tsx` para que el botón "GUARDAR PUNTUACIÓN" haga `await saveScore(...)`, marcando `saved = true` solo si la promesa resuelve `true`.
- Convertir `app/page.tsx`, `app/biblioteca/page.tsx`, `app/salon-de-la-fama/page.tsx`, `app/juegos/[id]/page.tsx` y `app/juegos/[id]/jugar/page.tsx` en Server Components que llaman a `lib/supabase/queries.ts` y pasan los datos como props a `Home`, `Library`, `HallOfFame`, `GameDetail` y `GamePlayer` respectivamente. Ninguno de estos componentes cliente vuelve a importar `GAMES` directamente.
- `components/HallOfFame.tsx` recibe `games: Game[]` y `scoresByGame: Record<string, ScoreRow[]>` como props (ya no llama a `seededScores()`); agrega un estado vacío explícito ("AÚN NO HAY PUNTUACIONES PARA ESTE JUEGO") cuando `scoresByGame[tab]` está vacío, y el podio/tabla se ajustan para no asumir que siempre hay al menos 3 o 6 filas (hoy `rows[1]`, `rows[2]`, `rows[5]` se acceden sin comprobar longitud).
- `components/GameDetail.tsx` recibe las mismas props que hoy (`game`, `scores`), pero `scores` ahora puede llegar vacío; se agrega el mismo estado vacío ("AÚN NO HAY PUNTUACIONES PARA ESTE JUEGO") en el panel "MEJORES PUNTUACIONES" cuando corresponda.
- `components/Library.tsx` y `components/Home.tsx` reciben `games: Game[]` como prop en vez de importar `GAMES`; su lógica de filtrado/preview no cambia.
- Verificación con `mcp__supabase__get_advisors` tras aplicar la migración, para confirmar que no queda ninguna alerta de seguridad de RLS sin resolver.
- Prueba manual en navegador de punta a punta (ver Implementation plan, último paso).

**Out of scope (para specs futuros):**

- Motores de juego para los otros 8 juegos (`bloque-buster`, `caida`, `serpentina`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel`) — siguen con la maqueta estática de `GamePlayer` y sin forma de escribir en `scores`.
- Autenticación real con Supabase Auth y asociar cada score a un `user_id` — el guardado sigue siendo por nombre libre (texto), igual que hoy. `SUPABASE_SERVICE_ROLE_KEY` sigue sin usarse.
- Migrar las puntuaciones que ya existan en `localStorage` (`av_scores`) hacia la tabla `scores` — quedan huérfanas en el navegador de quien las tenga, no se leen ni se borran activamente.
- El bloque "▸ TU MEJOR MARCA EN {juego}" de `HallOfFame.tsx` (rango/puntaje del usuario logueado) sigue siendo un cálculo inventado (`rows[5]?.score - 2400`) — no se conecta a datos reales porque requeriría asociar scores a un usuario autenticado, fuera de alcance de este spec.
- Edición o borrado de puntuaciones (moderación de leaderboard) — la tabla solo soporta lectura pública e inserción pública.
- Un CRUD de administración para la tabla `games` (crear/editar juegos desde la UI) — la siembra es la única escritura sobre `games` en este spec.
- Paginación del leaderboard más allá de los `limit` fijos ya usados hoy (12 en el Salón de la Fama, 10 en la ficha de juego).

## Data model

```sql
-- supabase/migrations/20260805000000_games_and_scores.sql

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

create index scores_game_id_score_idx on scores (game_id, score desc);

create view game_stats as
select game_id, max(score) as best, count(*) as plays
from scores
group by game_id;

alter table games enable row level security;
alter table scores enable row level security;

create policy "games_public_read" on games for select using (true);
create policy "scores_public_read" on scores for select using (true);
create policy "scores_public_insert" on scores for insert with check (true);

insert into games (id, title, short, long, cat, cover, color, best, plays) values
  ('bloque-buster', 'BLOQUE BUSTER', '...', '...', 'ARCADE', 'cover-bricks', 'cyan', 28450, '12.4K'),
  ('caida', 'CAÍDA', '...', '...', 'PUZZLE', 'cover-tetro', 'magenta', 184220, '31.8K'),
  ('serpentina', 'SERPENTINA', '...', '...', 'ARCADE', 'cover-snake', 'green', 7820, '9.1K'),
  ('gloton', 'GLOTÓN', '...', '...', 'ARCADE', 'cover-glot', 'yellow', 96400, '27.2K'),
  ('invasores', 'INVASORES', '...', '...', 'SHOOTER', 'cover-invaders', 'green', 54190, '18.0K'),
  ('rocas', 'ROCAS', '...', '...', 'SHOOTER', 'cover-rocas', 'yellow', 41200, '15.6K'),
  ('asteroids', 'ASTEROIDS', '...', '...', 'ARCADE', 'cover-asteroids', 'cyan', 0, '0'),
  ('ranaria', 'RANARIA', '...', '...', 'ARCADE', 'cover-rana', 'green', 18900, '6.4K'),
  ('duelo-pixel', 'DUELO PIXEL', '...', '...', 'VERSUS', 'cover-duelo', 'cyan', 24, '4.2K');
```

Los `'...'` de `short`/`long` en el snippet de arriba son un placeholder de ejemplo — la migración real usa el texto completo y literal que hoy tiene cada entrada en `GAMES` (`lib/data.ts`), sin reescribirlo.

```ts
// lib/supabase/queries.ts
import type { Game, ScoreRow } from '@/lib/data';

export async function getGames(): Promise<Game[]>;
export async function getGame(id: string): Promise<Game | null>;
export async function getTopScores(
  gameId: string,
  limit?: number,
): Promise<ScoreRow[]>;
export async function getTopScoresForGames(
  gameIds: string[],
  limit?: number,
): Promise<Record<string, ScoreRow[]>>;
```

```ts
// lib/games/scores.ts
export interface ScoreEntry {
  game: string; // Game.id
  score: number;
  name: string;
}

export async function saveScore(entry: ScoreEntry): Promise<boolean>;
```

`ScoreRow` (`lib/data.ts`) no cambia de forma (`{ rank, name, score, date }`); `date` pasa a formatearse desde `scores.created_at` en vez de generarse con un PRNG.

## Implementation plan

1. Crear `supabase/migrations/20260805000000_games_and_scores.sql` con el SQL completo de la sección Data model, usando el texto real de `short`/`long` de las 9 entradas actuales de `GAMES`.
2. Aplicar la migración al proyecto remoto vía `mcp__supabase__apply_migration`.
3. Correr `mcp__supabase__get_advisors` (tipo `security`) y confirmar que no hay alertas nuevas sobre `games`/`scores`; si aparece alguna, documentarla y resolverla antes de continuar.
4. Crear `lib/supabase/queries.ts` con `getGames()` (lee `games` + `game_stats`, aplica el fallback de `best`/`plays` descrito en Scope) y `getGame(id)` (mismo fallback, para una sola fila).
5. Agregar a `lib/supabase/queries.ts` `getTopScores(gameId, limit = 12)` y `getTopScoresForGames(gameIds, limit = 12)`, que consultan `scores` ordenado por `score desc`, mapean a `ScoreRow` (con `rank` calculado por posición y `date` formateada `dd/mm/aaaa`).
6. Reescribir `lib/games/scores.ts`: `saveScore(entry)` usa `lib/supabase/client.ts` para insertar `{ game_id: entry.game, name: entry.name, score: entry.score }` en `scores`, envuelto en `try/catch`, devolviendo `true`/`false`.
7. Actualizar `components/GamePlayer.tsx`: el handler de "GUARDAR PUNTUACIÓN" pasa a ser `async`, llama `await saveScore({ game: game.id, score, name })` (sin `at`) y solo marca `saved = true` si devuelve `true`.
8. Eliminar `GAMES`, `seededScores` y `PLAYERS` de `lib/data.ts`, dejando `Game`, `GameCategory`, `GameColor`, `ScoreRow` y `CATS`.
9. Convertir `app/page.tsx` en Server Component: `const games = await getGames()`, pasa `<Home games={games} />`. Actualizar `components/Home.tsx` para recibir `games` como prop en vez de importar `GAMES`.
10. Convertir `app/biblioteca/page.tsx` en Server Component: `const games = await getGames()`, pasa `<Library games={games} />`. Actualizar `components/Library.tsx` para recibir `games` como prop.
11. Convertir `app/salon-de-la-fama/page.tsx` en Server Component: `const games = await getGames()`, `const scoresByGame = await getTopScoresForGames(games.map(g => g.id), 12)`, pasa ambos a `<HallOfFame games={games} scoresByGame={scoresByGame} />`.
12. Actualizar `components/HallOfFame.tsx` para recibir `games`/`scoresByGame` como props, quitar el import de `GAMES`/`seededScores`, y hacer que el podio y la tabla toleren 0, 1 o 2 filas (mostrando el estado vacío cuando `rows.length === 0`, y omitiendo los slots del podio que no tengan fila correspondiente).
13. Convertir `app/juegos/[id]/page.tsx` en Server Component: `const game = await getGame(id)`, `notFound()` si es `null`, `const scores = await getTopScores(id, 10)`, pasa `<GameDetail game={game} scores={scores} />`.
14. Actualizar `components/GameDetail.tsx` para mostrar el estado vacío en el panel "MEJORES PUNTUACIONES" cuando `scores.length === 0`.
15. Convertir `app/juegos/[id]/jugar/page.tsx` en Server Component: `const game = await getGame(id)`, `notFound()` si es `null`, pasa `<GamePlayer game={game} />` (sin cambios en la lógica de `engine`).
16. Prueba manual: `npm run dev`; confirmar que `/`, `/biblioteca` y `/salon-de-la-fama` muestran los 9 juegos con los mismos datos de antes; jugar una partida de Asteroids, guardar la puntuación, y confirmar que aparece en `/juegos/asteroids` y en la pestaña "ASTEROIDS" de `/salon-de-la-fama`; confirmar que el "Mejor global" y "Partidas" de la tarjeta/ficha de `asteroids` ahora reflejan la puntuación real guardada; confirmar que las pestañas de los otros 8 juegos en el Salón de la Fama y sus fichas muestran el estado vacío "AÚN NO HAY PUNTUACIONES PARA ESTE JUEGO" en vez de un ranking inventado; correr `npm run build` sin errores.

## Acceptance criteria

- [ ] Las tablas `games` y `scores` existen en el proyecto Supabase remoto, con RLS habilitado y las políticas de lectura pública (`games`, `scores`) e inserción pública (`scores`) descritas en Data model.
- [ ] `mcp__supabase__get_advisors` no reporta alertas de seguridad nuevas sobre `games`/`scores` tras aplicar la migración.
- [ ] `supabase/migrations/20260805000000_games_and_scores.sql` existe en el repo con el SQL exacto aplicado al proyecto remoto.
- [ ] La tabla `games` tiene exactamente 9 filas, una por cada juego que hoy existe en `GAMES`, con los mismos valores de `title`/`short`/`long`/`cat`/`cover`/`color`/`best`/`plays`.
- [ ] `/`, `/biblioteca` y `/juegos/[id]` obtienen los juegos desde Supabase (`getGames`/`getGame`), no desde ningún array hardcodeado en el código.
- [ ] `lib/data.ts` ya no exporta `GAMES`, `seededScores` ni `PLAYERS`.
- [ ] Jugar una partida de Asteroids y guardar la puntuación inserta una fila real en la tabla `scores` (verificable en el dashboard de Supabase o vía `mcp__supabase__execute_sql`).
- [ ] La ficha `/juegos/asteroids` y la pestaña "ASTEROIDS" de `/salon-de-la-fama` muestran la puntuación recién guardada, incluyendo el nombre ingresado en el modal.
- [ ] El "Mejor global" y "Partidas" de la tarjeta/ficha de `asteroids` reflejan `MAX(score)`/`COUNT(*)` reales de la tabla `scores` una vez que existe al menos una fila para ese juego.
- [ ] Los 8 juegos sin motor jugable muestran su `best`/`plays` sembrado (el mock original) en biblioteca y ficha, sin ningún cambio visible respecto a antes del spec.
- [ ] El Salón de la Fama y la ficha de un juego sin puntuaciones reales muestran el estado vacío "AÚN NO HAY PUNTUACIONES PARA ESTE JUEGO" en vez de un ranking inventado o un error.
- [ ] El podio y la tabla de `HallOfFame.tsx` no lanzan errores en consola para juegos con 0, 1 o 2 filas de puntuación.
- [ ] Si `saveScore()` falla (por ejemplo, sin conexión), el modal de `GamePlayer` no marca la puntuación como guardada ni muestra el toast "PUNTUACIÓN GUARDADA".
- [ ] `npm run build` completa sin errores de tipos.
- [ ] La app no muestra errores en la consola del navegador al recorrer `/`, `/biblioteca`, `/salon-de-la-fama`, `/juegos/asteroids` y una partida completa en `/juegos/asteroids/jugar`.

## Decisions taken and discarded

- **Sí:** tabla `games` en Supabase reemplaza el array `GAMES`, en vez de dejarlo estático y agregar solo la tabla de puntuaciones. Decisión explícita del usuario para que biblioteca y fichas dejen de depender de un mock hardcodeado.
- **Sí:** sembrar los 9 juegos actuales en la migración, en vez de solo `asteroids`. Evita que la biblioteca se reduzca a un solo juego tras este spec; los 8 restantes seguirán ahí hasta que tengan motor jugable propio en specs futuros.
- **Sí:** `best`/`plays` se calculan desde `game_stats` (agregado real de `scores`) cuando hay filas, con fallback al valor sembrado en `games` cuando no las hay. Alternativa descartada: mostrar siempre `0` para juegos sin puntuaciones reales, lo que habría roto visualmente la biblioteca para 8 de los 9 juegos.
- **Sí:** guardado de puntuación sin autenticación real, con nombre libre de hasta 10 caracteres (mismo límite que ya impone el input del modal desde SPEC 05), en vez de requerir Supabase Auth. Mantiene el spec dentro de "conectar leaderboard y catálogo", sin abrir el trabajo de autenticación real que SPEC 04 dejó explícitamente fuera de alcance.
- **No:** migrar las puntuaciones ya guardadas en `localStorage` (`av_scores`) hacia la tabla `scores`. Decisión explícita del usuario: se empieza en cero: los datos viejos del navegador quedan huérfanos, sin borrarlos activamente.
- **Sí:** aplicar la migración vía `mcp__supabase__apply_migration` directo al proyecto remoto, y además guardar una copia del SQL en `supabase/migrations/` para tener el esquema versionado en el repo, aunque no exista CLI de Supabase local configurada (consistente con el enfoque "solo remoto" que dejó SPEC 04).
- **Sí:** patrón de fetching con Server Components que obtienen los datos vía `lib/supabase/queries.ts` y los pasan como props a los client components existentes (`Home`, `Library`, `HallOfFame`, `GameDetail`), en vez de hacer fetch client-side con `useEffect`. Evita estados de carga/parpadeo en pantallas que hoy renderizan de forma síncrona, y reutiliza el cliente server (`lib/supabase/server.ts`) ya configurado en SPEC 04.
- **Sí:** vista SQL `game_stats` (agregado `MAX(score)`/`COUNT(*)` por `game_id`) en vez de calcular el agregado en JavaScript trayendo todas las filas de `scores`. Escala mejor a medida que crece el leaderboard y evita traer más datos de los necesarios al servidor.
- **No:** conectar el bloque "▸ TU MEJOR MARCA" de `HallOfFame.tsx` (rango/puntaje del usuario logueado) a datos reales. Sigue siendo un cálculo inventado porque `scores` no tiene `user_id` (no hay auth real todavía); conectarlo de verdad es un spec de autenticación aparte.
- **No:** CRUD de administración para editar/borrar juegos o puntuaciones desde la UI. La única escritura sobre `games` es la siembra de la migración; `scores` solo admite inserción pública desde `GamePlayer`.

## Identified risks

- **Podio y tabla de `HallOfFame.tsx` asumían siempre ≥6 filas (`rows[1]`, `rows[2]`, `rows[5]` sin comprobar longitud):** con datos reales, la mayoría de los juegos tendrán 0 filas al principio. Mitigación: el paso 12 del plan de implementación agrega guardas explícitas y el estado vacío antes de tocar cualquier índice de `rows`.
- **`saveScore()` ahora es una llamada de red, no una escritura síncrona a `localStorage`:** puede fallar por conectividad o por una política RLS mal aplicada. Mitigación: `saveScore()` devuelve `boolean` y `GamePlayer` solo marca `saved = true` en el caso `true`, sin mostrar un estado de error dedicado (mismo patrón defensivo silencioso que SPEC 05 usaba para `localStorage`).
- **Inconsistencia de formato en `plays`:** los 8 juegos sembrados muestran `plays` como texto abreviado (`"12.4K"`), mientras que `asteroids` con datos reales mostrará un conteo entero sin abreviar (por ejemplo `"3"`). Es una diferencia visual esperada mientras conviven mocks y datos reales; se documenta aquí para no confundirla con un bug.
- **RLS de inserción pública en `scores` sin límite de tasa:** cualquiera con la URL/publishable key puede insertar puntuaciones arbitrarias (incluyendo puntajes absurdos), igual que hoy cualquiera puede escribir lo que quiera en el input del modal. No se agrega ninguna validación de "puntaje plausible" en este spec; queda como riesgo conocido, mitigable en un spec futuro con validación server-side (Server Action/Edge Function) si se vuelve un problema real.
