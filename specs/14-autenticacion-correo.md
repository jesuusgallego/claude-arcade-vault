# SPEC 14 — Registro y autenticación con correo

> **Status:** implementado
> **Depends on:** SPEC 04, SPEC 06
> **Date:** 2026-12-12
> **Objective:** Sustituir el login simulado de `/auth` por registro y sesión reales con Supabase Auth, y vincular cada puntuación guardada a la cuenta que la consiguió.

---

## Por qué existe esta spec

Hoy `/auth` solo guarda un nombre en `localStorage` (`av_user`): ignora el correo y la contraseña, y cualquiera puede guardar puntuaciones con cualquier nombre. La SPEC 04 dejó los clientes de Supabase listos para Auth (sin proxy de sesión) y `scores.user_id` está reservado, hoy obligado a `null`. Esta spec da identidad real a los jugadores para que el ranking sea competitivo.

---

## Scope

**In:**

- Registro con usuario, correo y contraseña, con **confirmación de correo obligatoria**.
- Inicio de sesión con **usuario o correo** más contraseña, y cierre de sesión.
- Reenvío del correo de confirmación cuando la cuenta está sin confirmar.
- Tabla `public.profiles` con el nombre de usuario único.
- `proxy.ts` para refrescar la sesión por cookies.
- Guardar puntuaciones **solo con sesión**: con `user_id` y con el usuario como `player_name`, ambos puestos por el servidor.
- RLS de `scores` que impide insertar sin sesión o con el nombre de otro.
- Invitado: puede jugar todos los juegos; el modal FIN DEL JUEGO le pide iniciar sesión en lugar de guardar.
- Envío de los correos con Resend como SMTP de Supabase (dominio ya verificable por el usuario).
- Retirada de `av_user`, `av_player_name` y de los botones GOOGLE / GITHUB (vuelven en la SPEC 15).
- Entorno: solo `http://localhost:3000`.

**Out of scope (para specs futuras):**

- Google y GitHub (**SPEC 15**), incluido elegir usuario tras un primer acceso social.
- Recuperación y cambio de contraseña.
- Cambiar usuario o correo, borrar la cuenta, avatar y página de perfil.
- Guardar la puntuación que un invitado consiguió antes de entrar.
- Borrar o reclamar las puntuaciones anónimas existentes.
- URL de producción.
- Rutas protegidas por sesión (no hay ninguna), roles y administración.
- Captcha, rate limiting propio y anti-trampas.
- Tests automatizados.

---

## Data model

### Esquema SQL (resumen de la migración)

```sql
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (
    char_length(username) between 1 and 10
    and username = upper(username)
    and username = btrim(username)
    and position('@' in username) = 0      -- '@' distingue correo de usuario
    and username <> 'INVITADO'
  ),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
-- select: anon y authenticated. Sin políticas de insert, update ni delete.

-- Trigger `after insert on auth.users`, función `security definer` con
-- `set search_path = ''`: crea el perfil con raw_user_meta_data->>'username'.
-- Si no viene usuario (caso OAuth, SPEC 15), no crea perfil ni falla.
-- Un usuario repetido o inválido hace fallar el registro entero.

alter table public.scores
  add constraint scores_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

drop policy "anyone can insert scores" on public.scores;

create policy "users insert their own scores"
  on public.scores for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and player_name = (
      select username from public.profiles where id = (select auth.uid())
    )
  );
```

Las filas anónimas (`user_id is null`) se conservan y siguen en los rankings.

### Tipos de la app

```ts
// lib/auth/validation.ts — compartido por formulario y Server Actions
export const USERNAME_MAX = 10;
export const PASSWORD_MIN = 6; // igual que en Supabase
export function normalizeUsername(value: string): string; // trim + upper

// app/auth/actions.ts  ("use server")
export type AuthResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "invalid" // datos que no pasan la validación
        | "username_taken"
        | "bad_credentials"
        | "unconfirmed"
        | "rate_limited"
        | "unavailable";
    };

export async function signUpAction(input: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResult>;

export async function signInAction(input: {
  identifier: string; // con '@' es correo; sin '@', usuario
  password: string;
}): Promise<AuthResult>;

export async function resendConfirmationAction(input: {
  identifier: string;
}): Promise<AuthResult>;

// app/context/UserContext.tsx
interface UserContextValue {
  user: string | null; // username del perfil
  loading: boolean; // true hasta conocer la sesión
  signOut: () => Promise<void>;
}

// app/games/actions.ts — ya no recibe `name`
export type SaveScoreResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "unauthenticated" | "unavailable" };

export async function saveScoreAction(input: {
  gameId: string;
  score: number;
}): Promise<SaveScoreResult>;
```

### Variables de entorno

`SUPABASE_SECRET_KEY` (formato `sb_secret_…`), **solo de servidor**, sin `NEXT_PUBLIC_`. Se usa únicamente para traducir usuario a correo al entrar con usuario. El correo obtenido nunca se devuelve al navegador.

---

## Estructura de archivos

| Archivo                              | Tipo       | Contenido                                                  |
| ------------------------------------ | ---------- | ---------------------------------------------------------- |
| `supabase/migrations/<ts>_auth.sql`  | nuevo      | `profiles`, trigger, FK y RLS de `scores`                  |
| `lib/supabase/database.types.ts`     | modificado | regenerado con `profiles`                                  |
| `lib/supabase/admin.ts`              | nuevo      | cliente con secret key (`server-only`)                     |
| `lib/supabase/server.ts`             | modificado | actualizar el comentario sobre el proxy                    |
| `proxy.ts`                           | nuevo      | refresco de sesión; excluye estáticos                      |
| `lib/auth/validation.ts`             | nuevo      | reglas de usuario, correo y contraseña                     |
| `app/auth/actions.ts`                | nuevo      | registro, entrada y reenvío                                |
| `app/auth/confirm/route.ts`          | nuevo      | `verifyOtp` con `token_hash` y `type`; redirige            |
| `app/auth/page.tsx`                  | modificado | formularios reales, estados y vista de cuenta              |
| `app/context/UserContext.tsx`        | modificado | sesión de Supabase en lugar de `localStorage`              |
| `components/Nav.tsx`                 | modificado | estado de carga, usuario y cierre de sesión                |
| `app/games/actions.ts`               | modificado | exige sesión; nombre y `user_id` del servidor              |
| `components/games/GameShell.tsx`     | modificado | sin input de nombre; aviso para invitados                  |
| `app/games/[id]/play/GamePlayer.tsx` | modificado | mismo criterio en el modal simulado                        |
| `app/globals.css`                    | modificado | estilos de errores, "revisa tu correo" y aviso de invitado |
| `.env.template`                      | modificado | `SUPABASE_SECRET_KEY`                                      |
| `CLAUDE.md`                          | modificado | `/auth` deja de ser simulado; RLS de `scores`              |

---

## Implementation plan

1. Leer en `node_modules/next/dist/docs/` las guías de `proxy`, Route Handlers, Server Actions, `cacheComponents` y `useSearchParams`, y la guía SSR de Supabase Auth para Next.js (MCP `search_docs`). Sin cambios de código.
2. **Configuración manual (la hace el usuario en los dashboards):**
   - Resend: verificar el dominio y crear una API key.
   - Supabase → Auth → SMTP: `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña la API key, remitente del dominio verificado.
   - Auth → Email: activar **Confirm email**, contraseña mínima de 6.
   - Auth → URL Configuration: Site URL `http://localhost:3000`.
   - Plantilla **Confirm signup**: enlace `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
   - API Keys: copiar la secret key a `.env.local` como `SUPABASE_SECRET_KEY`; añadir la variable vacía a `.env.template`.
3. Crear `lib/auth/validation.ts` y `lib/supabase/admin.ts`, y `proxy.ts` con `getClaims()`. La app se comporta igual que antes. Verificación: `npx tsc --noEmit` y `npm run build`.
4. Crear la migración con la parte de `profiles` y el trigger, aplicarla con el MCP (`apply_migration`) y regenerar tipos. La policy de `scores` **no** se cambia todavía, así el guardado actual sigue funcionando. Verificación: `list_tables` y `get_advisors` (security).
5. Crear `app/auth/actions.ts` y `app/auth/confirm/route.ts`.
6. Cambiar en un solo paso `UserContext`, `app/auth/page.tsx` y `Nav` a la sesión real, usando `/frontend-design`. Tras entrar se navega con recarga completa para que el navegador lea las cookies. Verificación manual: registro, correo, confirmación, entrada y salida.
7. Cambiar `saveScoreAction`, `GameShell` y `GamePlayer`, y en el mismo paso aplicar una segunda migración con la FK y la nueva policy de `scores`. Verificación manual: guardar con sesión crea una fila con `user_id`; como invitado no hay forma de guardar.
8. Actualizar `CLAUDE.md` y el comentario de `lib/supabase/server.ts`. Pasar `npm run lint`, `npm run build` y revisar `/auth` y el modal en ancho móvil.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [ ] Registrarse con datos válidos muestra `REVISA TU CORREO` y no inicia sesión.
- [ ] El correo llega desde el dominio verificado a una dirección que no es la de la cuenta de Resend.
- [ ] Abrir el enlace de confirmación deja la sesión iniciada y el `Nav` muestra el usuario.
- [ ] Un enlace caducado o ya usado lleva a `/auth` con un mensaje de error.
- [ ] Entrar antes de confirmar muestra el aviso de cuenta sin confirmar y permite reenviar el correo.
- [ ] Se puede entrar con el correo y con el usuario (en mayúsculas o minúsculas).
- [ ] Contraseña errónea, usuario inexistente y correo inexistente muestran el mismo mensaje.
- [ ] Registrar un usuario ya usado muestra `USUARIO NO DISPONIBLE` y no crea cuenta.
- [ ] Registrar un correo ya confirmado muestra `Ese correo ya está en uso` (cambiado el 2026-12-14; antes mostraba `REVISA TU CORREO`).
- [ ] Un usuario de 11 caracteres, con `@` o igual a `INVITADO` se rechaza.
- [ ] La sesión sigue activa tras recargar y tras cerrar y abrir el navegador.
- [ ] CERRAR SESIÓN funciona desde el `Nav` y desde `/auth`, sin recargar a mano.
- [ ] Con sesión, el modal FIN DEL JUEGO muestra el usuario sin permitir editarlo.
- [ ] La fila guardada tiene `user_id` de la cuenta y `player_name` igual al usuario.
- [ ] Como invitado se puede jugar y el modal muestra el aviso con enlace a `/auth`, sin botón de guardar.
- [ ] Insertar en `scores` con la publishable key sin sesión falla por RLS.
- [ ] Insertar en `scores` con sesión pero con otro `player_name` u otro `user_id` falla por RLS.
- [ ] Las puntuaciones anónimas anteriores siguen apareciendo en los rankings.
- [ ] La respuesta de red al entrar con usuario no contiene el correo en el cuerpo de la acción.
- [ ] `grep -rn "av_user\|av_player_name" app components lib` no devuelve coincidencias.
- [ ] `get_advisors` (security) no reporta avisos nuevos sobre `profiles`, `scores` ni la función del trigger.

---

## Decisions

- **Sí:** dividir en dos specs. Esta cubre correo, sesión y puntuaciones; la 15 añade Google y GitHub.
- **Sí:** confirmación de correo obligatoria, con Resend como SMTP y dominio propio. El SMTP integrado de Supabase solo sirve para pruebas.
- **Sí:** entrar con usuario o correo.
- **Sí:** traducir usuario a correo en el servidor con la secret key. **No:** función SQL pública que devuelva el correo, porque permitiría extraer correos ajenos.
- **Sí:** la cuenta es opcional para jugar y obligatoria para guardar.
- **No:** conservar la puntuación del invitado hasta que entre. Añade estado pendiente y es fácil de falsear.
- **Sí:** nombre y `user_id` los pone el servidor y la RLS los exige. Sin esto, cualquiera podría suplantar a otro llamando a Supabase directamente.
- **Sí:** conservar las puntuaciones anónimas como histórico, aunque después alguien registre el mismo nombre.
- **Sí:** tabla `profiles` con `unique`. **No:** guardar el usuario solo en los metadatos de Auth, que no garantizan unicidad y el propio usuario puede modificar.
- **Sí:** prohibir `@` en el usuario (distingue usuario de correo) y reservar `INVITADO`.
- **Sí:** enlace con `token_hash` en `/auth/confirm`. Funciona aunque el correo se abra en otro dispositivo.
- **Sí:** sesión leída en el cliente desde `UserContext`. Leer cookies en el layout volvería dinámicas las páginas con `cacheComponents`.
- **Sí:** quitar los botones sociales hasta la SPEC 15, en lugar de dejarlos sin función.

---

## Risks

| Riesgo                                                                            | Mitigación                                                                                                   |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| La base de datos es la real: la nueva policy rompe el guardado del código antiguo | La policy se aplica en el paso 7, junto al código que la usa. Fusionar la rama sin demora.                   |
| Secret key filtrada al navegador (se salta la RLS)                                | `import "server-only"` en `admin.ts`, sin `NEXT_PUBLIC_`, y un único uso.                                    |
| SMTP o plantilla mal configurados: nadie puede confirmar                          | Probar el paso 6 con una dirección externa antes de dar la spec por hecha.                                   |
| Cuentas sin confirmar reservan nombres de usuario                                 | Aceptado por ahora; se pueden borrar desde el dashboard.                                                     |
| El registro permite averiguar qué usuarios existen                                | Aceptado: los usuarios son públicos. Desde el 2026-12-14 también se avisa de un correo ya registrado.        |
| El error del trigger llega genérico desde Supabase                                | Comprobar la disponibilidad antes de registrar; si aun así falla por carrera, volver a consultar el usuario. |
| Puntuaciones falsas enviadas por un usuario con sesión                            | Aceptado: no hay anti-trampas. Cada fila queda atribuida a una cuenta.                                       |
