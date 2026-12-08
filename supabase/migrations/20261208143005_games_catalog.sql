-- Catálogo de juegos en Supabase y scores con uuid + user_id
-- (alineado con el spec 06 del proyecto de referencia).

drop view if exists public.leaderboard;
drop view if exists public.game_stats;
drop table if exists public.scores;
drop table if exists public.games;

-- ─── games ──────────────────────────────────────────────────────────────
create table public.games (
  id         text primary key,
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER')),
  cover      text not null,
  color      text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  created_at timestamptz not null default now()
);

insert into public.games (id, title, short, long, cat, cover, color)
values (
  'asteroids', 'ASTEROIDS', 'Pulveriza rocas en gravedad cero.',
  'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Supera niveles y acumula puntos antes de que los asteroides te alcancen.',
  'SHOOTER', 'cover-rocas', 'yellow'
);

-- ─── scores ─────────────────────────────────────────────────────────────
create table public.scores (
  id          uuid primary key default gen_random_uuid(),
  game_id     text not null references public.games (id),
  player_name text not null check (char_length(btrim(player_name)) between 1 and 10),
  score       integer not null check (score between 0 and 10000000),
  user_id     uuid,
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc);

-- ─── RLS ────────────────────────────────────────────────────────────────
alter table public.games  enable row level security;
alter table public.scores enable row level security;

create policy "games are readable by everyone"
  on public.games for select to anon, authenticated using (true);

create policy "scores are readable by everyone"
  on public.scores for select to anon, authenticated using (true);

-- Sin Auth todavía: user_id debe ser null; los CHECK validan los valores.
create policy "anyone can insert scores"
  on public.scores for insert to anon, authenticated
  with check (user_id is null);
