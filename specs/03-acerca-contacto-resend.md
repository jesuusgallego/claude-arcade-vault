# SPEC 03 — Página Acerca de + Contacto con Resend

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-12-07
> **Objective:** Portar la página About + Contacto de `references/templates/home-about/about.jsx` a la ruta `/acerca` y enviar el formulario de contacto por correo al equipo mediante Resend desde una Server Action.

---

## Por qué existe esta spec

La SPEC 02 dejó "Acerca de" visible pero deshabilitado en el Nav y excluyó explícitamente `about.jsx` y sus estilos. Esta spec completa esa pieza y es la primera que introduce código de servidor con un servicio externo (Resend). Por eso fija dónde vive la API key, qué pasa si falta y cómo se comporta la UI cuando el envío falla.

---

## Scope

**In:**

- Ruta `/acerca` con las secciones de `about.jsx`, en este orden y con los mismos textos:
  1. **Hero:** kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", párrafo de misión y 3 highlights (HEART magenta, BROWSER cyan, PLANT green) con sus iconos pixel.
  2. **Divisor:** barra + 24 píxeles parpadeantes (`.about-divider`, `aria-hidden`).
  3. **Contacto:** kicker "▸ CONTACTO", título "CONTÁCTANOS", subtítulo, 3 tips con LED y formulario (NOMBRE, CORREO ELECTRÓNICO, MENSAJE, botón "▶  ENVIAR MENSAJE").
- Animación `.reveal` en el divisor y la sección de contacto reutilizando `components/home/reveal-observer.tsx` de la SPEC 02.
- Envío real del formulario con una Server Action que llama a Resend.
- Un único correo al equipo: destinatario `CONTACT_TO_EMAIL`, `replyTo` = correo del usuario.
- Validación en cliente (shake de la plantilla) y revalidación en servidor.
- Honeypot oculto `website` contra bots.
- Estados del formulario: editando, enviando, éxito (terminal verde de la plantilla) y error (terminal en modo error).
- Nav: "Acerca de" pasa a ser un link a `/acerca` en escritorio y panel móvil, activo en `/acerca`.
- Estilos: portar a `app/globals.css` el bloque `ABOUT PAGE` de `references/templates/home-about/styles.css` (`.about-*`, `.highlight*`, `.contact-*`, `.terminal-success`, `.term-*`, `.div-*`, keyframes `shake` y `pxblink`) y añadir la variante `.terminal-error`.
- Dependencia `resend` y archivo `.env.template` (ya existente) documentando las variables.

**Out of scope (para specs futuras):**

- Correo de confirmación al usuario que escribe.
- Dominio propio verificado en Resend (se usa el remitente sandbox por defecto; cambiarlo es solo una variable de entorno).
- Plantillas con React Email o HTML elaborado.
- Rate limiting por IP, CAPTCHA o Turnstile.
- Guardar los mensajes en base de datos o en `localStorage`.
- Rellenar nombre/correo con el usuario de la sesión simulada (`av_user`).
- Enlaces a `/acerca` desde la landing o el footer.
- Los bloques CSS `GAMEPAD` y `Theme variants` de la plantilla.
- Tests automatizados.

---

## Data model

No se introducen claves de `localStorage` ni datos persistentes. Aparecen tipos para el formulario y el estado de la Server Action:

```ts
// lib/contact.ts  (compartido cliente/servidor, sin imports de servidor)
export type ContactInput = { name: string; email: string; msg: string };
export type ContactField = keyof ContactInput;

export const CONTACT_LIMITS = { name: 80, email: 254, msg: 2000 } as const;

export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }               // name ya recortado
  | { status: "invalid"; fields: ContactField[] }      // campos que no pasan la validación
  | { status: "error" };                               // fallo de Resend o configuración

export function validateContact(input: ContactInput): ContactField[]; // [] si es válido
```

Reglas de `validateContact` (se aplican tras `trim()`):

- `name`: no vacío y ≤ 80 caracteres.
- `email`: no vacío, ≤ 254 caracteres y coincide con `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`.
- `msg`: no vacío y ≤ 2000 caracteres.

```ts
// app/acerca/actions.ts
"use server";
export async function sendContactMessage(prev: ContactState, formData: FormData): Promise<ContactState>;
```

Variables de entorno (solo servidor, nunca `NEXT_PUBLIC_`):

| Variable | Obligatoria | Valor por defecto | Uso |
| --- | --- | --- | --- |
| `RESEND_API_KEY` | sí | — | API key de Resend |
| `CONTACT_TO_EMAIL` | sí | — | buzón del equipo que recibe los mensajes |
| `CONTACT_FROM_EMAIL` | no | `Arcade Vault <onboarding@resend.dev>` | remitente |

Correo enviado:

- `subject`: `[Arcade Vault] Nuevo mensaje de {name}`.
- `replyTo`: `{email}` del usuario.
- `text`: nombre, correo y mensaje en texto plano.
- `html`: los mismos tres campos con el contenido escapado (`& < > " '`) y saltos de línea del mensaje como `<br>`.

---

## Estructura de archivos

| Archivo | Tipo | Contenido |
| --- | --- | --- |
| `package.json` | modificado | añade dependencia `resend` |
| `.env.template` | modificado | ya existe vacío; se rellena con `RESEND_API_KEY=`, `CONTACT_TO_EMAIL=`, `CONTACT_FROM_EMAIL=` comentada |
| `.gitignore` | sin cambios | ya contiene la excepción `!.env.template` |
| `app/globals.css` | modificado | añade bloque ABOUT PAGE y `.terminal-error` |
| `lib/contact.ts` | nuevo | tipos, límites y `validateContact` |
| `app/acerca/actions.ts` | nuevo (server) | `sendContactMessage` con honeypot, validación y Resend |
| `components/about/highlight-icon.tsx` | nuevo | `HighlightIcon` (SVG pixel HEART / BROWSER / PLANT) |
| `components/about/contact-form.tsx` | nuevo (client) | formulario, shake, `useActionState`, terminales de éxito y error |
| `app/acerca/page.tsx` | nuevo | página (Server Component) con `metadata` y `RevealObserver` |
| `components/nav.tsx` | modificado | "Acerca de" como `Link` a `/acerca` con estado activo |

Los `style={{}}` inline calculados por índice (`transitionDelay`, `animationDelay`) se mantienen; el resto (`width: 100%` del botón, `marginTop` del terminal) pasa a utilidades Tailwind. La interfaz se implementa con la skill `/frontend-design`, como indica `CLAUDE.md`, respetando fielmente la plantilla.

---

## Comportamiento del formulario

- **Editando:** inputs controlados como en la plantilla. Campo honeypot `website` fuera de pantalla (`aria-hidden`, `tabIndex={-1}`, `autoComplete="off"`).
- **Enviar con datos inválidos:** `validateContact` en cliente; si devuelve campos, se aplica `.shake` 400 ms y **no** se llama a la Server Action.
- **Enviando:** el botón queda `disabled` con el texto "▶  TRANSMITIENDO…" (`isPending` de `useActionState`).
- **Respuesta `invalid` del servidor:** mismo shake; el formulario conserva lo escrito.
- **Respuesta `success`:** terminal verde de la plantilla con "GRACIAS, {NOMBRE EN MAYÚSCULAS}". "ENVIAR OTRO MENSAJE" vacía los campos y vuelve al estado editando.
- **Respuesta `error`:** terminal con clase `.terminal-error` (borde y glow en `--magenta`/rojo): líneas "[OK] Conectando con servidor…", "[ERROR] Transmisión fallida." y "> NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.". Botón "REINTENTAR" vuelve al formulario **con los valores intactos**.

Lógica de `sendContactMessage`, en orden:

1. Si `website` viene relleno → devuelve `{ status: "success", name }` sin enviar nada.
2. Lee y recorta los campos; si `validateContact` devuelve campos → `{ status: "invalid", fields }`.
3. Si falta `RESEND_API_KEY` o `CONTACT_TO_EMAIL` → `console.error("[contacto] Falta configuración de Resend")` y `{ status: "error" }`.
4. Crea el cliente `new Resend(apiKey)` dentro de la acción (no a nivel de módulo) y llama a `resend.emails.send(...)`.
5. Si la respuesta trae `error` o se lanza una excepción → `console.error` con el nombre del error (sin datos del usuario) y `{ status: "error" }`.
6. Si no → `{ status: "success", name }`.

---

## Implementation plan

1. Instalar `resend` (`npm install resend`) y rellenar `.env.template` (ya versionado, `.gitignore` ya tiene `!.env.template`). Verificación: `npx tsc --noEmit` sin errores; `git status` muestra `.env.template` como modificado.
2. Portar a `app/globals.css` el bloque `ABOUT PAGE` de la plantilla sin duplicar clases ni keyframes existentes (`.field`, `.kicker`, `blink`, `.btn.press` si ya existe), y añadir `.terminal-error`. Verificación: `npm run dev` arranca y `/`, `/biblioteca` y `/auth` se ven igual que antes.
3. Crear `lib/contact.ts` con tipos, `CONTACT_LIMITS` y `validateContact`. Verificación: `npx tsc --noEmit`.
4. Crear `components/about/highlight-icon.tsx` y `app/acerca/page.tsx` con hero, highlights, divisor, intro de contacto y `RevealObserver`, usando un formulario solo visual temporal. Exportar `metadata` con título "Acerca de · Arcade Vault". Verificación: `/acerca` se ve como la plantilla.
5. Actualizar `components/nav.tsx`: "Acerca de" pasa de `<span aria-disabled>` a `Link href="/acerca"`, activo en `/acerca`, en escritorio y panel móvil. Verificación: clic en "Acerca de" navega a `/acerca` y queda marcado como activo.
6. Leer en `node_modules/next/dist/docs/` la guía de Server Actions / formularios (como pide `AGENTS.md`) y crear `app/acerca/actions.ts` con `sendContactMessage` siguiendo la lógica descrita. Verificación: `npx tsc --noEmit`.
7. Crear `components/about/contact-form.tsx` (`"use client"`, `useActionState(sendContactMessage, { status: "idle" })`, honeypot, shake, estados enviando / éxito / error) y sustituir con él el formulario temporal de `app/acerca/page.tsx`. Verificación: sin `.env.local`, enviar el formulario válido muestra la terminal de error; con claves válidas llega el correo.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run build` termina sin errores, también sin `.env.local`.
- [ ] `/acerca` carga sin errores en la consola del navegador (ni de hidratación).
- [ ] `/acerca` muestra hero con 3 highlights, divisor de 24 píxeles y sección de contacto con 3 tips y formulario.
- [ ] El divisor y la sección de contacto aparecen (opacidad 1) al hacer scroll hasta ellos; con `prefers-reduced-motion: reduce` son visibles sin scroll.
- [ ] El Nav muestra "Acerca de" como enlace en escritorio y panel móvil; clic navega a `/acerca` y queda activo solo en esa ruta.
- [ ] Ningún elemento del Nav tiene ya `aria-disabled="true"`.
- [ ] Enviar con algún campo vacío o un correo sin `@` aplica el shake y no genera ninguna petición POST en la pestaña Network.
- [ ] Durante el envío el botón está deshabilitado y muestra "TRANSMITIENDO…".
- [ ] Sin `RESEND_API_KEY`, un envío válido muestra la terminal de error y la terminal del servidor registra "[contacto] Falta configuración de Resend".
- [ ] "REINTENTAR" en la terminal de error vuelve al formulario con nombre, correo y mensaje intactos.
- [ ] Con `RESEND_API_KEY` y `CONTACT_TO_EMAIL` válidos, un envío válido muestra la terminal verde con "GRACIAS, {NOMBRE}" y el correo llega a `CONTACT_TO_EMAIL` con asunto `[Arcade Vault] Nuevo mensaje de {nombre}`.
- [ ] Responder al correo recibido dirige la respuesta al correo que escribió el usuario (`replyTo`).
- [ ] Un mensaje con `<b>hola</b>` llega mostrando el texto literal, no en negrita.
- [ ] "ENVIAR OTRO MENSAJE" vuelve al formulario con los campos vacíos.
- [ ] Rellenar el campo `website` (vía DevTools) y enviar muestra éxito y no llega ningún correo.
- [ ] La API key no aparece en ningún archivo de `.next/static` (`grep -r "re_" .next/static` sin coincidencias de la clave).
- [ ] `.env.template` está versionado; `.env.local` no.
- [ ] Comparada lado a lado con `references/templates/home-about/arcade-vault-standalone.html`, `/acerca` tiene la misma estructura, textos y colores.

---

## Decisions

- **Sí:** ruta `/acerca`. Coherente con `/biblioteca`, `/salon` y `/juegos`.
- **No:** `/about`. Mezcla idiomas en las URLs.
- **Sí:** Server Action con `useActionState`. La API key nunca llega al cliente y es el patrón nativo de App Router.
- **No:** Route Handler `app/api/contacto/route.ts`. Más código y un endpoint público sin necesidad.
- **Sí:** remitente sandbox `onboarding@resend.dev` por defecto, configurable con `CONTACT_FROM_EMAIL`. Funciona sin dominio verificado.
- **No:** dominio propio en esta spec. Se cambia con una variable cuando exista.
- **Sí:** un único correo al equipo con `replyTo` del usuario. Responder es un clic.
- **No:** correo de confirmación al usuario. El sandbox solo entrega al correo de la cuenta Resend.
- **Sí:** validación manual compartida en `lib/contact.ts`, aplicada en cliente y servidor. Cero dependencias nuevas aparte de `resend`.
- **No:** Zod. Sobra para tres campos.
- **Sí:** terminal en modo error con "REINTENTAR" que conserva lo escrito. Mantiene la estética VAULT-OS y no hace perder el mensaje.
- **No:** mensaje inline bajo el botón. Rompe la metáfora de terminal de la plantilla.
- **Sí:** honeypot `website` que responde éxito falso. Frena bots simples sin dependencias.
- **No:** rate limit en memoria o CAPTCHA. Poco fiable en serverless o añade dependencias; va en otra spec si llega spam real.
- **Sí:** correo en texto + HTML simple con escape manual. Suficiente para un buzón interno.
- **No:** React Email. Más dependencias para un correo interno.
- **Sí:** el cliente `Resend` se crea dentro de la acción. `npm run build` no falla si la key no está definida.
- **Sí:** los logs del servidor no incluyen nombre, correo ni mensaje del usuario.
- **Sí:** reutilizar `RevealObserver` de la SPEC 02. No se duplica lógica.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Con el sandbox, Resend rechaza destinatarios distintos al correo de la cuenta | `CONTACT_TO_EMAIL` debe ser el correo de la cuenta Resend mientras no haya dominio verificado; documentado en `.env.template`. |
| La API key se filtra al bundle del cliente | Solo se lee en `app/acerca/actions.ts` (`"use server"`), sin prefijo `NEXT_PUBLIC_`; criterio de aceptación con `grep` en `.next/static`. |
| `.env*` en `.gitignore` impide versionar la plantilla | La excepción `!.env.template` ya existe en `.gitignore`. |
| `cacheComponents` y Server Actions en esta versión de Next tienen convenciones distintas | Paso 6 lee primero `node_modules/next/dist/docs/` como exige `AGENTS.md`. |
| Inyección de HTML en el correo a través del mensaje | Escape de `& < > " '` antes de construir el `html`; criterio de aceptación con `<b>hola</b>`. |
| Un bot sofisticado ignora el honeypot y envía en masa | Aceptado en esta spec; rate limit / CAPTCHA quedan fuera de alcance. |
| Clases del bloque ABOUT colisionan con existentes (`.kicker`, `.field`, `.btn.press`) | Al portar, comparar con `app/globals.css` y revisar visualmente `/auth` y la landing tras el paso 2. |

---

## What is **not** in this spec

- Correo de confirmación al usuario.
- Dominio verificado propio en Resend.
- React Email o plantillas HTML elaboradas.
- Rate limiting, CAPTCHA o Turnstile.
- Persistencia de los mensajes.
- Autorrelleno con la sesión simulada.
- Enlaces a `/acerca` desde la landing o el footer.
- Estilos GAMEPAD y Theme variants.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
