# SPEC 02 — Home (landing) y Acerca de

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-08-04
> **Objective:** Convertir la ruta raíz en una landing "Home" y añadir una pantalla "Acerca de" con formulario de contacto mock, migrando `references/templates/home-about/` (`home.jsx`, `about.jsx`, `nav.jsx`, `styles.css`) a Next.js y reubicando la Biblioteca actual a `/biblioteca`.

## Por qué existe este spec

SPEC 01 montó la Biblioteca directamente en `/`. El template `home-about` define una landing de marketing ("Home") como raíz, con la Biblioteca como sección aparte del nav ("Inicio" / "Biblioteca" / "Salón de la Fama" / "Acerca de"). Este spec reordena el ruteo para que `/` pase a ser la landing y mueve la Biblioteca a `/biblioteca`, además de incorporar la pantalla "Acerca de" que no existía todavía.

## Scope

**In:**

- Nueva ruta `/` → componente `Home` (hero, sección "¿Por qué Arcade Vault?", preview de 6 juegos, stats, actividad en vivo/top jugadores, precios, CTA final), migrado de `home.jsx`.
- Biblioteca actual (`Library`) se mueve de `/` a `/biblioteca`, sin cambios de comportamiento.
- Nueva ruta `/acerca-de` → componente `About` (misión, highlights, formulario de contacto mock con validación y estado de éxito tipo terminal), migrado de `about.jsx`.
- Actualización de `components/Nav.tsx`: añadir enlaces "Inicio" (`/`) y "Acerca de" (`/acerca-de`), cambiar "Biblioteca" de `/` a `/biblioteca`, ajustar estado activo para las cuatro secciones (desktop y menú móvil).
- Actualización de enlaces internos que hoy apuntan a `/` esperando la Biblioteca: `components/Auth.tsx` (redirect tras login/invitado → `/biblioteca`), `components/GameDetail.tsx` ("VOLVER AL VAULT" → `/biblioteca`), `components/HallOfFame.tsx` ("VOLVER A LA BIBLIOTECA" → `/biblioteca`).
- El preview de juegos de Home ("JUEGOS DISPONIBLES AHORA") usa `GAMES.slice(0, 6)` de `lib/data.ts` ya existente; cada mini-card navega a `/juegos/[id]`.
- El botón "EMPEZAR GRATIS" de la sección Precios y "CREAR CUENTA" del hero navegan a `/login`. "EXPLORAR JUEGOS" e "INSERTAR MONEDA" (CTA final) navegan a `/biblioteca`. "VER TODOS LOS JUEGOS" navega a `/biblioteca`. "VER SALÓN" navega a `/salon-de-la-fama`.
- Las secciones "Actividad en Vivo" (ticker de últimas puntuaciones, top jugadores) y "Precios"/FAQ de Home usan datos mock estáticos embebidos en el componente, tal como en el prototipo — sin conectarlos a `lib/data.ts` ni a `localStorage`.
- El formulario de contacto de "Acerca de" es mock: valida que los tres campos no estén vacíos (con animación de shake si faltan), y al enviar muestra un panel de éxito estilo terminal con el nombre ingresado. No hay envío real (sin backend, sin email).
- Migración de las clases CSS de `home.jsx`/`about.jsx` (secciones `HOME PAGE` y `ABOUT PAGE` de `styles.css`, además de los bloques `ACTIVITY` y `PRICING` que Home consume) a `app/globals.css`, evitando duplicar `.fade-in` (ya existe desde SPEC 01).
- Animación `.reveal`/`.reveal.in` con `IntersectionObserver` (hook `useReveal`) para las secciones de scroll-in de Home y el divisor de About.
- Comportamiento responsive equivalente al del template (grids de features/stats/pricing, mini-rail de juegos, formulario de contacto) para las dos pantallas nuevas.

**Out of scope (for future specs):**

- Envío real de mensajes de contacto (backend, email, guardado en base de datos).
- Conexión de "Actividad en Vivo" o "Top Jugadores" de Home a datos reales/`localStorage` — quedan como mock estático, igual que el resto del MVP visual de SPEC 01.
- Planes de precios reales o pasarela de pago — la sección Precios sigue siendo informativa/decorativa más allá de redirigir a `/login`.
- Cualquier cambio a las pantallas ya construidas en SPEC 01 (`/biblioteca`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon-de-la-fama`) más allá de los enlaces internos listados arriba.
- El sistema de gamepad decorativo (`.gp`, `.gp-*`) presente en `styles.css` — no lo usa ni `home.jsx` ni `about.jsx`, no se migra en este spec.
- Tests automatizados (no hay test runner configurado en el proyecto).

## Data model

No se introducen estructuras de datos nuevas. Home reutiliza `Game` y `GAMES` de `lib/data.ts` (ya definidos en SPEC 01) para el preview de 6 juegos. Los arrays de "últimas puntuaciones", "top jugadores" y las preguntas frecuentes de Precios quedan como constantes locales dentro de `components/Home.tsx` (misma forma que en `home.jsx`), sin exportarse ni persistirse.

## Implementation plan

1. Mover `app/page.tsx` actual (que renderiza `Library`) a `app/biblioteca/page.tsx`. Verificar que `/biblioteca` sigue funcionando igual que `/` antes del cambio.
2. Crear `components/Home.tsx` a partir de `references/templates/home-about/home.jsx`: hero con silhouettes flotantes, sección "¿Por qué Arcade Vault?", preview de juegos (`GAMES.slice(0, 6)` de `lib/data.ts`), stats, actividad en vivo (ticker + top jugadores mock), precios/FAQ, CTA final. Usar `next/link` en vez de `navigate()` para los CTAs, apuntando a `/biblioteca`, `/login`, `/juegos/[id]` y `/salon-de-la-fama` según corresponda.
3. Crear `app/page.tsx` nuevo que renderiza `<Home />`. Prueba manual: cargar `/` y ver la landing completa, incluyendo el scroll-reveal de las secciones.
4. Crear `components/About.tsx` a partir de `references/templates/home-about/about.jsx`: hero de misión, highlights, divisor animado, formulario de contacto con validación local (shake si hay campos vacíos) y panel de éxito tipo terminal.
5. Crear `app/acerca-de/page.tsx` que renderiza `<About />`. Prueba manual: enviar el formulario vacío (debe hacer shake), completarlo y enviarlo (debe mostrar el panel de éxito con el nombre).
6. Actualizar `components/Nav.tsx`: agregar `isHomeActive` (`pathname === "/"`) y `isAboutActive` (`pathname === "/acerca-de"`), cambiar el link de Biblioteca a `/biblioteca`, agregar links "Inicio" y "Acerca de" en el nav desktop y en el panel móvil, en el mismo orden que el template (Inicio, Biblioteca, Salón de la Fama, Acerca de). El logo sigue enlazando a `/`.
7. Actualizar redirecciones internas: `components/Auth.tsx` (`router.push("/")` → `router.push("/biblioteca")` en ambos flujos, login e invitado), `components/GameDetail.tsx` (`href="/"` → `href="/biblioteca"`), `components/HallOfFame.tsx` (`href="/"` → `href="/biblioteca"`).
8. Migrar a `app/globals.css` los bloques `HOME PAGE`, `ABOUT PAGE`, `ACTIVITY` y `PRICING` de `references/templates/home-about/styles.css`, sin duplicar `.fade-in` (ya definido). Ajustar cualquier referencia a variables de tema para que coincidan con los tokens ya migrados en SPEC 01.
9. Verificar responsive en viewport móvil para Home (hero, feature-grid, mini-rail, stats, activity-grid, pricing-grid) y About (highlight-row, contact-grid), ajustando breakpoints faltantes con `/frontend-design` solo donde el template no cubra el caso.

## Acceptance criteria

- [x] `/` muestra la landing Home completa (hero, why, preview de juegos, stats, actividad en vivo, precios, CTA final) con las animaciones de scroll-reveal funcionando.
- [x] `/biblioteca` muestra exactamente lo que antes mostraba `/` (búsqueda, chips, grid de tarjetas con tilt).
- [x] `/acerca-de` muestra la misión, los highlights y el formulario de contacto; enviar el formulario vacío dispara el shake sin avanzar; completarlo muestra el panel de éxito tipo terminal con el nombre ingresado en mayúsculas.
- [x] El nav (desktop y móvil) muestra los cuatro enlaces (Inicio, Biblioteca, Salón de la Fama, Acerca de) y resalta como activo el que corresponde a la ruta actual.
- [x] Los CTAs de Home navegan correctamente: "EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS" e "INSERTAR MONEDA" → `/biblioteca`; "CREAR CUENTA" y "EMPEZAR GRATIS" → `/login`; "VER SALÓN" → `/salon-de-la-fama`; cada mini-card de juego → `/juegos/[id]` del juego correspondiente.
- [x] Tras iniciar sesión o entrar como invitado en `/login`, se redirige a `/biblioteca`.
- [x] "VOLVER AL VAULT" (detalle de juego) y "VOLVER A LA BIBLIOTECA" (salón de la fama) navegan a `/biblioteca`.
- [x] El sitio es responsive en Home y Acerca de (viewport móvil), incluyendo el menú hamburguesa ya existente.
- [x] No hay clases CSS duplicadas entre `app/globals.css` y las nuevas reglas migradas (en particular `.fade-in`).

## Decisions taken and discarded

- **`/` pasa a ser Home y la Biblioteca se muda a `/biblioteca`** (en vez de dejar la Biblioteca en `/` y poner Home en `/inicio`): se eligió seguir fielmente el nav del template, donde "Inicio" apunta a la raíz. Impacto: hay que actualizar todos los enlaces internos que hoy asumen que `/` es la Biblioteca.
- **Ruta `/acerca-de` en español** (en vez de `/about`): coherente con la convención ya usada en `/salon-de-la-fama`, aunque `/login` se mantuvo en inglés en SPEC 01; se prioriza consistencia con las rutas de contenido en español sobre las rutas de flujo de cuenta.
- **"Acerca de" se incluye en este mismo spec** en vez de dejarse para uno futuro: `home.jsx` y `about.jsx` comparten carpeta de referencia y `Nav`, y separar el trabajo habría dejado el nav con un enlace roto o incompleto entre specs.
- **Datos de "Actividad en Vivo" y "Precios" quedan como mock estático embebido** (no conectados a `lib/data.ts` ni `localStorage`): consistente con el resto del MVP visual (SPEC 01), que ya trata todo lo dinámico como no-funcional hasta que exista backend.
- **Redirect post-login apunta a `/biblioteca`, no a `/`**: preserva la intención original del flujo (tras loguearse, el usuario va a jugar/explorar juegos), en vez de mandarlo de vuelta a una landing de marketing.
- **El botón "EMPEZAR GRATIS" de Precios navega a `/login`**: se trata como un CTA de cuenta más, igual que "CREAR CUENTA" del hero, ya que ambos apuntan al mismo flujo de registro gratuito.
- **El sistema de gamepad decorativo (`.gp-*`) de `styles.css` no se migra**: ningún componente de `home.jsx` ni `about.jsx` lo usa; migrarlo sería CSS muerto fuera del scope de este spec.
