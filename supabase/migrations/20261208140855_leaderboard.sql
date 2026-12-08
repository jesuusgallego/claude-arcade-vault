-- SPEC 06 — Leaderboard y tabla de juegos

-- ─── games ──────────────────────────────────────────────────────────────
-- Tabla mínima de referencia para la FK de scores. El catálogo completo
-- (textos, portadas, colores) sigue en lib/games.ts.
create table public.games (
  id    text primary key,          -- slug, igual que Game.id
  title text not null
);

insert into public.games (id, title) values
  ('bloque-buster', 'BLOQUE BUSTER'), ('caida', 'CAÍDA'),
  ('serpentina', 'SERPENTINA'),       ('gloton', 'GLOTÓN'),
  ('invasores', 'INVASORES'),         ('rocas', 'ROCAS'),
  ('ranaria', 'RANARIA'),             ('duelo-pixel', 'DUELO PIXEL');

-- ─── scores ─────────────────────────────────────────────────────────────
create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games (id),
  player_name text not null check (
    char_length(player_name) between 1 and 10
    and player_name = upper(player_name)
    and player_name = btrim(player_name)
  ),
  score       integer not null check (score between 0 and 10000000),
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at);

-- ─── vistas ─────────────────────────────────────────────────────────────
-- Mejor marca por (juego, jugador). Empate: gana la conseguida antes.
create view public.leaderboard
with (security_invoker = true) as
select
  game_id,
  player_name,
  score,
  created_at,
  row_number() over (partition by game_id order by score desc, created_at asc) as rank
from (
  select distinct on (game_id, player_name)
    game_id, player_name, score, created_at
  from public.scores
  order by game_id, player_name, score desc, created_at asc
) best;

-- Mejor puntuación y número de partidas guardadas por juego.
create view public.game_stats
with (security_invoker = true) as
select
  game_id,
  max(score) as best,
  count(*)   as plays
from public.scores
group by game_id;

-- ─── RLS ────────────────────────────────────────────────────────────────
alter table public.games  enable row level security;
alter table public.scores enable row level security;

create policy "games are readable by everyone"
  on public.games for select
  to anon, authenticated
  using (true);

create policy "scores are readable by everyone"
  on public.scores for select
  to anon, authenticated
  using (true);

-- Sin Auth no hay identidad que comprobar; los CHECK validan los valores.
create policy "anyone can insert scores"
  on public.scores for insert
  to anon, authenticated
  with check (true);

-- Sin políticas de update ni delete: nadie puede modificar ni borrar filas.
