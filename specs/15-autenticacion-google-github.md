# SPEC 15 — Registro e inicio de sesión con Google y GitHub

> **Status:** implementado
> **Depends on:** SPEC 14
> **Date:** 2026-12-12
> **Objective:** Permitir crear la cuenta e iniciar sesión con Google o GitHub, pidiendo un nombre de usuario en el primer acceso.

---

## Por qué existe esta spec

La SPEC 14 dejó registro y sesión con correo y contraseña, y retiró los botones GOOGLE / GITHUB hasta esta spec. El trigger `handle_new_user` no crea perfil cuando el alta no trae `username`, así que una cuenta social necesita elegirlo antes de poder guardar puntuaciones.

---

## Scope

**In:**

- Botones GOOGLE y GITHUB en las dos pestañas de `/auth`. Entrar y crear cuenta son el mismo flujo.
- Ruta `/auth/callback` que canjea el código OAuth por una sesión.
- Pantalla `ELIGE TU USUARIO` en `/auth` para sesiones sin perfil, con una sugerencia editable sacada del proveedor y la opción de cerrar sesión.
- **Elección obligatoria:** con sesión y sin perfil, cualquier otra página redirige a `/auth`.
- Policy de inserción en `profiles` para que cada usuario cree solo su propio perfil.
- Mensaje de error cuando el acceso con el proveedor falla o se cancela.
- Configuración manual de las apps OAuth y de Supabase.
- Entorno: solo `http://localhost:3000`.

**Out of scope (para specs futuras):**

- URL de producción y publicación de la pantalla de consentimiento de Google.
- Otros proveedores.
- Página de cuenta para vincular o desvincular proveedores.
- Añadir contraseña a una cuenta creada con Google o GitHub, y recuperación de contraseña.
- Cambiar el usuario después de elegirlo, borrar la cuenta y avatar (no se guarda la foto del proveedor).
- Tests automatizados.

---

## Data model

No hay tablas ni columnas nuevas. Solo un permiso de inserción en `profiles`:

```sql
create policy "users insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

grant insert (id, username) on public.profiles to authenticated;
```

La clave primaria impide un segundo perfil, y las restricciones de la SPEC 14 (`unique`, longitud, mayúsculas, sin `@`, no `INVITADO`) siguen validando el nombre. Sin políticas de update ni delete.

### Tipos de la app

```ts
// lib/auth/validation.ts
/** Usuario propuesto a partir de `user_metadata`, o "" si no sale uno válido. */
export function suggestUsername(metadata: Record<string, unknown>): string;

// app/auth/actions.ts  ("use server")
export async function createProfileAction(input: {
  username: string;
}): Promise<AuthResult>; // invalid | username_taken | unavailable

// app/context/UserContext.tsx
interface UserContextValue {
  user: string | null; // username del perfil
  loading: boolean; // true hasta conocer la sesión
  needsUsername: boolean; // hay sesión y la consulta confirmó que no hay perfil
  suggestedUsername: string;
  signOut: () => Promise<void>;
}
```

Reglas de `suggestUsername`:

1. GitHub: `user_name`. Google: primera palabra de `full_name` o `name`. Nunca se usa el correo.
2. Quitar tildes, espacios y `@`, pasar a mayúsculas y recortar a `USERNAME_MAX`.
3. Si el resultado no pasa `isValidUsername`, devolver `""`.

La disponibilidad no se comprueba al sugerir: si está ocupado, aparece `USUARIO NO DISPONIBLE` al confirmar.

`createProfileAction` toma el `id` de la sesión, nunca del navegador. Si la inserción falla porque esa cuenta ya tiene perfil (otra pestaña), responde `ok`.

---

## Flujo

1. El botón llama en el navegador a `signInWithOAuth({ provider, options: { redirectTo: origin + "/auth/callback" } })`.
2. El proveedor devuelve a Supabase, y Supabase a `/auth/callback?code=…`.
3. El Route Handler llama a `exchangeCodeForSession(code)` y redirige: a `/` si la cuenta tiene perfil, a `/auth` si no, y a `/auth?error=oauth` si no hay código o el canje falla.
4. En `/auth`, una sesión sin perfil ve `ELIGE TU USUARIO`. Al confirmar, recarga completa a `/`.

---

## Estructura de archivos

| Archivo                                       | Tipo       | Contenido                                                     |
| --------------------------------------------- | ---------- | ------------------------------------------------------------- |
| `supabase/migrations/<ts>_profiles_oauth.sql` | nuevo      | policy y grant de inserción en `profiles`                     |
| `lib/auth/validation.ts`                      | modificado | `suggestUsername`                                             |
| `app/auth/actions.ts`                         | modificado | `createProfileAction`                                         |
| `app/auth/callback/route.ts`                  | nuevo      | canje del código y redirección                                |
| `app/auth/page.tsx`                           | modificado | botones sociales, `ELIGE TU USUARIO` y error `oauth`          |
| `app/context/UserContext.tsx`                 | modificado | `needsUsername` y `suggestedUsername`                         |
| `components/UsernameGate.tsx`                 | nuevo      | redirige a `/auth` cuando `needsUsername`                     |
| `app/layout.tsx`                              | modificado | monta `UsernameGate` dentro de `<Suspense>`                   |
| `components/Nav.tsx`                          | modificado | sin usuario elegido ofrece cerrar sesión, no `Iniciar Sesión` |
| `app/globals.css`                             | modificado | estilos de botones sociales y separador                       |
| `CLAUDE.md`                                   | modificado | acceso social y nueva policy de `profiles`                    |

---

## Implementation plan

1. Leer en `node_modules/next/dist/docs/` las guías de Route Handlers, `redirect`, `usePathname` y `cacheComponents`, y con el MCP `search_docs` las de Supabase para Google, GitHub, PKCE con SSR y vinculación de identidades. Sin cambios de código.
2. **Configuración manual (la hace el usuario en los dashboards):**
   - Google Cloud: pantalla de consentimiento externa en modo de prueba, con los correos de prueba añadidos. Crear un cliente OAuth web con origen `http://localhost:3000` y redirección `https://ozewfehtzzkkktrfoxkk.supabase.co/auth/v1/callback`.
   - GitHub → Developer settings → OAuth Apps: Homepage `http://localhost:3000` y callback `https://ozewfehtzzkkktrfoxkk.supabase.co/auth/v1/callback`.
   - Supabase → Auth → Providers: activar Google y GitHub con su Client ID y Client Secret. Los secretos no van al repositorio ni a `.env.local`.
   - Supabase → Auth → URL Configuration: añadir `http://localhost:3000/auth/callback` a Redirect URLs.
3. Crear la migración, aplicarla con el MCP (`apply_migration`) y pasar `get_advisors` (security). La app se comporta igual que antes.
4. Añadir `suggestUsername` y `createProfileAction`. Verificación: `npx tsc --noEmit`.
5. Ampliar `UserContext`. Si la consulta del perfil da error, `needsUsername` es `false`, para no pedir usuario a quien ya lo tiene.
6. Crear `/auth/callback` y, en `/auth`, la pantalla `ELIGE TU USUARIO` y el error `oauth`, usando `/frontend-design`.
7. Añadir los botones GOOGLE y GITHUB. Verificación manual: alta con cada proveedor, elección de usuario y guardado de una puntuación.
8. Crear `UsernameGate` y ajustar `Nav`. Verificación manual: con una sesión sin perfil, `/games` lleva a `/auth`.
9. Actualizar `CLAUDE.md`. Pasar `npm run lint` y `npm run build`, y revisar `/auth` en ancho móvil.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [ ] Las dos pestañas de `/auth` muestran los botones GOOGLE y GITHUB.
- [ ] El primer acceso con Google muestra `ELIGE TU USUARIO` con una sugerencia editable.
- [ ] El primer acceso con GitHub muestra `ELIGE TU USUARIO` con el login de GitHub recortado a 10 caracteres.
- [ ] Confirmar un usuario válido crea la fila en `profiles`, lleva a `/` y el `Nav` muestra el usuario.
- [ ] Un usuario ocupado muestra `USUARIO NO DISPONIBLE`; uno con `@`, de 11 caracteres o igual a `INVITADO` se rechaza.
- [ ] Sin usuario elegido, `/`, `/games`, `/hall-of-fame`, `/about` y una ruta `/games/<id>/play` redirigen a `/auth`.
- [ ] Sin usuario elegido, CERRAR SESIÓN funciona y la web queda navegable como invitado.
- [ ] Al volver a entrar sin haber elegido usuario, se pide de nuevo.
- [ ] El segundo acceso con la misma cuenta social va a `/` sin pedir usuario.
- [ ] Con sesión social, una puntuación se guarda con `user_id` y `player_name` correctos.
- [ ] Entrar con Google o GitHub con el correo de una cuenta ya confirmada conserva su usuario y sus puntuaciones, sin crear otra cuenta.
- [ ] Cancelar en la pantalla del proveedor vuelve a `/auth` con un mensaje de error.
- [ ] `/auth/callback` sin código o con un código inválido lleva a `/auth?error=oauth`.
- [ ] Insertar en `profiles` sin sesión o con otro `id` falla por RLS.
- [ ] El registro y la entrada con correo y contraseña siguen funcionando.
- [ ] `get_advisors` (security) no reporta avisos nuevos.

---

## Decisions

- **Sí:** el usuario elige su nombre, con una sugerencia editable. **No:** generarlo solo, porque no se puede cambiar después. **No:** campo vacío.
- **Sí:** elección obligatoria en toda la web. **No:** dejar navegar como invitado mientras tanto.
- **Sí:** la redirección obligatoria se hace en el cliente. Los datos ya los protege la RLS (sin perfil no se puede guardar), y evita consultar el perfil en `proxy.ts` en cada petición.
- **Sí:** vinculación automática por correo, que es el comportamiento de Supabase Auth.
- **Sí:** crear el perfil con la sesión del usuario y una policy de RLS. **No:** hacerlo con la secret key.
- **Sí:** solo `localhost:3000`, como la SPEC 14.

---

## Risks

| Riesgo                                                                                                                        | Mitigación                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Registrarse con correo usando uno que ya entró con Google o GitHub muestra `REVISA TU CORREO` y no llega nada                 | Aceptado: Supabase responde así para no revelar qué correos existen. Los botones sociales están en la misma pantalla. |
| Alguien registra sin confirmar un correo ajeno y el dueño entra después con Google: puede heredar el usuario que puso el otro | Supabase elimina las identidades sin confirmar al vincular. Comprobar en el paso 7 qué pasa con el perfil ya creado.  |
| Google en modo de prueba solo admite a los usuarios de prueba                                                                 | Aceptado hasta que haya URL de producción.                                                                            |
| La redirección en el cliente deja ver la página un instante                                                                   | Aceptado: no hay datos privados en esas páginas.                                                                      |
| La sugerencia de Google usa el nombre real y sale en los rankings                                                             | El campo es editable y avisa de que es el nombre público.                                                             |
