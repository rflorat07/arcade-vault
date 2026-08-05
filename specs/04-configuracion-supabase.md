# SPEC 04 — Configuración del cliente de Supabase

> **Status:** Implemented
> **Depends on:** —
> **Date:** 2026-08-05
> **Objective:** Instalar y configurar los clientes de Supabase (browser y server) para Next.js App Router, sin implementar todavía autenticación ni ninguna tabla de datos.

## Por qué existe este spec

Ya existe un proyecto Supabase conectado vía MCP (`airistgacjaehtptlbxq`), pero el repo no tiene el SDK instalado ni ningún archivo de configuración. Este spec deja la base lista (paquetes, variables de entorno, clientes browser/server) para que specs futuros construyan sobre ella: autenticación real (reemplazando el login mock de `components/Auth.tsx`) y persistencia de puntuaciones (reemplazando `seededScores` de `lib/data.ts`). Ninguna pantalla existente se modifica en este spec.

## Scope

**In:**

- Instalar `@supabase/supabase-js` y `@supabase/ssr` como dependencias de producción.
- Crear `lib/supabase/client.ts` con `createBrowserClient` (uso en Client Components).
- Crear `lib/supabase/server.ts` con `createServerClient` (uso en Server Components y Server Actions), leyendo/escribiendo cookies con las funciones de `next/headers` según el patrón oficial de `@supabase/ssr`.
- Documentar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.example` (sin valores reales), siguiendo el mismo patrón ya usado para `RESEND_API_KEY`/`CONTACT_EMAIL`.
- Completar `.env` (no versionado) con los valores reales del proyecto, obtenidos vía las herramientas MCP de Supabase (`get_project_url`, `get_publishable_keys`), siguiendo la convención ya usada en el repo para las variables de Resend.
- Verificación manual de que el proyecto sigue compilando y ejecutándose (`npm run build` / `npm run dev`) tras añadir los archivos, sin errores de tipos ni de importación.

**Out of scope (para specs futuros):**

- Reemplazar el login/registro mock de `components/Auth.tsx` por Supabase Auth (email/password, OAuth, confirmación de correo, `middleware.ts` para refrescar sesión).
- Cualquier tabla en `public` (puntuaciones, perfiles de usuario, etc.) y su conexión con `HallOfFame.tsx` / `GameDetail.tsx`.
- Row Level Security (RLS) y políticas — no aplica todavía porque no hay tablas ni auth.
- `SUPABASE_SERVICE_ROLE_KEY` — no se documenta ni se usa hasta que exista un caso server-only que la necesite.
- Usar los clientes creados desde alguna pantalla o componente existente — quedan listos pero sin consumidores en este spec.
- Migraciones SQL (`supabase/migrations/`) — no hay esquema que migrar todavía.

## Data model

No se introducen estructuras de datos ni tablas. Este spec solo agrega configuración de conexión (clientes SDK + variables de entorno).

## Implementation plan

1. Ejecutar `npm install @supabase/supabase-js @supabase/ssr` para añadir ambos paquetes a `dependencies`.
2. Añadir a `.env.example` las líneas `NEXT_PUBLIC_SUPABASE_URL=` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=`, con un comentario indicando de dónde se obtienen (Supabase Dashboard → Project Settings → API, o el MCP de Supabase). No tocar las variables de Resend ya existentes.
3. Obtener la URL y la publishable key reales del proyecto `airistgacjaehtptlbxq` (vía `get_project_url` y `get_publishable_keys` del MCP de Supabase) y añadirlas a `.env` (ya ignorado por git).
4. Crear `lib/supabase/client.ts` exportando una función `createClient()` que use `createBrowserClient` de `@supabase/ssr` con `process.env.NEXT_PUBLIC_SUPABASE_URL` y `process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Antes de escribir este archivo, revisar la guía vendored de Supabase para Next.js (server-side auth / SSR) para confirmar la firma exacta de `createBrowserClient` en la versión instalada.
5. Crear `lib/supabase/server.ts` exportando una función `createClient()` (async) que use `createServerClient` de `@supabase/ssr`, leyendo cookies con `cookies()` de `next/headers` según el patrón oficial (getAll/setAll). Marcar el archivo para uso exclusivo en Server Components/Actions (no importable desde código de cliente).
6. Prueba manual: ejecutar `npm run build` y `npm run dev` y confirmar que el proyecto compila sin errores de tipos ni de módulos no encontrados, aunque ningún componente importe todavía los clientes nuevos.

## Acceptance criteria

- [x] `@supabase/supabase-js` y `@supabase/ssr` están en `dependencies` de `package.json`.
- [x] `.env.example` incluye `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sin valores reales, sin eliminar las variables de Resend existentes.
- [x] `.env` tiene los valores reales del proyecto Supabase `airistgacjaehtptlbxq` (no versionado).
- [x] Existe `lib/supabase/client.ts` que exporta un cliente Supabase para uso en Client Components.
- [x] Existe `lib/supabase/server.ts` que exporta un cliente Supabase para uso en Server Components/Actions, manejando cookies según el patrón de `@supabase/ssr`.
- [x] `npm run build` completa sin errores.
- [x] Ningún componente o pantalla existente cambia de comportamiento (no hay consumidores nuevos de los clientes en este spec).
- [x] No se agrega `middleware.ts` ni ninguna lógica de sesión/auth en este spec.

## Decisions taken and discarded

- **`.env` en vez de `.env.local`**: el repo ya usa `.env` como convención para los valores reales de otras integraciones (Resend); se mantuvo esa convención en vez de introducir un segundo archivo con distinto propósito.
- **`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en vez de `NEXT_PUBLIC_SUPABASE_ANON_KEY`**: Supabase expone dos formatos de key pública para el proyecto (`anon` legacy en JWT, y `publishable` nueva con prefijo `sb_publishable_`). Se eligió la publishable key porque es el formato que Supabase recomienda actualmente para clientes browser y es rotable sin invalidar sesiones activas.
- **`@supabase/supabase-js` + `@supabase/ssr`, en vez de solo `supabase-js`**: se instala también `@supabase/ssr` ahora, aunque no haya auth todavía, porque separar cliente browser/server desde el inicio evita reescribir la configuración cuando se implemente auth en un spec futuro.
- **Dos archivos (`client.ts` / `server.ts`) en `lib/supabase/`, en vez de un único archivo**: sigue el patrón oficial recomendado por Supabase para Next.js App Router y es consistente con la separación Client/Server Component que ya usa el resto del proyecto (`components/` vs Server Actions en `app/**/actions.ts`).
- **Solo `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, sin `SUPABASE_SERVICE_ROLE_KEY`**: la service role key salta RLS y no hay ningún caso de uso server-only todavía; se añadirá en el spec que la necesite, no antes.
- **Sin verificación visible en la UI**: se decidió no agregar ninguna pantalla ni indicador de conexión; la verificación es manual (build/dev sin errores), ya que este spec es puramente de configuración y no debe tocar ninguna pantalla existente.
- **No se implementa `middleware.ts`**: el refresco de sesión vía middleware solo tiene sentido cuando exista una sesión real que mantener; se deja para el spec de autenticación.
- **No se crean tablas ni políticas RLS**: no hay datos que proteger todavía; RLS se diseñará junto con el esquema real cuando se defina (auth y/o puntuaciones).

## Identified risks

- **Versión del SDK con firma distinta a la documentación de entrenamiento**: siguiendo `AGENTS.md`, antes de escribir `client.ts`/`server.ts` hay que revisar la documentación vendored/oficial de Supabase para la versión instalada de `@supabase/ssr`, ya que las firmas de `createBrowserClient`/`createServerClient` han cambiado entre versiones (por ejemplo, el manejo de cookies con `getAll`/`setAll` reemplazó a `get`/`set`/`remove` en versiones anteriores).
- **Variables de entorno ausentes en despliegue**: si `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` faltan en el entorno de producción, `createClient()` fallará al invocarse; como en este spec nadie los invoca todavía, el riesgo es contenido, pero queda documentado para cuando se agregue el primer consumidor.
