# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault — a platform for playing games online and competing for the highest score ("Es una plataforma para jugar online y competir por la mayor cantidad de puntos").

The repository is currently a fresh `create-next-app` scaffold (Next.js 16.3.0, App Router, TypeScript, Tailwind CSS v4) — `app/page.tsx` and `app/layout.tsx` still contain the default starter content and have not yet been built out.

## Spec-driven workflow

This project follows spec-driven design using the `/spec` and `/spec-impl` skills from https://github.com/Klerith/fernando-skills, installed via:

```bash
npx skills@latest add Klerith/fernando-skills
```

Prefer using these skills (if installed) for planning and implementing new features rather than jumping straight to ad-hoc changes.

## Commands

```bash
npm run dev      # start dev server (Next.js, with Turbopack unless configured otherwise)
npm run build    # production build
npm run start    # run the production build
npm run lint     # eslint (flat config, eslint-config-next core-web-vitals + typescript)
```

There is no test runner configured yet.

## Architecture notes

- **App Router only** — routes/layouts live under `app/`. There is no `pages/` directory.
- Path alias `@/*` maps to the repo root (see `tsconfig.json`).
- Styling is Tailwind CSS v4 via `@import "tailwindcss"` in `app/globals.css`, using the `@theme inline` CSS-variable-based config (no `tailwind.config.js` — v4 is CSS-first). Fonts (Geist Sans/Mono) are loaded with `next/font/google` and exposed as CSS variables consumed by the Tailwind theme.
- `RootLayout` (`app/layout.tsx`) types its `props` with the generated `LayoutProps<"/">` helper rather than a hand-written props interface — this is a Next.js 16 App Router convention (typed routes), keep using the generated route types rather than reintroducing manual prop types.

## Important: read the vendored docs before using unfamiliar Next.js APIs

Per `AGENTS.md`, this Next.js version may include breaking changes relative to training data. Before writing code that touches routing, data fetching, config, or other framework APIs, check the relevant guide under `node_modules/next/dist/docs/` (sections: `01-app`, `02-pages`, `03-architecture`, `04-community`) and follow any deprecation notices found there.
