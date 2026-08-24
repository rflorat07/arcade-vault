# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault — a platform for playing games online and competing for the highest score ("Es una plataforma para jugar online y competir por la mayor cantidad de puntos").

Stack: Next.js 16.3.0 (App Router), React 19.2, TypeScript, Tailwind CSS v4, Supabase (Postgres + RLS), Resend (contact email). UI copy and routes are in **Spanish** — keep new copy, route segments and code comments in Spanish to match.

Current state: the MVP is built out. Public routes:

| Route                | Content                                                                      |
| -------------------- | ---------------------------------------------------------------------------- |
| `/`                  | `components/Home.tsx` — landing / hero + destacados                          |
| `/biblioteca`        | `components/Library.tsx` — catálogo filtrable por categoría                  |
| `/juegos/[id]`       | `components/GameDetail.tsx` — ficha del juego + top scores                   |
| `/juegos/[id]/jugar` | `components/GamePlayer.tsx` — canvas del motor                               |
| `/salon-de-la-fama`  | `components/HallOfFame.tsx` — leaderboard global                             |
| `/acerca-de`         | `components/About.tsx` + `actions.ts` (Server Action de contacto vía Resend) |
| `/login`             | `components/Auth.tsx` — alta de nick                                         |

Playable games (engines in `lib/games/`): **asteroids**, **tetris**, **arkanoid**, **serpentina**. The rest of the catalog rows are seeded but not yet playable. See `references/implemented-games.md` when you need to check which games are implemented and how to implement new ones.
There is no test runner configured yet.

## Spec-driven workflow

This project follows spec-driven design. Specs live in `specs/` (`NN-nombre.md`, currently 01–09) and are implemented one branch at a time.

Skills live in `.agents/skills/` and are exposed to Claude Code as symlinks under `.claude/skills/`:

- **`/spec`** — guided spec designer for a general feature. Asks clarifying questions, builds the spec section by section, writes it to `specs/`. Does not write code.
- **`/spec-impl <NN-spec-name>`** — implements an approved spec: validates the spec state says "Approved", creates and checks out a branch named after the spec, implements step by step with pauses to review diffs.
- **`/spec-juego <slug>`** — project-specific spec designer for **adding a playable game**. Knows the 4 integration points (see below) and reads `.agents/skills/spec-juego/references/integracion.md` and `motor.md`. Use this instead of `/spec` for new games.

`/spec` and `/spec-impl` come from https://github.com/Klerith/fernando-skills (`npx skills@latest add Klerith/fernando-skills`, tracked in `skills-lock.json`); `/spec-juego` is written for this repo. All three are `disable-model-invocation: true` — the user invokes them explicitly.

Deciding **which** game to build next is a separate step from designing its spec — see `game-planner` under **Agents** below. `/spec-juego` designs the spec for the chosen slug, and `/spec-impl` implements it.

Prefer these skills for planning and implementing new features rather than jumping straight to ad-hoc changes.

## Skills

Always use `/frontend-design` to design the user interface.

## Agents

Subagents live in `.claude/agents/` (versioned, unlike the skills above which are symlinked from `.agents/skills/`):

- **`game-planner`** (`.claude/agents/game-planner.md`) — decides **which** game to build next. Surveys the catalog (`references/implemented-games.md`, `supabase/migrations/20260805000000_games_and_scores.sql`) and the engines already registered in `ENGINES` (`components/GamePlayer.tsx`), scores candidates against a fit rubric (canvas 800×600, keyboard-only, single-number leaderboard score, short session, etc.), and prioritizes seeded catalog rows that have no engine yet over brand-new slugs. Keeps cross-session memory of what it has already recommended or discarded under `~/.claude/projects/-Users-rflorat-ClaudeCode-05-arcade-vault/memory/` so it doesn't re-litigate the same idea every session. It only recommends — never writes specs, code, or touches Supabase — and always ends by pointing at `/spec-juego <slug>` as the next step.
- **`game-jam`** (`.claude/agents/game-jam.md`) — takes a free-form **theme** (e.g. "espacio profundo") and, fully autonomous (no clarifying questions), picks one game that fits the platform and writes it out in `specs/game-jam/<game-id>/` as **at least two complete alternative-design specs** plus a comparison `README.md` — same shape/depth as `specs/07-tetris.md`–`09-serpentina-snake.md`. It's `game-planner` (decide what) + `/spec-juego` (design its spec) collapsed into one autonomous pass, but produces variants to choose from rather than a single spec. Shares `game-planner`'s cross-session memory (reads and writes it). Never writes code or touches Supabase; the numbered specs are local to that folder and don't consume the global `specs/NN-*.md` sequence — the handoff is copying the chosen variant into `specs/NN-slug.md`, marking it `Approved`, then `/spec-impl NN-slug`.
- **`skin-designer`** (`.claude/agents/skin-designer.md`) — audits and, unlike the two above, **implements** three canvas/chrome skins (`clasico` default, `neon`, `retro`) for every game registered in `ENGINES` (`components/GamePlayer.tsx`). Bootstraps `lib/games/skins.ts` (the `GameSkin`/`SKINS`/`getSkin` contract) and a `skin` parameter plus `setSkin` on `GameEngineFactory`/`GameEngineHandle` (`lib/games/types.ts`) the first time it runs, then fills in whatever skins are missing per game, checking WCAG contrast against the dark background. Never touches Supabase, `.cover-<slug>` covers, or canvas typography.

## Adding a playable game

Since SPEC 06 the platform is **data-driven**: library, game detail, Hall of Fame and score saving all read `games` / `scores` / `game_stats` from Supabase. Adding a game touches only 4 places — **do not** touch routes, `lib/supabase/queries.ts` or the listing components:

1. **Engine** — `lib/games/<slug>-engine.ts`, exporting `create<Nombre>Engine: GameEngineFactory` (see `lib/games/types.ts`: the factory takes a `HTMLCanvasElement` + an `onChange(snapshot)` callback and returns a `GameEngineHandle` with `togglePause` / `forceGameOver` / `restart` / `destroy`).
2. **Registry** — add the factory to the `ENGINES` map at the top of `components/GamePlayer.tsx`, keyed by the game's `id`. A game without an entry renders the "próximamente" placeholder.
3. **Cover art** — a pure-CSS `.cover-<slug>` class in `app/globals.css` (each cover is a gradient plus `::before`/`::after` pixel art; follow the existing ones).
4. **Migration** — a SQL file in `supabase/migrations/` inserting the row into `games` (or updating the seeded one). Apply it via the Supabase MCP server (`mcp__supabase__apply_migration`).

## Data layer (Supabase)

- Clients: `lib/supabase/client.ts` (browser, `@supabase/ssr`) and `lib/supabase/server.ts` (RSC/Server Actions). Server components read through `lib/supabase/queries.ts` (`getGames`, `getGame`, `getTopScores`, `getTopScoresForGames`); the browser only writes scores through `lib/games/scores.ts` (`saveScore`).
- Schema (`supabase/migrations/20260805000000_games_and_scores.sql`): table `games` (text `id` PK, `cat` and `color` CHECK-constrained), table `scores` (`game_id` FK, `name` 1–10 chars, `score >= 0`), and view `game_stats` (`security_invoker = on`) aggregating `max(score) as best, count(*) as plays` per game. RLS is on for both tables with public read and public insert on `scores`.
- `Game.best` / `Game.plays` are served from `game_stats` when a game has scores, falling back to the seeded columns otherwise (`toGame` in `queries.ts`).
- The Supabase MCP server is configured in `.mcp.json` (project `airistgacjaehtptlbxq`) and enabled in `.claude/settings.local.json` — use it for migrations, SQL and advisors instead of hand-running the CLI.
- Env vars are documented in `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `CONTACT_EMAIL`.

## Auth

`components/AuthProvider.tsx` is a **client-side nickname only** — it stores `{ name }` under the `av_user` localStorage key and exposes it via `useSyncExternalStore` (`useAuth()` → `{ user, login, signOut }`). There is no Supabase Auth, no session and no server-side identity; the nick is just what gets written into `scores.name`. Don't treat it as a security boundary.

## Architecture notes

- **App Router only** — routes/layouts live under `app/`. There is no `pages/` directory.
- Path alias `@/*` maps to the repo root (see `tsconfig.json`).
- Styling is Tailwind CSS v4 via `@import "tailwindcss"` in `app/globals.css`, using the `@theme inline` CSS-variable-based config (no `tailwind.config.js` — v4 is CSS-first). `app/globals.css` is large (~2.9k lines) and holds the whole retro design system: CSS custom properties (`--bg`, `--ink`, `--line`, `--pixel`, `--mono`, neon accents), the `.av-*` layout/chrome classes, and every `.cover-*` game cover.
- Fonts are loaded with `next/font/google` in `app/layout.tsx` — **Press Start 2P** (`--font-press-start-2p`, headings/pixel), **JetBrains Mono** and **Courier Prime** (`--font-jetbrains-mono` / `--font-courier-prime`, body/mono) — and consumed through the `--pixel` / `--mono` variables.
- `RootLayout` (`app/layout.tsx`) types its `props` with the generated `LayoutProps<"/">` helper rather than a hand-written props interface — this is a Next.js 16 App Router convention (typed routes), keep using the generated route types rather than reintroducing manual prop types.
- Game engines are framework-free: plain TypeScript classes/closures driving a `<canvas>` via `requestAnimationFrame`, communicating with React only through the `GameSnapshot` callback. Keep React out of the game loop.
- `demos/Demo.tsx` and `references/` (`source-assets`, `templates/started-games`) hold design references and portable game templates — source material, not shipped code.

## Formatting and linting

A `PostToolUse` hook on `Write|Edit` (`.claude/hooks/format-and-lint.sh`, wired in `.claude/settings.json`) runs Prettier and `eslint --fix` on every file you write, and reports unfixable ESLint problems back as context. Don't run Prettier manually after edits — the hook already did. Scripts: `npm run dev` / `build` / `lint` / `format` / `format:check`. Prettier is configured in `.prettierrc` with `prettier-plugin-tailwindcss` (class sorting).

## Important: read the vendored docs before using unfamiliar Next.js APIs

Per `AGENTS.md`, this Next.js version may include breaking changes relative to training data. Before writing code that touches routing, data fetching, config, or other framework APIs, check the relevant guide under `node_modules/next/dist/docs/` (sections: `01-app`, `02-pages`, `03-architecture`, `04-community`) and follow any deprecation notices found there.
