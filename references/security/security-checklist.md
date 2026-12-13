## Checklist de seguridad básico

- [x] RLS: Row Level Security habilitado en las tres tablas: `games`, `scores` y `profiles` (`supabase/migrations/`)
- [x] Minimum password length — mínimo 8 caracteres: `PASSWORD_MIN` (`lib/auth/validation.ts`), `minimum_password_length` (`supabase/config.jsonc`, solo local) y panel de Supabase
- [x] Leaked password protection — comprobada en la app contra HaveIBeenPwned (`lib/auth/leaked-password.ts`). La del panel requiere plan Pro, así que su warning queda como riesgo aceptado
- [x] Max signup rate — limitar signups por IP (anti-bot): `createAuthClient` (`lib/supabase/auth-server.ts`) reenvía la IP, y en el panel: **sign-ups and sign-ins** `10` e **IP Address Forwarding** activado. 10 registros y 10 reenvíos cada 5 minutos; la entrada usa el límite de tokens (150). Ráfaga inicial de 30
- [x] Headers de seguridad en `next.config.ts`

Ej:

```ts
// next.config.ts
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  // ...configuración actual
  headers: async () => [{ source: "/(.*)", headers: securityHeaders }],
};
```

## Por el lado de Supabase:

Estado tras la spec 16: los dos warnings de `rls_auto_enable()` están resueltos (migración `revoke_rls_auto`). Solo queda `auth_leaked_password_protection`. La tabla es el informe anterior a la spec.

| name                                               | title                                                 | level | facing   | categories   | description                                                                                                                                                                                                              | detail                                                                                                                                                                                                                               | remediation                                                                                                            | metadata                                                                                                 | cache_key                                                                  | observed_at              |
| -------------------------------------------------- | ----------------------------------------------------- | ----- | -------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------ |
| anon_security_definer_function_executable          | Public Can Execute SECURITY DEFINER Function          | WARN  | EXTERNAL | ["SECURITY"] | Detects `SECURITY DEFINER` functions that are callable without signing in. Revoke `EXECUTE`, switch the function to `SECURITY INVOKER`, or move it out of your exposed API schema if it is not meant to be public.       | Function `public.rls_auto_enable()` can be executed by the `anon` role as a `SECURITY DEFINER` function via `/rest/v1/rpc/rls_auto_enable`. Revoke `EXECUTE` or switch it to `SECURITY INVOKER` if that is not intentional.          | https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable          | {"schema":"public","name":"rls_auto_enable","language":"plpgsql","arguments":"","security_definer":true} | anon_security_definer_function_executable_public_rls_auto_enable_          | 2026-12-12T18:57:05.272Z |
| authenticated_security_definer_function_executable | Signed-In Users Can Execute SECURITY DEFINER Function | WARN  | EXTERNAL | ["SECURITY"] | Detects `SECURITY DEFINER` functions that are callable by signed-in users. Revoke `EXECUTE`, switch the function to `SECURITY INVOKER`, or move it out of your exposed API schema if signed-in users should not call it. | Function `public.rls_auto_enable()` can be executed by the `authenticated` role as a `SECURITY DEFINER` function via `/rest/v1/rpc/rls_auto_enable`. Revoke `EXECUTE` or switch it to `SECURITY INVOKER` if that is not intentional. | https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable | {"schema":"public","name":"rls_auto_enable","language":"plpgsql","arguments":"","security_definer":true} | authenticated_security_definer_function_executable_public_rls_auto_enable_ | 2026-12-12T18:57:05.272Z |
| auth_leaked_password_protection                    | Leaked Password Protection Disabled                   | WARN  | EXTERNAL | ["SECURITY"] | Leaked password protection is currently disabled.                                                                                                                                                                        | Supabase Auth prevents the use of compromised passwords by checking against HaveIBeenPwned.org. Enable this feature to enhance security.                                                                                             | https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection               | {"entity":"Auth","type":"auth"}                                                                          | auth_leaked_password_protection                                            |                          |
