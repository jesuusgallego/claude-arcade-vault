# SPEC 06 — Leaderboard y tabla de juegos en Supabase

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 04, SPEC 05
> **Date:** 2026-12-08
> **Objective:** Crear las tablas `games` y `scores` en Supabase, guardar ahí las puntuaciones del modal FIN DEL JUEGO y mostrar rankings reales (mejor marca por jugador) en `/salon` y en la ficha `/juegos/[id]`.

---

## Por qué existe esta spec

Hoy los rankings de `/salon` y de la ficha salen de `seededScores` (`lib/scores.ts`), que genera filas ficticias. Las puntuaciones que guarda el jugador solo viven en su `localStorage` (`av_scores`) y nadie más las ve. La SPEC 04 dejó los clientes de Supabase listos sin tablas. Esta spec crea el primer esquema real y conecta la competición entre jugadores, que es el núcleo de Arcade Vault.

---

## Scope

**In:**

- Migración `supabase/migrations/<timestamp>_leaderboard.sql` con:
  - Tabla `public.games` mínima (`id`, `title`) con los 8 juegos de `lib/games.ts`.
  - Tabla `public.scores` con FK a `games`, `CHECK` de nombre y puntuación.
  - Vista `public.leaderboard`: mejor marca por jugador y juego, con rango.
  - Vista `public.game_stats`: mejor puntuación y número de partidas guardadas por juego.
  - RLS: lectura pública de todo; inserción pública solo en `scores`; sin `update` ni `delete`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- Cliente de lectura sin cookies en `lib/supabase/public.ts` para datos públicos dentro de `"use cache"`.
- Lecturas cacheadas en `lib/leaderboard.ts` (`server-only`) con `"use cache"`, `cacheTag("scores")` y `cacheLife("minutes")`.
- Server Action `saveScoreAction` en `app/juegos/[id]/jugar/actions.ts` que valida, inserta e invalida con `updateTag("scores")`.
- Modal FIN DEL JUEGO de `components/game-player.tsx`: GUARDAR PUNTUACIÓN llama a la Server Action para **todos** los juegos (ROCAS y simulados). Si va bien, también llama a `saveScore` de `lib/session.ts`. Estados: guardando, guardado, error con reintento.
- Ficha `/juegos/[id]`: `Leaderboard` con el top 10 real; `stat-strip` con **Partidas** y **Mejor global** reales.
- Salón `/salon`: la página (Server Component) lee el top 12 de los 8 juegos en una consulta y se lo pasa a `HallOfFame`; las pestañas siguen siendo estado local.
- Estados vacío (`SIN PUNTUACIONES TODAVÍA`) y de error (`RANKING NO DISPONIBLE`) en el `Leaderboard` de la ficha y en el Salón. El podio solo muestra los puestos que tienen fila.
- Eliminación de `seededScores` de `lib/scores.ts` (se conserva el tipo `ScoreRow`).

**Out of scope (para specs futuras):**

- Supabase Auth y vincular puntuaciones a usuarios reales.
- Leer `TU MEJOR MARCA` del Salón desde Supabase: sigue leyendo `av_scores`.
- Datos reales en `game-card` (biblioteca y home): `best` y `plays` de `lib/games.ts` siguen estáticos.
- Mover el catálogo completo (textos, portadas, colores) a la base de datos.
- Seed de puntuaciones ficticias.
- Rate limiting, anti-trampas y verificación de que la puntuación sea legítima.
- Distinguir puntuaciones de juegos simulados y reales.
- Rankings por periodo (diario, semanal) y paginación.
- Realtime (actualizar el ranking sin recargar).
- Migrar las puntuaciones antiguas de `av_scores` a Supabase.
- Tests automatizados.

---

## Data model

### Esquema SQL (resumen de la migración)

```sql
create table public.games (
  id    text primary key,          -- slug, igual que Game.id
  title text not null
);

insert into public.games (id, title) values
  ('bloque-buster', 'BLOQUE BUSTER'), ('caida', 'CAÍDA'),
  ('serpentina', 'SERPENTINA'),       ('gloton', 'GLOTÓN'),
  ('invasores', 'INVASORES'),         ('rocas', 'ROCAS'),
  ('ranaria', 'RANARIA'),             ('duelo-pixel', 'DUELO PIXEL');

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
```

Vistas, ambas con `with (security_invoker = true)` para que respeten la RLS de `scores`:

```sql
-- public.leaderboard: una fila por (game_id, player_name) con su mejor marca.
-- Empate de puntuación: gana la que se consiguió antes (created_at asc).
-- Columnas: game_id text, player_name text, score integer, created_at timestamptz, rank bigint
--   rank = row_number() over (partition by game_id order by score desc, created_at asc)

-- public.game_stats: una fila por juego con al menos una puntuación.
-- Columnas: game_id text, best integer (max score), plays bigint (count de scores)
```

RLS:

| Tabla    | `select`                | `insert`                                                           | `update` / `delete` |
| -------- | ----------------------- | ------------------------------------------------------------------ | ------------------- |
| `games`  | `anon`, `authenticated` | nadie                                                              | nadie               |
| `scores` | `anon`, `authenticated` | `anon`, `authenticated` (`with check (true)`; los `CHECK` validan) | nadie               |

### Tipos de la app

```ts
// lib/scores.ts — se conserva solo el tipo; seededScores se elimina.
export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  /** Formato "DD/MM/AAAA", zona Europe/Madrid. */
  date: string;
};
```

```ts
// lib/supabase/public.ts  (import "server-only")
// createClient de @supabase/supabase-js con getSupabaseEnv(),
// auth: { persistSession: false, autoRefreshToken: false }. Sin cookies: apto para "use cache".
export function createPublicClient(): SupabaseClient<Database>;
```

```ts
// lib/leaderboard.ts  (import "server-only")
export type GameStats = { best: number; plays: number };

/** Top `limit` por juego para los 8 juegos. null = Supabase no disponible. */
export async function getAllLeaderboards(
  limit?: number,
): Promise<Record<string, ScoreRow[]> | null>; // limit = 12
/** Top `limit` de un juego. null = Supabase no disponible. */
export async function getGameLeaderboard(
  gameId: string,
  limit?: number,
): Promise<ScoreRow[] | null>; // limit = 10
/** Sin partidas → { best: 0, plays: 0 }. null = Supabase no disponible. */
export async function getGameStats(gameId: string): Promise<GameStats | null>;
```

Patrón de caché: cada función exportada llama a una función interna con `"use cache"`, `cacheTag("scores")` y `cacheLife("minutes")` que **lanza** si Supabase devuelve error. La exportada captura y devuelve `null`. Así un fallo no queda cacheado.

```ts
// app/juegos/[id]/jugar/actions.ts  ("use server")
export type SaveScoreResult =
  { ok: true } | { ok: false; error: "invalid" | "unavailable" };

export async function saveScoreAction(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult>;
// 1. name = input.name.trim().toUpperCase(); válido si 1..10 caracteres.
// 2. score entero entre 0 y 10_000_000; gameId presente en GAMES (lib/games.ts).
// 3. Inválido → { ok: false, error: "invalid" } sin tocar la base de datos.
// 4. insert en scores con createClient() de lib/supabase/server.ts.
// 5. Error de Supabase → { ok: false, error: "unavailable" }.
// 6. Éxito → updateTag("scores") y { ok: true }.
```

Estado del modal en `components/game-player.tsx`:

```ts
type SaveState = "idle" | "saving" | "saved" | "error";
// Sustituye al booleano `saved`. JUGAR DE NUEVO vuelve a "idle".
```

No se crean claves de `localStorage` nuevas. `av_scores` se sigue escribiendo con `saveScore` solo cuando la Server Action devuelve `ok: true`.

---

## Estructura de archivos

| Archivo                                           | Tipo       | Contenido                                                                                       |
| ------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `supabase/migrations/<timestamp>_leaderboard.sql` | nuevo      | tablas, seed de `games`, índice, vistas, RLS y políticas                                        |
| `lib/supabase/database.types.ts`                  | modificado | regenerado con `games`, `scores`, `leaderboard`, `game_stats`                                   |
| `lib/supabase/public.ts`                          | nuevo      | `createPublicClient()` sin cookies                                                              |
| `lib/leaderboard.ts`                              | nuevo      | `getAllLeaderboards`, `getGameLeaderboard`, `getGameStats` cacheadas                            |
| `lib/scores.ts`                                   | modificado | se elimina `seededScores`; queda `ScoreRow`                                                     |
| `app/juegos/[id]/jugar/actions.ts`                | nuevo      | `saveScoreAction`                                                                               |
| `components/game-player.tsx`                      | modificado | GUARDAR llama a la Server Action; estados `saving` / `saved` / `error`                          |
| `app/juegos/[id]/page.tsx`                        | modificado | ranking y `stat-strip` reales                                                                   |
| `components/leaderboard.tsx`                      | modificado | prop `rows: ScoreRow[] \| null`; estados vacío y no disponible                                  |
| `app/salon/page.tsx`                              | modificado | lee `getAllLeaderboards()` y pasa los datos a `HallOfFame`                                      |
| `components/hall-of-fame.tsx`                     | modificado | prop `boards: Record<string, ScoreRow[]> \| null`; podio parcial; estados vacío y no disponible |
| `app/globals.css`                                 | modificado | estilos de estados vacío / error y del mensaje de error del modal                               |

---

## Implementation plan

1. Leer en `node_modules/next/dist/docs/` las guías de `use-cache`, `cacheTag`, `cacheLife` y `updateTag` (como pide `AGENTS.md`). Confirmar que `updateTag` solo se usa en Server Actions y cómo interactúa `"use cache"` con `generateStaticParams`. Sin cambios de código.
2. Crear la migración con `npx supabase migration new leaderboard` y escribir el SQL del Data model. Aplicarla al proyecto remoto con el MCP (`apply_migration`). Verificación: `list_tables` muestra `games` (8 filas) y `scores`; `get_advisors` (security) no reporta tablas sin RLS ni vistas `security definer`.
3. Regenerar `lib/supabase/database.types.ts` con el MCP (`generate_typescript_types`). Verificación: `npx tsc --noEmit`.
4. Crear `lib/supabase/public.ts` y `lib/leaderboard.ts` con el patrón de caché descrito. La fecha se formatea a `DD/MM/AAAA` en zona `Europe/Madrid`. Nadie las usa todavía. Verificación: `npx tsc --noEmit`.
5. Crear `app/juegos/[id]/jugar/actions.ts` y conectar el modal de `components/game-player.tsx`: botón deshabilitado y texto `GUARDANDO…` en `saving`; `▸ PUNTUACIÓN GUARDADA_` en `saved`; `NO SE PUDO GUARDAR` y el botón GUARDAR activo de nuevo en `error`; botón deshabilitado si el nombre recortado está vacío. Tras `ok: true` se llama a `saveScore`. Verificación manual: guardar una partida de ROCAS crea una fila en `scores` (consulta con el MCP `execute_sql`).
6. Conectar la ficha `app/juegos/[id]/page.tsx`: `Leaderboard` recibe `getGameLeaderboard(id)`; `stat-strip` muestra `plays` y `best` con `toLocaleString("es-ES")`, o `—` si `getGameStats` devuelve `null`. `components/leaderboard.tsx` muestra `SIN PUNTUACIONES TODAVÍA` con `[]` y `RANKING NO DISPONIBLE` con `null`. Verificación manual: la ficha de ROCAS muestra la puntuación guardada en el paso 5.
7. Conectar el Salón: `app/salon/page.tsx` llama a `getAllLeaderboards()` y pasa `boards` a `HallOfFame`. El podio renderiza solo los puestos con fila y se oculta sin filas; la tabla muestra los estados vacío y no disponible. La fila `TU MEJOR MARCA` no cambia. Eliminar `seededScores` de `lib/scores.ts`. Verificación: `grep -rn seededScores app components lib` sin resultados.
8. Estilos de los estados vacío / no disponible y del error del modal en `app/globals.css` usando la skill `/frontend-design` (según `CLAUDE.md`). Verificación manual en escritorio y en ancho móvil.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] Existe `supabase/migrations/<timestamp>_leaderboard.sql` y está aplicada en el proyecto remoto.
- [ ] `select count(*) from games` devuelve 8 y los `id` coinciden con los de `lib/games.ts`.
- [ ] `get_advisors` (security) no reporta avisos de RLS deshabilitada ni de vistas `security definer` para `games`, `scores`, `leaderboard` o `game_stats`.
- [ ] Con la publishable key, un `update` o `delete` sobre `scores` no modifica ninguna fila.
- [ ] Insertar en `scores` un `player_name` de 11 caracteres, en minúsculas o con espacios al borde falla por `CHECK`.
- [ ] Insertar en `scores` una puntuación negativa o mayor que 10.000.000 falla por `CHECK`.
- [ ] Insertar en `scores` un `game_id` inexistente falla por FK.
- [ ] GUARDAR PUNTUACIÓN en ROCAS crea una fila en `scores` con `game_id = 'rocas'`, el nombre en mayúsculas y la puntuación final.
- [ ] GUARDAR PUNTUACIÓN en un juego simulado (p. ej. `bloque-buster`) crea una fila con su `game_id`.
- [ ] Tras guardar con éxito, `av_scores` contiene la nueva entrada y `TU MEJOR MARCA` del Salón la refleja.
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y está deshabilitado (un doble clic no crea dos filas).
- [ ] Con el nombre vacío o solo espacios, el botón GUARDAR PUNTUACIÓN está deshabilitado.
- [ ] Con Supabase inaccesible (URL alterada en `.env.local`), guardar muestra `NO SE PUDO GUARDAR`, no escribe en `av_scores` y el botón permite reintentar.
- [ ] Tras guardar, recargar `/juegos/rocas` muestra la nueva puntuación en el ranking y actualiza Partidas y Mejor global sin esperar a que caduque la caché.
- [ ] Tras guardar, recargar `/salon` muestra la nueva puntuación en la pestaña del juego.
- [ ] Un jugador que guarda dos puntuaciones en el mismo juego aparece una sola vez en el ranking, con la mayor.
- [ ] Dos jugadores con la misma puntuación aparecen ordenados por quién la consiguió antes.
- [ ] La ficha muestra como máximo 10 filas y el Salón como máximo 12 por juego.
- [ ] Un juego sin puntuaciones muestra `SIN PUNTUACIONES TODAVÍA` en la ficha y en el Salón, Partidas `0` y Mejor global `0`, y el Salón no muestra podio.
- [ ] Un juego con 1 o 2 puntuaciones muestra en el podio solo los puestos ocupados.
- [ ] Con Supabase inaccesible, `/juegos/rocas` y `/salon` cargan y muestran `RANKING NO DISPONIBLE`; Mejor global y Partidas muestran `—`.
- [ ] Cambiar de pestaña en el Salón no lanza peticiones de red a Supabase.
- [ ] `grep -rn seededScores app components lib` no devuelve coincidencias.
- [ ] `grep -rn "@supabase" components` no devuelve coincidencias.
- [ ] Las tarjetas de `/biblioteca` y `/` siguen mostrando el `best` estático de `lib/games.ts`.
- [ ] La consola del navegador no muestra errores en `/salon`, `/juegos/rocas` ni al guardar.

---

## Decisions

- **Sí:** tabla `games` mínima (`id`, `title`) como referencia para la FK. Garantiza integridad sin mover el catálogo.
- **No:** catálogo completo en la base de datos. Textos, portadas y colores siguen en `lib/games.ts`; moverlos es otra spec.
- **Sí:** `id` de `games` es el slug de texto (`rocas`). Coincide con la URL y con `Game.id`, sin tabla de traducción.
- **Sí:** Server Action con validación + `CHECK` en la tabla. Doble barrera: mensajes claros en la app y garantía en la base de datos.
- **No:** insert directo desde el navegador. La validación quedaría solo en la base de datos y el cliente de navegador entraría en `components/`.
- **No:** esperar a Auth para escribir. Sin escritura los rankings seguirían vacíos indefinidamente.
- **No:** cliente admin con secret key para insertar. RLS con insert público basta y no amplía la superficie de fuga.
- **Sí:** insert público en `scores` (`with check (true)`). Sin Auth no hay identidad que comprobar; se acepta que alguien inserte saltándose la Server Action, limitado por los `CHECK`.
- **Sí:** mejor marca por jugador (vista `leaderboard`). Un solo jugador no puede llenar el ranking.
- **No:** top de partidas individuales.
- **Sí:** empate resuelto por `created_at` ascendente. Premia a quien llegó primero, como en los arcades.
- **Sí:** vistas con `security_invoker = true`. Respetan la RLS de `scores` y evitan el aviso de `security definer`.
- **Sí:** guardar partidas de todos los juegos, incluidos los simulados. Todos los rankings tienen datos mientras se portan los juegos; se asume que sus puntuaciones no son competitivas.
- **No:** seed de puntuaciones ficticias. El ranking muestra solo datos reales desde el primer día.
- **Sí:** guardar en Supabase y después en `av_scores`. `TU MEJOR MARCA` sigue funcionando sin cambios.
- **No:** leer `TU MEJOR MARCA` desde Supabase. Sin Auth, filtrar por nombre mezclaría jugadores con las mismas iniciales; llega con Auth.
- **Sí:** solo la ficha muestra Partidas y Mejor global reales. Las tarjetas de biblioteca y home siguen estáticas para no añadir lecturas a `/` y `/biblioteca`.
- **Sí:** `"use cache"` + `cacheTag("scores")` + `cacheLife("minutes")` e `updateTag("scores")` al guardar. Páginas rápidas y el propio jugador ve su puntuación al recargar.
- **No:** lectura dinámica con `Suspense` en cada visita. Más latencia y consultas por visita.
- **Sí:** un único tag `scores` para todo. Con 8 juegos y pocas escrituras, invalidar todo es más simple que un tag por juego.
- **Sí:** cliente sin cookies (`lib/supabase/public.ts`) para lecturas cacheadas. `"use cache"` no puede leer `cookies()` y los datos son públicos.
- **Sí:** las funciones cacheadas lanzan y la capa exportada devuelve `null`. Un fallo transitorio no se queda cacheado varios minutos.
- **Sí:** el Salón recibe los 8 rankings en una consulta y las pestañas siguen siendo estado local. Cambiar de pestaña es instantáneo; son ~96 filas.
- **No:** pestaña en `searchParams`. Una navegación y una lectura por pestaña.
- **Sí:** degradar sin romper. Un fallo de Supabase no tumba la página ni impide jugar.
- **Sí:** nombre de 1 a 10 caracteres en mayúsculas, puntuación entera entre 0 y 10.000.000. Coincide con el límite actual del input del modal.
- **No:** restringir el nombre a `[A-Z0-9_]`. Se acepta cualquier carácter mientras cumpla longitud y mayúsculas.
- **Sí:** fechas en `Europe/Madrid`, formato `DD/MM/AAAA`. Mantiene el formato actual y no depende de la zona del servidor.

---

## Risks

| Riesgo                                                                                      | Mitigación                                                                                                                   |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Cualquiera con la publishable key inserta puntuaciones falsas saltándose la Server Action   | Aceptado hasta Auth. Los `CHECK` limitan los valores; sin `update`/`delete` nadie borra puntuaciones ajenas.                 |
| Puntuaciones de juegos simulados contaminan los rankings cuando el juego se porte de verdad | La spec que porte cada juego decide si borra sus puntuaciones anteriores con una migración.                                  |
| `"use cache"` cachea un error de Supabase durante minutos                                   | La función cacheada lanza y la exportada captura; un error nunca se guarda como resultado.                                   |
| `npm run build` falla si Supabase no responde al prerenderizar con `generateStaticParams`   | Las funciones exportadas devuelven `null` en vez de lanzar; la página se prerenderiza con el estado `RANKING NO DISPONIBLE`. |
| La API de caché de esta versión de Next difiere de la conocida (`updateTag`, `cacheLife`)   | El paso 1 lee `node_modules/next/dist/docs/` antes de escribir código.                                                       |
| Vistas creadas sin `security_invoker` exponen datos saltándose la RLS                       | `with (security_invoker = true)` en ambas vistas y comprobación con `get_advisors` en el paso 2.                             |
| Mismas iniciales de dos personas se fusionan en una sola fila del ranking                   | Aceptado: sin Auth el nombre es la identidad. Se resuelve con la spec de Auth.                                               |
| Los ids de `games` se desalinean de `lib/games.ts` al añadir un juego                       | La Server Action valida contra `GAMES`, y la FK rechaza el insert; añadir un juego exige una migración que inserte su fila.  |

---

## What is **not** in this spec

- Supabase Auth y puntuaciones vinculadas a usuarios.
- `TU MEJOR MARCA` leída desde Supabase.
- Datos reales en las tarjetas de biblioteca y home.
- Catálogo completo en la base de datos.
- Seed de puntuaciones ficticias y migración de `av_scores`.
- Rate limiting y anti-trampas.
- Rankings por periodo, paginación y Realtime.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
