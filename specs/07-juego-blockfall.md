# SPEC 07 — Juego BLOCKFALL jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06
> **Date:** 2026-12-08
> **Objective:** Portar el juego de bloques que caen de `references/started-games/03-tetris/` como motor TypeScript en canvas dentro de `/games/blockfall/play`, con su fila en el catálogo de Supabase y su ranking real en la ficha y el Salón, extrayendo antes el marco común `GameShell` y la action compartida.

---

## Por qué existe esta spec

BLOCKFALL es el segundo juego real del Vault y el primero de la categoría PUZZLE. Sale de `references/started-games/03-tetris/` (JavaScript vanilla, ~300 líneas) y sigue el patrón de la SPEC 05: el motor no usa React, dibuja en un canvas y emite eventos a React, que se encarga del HUD, la pausa, el modal y el guardado.

Hoy todo el marco del reproductor (HUD, botones, CRT, overlay de pausa, modal FIN DEL JUEGO y guardado) está escrito a mano en `app/games/asteroids/play/page.tsx`, y la Server Action vive en `app/games/asteroids/play/actions.ts`. Copiar esa página para un segundo juego duplicaría HUD, modal y guardado. Por eso esta spec extrae primero `components/games/GameShell.tsx` y `app/games/actions.ts`, migra asteroids a ellos y después monta BLOCKFALL encima.

El juego no usa el nombre de la referencia (marca comercial): el id es `blockfall` y el título `BLOCKFALL`.

---

## Scope

**In:**

- `saveScoreAction` movida a `app/games/actions.ts` sin cambiar su contrato; se elimina `app/games/asteroids/play/actions.ts`.
- `components/games/GameShell.tsx` extraído de la página de asteroids:
  - HUD con Jugador, Puntuación y stats extra de cada juego.
  - Botones PAUSA/REANUDAR, FIN y SALIR.
  - CRT con overlay EN PAUSA (`PULSA P O REANUDAR PARA CONTINUAR`) y `.crt-bottom` con el título del juego.
  - Leyenda de controles bajo el CRT.
  - Teclas `P` y `Escape` para pausar y reanudar, y pausa automática con `visibilitychange`, para **todos** los juegos.
  - Modal FIN DEL JUEGO con estados de guardado `idle` / `saving` / `saved` / `error`.
- Asteroids migrado a `GameShell`. Su jugabilidad no cambia. Cambios visibles deliberados: gana `P`/`Escape`, la pausa automática, la leyenda bajo el CRT y los estados de guardado (ya no marca GUARDADA antes de la respuesta).
- Motor de BLOCKFALL en TypeScript, sin React, en `lib/blockfall/`, portado desde `references/started-games/03-tetris/game.js` con la misma jugabilidad:
  - Pozo de 10×20 celdas de 30 px.
  - 8 piezas equiprobables (aleatorio puro): I, O, T, S, Z, J, L y la **tuerca** (anillo de 3×3 con hueco central).
  - Controles: `←` `→` mover una columna, `↑` o `X` rotar en sentido horario, `↓` bajada suave, `Espacio` caída instantánea. Mantener pulsada una tecla repite con el autorepeat del sistema operativo (eventos `keydown` con `repeat`).
  - Rotación por transposición + inversión con _wall kicks_ `[0, -1, 1, -2, 2]`. Si ninguno cabe, la rotación se descarta.
  - Caída automática cada `max(0,1; 1,0 − (nivel − 1) × 0,09)` s.
  - Bajada suave: baja una fila y suma 1 punto; si no puede bajar, fija la pieza.
  - Caída instantánea: suma 2 puntos por fila recorrida y fija la pieza.
  - Al fijar: se funde en el tablero, se limpian las filas completas y aparece la siguiente pieza.
  - Puntos por líneas: `[0, 100, 300, 500, 800][líneas] × nivel`.
  - Nivel = `floor(líneas / 10) + 1`.
  - Pieza fantasma (posición de aterrizaje) al 20 % de opacidad.
  - Vista previa de la siguiente pieza en un recuadro SIGUIENTE dentro del canvas.
  - Fin de partida cuando la pieza recién aparecida ya colisiona.
- Paleta neón extendida del Vault en el canvas (ver Data model).
- Se eliminan del original: HUD del DOM (`SCORE`, `LINES`, `LEVEL`), panel de controles, overlay `PAUSA` / `GAME OVER` con botón Reiniciar, selector de tema claro/oscuro y su clave `tetris-theme` en `localStorage`, y la lectura de `--grid-line` con `getComputedStyle`.
- `components/games/BlockfallGame.tsx`, que monta y destruye el motor.
- Página `app/games/blockfall/play/page.tsx` con `GameShell` y HUD: Puntuación, Líneas y Nivel.
- Fin de partida: la pieza bloqueada al aparecer y el botón FIN abren el modal FIN DEL JUEGO; GUARDAR PUNTUACIÓN usa `saveScoreAction` con `gameId: "blockfall"`.
- Leyenda bajo el CRT: `← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA`.
- Migración que inserta `blockfall` en `public.games`.
- Portada: se reutiliza `.cover-tetro` (ya existe en `app/globals.css`).

**Out of scope (para specs futuras):**

- Controles táctiles o botones en pantalla (la ficha sigue diciendo TECLADO / TÁCTIL; no se toca).
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida, selector de dificultad y tema claro.
- Repetición de teclas propia (DAS/ARR), bolsa de piezas, reserva de pieza (_hold_), _lock delay_ y rotación antihoraria.
- Animación de limpieza de líneas.
- Quitar el HUD que asteroids todavía dibuja dentro de su canvas.
- Tests automatizados.

---

## Data model

### Catálogo

```sql
-- supabase/migrations/<timestamp>_add_blockfall.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'blockfall', 'BLOCKFALL', 'Encaja bloques neón y limpia líneas.',
  'Ocho piezas de neón caen sobre un pozo de 10×20, incluida la tuerca, un anillo imposible de encajar a la ligera. Mueve, gira y suelta para completar líneas: cuantas más limpies de golpe, más puntos. Cada diez líneas sube el nivel y la caída se acelera.',
  'PUZZLE', 'cover-tetro', 'cyan'
);
```

No se crean tablas ni columnas. `scores` y el leaderboard se reutilizan tal cual (SPEC 06).

### API del motor

```ts
// lib/blockfall/engine.ts
export type BlockfallStats = {
  score: number;
  lines: number; // líneas limpiadas en la partida, empieza en 0
  level: number; // floor(lines / 10) + 1, empieza en 1
};

export type BlockfallCallbacks = {
  /** Solo cuando cambia score, lines o level; nunca en cada frame. */
  onStats(stats: BlockfallStats): void;
  /** Una vez por partida: al aparecer una pieza bloqueada o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type BlockfallEngine = {
  pause(): void; // detiene caída e input; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // tablero vacío, score 0, lines 0, level 1
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

export function createBlockfallEngine(
  canvas: HTMLCanvasElement,
  callbacks: BlockfallCallbacks,
): BlockfallEngine;
```

Estado interno (no exportado):

```ts
type BlockfallStatus = "playing" | "paused" | "gameover";
type Piece = { type: number; shape: number[][]; x: number; y: number };
// board: number[][] (ROWS × COLS; 0 = vacía, 1–8 = tipo de pieza)
// current: Piece, next: Piece, score, lines, level,
// dropAccum (s), dropInterval (s), lastTime, rafId, status, gameOverFired
```

### Constantes

```ts
// lib/blockfall/constants.ts
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30;

export const W = 800;
export const H = 600;
export const BOARD_X = 250; // (W − COLS × BLOCK) / 2
export const BOARD_Y = 0;
export const NEXT_X = 600; // recuadro SIGUIENTE: 4 × 4 celdas
export const NEXT_Y = 60;

// PIECES[1..8]: matrices del original. 8 = tuerca [[8,8,8],[8,0,8],[8,8,8]].
export const LINE_SCORES = [0, 100, 300, 500, 800];
export const KICKS = [0, -1, 1, -2, 2];
export const SOFT_DROP_POINTS = 1; // por fila
export const HARD_DROP_POINTS = 2; // por fila
export const LINES_PER_LEVEL = 10;
export const BASE_DROP = 1.0; // s
export const DROP_STEP = 0.09; // s menos por nivel
export const MIN_DROP = 0.1; // s
export const GHOST_ALPHA = 0.2;

export const PALETTE = {
  bg: "#000",
  grid: "rgba(0, 245, 255, 0.06)",
  frame: "#00f5ff", // --cyan, borde del pozo y del recuadro SIGUIENTE
  label: "#00f5ff",
  pieces: [
    "", // 0 = vacía
    "#00f5ff", // 1 I — --cyan
    "#f5ff00", // 2 O — --yellow
    "#aa00ff", // 3 T — violeta (.cover-tetro)
    "#00ff88", // 4 S — --green
    "#ff006e", // 5 Z — --magenta
    "#3d7bff", // 6 J — azul neón
    "#ff7700", // 7 L — naranja (.cover-tetro)
    "#c8d0e0", // 8 tuerca — gris metálico
  ],
} as const;
```

### GameShell

```ts
// components/games/GameShell.tsx ("use client")
type HudStat = { label: string; value: string; className?: string };

type GameApi = {
  paused: boolean; // pausa manual, por tecla o automática
  over: boolean; // modal abierto: el juego deja de responder (end() / paused)
  onGameOver(finalScore: number): void;
};

type Props = {
  gameId: string; // "asteroids" | "blockfall" | …
  title: string; // texto de .crt-bottom
  legend: string; // leyenda bajo el CRT
  score: number; // último valor recibido del juego
  stats: HudStat[]; // stats extra del HUD (vidas, nivel, líneas…)
  onRestart(): void; // la página resetea sus stats
  children(api: GameApi): React.ReactNode;
};

type SaveState = "idle" | "saving" | "saved" | "error";
```

Reglas de `GameShell`:

- Jugador: `useUser()`; el nombre inicial del modal es `localStorage.av_player_name` si existe, si no `user`, si no `INVITADO` (como hoy en asteroids).
- `P` / `Escape` alternan la pausa; se ignoran si el foco está en `input`/`textarea` o si el modal está abierto.
- `visibilitychange` a `hidden` pausa si no hay modal abierto.
- PAUSA y FIN hacen `blur()` tras el clic.
- FIN abre el modal con `score` actual; el juego recibe `over: true`.
- JUGAR DE NUEVO: llama a `onRestart()`, incrementa una `key` que remonta `children`, vuelve a `idle` y quita la pausa.
- GUARDAR: estado `saving` (botón deshabilitado, `GUARDANDO…`), guarda `av_player_name`, `saved` solo con `ok: true`, `error` muestra `NO SE PUDO GUARDAR` y reactiva el botón. Deshabilitado si el nombre recortado está vacío. Input en mayúsculas, máximo 10 caracteres.

Convenciones:

- Coordenadas lógicas 800×600, origen arriba a la izquierda. El canvas tiene `width=800 height=600` y se escala por CSS al 100 % de `.crt-screen`, que ya es 4:3.
- El pozo ocupa 300×600 centrado (`BOARD_X = 250`). A la derecha, el recuadro SIGUIENTE (120×120) con la etiqueta `SIGUIENTE`, el único texto que dibuja el canvas.
- `dt` en segundos con tope 0,05 s; `dropAccum` acumula `dt` y se pone a 0 al bajar una fila (como el original).
- Glow neón con `shadowBlur` / `shadowColor` solo en la pieza activa y en los marcos. Bloques fijados y fantasma sin `shadowBlur`; cada bloque lleva un brillo superior de 4 px `rgba(255,255,255,0.12)` como el original.

---

## Estructura de archivos

| Archivo                                             | Tipo       | Contenido                                                                                                          |
| --------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------ |
| `app/games/actions.ts`                              | nuevo      | `saveScoreAction` compartida (mismo contrato)                                                                      |
| `app/games/asteroids/play/actions.ts`               | eliminado  | sustituido por `app/games/actions.ts`                                                                              |
| `components/games/GameShell.tsx`                    | nuevo      | HUD, pausa (botón, `P`, `Escape`, visibilidad), CRT, leyenda y modal con estados de guardado                       |
| `app/games/asteroids/play/page.tsx`                 | modificado | usa `GameShell`; pasa `paused={paused \|\| over}` a `AsteroidsGame`                                                |
| `lib/blockfall/constants.ts`                        | nuevo      | dimensiones, piezas, puntuación, tiempos y `PALETTE`                                                               |
| `lib/blockfall/entities.ts`                         | nuevo      | funciones puras: `createBoard`, `randomPiece`, `collide`, `rotateCW`, `merge`, `clearLines`, `ghostY`, `drawBlock` |
| `lib/blockfall/engine.ts`                           | nuevo      | estado, input, `update`, `draw`, bucle y `createBlockfallEngine`                                                   |
| `components/games/BlockfallGame.tsx`                | nuevo      | monta/destruye el motor, sincroniza `paused` y `over`                                                              |
| `app/games/blockfall/play/page.tsx`                 | nuevo      | `dynamic(..., { ssr: false })` + `GameShell` con Líneas y Nivel                                                    |
| `supabase/migrations/<timestamp>_add_blockfall.sql` | nuevo      | insert en `games`                                                                                                  |
| `app/globals.css`                                   | modificado | estilos de la leyenda y del estado de error del modal                                                              |

`components/games/AsteroidsGame.tsx` no se modifica.

---

## Implementation plan

1. Crear `app/games/actions.ts` con el contenido de `app/games/asteroids/play/actions.ts`, eliminar este último y actualizar el import de la página de asteroids. Verificación: `npx tsc --noEmit` y guardar una partida de asteroids.
2. Extraer `components/games/GameShell.tsx` con el HUD, los botones, el CRT, el overlay de pausa y el modal tal y como están hoy, y migrar `app/games/asteroids/play/page.tsx` (stats Vidas y Nivel, `paused={paused || over}`). Verificación manual: asteroids se juega, pausa y guarda igual que antes.
3. Añadir a `GameShell` los estados `SaveState` (`saving` / `saved` / `error`), el botón deshabilitado con nombre vacío y el `blur()` de PAUSA y FIN. Verificación manual: guardar en asteroids muestra `GUARDANDO…` y después `▸ PUNTUACIÓN GUARDADA_`.
4. Añadir a `GameShell` las teclas `P` / `Escape`, la pausa por `visibilitychange`, el texto `PULSA P O REANUDAR PARA CONTINUAR` y la leyenda bajo el CRT (asteroids: `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA`). Verificación manual en asteroids.
5. Crear la migración con `npx supabase migration new add_blockfall`, aplicarla con el MCP (`apply_migration`) y reiniciar `npm run dev`. Verificación: `execute_sql` → `select id from games` incluye `blockfall`; `/games` muestra la tarjeta con `.cover-tetro` y `/games/blockfall` muestra `SIN REGISTROS`.
6. Crear `lib/blockfall/constants.ts` y `lib/blockfall/entities.ts` portando las funciones del original como funciones puras que reciben el tablero (sin globals). Verificación: `npx tsc --noEmit`.
7. Crear `lib/blockfall/engine.ts`: estado, `keydown` (sin `P`, que es de `GameShell`), caída por acumulador, puntuación, niveles, `draw` del pozo, fantasma, pieza activa y recuadro SIGUIENTE, y `onStats` solo en cambios. Listeners quitados en `destroy`. Verificación: `npx tsc --noEmit`.
8. Crear `components/games/BlockfallGame.tsx`: `useEffect` con `createBlockfallEngine` y cleanup `destroy()`, callbacks en refs, `paused` → `pause()`/`resume()` y `over` → `end()`. Verificación: `npx tsc --noEmit`.
9. Crear `app/games/blockfall/play/page.tsx` con `GameShell`, `gameId="blockfall"`, `title="BLOCKFALL"`, stats Líneas (`toLocaleString("es-ES")`) y Nivel (`padStart(2, "0")`) y la leyenda. Verificación manual: `/games/blockfall/play` se juega de principio a fin y guarda.
10. Estilos de la leyenda bajo el CRT y del mensaje `NO SE PUDO GUARDAR` en `app/globals.css` con `/frontend-design`. Verificación manual en escritorio y ancho móvil.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `select id from games` incluye `blockfall`.
- [ ] `/games` muestra la tarjeta BLOCKFALL con la portada `.cover-tetro`; `/games/blockfall` muestra su ficha y `SIN REGISTROS` si no hay puntuaciones.
- [ ] `/games/blockfall/play` muestra el canvas dentro del CRT y se juega con el teclado.
- [ ] Con la página más alta que la ventana, `←`, `→`, `↑`, `↓` y `Espacio` no desplazan la página.
- [ ] El HUD React muestra Puntuación, Líneas y Nivel reales del motor; el canvas no dibuja puntuación, líneas, nivel ni `GAME OVER`.
- [ ] PAUSA, `P` y `Escape` pausan y reanudan; en pausa la pieza no cae, las teclas de juego no hacen nada y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, `Espacio` hace caída instantánea y no vuelve a pausar.
- [ ] Perder abre el modal FIN DEL JUEGO con la puntuación final real; FIN lo abre con la puntuación actual y el juego deja de responder.
- [ ] Escribir iniciales con espacios en el input del modal funciona, y pulsar `P` dentro del input no pausa.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'blockfall'`, el nombre en mayúsculas y la puntuación final (comprobado con `execute_sql`).
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y un doble clic no crea dos filas.
- [ ] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [ ] Con el nombre vacío o solo espacios, el botón GUARDAR PUNTUACIÓN está deshabilitado.
- [ ] Tras guardar, recargar `/games/blockfall` y `/hall-of-fame` muestra la nueva puntuación (pestaña BLOCKFALL).
- [ ] JUGAR DE NUEVO cierra el modal y empieza una partida con tablero vacío, Puntuación 0, Líneas 0 y Nivel 01.
- [ ] Salir con SALIR y volver a entrar no duplica la velocidad de caída ni los movimientos por tecla.
- [ ] La leyenda `← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA` aparece bajo el CRT.
- [ ] La consola del navegador no muestra errores durante una partida completa.

Piezas comunes:

- [ ] `app/games/asteroids/play/actions.ts` ya no existe y `grep -rn "asteroids/play/actions" app components` no devuelve coincidencias.
- [ ] Asteroids usa `GameShell` y su modal tiene los estados `saving` / `saved` / `error`.
- [ ] En `/games/asteroids/play` la nave, los disparos, las vidas, el nivel y el guardado funcionan igual que antes; además `P` / `Escape` pausan y se ve su leyenda.
- [ ] En asteroids, FIN detiene el juego detrás del modal (no sigue moviéndose).

Propios de BLOCKFALL:

- [ ] Al empezar, el pozo está vacío, hay una pieza en la parte superior y otra distinta o igual en el recuadro SIGUIENTE.
- [ ] Al fijar una pieza, la que estaba en SIGUIENTE pasa a caer y SIGUIENTE muestra una nueva.
- [ ] `←` y `→` mueven la pieza una columna y no la dejan salir del pozo ni atravesar bloques.
- [ ] Mantener `←` pulsado mueve la pieza varias columnas seguidas.
- [ ] `↑` y `X` rotan la pieza en sentido horario; pegada a la pared, la rotación desplaza la pieza para que quepa o no ocurre.
- [ ] `↓` baja la pieza una fila y suma 1 punto; en el fondo, la fija.
- [ ] `Espacio` lleva la pieza a la posición de la pieza fantasma, suma 2 puntos por fila recorrida y la fija.
- [ ] La pieza fantasma se ve semitransparente justo donde aterrizará la pieza.
- [ ] Con nivel 1, completar 1, 2, 3 o 4 líneas de golpe suma 100, 300, 500 u 800 puntos; con nivel 2, el doble.
- [ ] Las filas completas desaparecen, las de arriba bajan y Líneas aumenta en el número de filas limpiadas.
- [ ] Al llegar a 10 líneas, Nivel pasa a 02 y la caída automática se acelera (de 1,00 s a 0,91 s por fila).
- [ ] La tuerca (anillo gris de 3×3 con hueco) aparece en las partidas y deja un hueco al fijarse.
- [ ] Cada tipo de pieza tiene su color de `PALETTE.pieces` y la pieza activa tiene glow.
- [ ] Cuando la pieza nueva no cabe al aparecer, se abre el modal FIN DEL JUEGO y el juego deja de responder.

---

## Decisions

- **Sí:** id `blockfall` y título `BLOCKFALL`. Slug en inglés coherente con `asteroids`.
- **No:** id `tetris` / título `TETRIS`. Es una marca comercial de un juego concreto; el género se porta con nombre propio.
- **Sí:** `cat` PUZZLE, `color` cyan. Es el primer puzzle del catálogo y el cyan es el color base del Vault.
- **Sí:** reutilizar `.cover-tetro`. Ya representa bloques de colores; no hace falta CSS de portada.
- **No:** portada nueva `.cover-blockfall`. Trabajo extra sin ganancia clara.
- **Sí:** canvas lógico 800×600 con el pozo centrado y SIGUIENTE en el canvas. Llena el 4:3 del CRT sin bandas negras.
- **No:** letterbox de 300×600 con SIGUIENTE en el HUD React. Deja dos tercios del CRT vacíos y saca la vista previa del juego.
- **Sí:** HUD con Líneas y Nivel. Son las cifras del panel original.
- **No:** mostrar la velocidad de caída. Se deduce del nivel.
- **Sí:** paleta neón extendida (4 neones + violeta, naranja y azul + gris metálico para la tuerca). Distingue las 8 piezas y reutiliza los colores de `.cover-tetro`.
- **No:** solo los 4 neones repetidos ni un único color por estado. Las piezas dejarían de distinguirse.
- **Sí:** mantener la tuerca con 8 piezas equiprobables. Es la variación propia de la referencia.
- **Sí:** aleatorio puro. Port fiel al original.
- **No:** bolsa de piezas. Cambia la jugabilidad; si llega, en otra spec.
- **Sí:** controles del original con autorepeat del sistema. Port fiel y sin estado de teclas extra.
- **No:** DAS/ARR propios. Se deja para otra spec si la sensación varía demasiado entre equipos.
- **Sí:** `P`, `Escape` y `visibilitychange` en `GameShell` para todos los juegos. Se escriben una vez y asteroids gana la pausa por teclado como mejora deliberada.
- **No:** gestionarlos en cada `<Game>Game.tsx`. Duplicaría la lógica en cada juego.
- **Sí:** `GameShell` recibe `score` y `stats` de la página, y pasa `paused` / `over` / `onGameOver` al juego por render prop. Cada juego tiene stats distintas y la página es quien las conoce.
- **Sí:** reinicio remontando el juego con `key`. Evita exponer `restart()` por `ref` desde cada componente.
- **Sí:** asteroids recibe `paused={paused || over}` sin tocar `AsteroidsGame.tsx`. FIN deja de mover el juego detrás del modal con el mínimo cambio.
- **No:** quitar el HUD que asteroids dibuja en su canvas ni moverlo a `lib/asteroids/`. Fuera del alcance de esta spec.
- **Sí:** motor TypeScript sin React en `lib/blockfall/`, como el patrón de la SPEC 05.
- **No:** cargar el `game.js` original con `<Script>`. Usa globals y el DOM, no se limpia al navegar y no está tipado.
- **Sí:** el leaderboard reutiliza `getTopScores`, la ficha y el Salón sin código nuevo.
- **No:** HUD, PAUSA ni `GAME OVER` en el canvas. Duplicarían el HUD y los overlays React.
- **No:** tema claro/oscuro del original. El Vault tiene una sola estética.
- **Sí:** glow solo en la pieza activa y los marcos. 200 bloques con `shadowBlur` cada frame es caro.
- **Sí:** textos `short` y `long` propuestos, que mencionan la tuerca.

---

## Risks

| Riesgo                                                                     | Mitigación                                                                                                        |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `StrictMode` monta el efecto dos veces y deja dos bucles                   | `destroy()` cancela rAF y quita listeners; el cleanup siempre lo llama.                                           |
| `Espacio`/flechas activan botones con foco o desplazan la página           | `blur()` en PAUSA/FIN; `preventDefault` solo en teclas del juego fuera de inputs.                                 |
| `P` pausa mientras se escriben iniciales                                   | `GameShell` ignora `P`/`Escape` con foco en `input`/`textarea` o con el modal abierto.                            |
| Guardar antes de aplicar la migración falla por FK                         | La migración (paso 5) va antes de crear el juego y de probar el guardado.                                         |
| El juego nuevo no aparece por la caché de `games` (`cacheLife("hours")`)   | Reiniciar `npm run dev` tras aplicar la migración.                                                                |
| Extraer `GameShell` rompe asteroids                                        | Pasos 2–4 separados, cada uno con verificación manual de asteroids antes de seguir.                               |
| El autorepeat del sistema varía entre equipos (retardo de ~250–500 ms)     | Se acepta como en el original; DAS propio queda fuera de alcance.                                                 |
| La cuadrícula fina (0,06 de opacidad) se pierde bajo las scanlines del CRT | Ajustar la opacidad de `PALETTE.grid` en el paso 7 si no se ve; los marcos con glow delimitan el pozo igualmente. |
| La tuerca genera huecos imposibles de rellenar y partidas muy cortas       | Es el comportamiento del original; se acepta. Cambiar su probabilidad sería otra spec.                            |

---

## What is **not** in this spec

- Controles táctiles o botones en pantalla.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida, selector de dificultad y tema claro.
- DAS/ARR propios, bolsa de piezas, _hold_, _lock delay_ y rotación antihoraria.
- Animación de limpieza de líneas.
- Quitar el HUD del canvas de asteroids.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
