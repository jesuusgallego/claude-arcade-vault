# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar juegos online y competir por la mayor cantidad de puntos.

El desarrollo sigue **Spec Driven Design** con las skills `/spec` y `/spec-impl` de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills) (`npx skills@latest add Klerith/fernando-skills`). Las nuevas funcionalidades se especifican primero en `specs/NN-slug.md` y después se implementan a partir de la spec. Configuración en `specs/.spec-config.yml`: `/spec-impl` crea la rama `spec-NN-slug` automáticamente y **no** hace commits por paso.

### Estado de las specs

| Spec | Contenido                                                             | Estado       |
| ---- | --------------------------------------------------------------------- | ------------ |
| 01   | MVP visual: Biblioteca, Detalle, Reproductor, Auth y Salón de la Fama | Implementada |
| 02   | Landing de inicio en `/`                                              | Implementada |
| 03   | Página Acerca de + formulario de contacto con Resend                  | Implementada |
| 04   | Integración base con Supabase (clientes tipados, env, migraciones)    | Implementada |
| 05   | Juego de asteroides jugable en canvas                                 | Implementada |
| 06   | Tablas `games` y `scores` en Supabase + leaderboard real              | Implementada |

> Tras la spec 06 el código se adaptó al repositorio del curso: las rutas pasaron a inglés y el juego se llama `asteroids`. Las specs antiguas todavía mencionan rutas en español (`/juegos`, `/salon`, `/acerca`, `rocas`) y archivos que ya no existen (`lib/games.ts`, `lib/scores.ts`, `lib/session.ts`, `components/game-player.tsx`); el código actual manda.

## Skills

Usa siempre /frontend-design para hacer la interfaz de usuario

`/add-game <referencia o descripción>` (`.claude/skills/add-game/`) genera la spec `specs/NN-juego-<id>.md` de un juego nuevo (motor canvas + fila en `games` + leaderboard), portado de `references/started-games/` o desde cero, siguiendo el proceso del skill `/spec`. Solo escribe la spec.

## Comandos

```bash
npm run dev             # servidor de desarrollo
npm run build           # build de producción
npm run lint            # ESLint
npm run format          # Prettier sobre todo el repo
npx tsc --noEmit        # chequeo de tipos
npm run supabase:check  # comprueba la conexión con Supabase (lee .env / .env.local)
npm run supabase:types  # regenera lib/supabase/database.types.ts desde el proyecto remoto
```

No hay framework de tests configurado todavía.

Un hook `PostToolUse` (`.claude/hooks/format-and-lint.mjs`) ejecuta Prettier y ESLint sobre cada archivo que Claude crea o edita; si quedan errores de ESLint sale con código 2 y hay que corregirlos.

## Rutas (App Router)

- `/` — landing (`app/page.tsx`), con `RevealObserver` para animaciones al hacer scroll.
- `/games` — biblioteca (`GamesGrid`); `/games/[id]` — ficha del juego con su top de puntuaciones.
- `/games/[id]/play` — reproductor genérico **simulado** (`GamePlayer.tsx`, la puntuación es ficticia).
- `/games/asteroids/play` — único juego real: monta `components/games/AsteroidsGame.tsx` (canvas, cargado con `dynamic(..., { ssr: false })`) y guarda la puntuación con la Server Action `saveScoreAction` (`actions.ts`).
- `/hall-of-fame` — Salón de la Fama con rankings reales por juego.
- `/about` — Acerca de + formulario de contacto que hace `POST /api/contact` (Route Handler con Resend).
- `/auth` — login **simulado**: guarda el nombre en `localStorage` (`av_user`) vía `app/context/UserContext.tsx`. Todavía no hay Supabase Auth.

`components/Nav.tsx` es la navegación global. `references/` contiene las plantillas originales (`templates/`) y los juegos de partida (`started-games/`); es material de consulta, no código de la app. `demos/` es material del curso.

## Datos: Supabase

- Proyecto ref `ozewfehtzzkkktrfoxkk`, accesible también por el MCP `supabase` (`.mcp.json`).
- Migraciones en `supabase/migrations/`. Esquema actual (la segunda migración rehace la primera):
  - `games` — catálogo completo (`id` slug, `title`, `short`, `long`, `cat` ∈ ARCADE/PUZZLE/SHOOTER, `cover`, `color` ∈ cyan/magenta/yellow/green). Ahora solo contiene `asteroids`.
  - `scores` — `id uuid`, `game_id` (FK a `games`), `player_name` (1–10 caracteres), `score` (0–10 000 000), `user_id uuid` nullable, `created_at`.
  - RLS activado: lectura pública e inserción anónima; sin update ni delete.
- Clientes en `lib/supabase/`:
  - `public.ts` — sin cookies; **el único apto dentro de `"use cache"`**.
  - `server.ts` — con cookies, para Server Functions / Route Handlers.
  - `client.ts` — navegador, solo desde Client Components.
  - `env.ts` lee las variables al llamar (no al importar) y con acceso literal a `process.env.NEXT_PUBLIC_*`.
  - `database.types.ts` es generado (`npm run supabase:types`); `types.ts` expone `GameRow` (con `cat`/`color` estrechados) y `ScoreRow`.
- Lecturas en `lib/data.ts` (`getGames`, `getGame`, `getTopScores`): la función interna con `"use cache"` + `cacheTag`/`cacheLife` lanza en caso de error y la exportada lo captura devolviendo vacío, para que un fallo no quede cacheado. `saveScoreAction` invalida con `updateTag("scores")`.

## Variables de entorno

Plantilla en `.env.template` (copiar a `.env.local`): `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (formato `sb_publishable_…`) y `SUPABASE_DB_PASSWORD` (solo CLI). Solo las de Supabase llevan `NEXT_PUBLIC_`.

## Stack y configuración relevante

- Next 16.5 + React 19.3, TypeScript, `@supabase/ssr` + `@supabase/supabase-js`, Resend, `server-only`.
- `next.config.ts` activa `cacheComponents` y `partialPrefetching` (afectan cómo se cachean y prerenderizan los Server Components; revisa la documentación de ambos antes de usar `fetch`, datos dinámicos o `"use cache"`), además de `experimental.agentFeedback`.
- **Tailwind CSS v4** cargado mediante el loader `@tailwindcss/turbopack` declarado en `turbopack.rules` de `next.config.ts` (no hay `postcss.config` ni `tailwind.config`). Los tokens de tema se definen en `app/globals.css` con `@theme inline`; ahí también viven las clases de las plantillas (`av-*`, `btn`, `hud-*`…), que es lo que usan los componentes.
- Los layouts usan los tipos globales generados por Next (`LayoutProps<"/">`, `PageProps`), no tipos de props escritos a mano.
