# Juegos implementados — Arcade Vault

| ID           | Título     | Categoría | Color | Descripción breve                               |
| ------------ | ---------- | --------- | ----- | ----------------------------------------------- |
| `asteroids`  | ASTEROIDS  | ARCADE    | cyan  | Pulveriza asteroides en gravedad cero.          |
| `tetris`     | TETRIS     | PUZZLE    | cyan  | Encaja piezas antes de que el techo te aplaste. |
| `arkanoid`   | ARKANOID   | ARCADE    | cyan  | Rompe muros de bloques a puro rebote.           |
| `serpentina` | SERPENTINA | ARCADE    | green | Crece sin morder tu propia cola.                |

## Sembrados sin motor

Filas ya insertadas en `games` por `supabase/migrations/20260805000000_games_and_scores.sql` que todavía no tienen motor ni entrada en `ENGINES` (`components/GamePlayer.tsx`) — caen en el mockup "próximamente". `caida` y `bloque-buster` corresponden temáticamente a `tetris`/`arkanoid`, pero ambos slugs ya existen por separado como jugables: son duplicados heredados, no trabajo pendiente equivalente.

| ID              | Título        | Categoría | Color   | Descripción breve                                   |
| --------------- | ------------- | --------- | ------- | --------------------------------------------------- |
| `bloque-buster` | BLOQUE BUSTER | ARCADE    | cyan    | Rebota la pelota y destruye muros de neón.          |
| `caida`         | CAÍDA         | PUZZLE    | magenta | Encaja las piezas antes de que el techo te aplaste. |
| `gloton`        | GLOTÓN        | ARCADE    | yellow  | Devora puntos y escapa de los fantasmas.            |
| `invasores`     | INVASORES     | SHOOTER   | green   | Defiende el planeta de filas alienígenas.           |
| `rocas`         | ROCAS         | SHOOTER   | yellow  | Pulveriza asteroides en gravedad cero.              |
| `ranaria`       | RANARIA       | ARCADE    | green   | Cruza la autopista de pixeles.                      |
| `duelo-pixel`   | DUELO PIXEL   | VERSUS    | cyan    | Dos paletas. Una pelota. Reflejos máximos.          |
