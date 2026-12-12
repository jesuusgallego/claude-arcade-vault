-- SPEC 14 — Guardar puntuaciones solo con sesión

alter table public.scores
  add constraint scores_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

drop policy "anyone can insert scores" on public.scores;

-- El nombre debe ser el del perfil de quien inserta: nadie suplanta a otro.
-- Las filas anónimas anteriores (user_id null) se conservan.
create policy "users insert their own scores"
  on public.scores for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and player_name = (
      select username from public.profiles where id = (select auth.uid())
    )
  );
