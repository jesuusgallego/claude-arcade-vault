# SPEC JAM — SHARDFALL (variante B: Supervivencia)

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-09
> **Objective:** Crear SHARDFALL, un juego de esquivar lluvias de cristales con patrones, como motor TypeScript en canvas vectorial neón dentro de `/games/shardfall/play`: supervivencia continua de una sola vida, salvas telegrafadas, dash con recarga y un multiplicador que se alimenta de near-miss encadenados, con su fila en el catálogo de Supabase y su ranking real.

---

## Por qué existe esta spec

El tema del jam es **SHARD RAIN: esquiva lluvias de cristales con patrones; bonus por near-miss y multiplicador sin roces**. SHARDFALL lo convierte en un único juego jugable:

- **Lluvias con patrones:** un director lanza salvas de cuatro patrones (columnas, dispersión, cortina con hueco y barrido). Cada salva se **telegrafa** 0,7 s con marcas en el borde superior, así que el patrón se lee antes de llegar.
- **Bonus por near-miss:** pasar a 18 px o menos del borde de un cristal sin tocarlo da 50 puntos × multiplicador y recarga 0,25 s el dash.
- **Multiplicador sin roces:** «roce» es un golpe. Un solo golpe mata, así que cada segundo vivo cuenta; el multiplicador (×1–×10) sube con la **racha de near-miss** y decae si pasan 5 s sin rozar nada.

**Qué distingue a la variante B:** partida **continua, de una sola vida y sin final**. La nave se mueve solo en horizontal por el carril inferior, tiene un **dash** (`Espacio`) y la dificultad crece por tramos de 20 s. El multiplicador premia el **riesgo** (rozar cristales a propósito), no la seguridad. La variante A es una partida por oleadas con 3 vidas y final.

SHARDFALL sigue el patrón de las SPEC 05, 07, 08 y 09: el motor no usa React, dibuja en un canvas y emite eventos a React. React se encarga del HUD, la pausa, el modal y el guardado. Las piezas comunes (`components/games/GameShell.tsx` y `app/games/actions.ts`) ya existen: esta spec solo las **usa**. Es un diseño propio, sin nombres, arte ni niveles de ningún juego comercial.

---

## Scope

**In:**

- Motor de SHARDFALL en TypeScript, sin React, en `lib/shardfall/`, diseñado en esta spec:
  - Área lógica de 800×600. Fases del motor: `ready` (quieto), `playing` y `gameover`.
  - Nave: rombo con hitbox circular de radio 7 px, en el carril y = 552, empieza en x = 400.
  - Controles:
    - `←` `→` y `A` `D` mueven la nave a 380 px/s por el carril, limitada a x ∈ [16, 784].
    - `Espacio` hace un dash (ver más abajo).
    - En `ready`, la primera tecla de movimiento o `Espacio` arranca la partida.
  - Dash:
    - Desplaza la nave 140 px en 0,1 s (1400 px/s) en la última dirección horizontal pulsada (derecha al empezar), limitado a los bordes.
    - Invulnerable durante 0,15 s desde el inicio del dash.
    - Recarga de 1,2 s desde el inicio del dash; no se puede encadenar. Mantener `Espacio` no repite el dash (se ignora `event.repeat`).
    - Durante el desplazamiento el movimiento normal se ignora.
    - Cada near-miss reduce la recarga restante en 0,25 s (mínimo 0).
  - Cristales:
    - Cada cristal es un rombo vectorial con radio visual `r` y hitbox circular de radio `0,8 × r`.
    - Nacen en y = −24 con `vx = 0` y caen en vertical; se eliminan al pasar de y = 624.
    - Velocidad: `230 × factor del patrón × tramo` px/s, con `tramo = min(1,8, 1 + 0,05 × tier)`.
  - Director y dificultad:
    - `tier = floor(tiempo / 20)` (tiempo en segundos de partida en `playing`).
    - La primera salva se inicia en t = 1,0 s; cada salva siguiente se inicia `max(0,9, 2,2 − 0,15 × tier)` s después de la anterior. Las salvas pueden solaparse.
    - Cada salva elige un patrón al azar ponderado entre los disponibles en ese tier (ver Data model).
  - Telegrafiado: desde que se inicia una salva, una marca magenta (triángulo ▼ de 14 px en y = 14) señala la columna `x` de cada cristal o flujo; su opacidad sube de 0,25 a 1 durante 0,7 s y desaparece cuando nace el primer cristal de esa columna. Ningún cristal nace antes de 0,7 s tras el inicio de su salva.
  - Muerte: un cristal que toca la hitbox de la nave (distancia entre centros < 7 + hitbox del cristal) fuera del dash termina la partida. No hay vidas. La nave se dibuja en `--magenta` en el último frame y aparece un anillo de impacto.
  - Near-miss:
    - Hay near-miss cuando un cristal entra en la banda `7 + hitbox + 18` px de la nave sin tocarla y sale de ella (o es eliminado) sin haberla tocado.
    - Cada cristal da como máximo un near-miss.
    - Suma `50 × multiplicador` (el valor antes de aplicar este near-miss), añade 1 a la racha, recarga 0,25 s el dash y muestra un anillo amarillo en la nave.
  - Multiplicador por racha:
    - `racha` entero de 0 a 18. `multiplicador = min(10, 1 + floor(racha / 2))`.
    - Si pasan 5 s sin near-miss, la racha baja 2 (mínimo 0) y el contador de 5 s vuelve a 0. Un near-miss también reinicia ese contador.
  - Puntuación:
    - Supervivencia: cada 0,5 s en `playing`, `5 × multiplicador`.
    - Near-miss: `50 × multiplicador`.
    - No hay puntos por cristal esquivado ni bonus de final: la partida solo acaba al morir o con FIN.
    - La puntuación se limita a 10 000 000.
  - Fin de partida: morir o pulsar FIN abren el modal (`onGameOver`).
- Render vectorial neón con la paleta del Vault (ver Data model). No usa sprites, imágenes ni assets.
- `components/games/ShardfallGame.tsx`, que monta y destruye el motor.
- Página `app/games/shardfall/play/page.tsx` con `GameShell` y un HUD con Puntuación, Multiplicador (`×N`), Rozes (near-miss totales) y Tiempo (`m:ss`).
- Pausa con botón, `P`, `Escape` y automática al ocultar la pestaña (ya la da `GameShell`).
- GUARDAR PUNTUACIÓN usa `saveScoreAction` con `gameId: "shardfall"`.
- Leyenda bajo el CRT: `← → / AD MOVER · ESPACIO DASH · P PAUSA`.
- Migración que inserta `shardfall` en `public.games`.
- Portada nueva: `.cover-shardfall` en `app/globals.css` con el SVG `public/covers/shardfall.svg`.

**Out of scope (para specs futuras):**

- Vidas, escudos, bombas y power-ups.
- Movimiento vertical de la nave.
- Dash en varias direcciones o con más cargas.
- Fases de jefe y cristales que persiguen o se curvan.
- Patrones por semilla y selector de dificultad.
- Controles táctiles, ratón o botones en pantalla.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida.
- Tests automatizados.

---

## Data model

### Catálogo

```sql
-- supabase/migrations/<timestamp>_add_shardfall.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'shardfall', 'SHARDFALL', 'Esquiva la lluvia de cristales.',
  'Una nave, un carril y una lluvia de cristales de neón que no se acaba. Cada salva se anuncia con marcas en el borde superior: léelas y esquiva. Rozar un cristal sin tocarlo da puntos y sube tu multiplicador hasta ×10, y el dash te salva en el último instante. Un solo golpe termina la partida.',
  'ARCADE', 'cover-shardfall', 'cyan'
);
```

No se crean tablas ni columnas. `scores` y el leaderboard se reutilizan tal cual (SPEC 06).

### API del motor

```ts
// lib/shardfall/engine.ts
export type ShardfallStats = {
  score: number;
  multiplier: number; // 1–10
  grazes: number; // near-miss totales de la partida
  time: number; // segundos enteros en playing
};

export type ShardfallCallbacks = {
  /** Solo cuando cambia score, multiplier, grazes o time; nunca en cada frame. */
  onStats(stats: ShardfallStats): void;
  /** Una vez por partida: al morir o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type ShardfallEngine = {
  pause(): void; // detiene update e input y vacía las teclas pulsadas; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // score 0, ×1, tiempo 0, fase ready
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

export function createShardfallEngine(
  canvas: HTMLCanvasElement,
  callbacks: ShardfallCallbacks,
): ShardfallEngine;
```

Estado interno (no exportado):

```ts
type Phase = "ready" | "playing" | "gameover";
type PatternId = "columns" | "scatter" | "curtain" | "sweep";
type Shard = {
  x: number;
  y: number;
  vy: number;
  r: number;
  hit: number; // hit = SHARD_HIT_FACTOR × r
  color: string;
  inBand: boolean;
  grazed: boolean;
};
type Pending = { t: number; x: number; vy: number; r: number; color: string }; // t = s desde el inicio de la salva
type Salvo = {
  elapsed: number;
  pending: Pending[];
  marks: { x: number; firstT: number }[];
};
type Ring = {
  x: number;
  y: number;
  color: string;
  elapsed: number;
  duration: number;
  rFrom: number;
  rTo: number;
};
// player {x, facing: -1 | 1, dashLeft, dashDir, dashCd, invuln}, keys: Set<string>
// shards: Shard[], salvos: Salvo[], rings: Ring[]
// score, time, tier, nextSalvoIn, chain, grazes, grazeIdle, surviveAcc,
// phase, paused, lastTime, rafId, gameOverFired
```

### Patrones (`lib/shardfall/entities.ts`)

`buildSalvo(pattern, tier): Salvo` crea los cristales pendientes. Velocidad de cada uno: `vy = BASE_SPEED × factor × min(TIER_SPEED_MAX, 1 + TIER_SPEED_STEP × tier)`. Toda salva empieza con `t ≥ TELEGRAPH` (0,7 s).

| Patrón    | Disponible desde | Peso | Factor | `r` | Color   | Generación                                                                                                                                                                                |
| --------- | ---------------- | ---- | ------ | --- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columns` | tier 0           | 30   | 1,2    | 11  | magenta | 3 flujos con `x` aleatorio en [40, 760], separados al menos 120 px entre sí. Cada flujo: 7 cristales con `t = 0,7 + 0,12 × s` (s = 0–6).                                                  |
| `scatter` | tier 0           | 30   | 1,15   | 10  | ice     | 8 cristales con `x` aleatorio en [20, 780], separados al menos 70 px entre sí, con `t = 0,7 + 0,075 × i` (i = 0–7).                                                                       |
| `curtain` | tier 1           | 20   | 0,9    | 12  | cyan    | 14 columnas en `x = 28 + 56k` (k = 0–13) salvo 3 consecutivas (hueco de 168 px; inicio aleatorio en 0–11). Todos con `t = 0,7`.                                                           |
| `sweep`   | tier 2           | 20   | 1,0    | 12  | cyan    | Igual que `curtain` (hueco de 3 columnas, inicio aleatorio en 0–11) pero con `t = 0,7 + 0,07 × orden`. `orden = k` (izquierda a derecha) o `13 − k` (derecha a izquierda), 50 % cada uno. |

Selección: se suman los pesos de los patrones disponibles en el tier actual y se elige con `Math.random()`. En el tier 0 solo hay `columns` y `scatter` (50 % / 50 %); en el tier 1, 30/30/20 sobre 80; desde el tier 2, 30/30/20/20 sobre 100.

Marcas: una por cada `x` distinta de la salva; `firstT` es el `t` más bajo de esa `x`.

Alcanzabilidad: el peor hueco de `curtain` o `sweep` queda a 740 px de la nave. Los cristales tardan `(552 + 24) / (230 × 0,9) ≈ 2,8 s` en llegar al carril desde su nacimiento, más 0,7 s de telegrafiado: la nave recorre 380 × 3,5 = 1330 px, y además tiene el dash.

### Constantes

```ts
// lib/shardfall/constants.ts
export const W = 800;
export const H = 600;
export const MAX_DT = 0.05; // s
export const SUBSTEP = 1 / 120; // s, paso máximo de movimiento y golpes

export const PLAYER_R = 7; // hitbox, px
export const PLAYER_Y = 552;
export const PLAYER_X0 = 400;
export const PLAYER_MIN_X = 16;
export const PLAYER_MAX_X = 784;
export const PLAYER_SPEED = 380; // px/s

export const DASH_DIST = 140; // px
export const DASH_TIME = 0.1; // s
export const DASH_IFRAMES = 0.15; // s
export const DASH_COOLDOWN = 1.2; // s
export const DASH_GRAZE_REFUND = 0.25; // s

export const TELEGRAPH = 0.7; // s
export const MARK_SIZE = 14; // px
export const MARK_Y = 14; // px
export const MARK_ALPHA_FROM = 0.25;

export const SHARD_HIT_FACTOR = 0.8;
export const SPAWN_Y = -24;
export const CULL_Y = 624;
export const BASE_SPEED = 230; // px/s
export const TIER_LEN = 20; // s
export const TIER_SPEED_STEP = 0.05;
export const TIER_SPEED_MAX = 1.8;

export const FIRST_SALVO = 1.0; // s
export const SALVO_BASE = 2.2; // s
export const SALVO_DEC = 0.15; // s menos por tier
export const SALVO_MIN = 0.9; // s

export const GRAZE_RANGE = 18; // px más allá de la suma de hitboxes
export const GRAZE_POINTS = 50; // × multiplicador
export const SURVIVE_TICK = 0.5; // s
export const SURVIVE_POINTS = 5; // × multiplicador
export const MULT_MAX = 10;
export const GRAZES_PER_STEP = 2;
export const MAX_CHAIN = 18;
export const CHAIN_IDLE = 5; // s sin near-miss para decaer
export const CHAIN_DECAY = 2;
export const MAX_SCORE = 10_000_000;

export const RING_GRAZE = { duration: 0.25, rFrom: 10, rTo: 30 } as const; // px
export const RING_HIT = { duration: 0.3, rFrom: 8, rTo: 44 } as const; // px

export const PALETTE = {
  bg: "#000",
  grid: "rgba(0, 245, 255, 0.05)", // líneas de fondo
  frame: "rgba(0, 245, 255, 0.25)", // borde del área
  lane: "rgba(0, 255, 136, 0.18)", // línea del carril en y = 552
  player: "#00ff88", // --green
  playerHit: "#ff006e", // --magenta, nave tras morir
  dashReady: "#00ff88", // arco completo alrededor de la nave
  dashCharging: "rgba(0, 255, 136, 0.35)", // arco parcial durante la recarga
  mark: "#ff006e", // --magenta, marcas de telegrafiado
  cyan: "#00f5ff", // --cyan, cristales cyan
  magenta: "#ff006e", // --magenta, cristales magenta
  ice: "#9fe9ff", // cristales hielo
  graze: "#f5ff00", // --yellow, anillo de near-miss
  hitRing: "#ff006e", // --magenta, anillo de impacto
} as const;
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba a la izquierda. El canvas tiene `width=800 height=600` y se escala por CSS al 100 % de `.crt-screen` (4:3, sin letterbox).
- `dt` en segundos con tope de 0,05 s. El movimiento y la detección de golpes se dividen en `ceil(dt / SUBSTEP)` subpasos iguales. Los temporizadores (director, racha, dash, telegrafiado) avanzan con `dt` completo.
- Orden por frame: teclas y dash → mover nave → director (`nextSalvoIn`, salvas, nacimientos) → mover cristales → golpes y bandas de near-miss → eliminar los que pasaron de `CULL_Y` (con near-miss pendiente) → racha y multiplicador → puntos de supervivencia → `time` y `tier` → anillos.
- La nave no puede recibir golpes mientras `invuln > 0` (dash). Durante el dash sí se conceden near-miss.
- Teclas por `event.code` (`ArrowLeft`, `KeyA`, `Space`…). `preventDefault` en `←` `→` `A` `D` `Espacio` y solo si `event.target` no es `input`/`textarea`. En `gameover` se ignoran las teclas. `pause()` vacía `keys`. El dash se dispara en `keydown` con `event.repeat === false`.
- `facing` se actualiza con la última tecla horizontal pulsada (−1 izquierda, 1 derecha).
- Formas: nave = rombo de 9 px de semialtura y 7 de semianchura con núcleo de 2 px; cristal = rombo alargado de semialtura `r × 1,5` y semianchura `r × 0,7`, vertical. Tras un dash se dibujan 3 imágenes fantasma de la nave en la trayectoria, con opacidad 0,5 / 0,3 / 0,15, durante `DASH_IFRAMES`.
- Indicador de recarga del dash: arco de 2 px de grosor y radio 16 px alrededor de la nave. Lleno en `dashReady` y proporcional a `1 − dashCd / DASH_COOLDOWN` mientras recarga.
- Glow neón con `shadowBlur` / `shadowColor`: fuerte en la nave y los anillos; medio (8) en los cristales y las marcas, agrupados por color.
- El canvas dibuja fondo, rejilla de 50 px, marco, línea del carril, marcas, cristales, nave, arco de dash y anillos. No dibuja ningún texto.

---

## Estructura de archivos

| Archivo                                             | Tipo       | Contenido                                                                                                                                                                                                         |
| --------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/shardfall/constants.ts`                        | nuevo      | área, nave, dash, telegrafiado, cristales, director, near-miss, multiplicador y `PALETTE`                                                                                                                         |
| `lib/shardfall/entities.ts`                         | nuevo      | funciones puras: `salvoInterval(tier)`, `tierSpeed(tier)`, `pickPattern(tier)`, `buildSalvo`, `multiplierFor(chain)`, `hitTest`, `bandTest`, `drawBackdrop`, `drawMarks`, `drawShards`, `drawPlayer`, `drawRings` |
| `lib/shardfall/engine.ts`                           | nuevo      | estado, teclado, dash, director, `update`, `draw`, bucle y `createShardfallEngine`                                                                                                                                |
| `components/games/ShardfallGame.tsx`                | nuevo      | monta/destruye el motor y sincroniza `paused` y `over`                                                                                                                                                            |
| `app/games/shardfall/play/page.tsx`                 | nuevo      | `dynamic(..., { ssr: false })` + `GameShell` con Multiplicador, Rozes y Tiempo                                                                                                                                    |
| `supabase/migrations/<timestamp>_add_shardfall.sql` | nuevo      | insert en `games`                                                                                                                                                                                                 |
| `public/covers/shardfall.svg`                       | nuevo      | portada vectorial 640×480                                                                                                                                                                                         |
| `app/globals.css`                                   | modificado | solo se añade `.cover-shardfall`, junto a `.cover-snake`                                                                                                                                                          |

`GameShell.tsx`, `app/games/actions.ts`, asteroids, blockfall, brickstorm y snake no se modifican.

---

## Implementation plan

1. Crear la migración con `npx supabase migration new add_shardfall`, aplicarla con el MCP (`apply_migration`) y reiniciar `npm run dev`. Verificación: `execute_sql` → `select id from games` incluye `shardfall`.
2. Crear `public/covers/shardfall.svg` (viewBox 640×480, fondo `#05050f` con degradado radial cyan, rejilla tenue, 3 flujos de cristales rombo en cyan y magenta cayendo con glow, marcas magenta ▼ arriba, una nave verde sobre una línea de carril abajo y un anillo amarillo a su alrededor, y scanlines como `snake.svg`) y añadir a `app/globals.css`, justo tras `.cover-snake`, `.cover-shardfall { background: #05050f url("/covers/shardfall.svg") center / cover no-repeat; }`. El estilo se revisa con `/frontend-design`. Verificación: `/games` muestra la tarjeta con su portada.
3. Crear `lib/shardfall/constants.ts`. Verificación: `npx tsc --noEmit`.
4. Crear `lib/shardfall/entities.ts`: intervalo y velocidad por tier, selección ponderada, `buildSalvo`, multiplicador por racha, pruebas de golpe y de banda, y funciones de dibujo que reciben `ctx`. Verificación: `npx tsc --noEmit`.
5. Crear `lib/shardfall/engine.ts`:
   - Fases `ready` / `playing` / `gameover`.
   - Teclado por `event.code`, dash con `event.repeat`, `preventDefault` solo en las teclas del juego y fuera de `input` / `textarea`.
   - Director con salvas solapadas y marcas, subpasos de movimiento, golpes, near-miss, racha con decaimiento, supervivencia y tiempo.
   - `onStats` solo cuando hay cambios; `pause()` vacía las teclas; `destroy()` quita los listeners.

   Verificación: `npx tsc --noEmit`.

6. Crear `components/games/ShardfallGame.tsx` como `SnakeGame.tsx`: `useEffect` con `createShardfallEngine` y cleanup `destroy()`, callbacks en refs, `paused` → `pause()` / `resume()` y `over` → `end()`. Verificación: `npx tsc --noEmit`.
7. Crear `app/games/shardfall/play/page.tsx` con `GameShell`:
   - `gameId="shardfall"` y `title="SHARDFALL"`.
   - Stats Multiplicador (`×${multiplier}`, clase `mult`), Rozes (`String(grazes)`, clase `grazes`) y Tiempo (`m:ss`, con segundos a dos dígitos, clase `time`).
   - La leyenda.

   Verificación manual: `/games/shardfall/play` se juega hasta morir y guarda.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `select id from games` incluye `shardfall`.
- [ ] `/games` muestra la tarjeta SHARDFALL con la portada `.cover-shardfall`; `/games/shardfall` muestra su ficha y `SIN REGISTROS` si no hay puntuaciones.
- [ ] `/games/shardfall/play` muestra el canvas dentro del CRT y se juega con el teclado.
- [ ] Con la página más alta que la ventana, `←` `→` y `Espacio` no desplazan la página.
- [ ] El HUD React muestra la Puntuación, el Multiplicador, los Rozes y el Tiempo reales del motor; el canvas no dibuja texto, HUD ni `GAME OVER`.
- [ ] PAUSA, `P` y `Escape` pausan y reanudan. En pausa nada se mueve (ni cristales ni nave ni cuenta atrás de las marcas), las teclas no mueven la nave ni lanzan el dash y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, las teclas del juego (incluido `Espacio`) no reactivan el botón.
- [ ] Morir abre el modal FIN DEL JUEGO con la puntuación final real. FIN lo abre con la puntuación actual y el juego deja de responder.
- [ ] Escribir iniciales con espacios en el input del modal funciona, y pulsar `P`, `A` o `Espacio` dentro del input no pausa, mueve ni lanza el dash.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'shardfall'`, el nombre en mayúsculas y la puntuación final (comprobado con `execute_sql`).
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y un doble clic no crea dos filas.
- [ ] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [ ] Tras guardar, recargar `/games/shardfall` y `/hall-of-fame` muestra la nueva puntuación (pestaña SHARDFALL).
- [ ] JUGAR DE NUEVO cierra el modal y empieza una partida con Puntuación 0, ×1, 0 rozes, tiempo 0:00 y la nave quieta en x = 400.
- [ ] Salir con SALIR y volver a entrar no duplica la velocidad de los cristales ni la respuesta a las teclas.
- [ ] La leyenda `← → / AD MOVER · ESPACIO DASH · P PAUSA` aparece bajo el CRT.
- [ ] `/games/asteroids/play`, `/games/blockfall/play`, `/games/brickstorm/play` y `/games/snake/play` siguen funcionando igual (pausa, modal, guardado).
- [ ] La consola del navegador no muestra errores durante una partida completa.

Propios de SHARDFALL (variante B):

- [ ] Al entrar, la nave está quieta en (400, 552) y no cae nada hasta pulsar `←`, `→`, `A`, `D` o `Espacio`; la primera salva se inicia 1,0 s después.
- [ ] La nave se mueve solo en horizontal a 380 px/s y no sale de x ∈ [16, 784].
- [ ] `Espacio` desplaza la nave 140 px en 0,1 s hacia la última dirección pulsada (derecha si no se ha pulsado ninguna), sin salir de los bordes.
- [ ] Durante 0,15 s desde el inicio del dash, los cristales que tocan la nave no la matan.
- [ ] Un segundo `Espacio` antes de 1,2 s no hace dash; mantener `Espacio` pulsado no repite el dash.
- [ ] El arco alrededor de la nave está completo cuando el dash está listo y crece durante la recarga.
- [ ] Un near-miss reduce 0,25 s la recarga del dash restante.
- [ ] Cada salva muestra marcas magenta ▼ en el borde superior 0,7 s antes de que nazca su primer cristal, y la marca de cada columna desaparece cuando nace el primero de esa columna.
- [ ] En el tier 0 solo aparecen los patrones `columns` y `scatter`; `curtain` aparece desde los 20 s y `sweep` desde los 40 s.
- [ ] `columns` lanza 3 flujos de 7 cristales con al menos 120 px entre columnas; `scatter` lanza 8 cristales con al menos 70 px entre sí.
- [ ] `curtain` y `sweep` tienen un hueco de 3 columnas (168 px); en `sweep` el frente se desplaza de lado a lado en 0,91 s.
- [ ] Al inicio hay una salva cada 2,2 s; en el tier 3 (60 s) cada 1,75 s; desde el tier 9 (180 s) cada 0,9 s.
- [ ] La velocidad de los cristales en el tier 4 es 1,2 veces la del tier 0 (mismo patrón) y nunca supera 1,8 veces.
- [ ] Un cristal que toca la nave fuera del dash termina la partida, muestra un anillo magenta y la nave queda en magenta.
- [ ] Pasar a 18 px o menos de un cristal sin tocarlo suma `50 × multiplicador` al salir de la banda, suma 1 a Rozes, muestra un anillo amarillo y no se repite con el mismo cristal.
- [ ] Con racha 0 el multiplicador es ×1; con racha 2, ×2; con racha 18 o más, ×10 (la racha no pasa de 18).
- [ ] Tras 5 s sin near-miss, la racha baja 2; con racha 0 no baja de 0.
- [ ] Cada 0,5 s vivo se suman `5 × multiplicador` puntos (a ×1, 10 puntos por segundo).
- [ ] El Tiempo del HUD avanza de segundo en segundo y no cuenta durante la pausa ni antes de la primera tecla.
- [ ] La partida no tiene final: sigue mientras la nave no muera ni se pulse FIN.
- [ ] `onStats` solo se llama cuando cambia un valor (la puntuación cada 0,5 s, el tiempo cada segundo).

---

## Decisions

- **Sí:** id `shardfall` y título `SHARDFALL`. Es propio, sigue la familia de `blockfall` y no coincide con ningún nombre de `implemented-games.md`, `game-suggestions-to-do.md` ni otro jam. La propuesta previa `shard-rain` queda como concepto de origen, no como id.
- **Sí:** `cat` ARCADE y `color` cyan. El catálogo tiene ARCADE magenta y verde; cyan solo lo usa BLOCKFALL (PUZZLE), así que equilibra los colores.
- **Sí:** portada nueva `.cover-shardfall` con SVG propio. Ninguna portada existente representa cristales cayendo.
- **Sí:** supervivencia continua de una sola vida. Cada decisión pesa y el ranking se decide por cuánto se arriesga y se aguanta.
- **No:** oleadas con final ni vidas. Eso es la variante A.
- **Sí:** nave en un carril horizontal (y = 552). Simplifica el control a dos teclas más el dash y hace legibles los patrones verticales.
- **No:** movimiento vertical. Quitaría el valor del telegrafiado.
- **Sí:** dash de 140 px en 0,1 s con 0,15 s de invulnerabilidad y 1,2 s de recarga, acortada 0,25 s por near-miss. Es una salida de emergencia y además convierte el riesgo en recurso.
- **No:** dash en el aire con más cargas ni en ambos ejes. Añade complejidad sin que el carril lo necesite.
- **Sí:** telegrafiado de 0,7 s con marcas en el borde superior. Es la parte «patrones» del tema: el jugador los lee y los anticipa; sin él, un solo golpe sería injusto.
- **Sí:** director con 4 patrones ponderados que se desbloquean en los tiers 0, 1 y 2. Introduce variedad gradualmente.
- **Sí:** tramos de 20 s; velocidad `×(1 + 0,05 × tier)` con tope ×1,8 e intervalo de salvas `2,2 − 0,15 × tier` con mínimo 0,9 s. La dificultad llega a su techo en 180 s y a partir de ahí la partida se decide por habilidad.
- **Sí:** near-miss se concede al salir de la banda (o de la pantalla), una vez por cristal. Evita puntuar rozando algo que luego te mata.
- **Sí:** el near-miss alimenta una racha (0–18) que fija el multiplicador, y la racha decae 2 cada 5 s sin roces. Es la lectura de «multiplicador sin roces» de esta variante: hay que rozar para mantenerlo, y un golpe (el roce que cuenta) termina la partida.
- **No:** que el multiplicador suba solo con el tiempo. Eso es la variante A; aquí queremos premiar el riesgo.
- **Sí:** 5 puntos × multiplicador cada 0,5 s y 50 × multiplicador por near-miss. Sobrevivir da una base y rozar aporta el salto.
- **No:** puntos por cristal esquivado ni bonus de final. Una partida sin final no los necesita.
- **Sí:** hitbox circular de 7 px y cristales de hitbox `0,8 × r`, con subpasos de 1/120 s. El choque es justo y el dash (1400 px/s) no atraviesa cristales sin comprobarlos.
- **Sí:** `Math.random()` sin semilla para posiciones y huecos. Mismo criterio que SNAKE.
- **Sí:** motor TypeScript sin React en `lib/shardfall/`.
- **Sí:** usar `GameShell` y `saveScoreAction` sin modificarlos.
- **Sí:** el leaderboard reutiliza `getTopScores`, la ficha y el Salón sin código nuevo.
- **No:** HUD, PAUSA, `GAME OVER` ni textos en el canvas. Duplicarían el HUD y los overlays de React. El arco del dash y las marcas son gráficos, no texto.

---

## Risks

| Riesgo                                                                              | Mitigación                                                                                                                                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StrictMode` monta el efecto dos veces y deja dos bucles                            | `destroy()` cancela rAF y quita los listeners; el cleanup siempre lo llama.                                                                                         |
| `Espacio` activa botones con foco o desplaza la página                              | `blur()` en PAUSA/FIN (ya en `GameShell`); `preventDefault` solo en las teclas del juego fuera de inputs.                                                           |
| Un dash lanzado durante la pausa o por la repetición de teclado                     | `pause()` vacía las teclas, el input se ignora en pausa y el dash exige `event.repeat === false`.                                                                   |
| Una salva solapada deja un hueco imposible | Los huecos de `curtain` y `sweep` solo existen desde el tier 1 y miden 168 px; el dash y el telegrafiado de 0,7 s dan margen. Se acepta cierta dureza en tiers altos. |
| El dash atraviesa un cristal entre dos frames                                       | Movimiento y golpes en subpasos de 1/120 s: a 1400 px/s la nave avanza 11,7 px por subpaso. Además el dash es invulnerable 0,15 s, así que no hay muerte por túnel. |
| Un near-miss se concede a un cristal que luego mata                                 | Solo se concede al salir de la banda sin haber tocado; si toca, la partida termina sin premio.                                                                      |
| Al reanudar o tras un tirón, los cristales saltan o el director lanza varias salvas | `dt` con tope de 0,05 s, `lastTime` reiniciado en `resume()` y como mucho una salva nueva por frame.                                                                |
| Guardar antes de aplicar la migración falla por la FK                               | La migración (paso 1) va antes que el juego y que las pruebas de guardado.                                                                                          |
| El juego nuevo no aparece por la caché de `games` (`cacheLife("hours")`)            | Reiniciar `npm run dev` tras aplicar la migración.                                                                                                                  |
| `shadowBlur` en decenas de cristales penaliza el rendimiento                        | Glow medio (8) agrupado por color; si baja de 60 fps, se reduce a 4.                                                                                                |

---

## What is **not** in this spec

- Vidas, escudos, bombas y power-ups.
- Movimiento vertical de la nave.
- Dash en varias direcciones o con más cargas.
- Jefes y cristales que persiguen o se curvan.
- Patrones por semilla y selector de dificultad.
- Controles táctiles, ratón o botones en pantalla.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
