# SPEC 04 — Integración base con Supabase

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-08
> **Objective:** Conectar la app Next.js con el proyecto Supabase existente mediante clientes tipados de servidor y navegador, sin crear tablas ni autenticación.

---

## Por qué existe esta spec

Hoy la sesión (`av_user`) y las puntuaciones (`av_scores`) viven en `localStorage` (`lib/session.ts`) y el Salón usa datos generados (`lib/scores.ts`). Las specs futuras de Auth y de puntuaciones necesitan una base común: dependencias, variables de entorno, clientes de Supabase, carpeta de migraciones y tipos generados. Esta spec deja esa base lista y verificada **sin cambiar ningún comportamiento visible** de la app.

El proyecto Supabase ya existe y el MCP de Supabase ya está configurado en `.mcp.json`.

---

## Scope

**In:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr` (producción) y `supabase` (CLI, desarrollo).
- Variables públicas `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` documentadas en `.env.template`.
- Cliente de navegador en `lib/supabase/client.ts` (`createBrowserClient` de `@supabase/ssr`).
- Cliente de servidor en `lib/supabase/server.ts` (`createServerClient` de `@supabase/ssr` con `cookies()` de `next/headers`).
- Lectura de variables centralizada en `lib/supabase/env.ts`, con error claro si faltan.
- Tipos de la base de datos en `lib/supabase/database.types.ts`, generados con el MCP (`generate_typescript_types`) y usados como genérico `Database` en ambos clientes.
- `npx supabase init` → `supabase/config.jsonc` versionado y `supabase/migrations/.gitkeep` vacía.
- Script de comprobación `scripts/check-supabase.ts` y script npm `supabase:check`.
- Scripts npm `supabase:types` documentado para regenerar tipos.

**Out of scope (para specs futuras):**

- Tablas, migraciones con contenido, RLS y políticas.
- Supabase Auth y sustitución de la sesión simulada `av_user`.
- Proxy (`proxy.ts`, antes `middleware`) que refresca la sesión: llega con la spec de Auth.
- Guardar puntuaciones o leer el Salón desde la base de datos.
- Cliente admin con la secret key (service role).
- Stack local con Docker (`supabase start`).
- Usar los clientes desde cualquier página o componente existente.
- Edge Functions, Storage y Realtime.
- Tests automatizados.

---

## Data model

No se crean tablas ni claves de `localStorage`. Aparecen tipos y variables de entorno.

```ts
// lib/supabase/database.types.ts — GENERADO, no se edita a mano.
// Con el esquema public vacío, Tables/Views/Functions son { [_ in never]: never }.
export type Database = {
  public: {
    Tables: {};
    Views: {};
    Functions: {};
    Enums: {};
    CompositeTypes: {};
  }; /* … */
};
```

```ts
// lib/supabase/env.ts
export function getSupabaseEnv(): { url: string; publishableKey: string };
// Lanza Error("[supabase] Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
// en el momento de llamarse, nunca al importar el módulo.

// lib/supabase/client.ts  ("use client" no necesario; solo se importa desde Client Components)
export function createClient(): SupabaseClient<Database>;

// lib/supabase/server.ts  (import "server-only")
export async function createClient(): Promise<SupabaseClient<Database>>;
```

Variables de entorno:

| Variable                               | Obligatoria | Expuesta al cliente | Uso                                           |
| -------------------------------------- | ----------- | ------------------- | --------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | sí          | sí                  | `https://<project-ref>.supabase.co`           |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | sí          | sí                  | clave `sb_publishable_…`                      |
| `SUPABASE_DB_PASSWORD`                 | no          | no                  | ya existe; solo para la CLI, la app no la lee |

Los valores de URL y publishable key se obtienen con el MCP (`get_project_url`, `get_publishable_keys`) y se escriben en `.env.local`, nunca en `.env.template`.

Scripts npm:

```json
"supabase:check": "node --env-file-if-exists=.env --env-file-if-exists=.env.local scripts/check-supabase.ts",
"supabase:types": "supabase gen types typescript --project-id <project-ref> --schema public > lib/supabase/database.types.ts"
```

`scripts/check-supabase.ts` (Node 26 ejecuta TypeScript de forma nativa):

1. Lee `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; si falta alguna imprime `✗ Faltan variables de Supabase` y sale con código 1.
2. Hace `GET {url}/auth/v1/health` con la cabecera `apikey: {publishableKey}`.
3. Respuesta 2xx → imprime `✓ Supabase conectado ({url})` y sale con 0.
4. Cualquier otro estado o excepción → imprime `✗ Supabase no responde: {status o error.name}` y sale con 1. Nunca imprime la clave.

---

## Estructura de archivos

| Archivo                          | Tipo       | Contenido                                                                                                                                   |
| -------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                   | modificado | dependencias `@supabase/supabase-js`, `@supabase/ssr`, `server-only`; devDependency `supabase`; scripts `supabase:check` y `supabase:types` |
| `.env.template`                  | modificado | bloque Supabase con las dos variables `NEXT_PUBLIC_` comentadas; `SUPABASE_DB_PASSWORD` con comentario de uso                               |
| `supabase/config.jsonc`          | nuevo      | generado por `npx supabase init`                                                                                                            |
| `supabase/migrations/.gitkeep`   | nuevo      | carpeta de migraciones vacía                                                                                                                |
| `supabase/.gitignore`            | nuevo      | generado por `supabase init`, se conserva                                                                                                   |
| `lib/supabase/env.ts`            | nuevo      | `getSupabaseEnv()`                                                                                                                          |
| `lib/supabase/database.types.ts` | nuevo      | tipos generados                                                                                                                             |
| `lib/supabase/client.ts`         | nuevo      | cliente de navegador tipado                                                                                                                 |
| `lib/supabase/server.ts`         | nuevo      | cliente de servidor tipado con cookies                                                                                                      |
| `scripts/check-supabase.ts`      | nuevo      | comprobación de conexión                                                                                                                    |

Ninguna página, componente ni archivo de `app/` cambia.

---

## Implementation plan

1. Leer en `node_modules/next/dist/docs/` la guía de `cookies()` y de variables de entorno (como pide `AGENTS.md`) para confirmar la firma asíncrona de `cookies()` y el inlining de `NEXT_PUBLIC_` con `cacheComponents`. Sin cambios de código.
2. Instalar dependencias: `npm install @supabase/supabase-js @supabase/ssr server-only` y `npm install -D supabase`. Verificación: `npx tsc --noEmit` sin errores y `npm run dev` arranca igual que antes.
3. Actualizar `.env.template` con el bloque Supabase. Obtener URL y publishable key con el MCP y escribirlas en `.env.local`. Verificación: `git status` muestra `.env.template` modificado y no muestra `.env.local`.
4. Ejecutar `npx supabase init` (sin VS Code settings ni Deno) y crear `supabase/migrations/.gitkeep`. Verificación: existe `supabase/config.jsonc`; `git status` no muestra secretos nuevos.
5. Generar `lib/supabase/database.types.ts` con el MCP `generate_typescript_types` y añadir el script `supabase:types`. Verificación: `npx tsc --noEmit`.
6. Crear `lib/supabase/env.ts`, `lib/supabase/client.ts` y `lib/supabase/server.ts`. En `server.ts`, `setAll` envuelve la escritura de cookies en `try/catch` (en Server Components no se pueden escribir). Verificación: `npx tsc --noEmit`.
7. Crear `scripts/check-supabase.ts` y el script `supabase:check`. Verificación: `npm run supabase:check` imprime `✓ Supabase conectado`.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run build` termina sin errores con `.env.local` presente.
- [ ] `npm run build` termina sin errores sin variables de Supabase (ningún módulo lee las variables al importarse).
- [ ] `npm run supabase:check` con las variables correctas imprime `✓ Supabase conectado (…)` y sale con código 0.
- [ ] `npm run supabase:check` con una publishable key alterada imprime `✗ Supabase no responde: 401` y sale con código 1.
- [ ] `npm run supabase:check` sin variables imprime `✗ Faltan variables de Supabase` y sale con código 1.
- [ ] La salida de `npm run supabase:check` nunca contiene la publishable key.
- [ ] `lib/supabase/client.ts` y `lib/supabase/server.ts` devuelven `SupabaseClient<Database>`.
- [ ] Importar `lib/supabase/server.ts` desde un Client Component hace fallar el build (`server-only`).
- [ ] Existen `supabase/config.jsonc` y `supabase/migrations/` (vacía salvo `.gitkeep`).
- [ ] `.env.template` lista `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sin valores.
- [ ] `.env.local` no aparece en `git status`.
- [ ] `/`, `/biblioteca`, `/salon`, `/auth` y `/acerca` se ven y funcionan igual que antes.
- [ ] `grep -r "@supabase" app components` no devuelve coincidencias.

---

## Decisions

- **Sí:** solo integración, sin tablas ni auth. Deja una base pequeña y verificable; auth y datos van en sus propias specs.
- **No:** sustituir `av_user` / `av_scores` ahora. Cambia comportamiento visible y exige decisiones de esquema y RLS.
- **Sí:** `@supabase/ssr` para los clientes. Es el paquete oficial para App Router y comparte cookies entre servidor y navegador cuando llegue Auth.
- **No:** solo `@supabase/supabase-js` con `createClient`. No gestiona cookies y habría que reescribirlo al añadir Auth.
- **Sí:** publishable key (`sb_publishable_…`). Formato actual de Supabase y revocable sin rotar el JWT secret.
- **No:** anon key legacy (JWT).
- **No:** proxy de refresco de sesión. Sin usuarios no tiene efecto; se añade con la spec de Auth.
- **No:** cliente admin con secret key. Ninguna funcionalidad lo necesita todavía y reduce superficie de fuga.
- **Sí:** migraciones como archivos SQL en `supabase/migrations/` (formato CLI). Esquema reproducible y revisable en PRs.
- **No:** cambios de esquema solo vía dashboard o MCP sin archivo.
- **Sí:** `supabase` CLI como devDependency y `supabase init`. Permite `gen types` y migraciones sin instalación global.
- **No:** stack local con Docker. Se trabaja contra el proyecto remoto.
- **Sí:** `supabase/config.jsonc` (formato que genera la CLI 3.x) en lugar de `config.toml` (CLI 2.x).
- **Sí:** tipos generados en `lib/supabase/database.types.ts` desde ya. Los clientes nacen tipados y las specs siguientes solo regeneran.
- **Sí:** script `npm run supabase:check` contra `/auth/v1/health`. Verifica URL y clave sin tablas y sin exponer una ruta pública.
- **No:** ruta `/api/health`. Endpoint público innecesario.
- **No:** página de prueba en la UI. Esta spec no cambia nada visible.
- **Sí:** variables leídas en `getSupabaseEnv()` al llamar, no al importar. El build no falla si faltan, igual que Resend en la SPEC 03.

---

## Risks

| Riesgo                                                                                      | Mitigación                                                                                                                                        |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cookies()` y convenciones de esta versión de Next difieren de la documentación de Supabase | Paso 1 lee `node_modules/next/dist/docs/` antes de escribir `server.ts`.                                                                          |
| `cacheComponents` intenta prerenderizar algo que use el cliente de servidor (lee cookies)   | En esta spec nadie usa el cliente; la spec que lo use decidirá `Suspense` / contenido dinámico.                                                   |
| La secret key o la contraseña de la base de datos acaban en el repo                         | Solo se usan variables `NEXT_PUBLIC_` públicas por diseño; `.env*` está en `.gitignore`; `SUPABASE_DB_PASSWORD` no se lee desde la app.           |
| El archivo `password` se versionó en el commit `6485aa5` y sigue en el historial de git     | Fuera del alcance del código: rotar la contraseña de la base de datos en el dashboard de Supabase. Borrar el archivo no la elimina del historial. |
| `supabase init` genera archivos de VS Code o Deno no deseados                               | Responder "no" a esas preguntas; revisar `git status` en el paso 4.                                                                               |
| Los tipos generados se desactualizan al crear tablas                                        | Script `npm run supabase:types`; cada spec que cambie el esquema lo regenera.                                                                     |

---

## What is **not** in this spec

- Tablas, migraciones con contenido y RLS.
- Supabase Auth y el proxy de sesión.
- Puntuaciones y Salón con datos reales.
- Cliente admin con secret key.
- Stack local con Docker.
- Edge Functions, Storage y Realtime.
- Cambios en páginas o componentes.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
