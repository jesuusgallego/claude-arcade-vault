-- Privilegios mínimos en las tablas públicas. Hasta ahora `anon` y
-- `authenticated` tenían todos (los de por defecto de Supabase): incluían
-- `truncate`, que no pasa por la RLS, e insertar `id` y `created_at`, con lo que
-- un usuario con sesión podía antedatar su puntuación por la API.

revoke all on table public.games, public.scores, public.profiles
  from anon, authenticated;

grant select on table public.games, public.scores, public.profiles
  to anon, authenticated;

-- Solo las columnas que escribe la app; el resto toma su valor por defecto.
grant insert (game_id, player_name, score, user_id) on public.scores
  to authenticated;
grant insert (id, username) on public.profiles to authenticated;
