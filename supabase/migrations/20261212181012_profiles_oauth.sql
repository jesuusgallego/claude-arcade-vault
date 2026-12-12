-- SPEC 15 — Registro con Google y GitHub: cada usuario crea su propio perfil

-- La clave primaria impide un segundo perfil y las restricciones de `profiles`
-- siguen validando el nombre. Sin políticas de update ni delete.
create policy "users insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

grant insert (id, username) on public.profiles to authenticated;
