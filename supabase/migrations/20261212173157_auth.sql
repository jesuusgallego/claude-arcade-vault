-- SPEC 14 — Registro y autenticación con correo: perfiles

-- ─── profiles ───────────────────────────────────────────────────────────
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

create policy "profiles are readable by everyone"
  on public.profiles for select
  to anon, authenticated
  using (true);

-- Sin políticas de insert, update ni delete: solo el trigger crea perfiles.
grant select on public.profiles to anon, authenticated;

-- ─── alta de usuario ────────────────────────────────────────────────────
-- Un usuario repetido o inválido hace fallar el registro entero.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Sin usuario (alta por OAuth, SPEC 15) no se crea perfil ni se falla.
  if new.raw_user_meta_data ->> 'username' is not null then
    insert into public.profiles (id, username)
    values (new.id, new.raw_user_meta_data ->> 'username');
  end if;

  return new;
end;
$$;

-- La función solo la ejecuta el trigger, nunca la API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
