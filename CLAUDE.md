# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar juegos online y competir por la mayor cantidad de puntos. Los juegos implementados (id, categoría, color, portada, spec y origen) están en `references/implemented-games.md`, la **fuente de verdad**: no copies la lista aquí y añade una fila con cada juego nuevo.

## Flujo de trabajo (Spec Driven Design)

- Cada funcionalidad se especifica en `specs/NN-slug.md` con `/spec` y se implementa con `/spec-impl` (skills de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills)). Configuración en `specs/.spec-config.yml`.
- El estado de cada spec está en su cabecera (`> **Status:**`); no mantengas aquí un listado. La spec 12 es `specs/game-jam/frogger/01-neon-crossing.md`.
- Las specs hasta la 06 usan rutas en español (`/juegos`, `/salon`, `rocas`) y archivos que ya no existen: el código actual manda.
- Usa siempre /frontend-design para hacer la interfaz de usuario.

### Skills y agentes del proyecto

El detalle de cada uno está en su archivo, en `.claude/skills/<nombre>/SKILL.md` o `.claude/agents/<nombre>.md`.

| Nombre              | Tipo           | Para qué                                                                    |
| ------------------- | -------------- | --------------------------------------------------------------------------- |
| `/add-game`         | skill          | Escribe la spec de un juego nuevo (no implementa)                           |
| `/spec-impl-game`   | skill          | Implementa esa spec y lanza `skin-designer` y después `mobile-porter`       |
| `/game-performance` | skill + agente | Mide y mejora el rendimiento de juegos sin cambiar aspecto ni reglas        |
| `game-planner`      | agente         | Propone el próximo juego (apunta en `references/game-suggestions-to-do.md`) |
| `game-jam`          | agente         | A partir de un tema, escribe specs de variantes en `specs/game-jam/<id>/`   |
| `skin-designer`     | agente         | Completa las skins `classic`, `neon` y `retro` de un juego                  |
| `mobile-porter`     | agente         | Revisa y corrige la vista móvil                                             |
| `security-auditor`  | agente         | Audita y corrige la seguridad de la base de datos y de la app               |

## Comandos

Scripts en `package.json` (`dev`, `build`, `lint`, `format`, `supabase:check`, `supabase:types`). Chequeo de tipos: `npx tsc --noEmit`. No hay framework de tests.

Un hook `PostToolUse` (`.claude/hooks/format-and-lint.mjs`) pasa Prettier y ESLint a cada archivo que Claude crea o edita; si quedan errores de ESLint, hay que corregirlos.

## Mapa del código

Rutas (App Router, `app/`):

- `/` landing; `/games` biblioteca; `/games/[id]` ficha con top de puntuaciones; `/hall-of-fame` rankings; `/about` con formulario de contacto (`app/api/contact/route.ts`, Resend).
- `/games/<id>/play`: juego real (ruta estática). `/games/[id]/play`: reproductor **simulado** (`GamePlayer.tsx`) para ids sin ruta propia.
- `/auth`: registro y sesión con **Supabase Auth**: correo y contraseña (correo confirmado obligatorio; entrar con usuario o correo) o **Google / GitHub**. Acciones en `app/auth/actions.ts`, enlace del correo en `app/auth/confirm/route.ts`, vuelta del acceso social en `app/auth/callback/route.ts`, sesión en el cliente con `useUser()` (`app/context/UserContext.tsx`) y refresco de cookies en `proxy.ts`. Una cuenta social sin perfil elige usuario en `/auth`, y `components/UsernameGate.tsx` la redirige allí desde el resto de la web. Las apps OAuth se configuran en los dashboards (solo `localhost:3000`, spec 15). Contraseña de 8 caracteres como mínimo y rechazo de las filtradas (`lib/auth/leaked-password.ts`); límites por IP y headers de seguridad (`next.config.ts`) en la spec 16.

`references/` (plantillas, juegos de partida, assets) es material de consulta, y `demos/` material del curso: nada de eso es código de la app.

## Juegos

Para añadir uno, usa `/add-game` y `/spec-impl-game`; como referencia de código, `snake` o `neon-crossing`.

- **Motor sin React** en `lib/<id>/` (`constants.ts`, `entities.ts`, `engine.ts`, `sprites.ts`): API `create<Nombre>Engine` con `pause/resume/setSkin/end/destroy` y callbacks `onStats`/`onGameOver`. Excepción: el motor de asteroids vive en `AsteroidsGame.tsx`.
- **Componente** `components/games/<Nombre>Game.tsx` y **página** `app/games/<id>/play/page.tsx` (`dynamic` con `ssr: false`).
- **`components/games/GameShell.tsx`** es el marco común: HUD, pausa (`P`/`Escape` y pestaña oculta), selector de skin, mando táctil, modal FIN DEL JUEGO y guardado con `saveScoreAction` (`app/games/actions.ts`).
- **Skins** (`lib/skins.ts`): `classic`, `neon`, `retro`; son solo apariencia.
- **Táctil** (`lib/touch-controls.ts`): cada juego declara su layout en `TOUCH_LAYOUTS`; `TouchControls` emite teclas sintéticas, así que los motores solo necesitan leer teclado.
- **Rendimiento:** no asignes `shadowBlur` en cada frame; pre-renderiza sprites y capas estáticas en `sprites.ts` (método en `specs/13-rendimiento-neon-crossing.md`).
- **Catálogo y portada:** migración `supabase/migrations/*_add_<id>.sql` (fila en `games`), clase `cover-*` en `app/globals.css` y SVG en `public/covers/`.
- **Originalidad:** nunca uses el nombre ni el arte del juego original en el que se inspira; ids, títulos y gráficos propios.

## Datos: Supabase

- Proyecto `ozewfehtzzkkktrfoxkk`, accesible por el MCP `supabase` (`.mcp.json`). Es la base de datos de **desarrollo**.
- **Todo cambio en la base de datos va en una migración**, para poder llevarlo después a producción: esquema, RLS, grants, funciones, triggers y datos de catálogo (`games`). Nada de DDL ni de datos de catálogo sueltos con `execute_sql` o desde el dashboard. No aplica a los datos que genera la app al usarla o probarla (`scores`, `profiles`).
  - Crear el archivo con `npx supabase migration new <nombre>` y aplicarlo con `apply_migration` usando el mismo SQL.
  - Comprobar con `list_migrations`: si la versión registrada no coincide con la del nombre del archivo, renombrar el archivo.
  - No editar una migración ya aplicada: los arreglos van en una nueva.
- Esquema (`games`, `scores`, `profiles`) en `supabase/migrations/` y `lib/supabase/database.types.ts` (generado). RLS: lectura pública; en `scores` solo inserta un usuario con sesión, con su `user_id` y su usuario como `player_name`; en `profiles` lo crea un trigger sobre `auth.users` (alta con correo) o el propio usuario con sesión, solo el suyo (acceso social); sin update ni delete. Las filas con `user_id` nulo son puntuaciones anónimas antiguas.
- Clientes en `lib/supabase/`: `public.ts` (sin cookies, **el único apto dentro de `"use cache"`**), `server.ts` (Server Functions y Route Handlers), `client.ts` (navegador), `admin.ts` (secret key, **se salta la RLS**: solo para traducir usuario a correo), `auth-server.ts` (secret key, **solo** `signUp`, `signInWithPassword` y `resend`, nunca tablas: reenvía la IP del jugador para el límite por IP).
- Lecturas en `lib/data.ts`: la función interna con `"use cache"` lanza si hay error y la exportada devuelve vacío, para no cachear fallos. Mantén ese patrón.

Variables de entorno: plantilla en `.env.template` (copiar a `.env.local`). Solo las de Supabase llevan `NEXT_PUBLIC_`.

## Stack

- Next.js, React, TypeScript (versiones en `package.json`).
- `next.config.ts` activa `cacheComponents` y `partialPrefetching`: revisa su documentación antes de usar `fetch`, datos dinámicos o `"use cache"`.
- **Tailwind CSS v4** por loader de Turbopack (sin `postcss.config` ni `tailwind.config`). Tokens (`@theme inline`) y clases que usan los componentes (`av-*`, `btn`, `hud-*`) en `app/globals.css`.
- Los layouts y páginas usan los tipos globales de Next (`LayoutProps<"/">`, `PageProps`).
