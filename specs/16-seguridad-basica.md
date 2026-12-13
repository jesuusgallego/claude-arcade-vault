# SPEC 16 — Medidas de seguridad básicas

> **Status:** implementado
> **Depends on:** SPEC 14, SPEC 15
> **Date:** 2026-12-12
> **Objective:** Aplicar el checklist de `references/security/security-checklist.md`: contraseñas más fuertes, límite de registros por IP, headers de seguridad y avisos de Supabase resueltos.

---

## Por qué existe esta spec

El registro real (SPEC 14 y 15) admite contraseñas de 6 caracteres, incluidas las ya filtradas, y la web no envía headers de seguridad. Además, como `signUpAction` llama a Supabase desde el servidor, Supabase ve la IP del servidor y no la del jugador: su límite por IP lo comparten todos. `get_advisors` (security) reporta hoy tres warnings.

---

## Scope

**In:**

- Comprobar que RLS está habilitado en `games`, `scores` y `profiles` (ya lo está en las migraciones).
- Contraseña mínima de 8 caracteres en la app, en `supabase/config.jsonc` y en el panel.
- Rechazo de contraseñas filtradas al registrarse, comprobadas en la app contra HaveIBeenPwned.
- Límite por IP, reenviando la IP del jugador a Supabase en el registro, la entrada y el reenvío del correo: 10 registros y 10 reenvíos cada 5 minutos (cupos separados), y para la entrada el límite de tokens de Supabase (150 cada 5 minutos). Los tres admiten una ráfaga inicial de 30.
- Cinco headers de seguridad en todas las rutas.
- Revocar `EXECUTE` de `public.rls_auto_enable()`.

**Out of scope (para specs futuras):**

- Content-Security-Policy.
- CAPTCHA (Turnstile, hCaptcha) y limitador de peticiones propio.
- Límite de envíos en `/api/contact` y en `saveScoreAction`, y anti-trampas.
- Activar la leaked password protection de Supabase (requiere plan Pro).
- Cambio y recuperación de contraseña, y obligar a las cuentas antiguas a cambiarla.
- Reglas de complejidad (mayúsculas, números, símbolos).
- MFA, URL de producción y tests automatizados.

---

## Data model

No hay tablas ni columnas nuevas.

### Migración

`rls_auto_enable()` se creó fuera de las migraciones (es la función del event trigger `ensure_rls`), así que la migración no puede dar por hecho que existe:

```sql
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable()
      from public, anon, authenticated;
  end if;
end;
$$;
```

El event trigger sigue funcionando: no necesita ese permiso para dispararse.

### Tipos de la app

```ts
// lib/auth/validation.ts
export const PASSWORD_MIN = 8; // igual que en Supabase

// lib/auth/leaked-password.ts  (server-only)
/** `true` si la contraseña aparece en HaveIBeenPwned. Si no responde, `false`. */
export async function isLeakedPassword(password: string): Promise<boolean>;

// lib/supabase/auth-server.ts  (server-only)
/** Cliente solo para Supabase Auth, con la IP del jugador en `Sb-Forwarded-For`. */
export async function createAuthClient(): Promise<SupabaseClient<Database>>;

// app/auth/actions.ts
export type AuthResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "invalid"
        | "username_taken"
        | "leaked_password" // nuevo
        | "bad_credentials"
        | "unconfirmed"
        | "rate_limited"
        | "unavailable";
    };
```

Reglas de `isLeakedPassword`:

1. SHA-1 de la contraseña; a `https://api.pwnedpasswords.com/range/<prefijo>` solo se envían los 5 primeros caracteres del hash, con el header `Add-Padding: true`.
2. Está filtrada si el resto del hash aparece en la respuesta con un contador mayor que 0.
3. Con error o sin respuesta en 3 segundos devuelve `false` y lo registra en el log, sin contraseña ni hash.

Reglas de `createAuthClient`:

1. Usa la secret key y las mismas cookies que `createClient()` de `server.ts`.
2. La IP es el primer valor de `x-forwarded-for`. Sin ese header no se envía `Sb-Forwarded-For`.
3. Solo se usa para `signUp`, `signInWithPassword` y `resend`. **Nunca** para consultar tablas: con la secret key y sin sesión se salta la RLS.

### Mensaje nuevo en `/auth`

`leaked_password`: "Esa contraseña aparece en filtraciones conocidas. Elige otra."

### Headers

| Header                      | Valor                                      |
| --------------------------- | ------------------------------------------ |
| `X-Content-Type-Options`    | `nosniff`                                  |
| `X-Frame-Options`           | `DENY`                                     |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`          |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`      |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()` |

---

## Estructura de archivos

| Archivo                                        | Tipo       | Contenido                                            |
| ---------------------------------------------- | ---------- | ---------------------------------------------------- |
| `next.config.ts`                               | modificado | `headers()` con los cinco headers                    |
| `lib/auth/validation.ts`                       | modificado | `PASSWORD_MIN = 8`                                   |
| `lib/auth/leaked-password.ts`                  | nuevo      | consulta a HaveIBeenPwned                            |
| `lib/supabase/auth-server.ts`                  | nuevo      | cliente de Auth con la IP reenviada                  |
| `app/auth/actions.ts`                          | modificado | `leaked_password` y `createAuthClient`               |
| `app/auth/page.tsx`                            | modificado | mensaje de `leaked_password`                         |
| `supabase/config.jsonc`                        | modificado | `minimum_password_length: 8`, `sign_in_sign_ups: 10` |
| `supabase/migrations/<ts>_revoke_rls_auto.sql` | nuevo      | revocar `EXECUTE`                                    |
| `CLAUDE.md`                                    | modificado | cliente nuevo y uso de la secret key                 |
| `references/security/security-checklist.md`    | modificado | marcar los puntos y anotar el warning que queda      |

---

## Implementation plan

1. Leer en `node_modules/next/dist/docs/` las guías de `headers` en `next.config`, la función `headers()` y Server Actions con `cacheComponents`, y con el MCP `search_docs` las de Supabase sobre rate limits, IP forwarding y password security. Sin cambios de código.
2. Añadir los headers en `next.config.ts`. Verificación: `curl -I http://localhost:3000/` y la web y los juegos se comportan igual.
3. Comprobar con `execute_sql` que las tres tablas tienen `relrowsecurity = true`. Crear la migración, aplicarla con el MCP (`apply_migration`) y pasar `get_advisors` (security).
4. Subir `PASSWORD_MIN` a 8 y `minimum_password_length` en `supabase/config.jsonc`. Verificación: `npx tsc --noEmit`.
5. Crear `lib/auth/leaked-password.ts`, usarlo en `signUpAction` y añadir el mensaje en `/auth` (usando `/frontend-design` si cambia la interfaz). Verificación manual: registrarse con `password123` se rechaza.
6. Crear `lib/supabase/auth-server.ts` y usarlo en `signUpAction`, `signInAction` y `resendConfirmationAction`. Verificación manual: registro, confirmación y entrada siguen funcionando.
7. **Configuración manual (la hace el usuario en el panel de Supabase):**
   - Auth → Providers → Email: **Minimum password length** `8`.
   - Auth → Rate Limits: **sign-ups and sign-ins** `10`.
   - Auth → Rate Limits: activar **IP Address Forwarding**.
   - `sign_in_sign_ups: 10` en `supabase/config.jsonc` (lo cambia Claude).
8. Verificación manual del límite: repetir intentos hasta ver `Demasiados intentos` y comprobar en los logs de Auth (`query_logs`) que la IP registrada es la del jugador.
9. Actualizar `CLAUDE.md` y el checklist. Pasar `npm run lint` y `npm run build`.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [ ] `games`, `scores` y `profiles` tienen RLS habilitado.
- [ ] Registrarse con 7 caracteres se rechaza; con 8 no filtrados funciona.
- [ ] `signUp` directo a Supabase con la publishable key y 7 caracteres falla.
- [ ] Registrarse con `password123` muestra el mensaje de contraseña filtrada y no crea cuenta.
- [ ] Con `api.pwnedpasswords.com` inaccesible, el registro funciona y queda un aviso en el log del servidor.
- [ ] Una cuenta existente con contraseña de 6 o 7 caracteres sigue pudiendo entrar.
- [ ] Una petición con `x-forwarded-for: 203.0.113.7` aparece con esa IP en los logs de Auth.
- [ ] Superado el límite de registros desde una IP, `/auth` muestra `Demasiados intentos`; desde otra IP se puede seguir entrando.
- [ ] Registro, confirmación por correo, entrada con usuario y con correo, reenvío, Google y GitHub siguen funcionando.
- [ ] Las respuestas de `/`, `/games` y `/games/snake/play` incluyen los cinco headers con los valores de la tabla.
- [ ] `get_advisors` (security) solo reporta `auth_leaked_password_protection`.
- [ ] Una tabla creada dentro de una transacción con `rollback` sigue teniendo RLS activado por `ensure_rls`.
- [ ] La secret key no aparece en el bundle del navegador (`.next/static`).

---

## Decisions

- **Sí:** comprobar contraseñas filtradas en la app. La protección de Supabase requiere plan Pro; su warning queda como riesgo aceptado.
- **Sí:** si HaveIBeenPwned no responde, se deja registrar. **No:** bloquear los registros por una caída externa.
- **Sí:** reenviar la IP con `Sb-Forwarded-For` y usar el límite nativo. **No:** limitador propio en Postgres ni CAPTCHA.
- **Sí:** 10 registros y 10 reenvíos por IP cada 5 minutos, con el ajuste **sign-ups and sign-ins** (ráfaga inicial de 30). **No:** dejar el valor por defecto de 30.
- **Sí:** la entrada con contraseña queda con el límite de tokens (150 cada 5 minutos, ráfaga de 30). Al implementarlo se midió que ese ajuste de 10 no la afecta (`/token` recuperó el cupo a 100 cada 5 minutos o más). **No:** bajar **token refreshes**, porque `proxy.ts` refresca las sesiones desde la IP del servidor y todos los jugadores compartirían ese cupo. **No:** limitador propio; si hace falta, irá en otra spec.
- **Sí:** un cliente aparte para Auth con la secret key, que Supabase exige para reenviar la IP. **No:** cambiar `createClient()`, que consulta tablas y debe respetar la RLS.
- **Sí:** el mínimo de 8 solo aplica a contraseñas nuevas.
- **Sí:** revocar `EXECUTE`. **No:** borrar `rls_auto_enable()`, que protege las tablas futuras.
- **Sí:** HSTS y `Permissions-Policy` además de los tres del ejemplo. **No:** CSP, que merece su propia spec.

---

## Risks

| Riesgo                                                                               | Mitigación                                                                                  |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Llamar a Supabase directamente con la publishable key salta la comprobación de HIBP  | Aceptado hasta tener plan Pro. El mínimo de 8 y el límite por IP sí se aplican.             |
| El cliente puede falsificar `x-forwarded-for` si no hay un proxy que lo sobrescriba  | Aceptado en `localhost`. Antes de publicar, confirmar que el hosting fija ese header.       |
| En local la IP es de loopback y Supabase podría ignorarla o rechazarla               | Comprobar en el paso 6; si falla, no enviar el header para IPs de loopback.                 |
| El límite del panel no se aplica como describe `config.jsonc`                        | El paso 8 lo comprueba; si no limita los registros con correo, parar y revisar la decisión. |
| Uso de la secret key en un cliente con sesión                                        | `server-only`, un único módulo y solo llamadas de Auth.                                     |
| La base de datos y el panel son los reales: el mínimo de 8 afecta al código anterior | Hacer el paso 7 junto al código y fusionar la rama sin demora.                              |
| Jugadores tras la misma IP (aula, oficina) comparten los 10 intentos                 | Aceptado; el valor se puede subir en el panel sin tocar código.                             |
| Una IP puede probar contraseñas a unos 150 intentos cada 5 minutos                   | Aceptado; el mínimo de 8 y el rechazo de contraseñas filtradas reducen el riesgo.           |
