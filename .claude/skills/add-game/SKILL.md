---
name: add-game
description: Diseña la spec de un juego nuevo de Arcade Vault (motor canvas sin React + leaderboard en Supabase + integración en /games y /hall-of-fame) siguiendo el proceso del skill /spec. Puede portar un juego de references/started-games/ o partir de una idea nueva. Solo escribe specs/NN-juego-<id>.md.
disable-model-invocation: true
argument-hint: "carpeta de references/started-games (p. ej. 03-tetris) o descripción del juego"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(test:*)
---

# /add-game — Spec de un juego nuevo para Arcade Vault

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera de la spec, nunca la inventes):
!`date +%F`

Skill `/spec` (proceso base que sigue este skill):
!`ls ~/.claude/skills/spec/ 2>/dev/null && echo "→ ~/.claude/skills/spec/" || (ls .claude/skills/spec/ 2>/dev/null && echo "→ .claude/skills/spec/") || echo "NO ENCONTRADO"`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No hay juegos de referencia"`

Juegos reales ya integrados:
!`ls components/games/ app/games/ 2>/dev/null`

Piezas comunes ya extraídas:
!`test -f components/games/GameShell.tsx && echo "GameShell: SÍ" || echo "GameShell: NO"; test -f app/games/actions.ts && echo "app/games/actions.ts: SÍ" || echo "app/games/actions.ts: NO"`

Migraciones:
!`ls supabase/migrations/ 2>/dev/null`

---

Este skill produce **una spec** para añadir un juego jugable a Arcade Vault con su ranking real. **No escribes código.** Tu trabajo termina cuando `specs/NN-juego-<id>.md` está guardado.

## Cómo se reparte el trabajo

- **El proceso lo marca `/spec`.** Antes de nada, lee con `Read` el `SKILL.md` y el `template.md` del skill `/spec` (ruta en el contexto de la sesión; normalmente `~/.claude/skills/spec/`). Sus fases, reglas duras, forma de preguntar, estructura de la spec, numeración, estados y forma de guardar **se aplican tal cual**, salvo las excepciones de la sección "Ajustes sobre `/spec`" de abajo.
- **El contenido de juego lo aporta este skill**, con dos archivos en esta misma carpeta:
  - `checklist.md` — el contrato de integración que toda spec de juego debe cubrir (archivos, API del motor, SQL, criterios de aceptación base).
  - `game-spec-content.md` — cómo se rellena cada sección del `template.md` de `/spec` para un juego (ejemplo de spec de juego).

Si no encuentras el skill `/spec`, díselo al usuario y para: no improvises el proceso.

Responde siempre en el idioma del usuario (normalmente español), con ortografía correcta.

## Fase 1 de `/spec` (contexto) — qué leer además

Además de lo que pide `/spec` (`CLAUDE.md`, `AGENTS.md`, las dos specs más recientes):

1. `specs/05-juego-rocas-asteroides.md` y `specs/06-leaderboard-supabase.md`: son el origen del patrón.
2. `checklist.md` y `game-spec-content.md` de este skill.
3. El **código actual**, que manda sobre las specs antiguas (las specs 05/06 citan rutas en español y archivos que ya no existen: `lib/games.ts`, `lib/scores.ts`, `lib/session.ts`, `components/game-player.tsx`, `/juegos`, `/salon`, `rocas`):
   - `components/games/AsteroidsGame.tsx` y `app/games/asteroids/play/page.tsx`.
   - `app/games/actions.ts` si existe; si no, `app/games/asteroids/play/actions.ts`.
   - `components/games/GameShell.tsx` si existe.
   - `lib/data.ts`, `lib/supabase/types.ts` y la última migración de `supabase/migrations/` (columnas reales de `games` y `scores`).
   - `app/games/[id]/page.tsx` y `app/hall-of-fame/page.tsx`.
   - Las clases `.cover-*` de `app/globals.css`.
4. Si hay acceso al MCP `supabase`, puedes usar `list_tables` o `execute_sql` **solo de lectura** (`select id from games`). Nunca apliques migraciones desde este skill.

### Origen del juego

Decide a partir de `$ARGUMENTS`:

**A. Port de una referencia.** Si `$ARGUMENTS` coincide (total o parcialmente, p. ej. `tetris` → `03-tetris`) con una carpeta de `references/started-games/`:

- Lee **todos** sus archivos de texto: `CLAUDE.md`, `README.md`, `index.html`, `game.js`, `style.css` y extras (`levels.js`, `specs/`, lista de `assets/`).
- Anota: tamaño del canvas y proporción, controles, constantes, estados, reglas de puntuación, vidas, niveles y velocidad, power-ups, qué HUD y overlays dibuja (se eliminan: los muestra React), assets externos y globals.
- Resume al usuario lo que has entendido en 5–8 líneas antes de preguntar.

**B. Juego desde cero.** Si no hay coincidencia (o no hay argumentos), aplica la regla de `/spec`: pide una descripción de **una frase** y diseña con el usuario las mecánicas mínimas (objetivo, controles, puntos, derrota, progresión). Debe ser un juego original o de un género conocido, no una recreación de un juego comercial concreto (su nombre, personajes, arte o niveles).

## Fase 2 de `/spec` (preguntas) — preguntas obligatorias de un juego

Sigue la forma de preguntar de `/spec` (bloques de 3–5, `AskUserQuestion`, recomendación primero). Pregunta **solo lo que no puedas deducir** de la referencia o del código, pero asegúrate de tener respuesta para:

1. **Catálogo**: `id` (slug en inglés, minúsculas y guiones, como `asteroids`), `title` en mayúsculas, `short`, `long`, `cat` (`ARCADE` | `PUZZLE` | `SHOOTER`), `color` (`cyan` | `magenta` | `yellow` | `green`). Propón valores y deja que los cambie.
2. **Portada**: reutilizar una `.cover-*` existente o crear `.cover-<id>`.
3. **HUD**: stats además de la puntuación (vidas, nivel, líneas, combo, tiempo…). Define `<Game>Stats`.
4. **Pantalla**: área lógica del canvas. El `.crt-screen` es 4:3; un juego vertical necesita decidir entre letterbox centrado o tablero + panel lateral en canvas.
5. **Estética**: paleta neón del Vault (`--cyan #00f5ff`, `--magenta #ff006e`, `--yellow #f5ff00`, `--green #00ff88`) y qué entidad lleva cada color.
6. **Controles**: teclas, leyenda bajo el CRT y teclas con `preventDefault`. `P` y `Escape` quedan reservadas para la pausa.
7. **Jugabilidad**: si es port, qué se mantiene y qué cambia. Cuándo llama el motor a `onGameOver`.
8. **Alcance**: qué queda fuera (táctil, sonido…; ver `game-spec-content.md`). Algo grande (multijugador, editor de niveles, Auth) va a otra spec.

## Fases 3 y 4 de `/spec` (escribir y guardar) — ajustes de juego

- **Estructura**: la del `template.md` de `/spec`. **Contenido**: el de `game-spec-content.md`, cubriendo **todos** los puntos de `checklist.md`.
- **Nombre**: `specs/NN-juego-<id>.md` (el número lo calcula `/spec`; el slug es siempre `juego-<id>`).
- **Cabecera**: estado en el vocabulario del repo (`Borrador`), `Depends on: SPEC 05, SPEC 06` (y otras si aplican).
- **Piezas comunes**: si "Piezas comunes ya extraídas" muestra algún **NO**, la spec incluye su extracción como primeros pasos del plan (y la migración de asteroids a ellas, sin cambiar su comportamiento). Si ya existen, la spec solo las **usa**.
- **Nombres reales**: `lib/<id>/`, `components/games/<Game>Game.tsx`, `app/games/<id>/play/page.tsx`, `supabase/migrations/<timestamp>_add_<id>.sql`.
- **Criterios**: los base de `checklist.md` §3, adaptados, más los propios del juego (puntuación, niveles, colisiones…), todos verificables.
- **Decisions**: una línea Sí / No por cada respuesta de las preguntas, con su motivo.

## Ajustes sobre `/spec`

Estas reglas sustituyen a las de `/spec` cuando chocan:

- La confirmación final solo incluye: la ruta del archivo, que está en `Borrador` y debe pasarlo a `Aprobado` tras releerlo, y si la spec incluye la extracción de `GameShell` / `app/games/actions.ts`. **No menciones ningún paso ni skill de implementación.**
- No crees ni modifiques `specs/.spec-config.yml` (ya existe en este repo).
- Rutas, ids y nombres en el estilo del código actual (inglés: `/games/<id>/play`, `/hall-of-fame`), no en el de las specs 05/06.
- El leaderboard **no requiere código nuevo**: `getTopScores` de `lib/data.ts`, la ficha `/games/[id]` y `/hall-of-fame` ya lo muestran en cuanto existe la fila en `games`. No dupliques esa lógica en la spec.
- Nunca apliques migraciones ni escribas en Supabase.

Al terminar, **para**. No propongas implementar ni escribas código.
