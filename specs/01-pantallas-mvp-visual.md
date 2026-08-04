# SPEC 01 — Maquetación visual de las pantallas del MVP de Arcade Vault

> **Status:** Implementado
> **Depends on:** ninguna
> **Date:** 2026-08-04
> **Objective:** Construir en Next.js, como rutas reales de App Router, la parte visual completa de las cinco pantallas definidas en `references/templates/` (biblioteca, detalle de juego, reproductor, autenticación y salón de la fama) sin implementar ningún juego jugable real.

## Por qué existe este spec

El diseño visual ya está resuelto y aprobado en `references/templates/` (archivos `.jsx` de React puro + `styles.css`, pensados para cargarse sin build vía CDN/Babel). Este spec no diseña de cero: traduce ese prototipo a la arquitectura real del proyecto (Next.js 16 App Router, TypeScript, Tailwind v4 CSS-first, `next/font/google`), tomando decisiones de migración (ruteo, fuentes, estrategia de CSS, persistencia) que el prototipo no necesitaba resolver por ser un HTML suelto.

## Scope

**In:**

- Layout global (`app/layout.tsx`): fuentes retro vía `next/font/google` (Press Start 2P, JetBrains Mono, Courier Prime), fondo con grid/scanlines/viñeta, `Nav` persistente y footer, siguiendo `app.jsx` + `nav.jsx`.
- Ruta `/` (biblioteca): hero, buscador, chips de categoría y grid de tarjetas de juego con efecto tilt al hover, según `biblioteca.jsx`.
- Ruta `/juegos/[id]` (detalle): portada, tags, descripción, stat strip, botones de acción y leaderboard lateral, según `detalle.jsx`.
- Ruta `/juegos/[id]/jugar` (reproductor): HUD (jugador, puntuación, vidas, nivel), marco CRT con arena estática y controles PAUSA/FIN/SALIR, según `reproductor.jsx`, **en versión estática** (ver Decisiones).
- Ruta `/login` (autenticación): tarjeta con tabs "Iniciar sesión" / "Crear cuenta", formulario, botón de invitado y botones sociales decorativos, según `auth.jsx`.
- Ruta `/salon-de-la-fama` (ranking): tabs por juego, podio (oro/plata/bronce) y tabla de puntuaciones, según `salon.jsx`.
- Menú móvil hamburguesa y comportamiento responsive equivalente al del template.
- Datos mock (`GAMES`, `CATS`, `seededScores`, `PLAYERS`) migrados a `lib/data.ts` tipado en TypeScript.
- Login mock y puntuaciones vía `localStorage` (claves `av_user`, `av_scores`), sin backend ni validación real de credenciales — cualquier usuario/contraseña autentica.
- Portadas de juego como gradientes/patrones CSS (clases `cover-*`), sin assets de imagen.
- Migración de tokens de tema (colores, fuentes, línea) de `styles.css` al bloque `@theme inline` de `app/globals.css`; los efectos complejos (CRT, scanlines, grid animado, tilt, animaciones) se mantienen como CSS plano dentro de `globals.css`.
- Atributos aria básicos (roles de navegación, `aria-label` en botones icon-only) y comportamiento responsive fiel al template.

**Out of scope (for future specs):**

- Cualquier juego jugable real (lógica de `Bloque Buster`, `Caída`, `Serpentina`, etc.) — la pantalla `/juegos/[id]/jugar` es solo maqueta visual.
- Simulación de partida: el `setInterval` que sube la puntuación sola, el conteo de vidas/nivel dinámico y el modal "FIN DEL JUEGO" con guardado de score quedan fuera. La pantalla del reproductor muestra el HUD y el CRT en un estado fijo de ejemplo.
- Autenticación real (backend, hashing de contraseñas, JWT, OAuth funcional con Google/GitHub) — los botones sociales son decorativos.
- Persistencia en base de datos o API — todo vive en `localStorage` del navegador.
- Multijugador, chat, sistema de créditos funcional (el contador "CRÉDITOS · 03" del nav es decorativo/estático).
- Tests automatizados (no hay test runner configurado en el proyecto).
- Rediseño visual: el uso de `/frontend-design` en la implementación se limita a resolver huecos no cubiertos por el template (p. ej. estados de error de formulario, breakpoints intermedios no mostrados en el prototipo), no a reinventar el diseño ya definido.

## Data model

```ts
// lib/data.ts
export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
  cover: string; // clase CSS cover-*, p.ej. "cover-bricks"
  color: "cyan" | "magenta" | "yellow" | "green";
  best: number;
  plays: string; // p.ej. "12.4K"
}

export const GAMES: Game[];
export const CATS: string[]; // ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"]
export const PLAYERS: string[];

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/YYYY"
}

// Genera un ranking determinístico a partir de un seed, igual que seededScores() en data.jsx
export function seededScores(seed: number, count?: number): ScoreRow[];
```

```ts
// Forma de los datos en localStorage (mock, sin versionado — MVP visual)
// clave "av_user"
interface StoredUser {
  name: string; // mayúsculas, máx. 10 caracteres
}

// clave "av_scores"
interface StoredScoreEntry {
  game: string; // Game.id
  score: number;
  name: string;
  at: number; // Date.now()
}
```

## Implementation plan

1. Migrar `lib/data.ts` con `GAMES`, `CATS`, `PLAYERS` y `seededScores()` tipados a partir de `references/templates/data.jsx`.
2. Actualizar `app/layout.tsx`: cargar Press Start 2P, JetBrains Mono y Courier Prime con `next/font/google`, exponerlas como variables CSS y montar el fondo (`.av-bg`, `.av-noise`) y el footer fijo.
3. Migrar tokens de tema y efectos visuales de `references/templates/styles.css` a `app/globals.css` (variables de color/fuente en `@theme inline`, resto de clases y animaciones como CSS plano).
4. Crear `AuthProvider` cliente (`app/providers.tsx` o similar) que lea/escriba `av_user` en `localStorage` y exponga `user`, `login`, `signOut` vía contexto, para que `Nav` y `/login` compartan el estado de sesión entre rutas.
5. Crear `components/Nav.tsx` (client component) a partir de `nav.jsx`, usando `next/link` y `usePathname` para el estado activo, consumiendo el contexto de auth. Montarlo en `app/layout.tsx`.
6. Crear ruta `app/page.tsx` con `components/Library.tsx` y `components/GameCard.tsx` (buscador, chips, grid con tilt), a partir de `biblioteca.jsx`. Prueba manual: cargar `/`, filtrar por categoría y por texto.
7. Crear ruta `app/juegos/[id]/page.tsx` con `components/GameDetail.tsx`, a partir de `detalle.jsx`, usando `params.id` para buscar el juego en `GAMES` y generar el leaderboard con `seededScores`. Prueba manual: navegar desde una tarjeta y ver detalle + ranking.
8. Crear ruta `app/juegos/[id]/jugar/page.tsx` con `components/GamePlayer.tsx` (versión estática: HUD con valores fijos de ejemplo, CRT con arena estática, sin `setInterval` ni modal de fin de juego), a partir de `reproductor.jsx`. Prueba manual: navegar desde "JUGAR AHORA" y ver el HUD/CRT.
9. Crear ruta `app/login/page.tsx` con `components/Auth.tsx`, a partir de `auth.jsx`, conectada al `AuthProvider` (`login`/`invitado` navegan a `/` tras guardar `av_user`). Prueba manual: iniciar sesión, ver el nombre reflejado en `Nav`, cerrar sesión.
10. Crear ruta `app/salon-de-la-fama/page.tsx` con `components/HallOfFame.tsx`, a partir de `salon.jsx` (tabs por juego, podio, tabla, fila "tu marca" si hay usuario logueado). Prueba manual: cambiar de tab y ver que podio/tabla se recalculan.
11. Revisar responsive (menú hamburguesa, grid de tarjetas, tabla del salón) en viewport móvil y ajustar breakpoints faltantes con `/frontend-design` solo donde el template no cubra el caso.

## Acceptance criteria

- [ ] `/` muestra el hero, el buscador, los chips de categoría y el grid de tarjetas con los 8 juegos de `GAMES`.
- [ ] Escribir en el buscador de `/` filtra las tarjetas por título en tiempo real.
- [ ] Hacer clic en un chip de categoría distinto de "TODOS" filtra el grid a esa categoría.
- [ ] Hacer clic en una tarjeta o en su botón "JUGAR" navega a `/juegos/[id]` con el `id` correcto.
- [ ] `/juegos/[id]` muestra portada, tags, descripción larga, stat strip y un leaderboard de 10 filas generado con `seededScores`.
- [ ] El botón "JUGAR AHORA" en `/juegos/[id]` navega a `/juegos/[id]/jugar`.
- [ ] `/juegos/[id]/jugar` muestra el HUD y el marco CRT sin incrementar puntuación automáticamente ni mostrar un modal de fin de juego.
- [ ] El botón "SALIR" en `/juegos/[id]/jugar` vuelve a `/juegos/[id]`.
- [ ] `/login` permite alternar entre tab "Iniciar sesión" y "Crear cuenta", y enviar cualquier usuario/contraseña autentica y redirige a `/`.
- [ ] Tras autenticar (o entrar como invitado), el nombre de usuario aparece en `Nav` y persiste al recargar la página (leído de `localStorage`).
- [ ] Cerrar sesión desde `Nav` borra `av_user` de `localStorage` y el botón vuelve a mostrar "Iniciar Sesión".
- [ ] `/salon-de-la-fama` muestra tabs por juego; cambiar de tab recalcula podio y tabla para ese juego.
- [ ] Si hay usuario autenticado, `/salon-de-la-fama` muestra la fila "TU MEJOR MARCA EN {juego}" al final de la tabla.
- [ ] En viewport móvil (<768px), `Nav` colapsa a menú hamburguesa funcional (abre/cierra el panel lateral).
- [ ] La app no muestra errores en la consola del navegador al navegar por las cinco rutas.
- [ ] No existe ningún archivo `.jsx` cargado por `<script>`/CDN en el proyecto final: todo vive como componentes `.tsx` de Next.js.

## Decisions

- **Sí:** rutas reales de Next.js App Router (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon-de-la-fama`) en vez del hash-router del prototipo. Es lo idiomático en App Router y evita mantener un router casero.
- **No:** replicar el hash routing del template. Habría sido más fiel al prototipo pero atípico y peor para SEO/deep-linking en Next.js.
- **Sí:** URLs en español (`/juegos/[id]`, `/salon-de-la-fama`), consistente con los nombres de archivo del template y con que toda la UI está en español.
- **Sí:** pantalla del reproductor estática, sin `setInterval` de puntuación ni modal de fin de juego. El pedido explícito fue "no hay que implementar ningún juego"; la simulación de puntaje es lógica de juego, aunque sea falsa.
- **No:** mantener la simulación de puntuación falsa. Generaría la falsa impresión de que hay un juego funcionando cuando el alcance es solo visual.
- **Sí:** login y scores mock vía `localStorage`, igual que el template (`av_user`, `av_scores`), sin versionado de esquema por ser MVP visual descartable.
- **No:** backend/API real para auth o scores. Fuera de alcance de un MVP "solo la parte visual".
- **Sí:** `lib/data.ts` tipado en TypeScript con interfaces `Game` y `ScoreRow`. Da autocompletado y detecta errores de forma temprana frente a JSON suelto.
- **No:** JSON estático en `/data` o `/public`. Se pierde el tipado sin ganar nada, dado que los datos no cambian en runtime.
- **Sí:** fuentes retro (Press Start 2P, JetBrains Mono, Courier Prime) cargadas con `next/font/google`, reemplazando Geist. Sigue la convención ya usada en `app/layout.tsx` y evita el `<link>` manual a Google Fonts del prototipo.
- **Sí:** tokens de color/fuente migrados a `@theme inline` en `app/globals.css`, pero los efectos visuales complejos (CRT, scanlines, grid animado en perspectiva, tilt 3D de las tarjetas) se mantienen como CSS plano. Tailwind v4 no aporta valor en animaciones/pseudo-elementos tan específicos; forzarlos a utilidades sería más código para el mismo resultado.
- **Sí:** portadas de juego como gradientes CSS (clases `cover-*`), sin imágenes reales. No hay assets provistos y el prototipo ya resuelve el look visual sin ellos.
- **No:** imágenes reales de portada. Quedaría pendiente de un spec futuro si se decide ilustrar cada juego.
- **Sí:** `/frontend-design` se invoca durante la implementación solo para huecos no cubiertos por el template (breakpoints intermedios, estados de error de formulario). El diseño base ya está aprobado en `references/templates/` y no debe rediseñarse.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| El CSS del template (`styles.css`, ~950 líneas) fue escrito para Tailwind v3 clásico y puede chocar con el `@theme inline` de Tailwind v4 ya presente en `globals.css`. | Migrar primero solo los tokens de color/fuente al `@theme`, dejar el resto como CSS plano con nombres de clase namespaced (`av-*`, ya usados en el template) para minimizar colisiones con utilidades de Tailwind. |
| `localStorage` no disponible (modo privado estricto o SSR) puede romper el render si se accede fuera de un `useEffect`/client component. | Todo acceso a `localStorage` vive en componentes cliente (`AuthProvider`, `Auth`) dentro de `useEffect`/handlers, nunca en el árbol de servidor. |
| Los componentes con estado de UI (tilt de tarjetas, tabs, filtros) requieren `"use client"`; usar de más ese directive puede perder los beneficios de RSC. | Mantener `app/page.tsx` y páginas de detalle como server components que solo hacen data-fetching de `lib/data.ts`, delegando la interactividad a componentes hijos marcados `"use client"` (`Library`, `GameCard`, `Auth`, `Nav`, etc.). |

## What is **not** in this spec

- Ningún juego jugable real (Bloque Buster, Caída, Serpentina, Glotón, Invasores, Rocas, Ranaria, Duelo Pixel).
- Simulación de partida en el reproductor (puntuación automática, vidas/nivel dinámicos, modal de fin de juego con guardado de score).
- Autenticación real con backend, hashing o proveedores OAuth funcionales.
- Persistencia en base de datos o API.
- Sistema de créditos funcional, multijugador o chat.
- Tests automatizados.

Cada uno de estos puntos, si se implementa, va en su propio spec.
