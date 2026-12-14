-- La secret key (`service_role`) solo se usa para traducir usuario a correo
-- (`resolveEmail` en app/auth/actions.ts). Hasta ahora dependía de los grants por
-- defecto de Supabase, que los proyectos nuevos ya no dan: un entorno
-- reconstruido desde cero no dejaba entrar con nombre de usuario.

revoke all on table public.games, public.scores, public.profiles
  from service_role;

grant select on table public.profiles to service_role;
