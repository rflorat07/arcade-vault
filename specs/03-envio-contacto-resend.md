# SPEC 03 — Envío real del formulario de contacto con Resend

> **Status:** Implementado
> **Depends on:** SPEC 02
> **Date:** 2026-08-04
> **Objective:** Reemplazar el envío mock del formulario de contacto de "Acerca de" por un envío real de correo electrónico usando Resend, mediante una Server Action de Next.js.

## Por qué existe este spec

SPEC 02 dejó explícitamente fuera de alcance el "envío real de mensajes de contacto (backend, email, guardado en base de datos)": el formulario de `components/About.tsx` solo valida que los campos no estén vacíos y simula un envío con una animación de terminal. Este spec conecta ese formulario a un envío real de correo usando Resend, sin introducir persistencia en base de datos (eso sigue fuera de alcance).

## Scope

**In:**

- Instalar el paquete `resend` como dependencia de producción.
- Crear una Server Action (`'use server'`) que reciba nombre, correo y mensaje, y envíe un correo real vía la API de Resend.
- El correo se envía a una dirección de destino fija configurada por variable de entorno `CONTACT_EMAIL` (valor de ejemplo/placeholder, ya que el destino real aún no existe — el usuario lo reemplazará después).
- El remitente ("from") usa la dirección de pruebas de Resend `onboarding@resend.dev`, ya que todavía no hay un dominio propio verificado. Se documenta como decisión temporal (ver sección de decisiones y riesgos).
- El campo "correo electrónico" que el usuario llena en el formulario se usa como `reply-to` del correo enviado, para que el equipo pueda responder directo desde su cliente de correo.
- La clave de API de Resend se lee de la variable de entorno `RESEND_API_KEY` (no se hardcodea). Se documenta en un archivo `.env.example` (sin valores reales) qué variables son necesarias: `RESEND_API_KEY`, `CONTACT_EMAIL`.
- `components/About.tsx` se adapta a `useActionState` (React 19 / patrón oficial de Next para Server Actions en formularios) para manejar tres estados: inicial/edición, éxito, y error.
- Estado de carga: mientras la Server Action está en curso, el botón de envío se deshabilita y cambia su texto a "ENVIANDO…".
- Estado de éxito: se mantiene el panel tipo terminal ya existente, mostrado solo cuando la Server Action confirma el envío exitoso.
- Estado de error: si la Server Action falla (error de red, API key inválida, error de Resend), el formulario vuelve al estado editable, conserva lo que el usuario escribió, y muestra un mensaje de error visible (ej. "No se pudo enviar tu mensaje, intenta de nuevo") en vez del panel de éxito.
- La validación de campos vacíos existente (shake) se mantiene tal cual, como validación del lado del cliente antes de invocar la Server Action.

**Out of scope (para specs futuros):**

- Verificación de un dominio propio en Resend y uso de un remitente con dominio propio (ej. `contacto@arcadevault.com`) — hoy se usa el remitente de pruebas `onboarding@resend.dev`.
- Guardar los mensajes de contacto en base de datos o en cualquier almacenamiento persistente.
- Envío de un correo de confirmación automático al usuario que llenó el formulario (solo se envía un correo al equipo, con `reply-to` al usuario).
- Protección anti-spam (honeypot, captcha, rate limiting).
- Validación de formato de correo más allá del `type="email"` nativo del input ya existente.
- Cualquier cambio a otras pantallas o formularios del sitio.

## Data model

No se introducen estructuras de datos persistentes ni tablas. Se define únicamente el tipo de retorno de la Server Action (estado en memoria del formulario, no persistido):

```ts
type ContactActionState = {
  status: "idle" | "success" | "error";
  message?: string; // nombre enviado (éxito) o texto de error (error)
};
```

Variables de entorno nuevas (documentadas en `.env.example`, definidas por el usuario en `.env.local`, ya ignorado por git):

- `RESEND_API_KEY` — API key de Resend.
- `CONTACT_EMAIL` — dirección de destino de los mensajes de contacto (placeholder hasta que el usuario defina la real).

## Implementation plan

1. Ejecutar `npm install resend` para añadir el SDK oficial como dependencia.
2. Crear `.env.example` en la raíz del repo con `RESEND_API_KEY=` y `CONTACT_EMAIL=` (sin valores reales, solo como referencia de qué configurar en `.env.local`).
3. Crear `app/acerca-de/actions.ts` con `'use server'` en la primera línea, exportando `sendContactMessage(prevState: ContactActionState, formData: FormData)`: lee `name`, `email`, `msg` de `formData`, instancia `new Resend(process.env.RESEND_API_KEY)`, y llama a `resend.emails.send(...)` con `from: "Arcade Vault <onboarding@resend.dev>"`, `to: process.env.CONTACT_EMAIL`, `reply_to: email`, `subject` con el nombre del remitente, y el cuerpo con nombre/correo/mensaje. Envuelve la llamada en try/catch: en éxito retorna `{ status: "success", message: name }`; en error retorna `{ status: "error", message: "..." }` sin lanzar la excepción al cliente.
4. Actualizar `components/About.tsx`: reemplazar el `useState<ContactForm>` + `onSubmit` manual por `useActionState(sendContactMessage, { status: "idle" })`, usando `formAction` en el `<form action={formAction}>`. Mantener la validación de campos vacíos (shake) como chequeo previo en un `onSubmit` que haga `e.preventDefault()` solo cuando falten campos; si todos están completos, dejar que el `action` del form se dispare normalmente.
5. Ajustar el JSX de `About.tsx` para los tres estados: formulario editable con botón `disabled={pending}` y texto "ENVIANDO…" mientras `pending`; panel de éxito (el ya existente) cuando `state.status === "success"`, usando `state.message` como nombre; bloque de error (nuevo, estilo consistente con el resto del formulario) cuando `state.status === "error"`, mostrando `state.message` y manteniendo los campos del formulario visibles para reintentar.
6. Prueba manual: con `RESEND_API_KEY` y `CONTACT_EMAIL` configurados en `.env.local` (usando una cuenta de prueba de Resend), completar el formulario y enviarlo — verificar que el botón muestre "ENVIANDO…", que llegue el correo a la cuenta de Resend del usuario (limitación del remitente de pruebas: con `onboarding@resend.dev` Resend solo permite enviar a la propia cuenta verificada del titular de la API key), y que el panel de éxito muestre el nombre.
7. Prueba manual del camino de error: forzar un fallo (ej. `RESEND_API_KEY` inválida temporalmente) y verificar que el formulario muestre el mensaje de error y conserve los datos escritos, permitiendo reintentar.

## Acceptance criteria

- [x] El paquete `resend` está en `dependencies` de `package.json`.
- [x] Existe `.env.example` con `RESEND_API_KEY` y `CONTACT_EMAIL` documentadas, sin valores reales.
- [x] Existe `app/acerca-de/actions.ts` con la Server Action `sendContactMessage` que usa el SDK de Resend.
- [x] Enviar el formulario con los tres campos completos y credenciales válidas envía un correo real a `CONTACT_EMAIL`, con `reply-to` igual al correo ingresado por el usuario.
- [x] Mientras la Server Action está en curso, el botón de envío está deshabilitado y muestra "ENVIANDO…".
- [x] Si el envío tiene éxito, se muestra el panel de éxito tipo terminal existente con el nombre ingresado en mayúsculas.
- [x] Si el envío falla, el formulario vuelve al estado editable, conserva los datos escritos por el usuario, y muestra un mensaje de error visible.
- [x] Enviar el formulario con algún campo vacío sigue disparando el shake y no invoca la Server Action.
- [x] `RESEND_API_KEY` no está hardcodeada en ningún archivo versionado; se lee solo de `process.env`.

## Decisions taken and discarded

- **Server Action en vez de Route Handler (`app/api/contact/route.ts`)**: se eligió Server Action porque es el patrón recomendado por la documentación vendored de Next para este proyecto (`node_modules/next/dist/docs/01-app/02-guides/forms.md`) para formularios de un solo uso, evita definir un endpoint API separado y un `fetch` manual desde el cliente, y se integra directo con `useActionState` para manejar pendiente/éxito/error.
- **Remitente `onboarding@resend.dev` (dominio de pruebas)**: se eligió por no contar todavía con un dominio propio verificado en Resend. Implica una limitación conocida: Resend solo permite enviar a la dirección de la cuenta verificada del titular de la API key mientras se use este remitente. Verificar un dominio propio queda para un spec futuro.
- **`CONTACT_EMAIL` como placeholder en vez de pedir la dirección real ahora**: la dirección de destino real todavía no existe; se deja como variable de entorno documentada en `.env.example` para que el usuario la complete en `.env.local` cuando la tenga.
- **`reply-to` con el correo del usuario, en vez de solo mencionarlo en el cuerpo**: permite que el equipo responda directamente desde su cliente de correo sin copiar manualmente la dirección, ya que el `from` debe ser una dirección verificada en Resend y no puede ser la del usuario.
- **No se guarda el mensaje en base de datos**: consistente con el alcance ya definido en SPEC 02 ("guardado en base de datos" quedó fuera de alcance); este spec solo cubre el envío del correo.
- **No se agrega protección anti-spam**: se considera una mejora incremental futura, no bloqueante para tener el envío real funcionando.
- **Validación de formato de correo se mantiene mínima** (`type="email"` nativo del input, ya existente): agregar validación adicional (regex, verificación de dominio) no fue solicitado y se puede añadir después sin afectar la Server Action.

## Identified risks

- **Límite del remitente de pruebas de Resend**: mientras se use `onboarding@resend.dev`, los correos solo pueden llegar a la cuenta verificada del titular de la API key. Si `CONTACT_EMAIL` apunta a otra dirección, el envío puede fallar o no entregarse hasta verificar un dominio propio en Resend.
- **Variables de entorno no configuradas**: si `RESEND_API_KEY` o `CONTACT_EMAIL` faltan en `.env.local`, la Server Action debe fallar de forma controlada (capturada por el try/catch) y mostrar el estado de error en la UI, no un error no manejado en el servidor.
