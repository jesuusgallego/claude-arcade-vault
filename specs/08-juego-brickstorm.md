# SPEC 08 — Juego BRICKSTORM jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-08
> **Objective:** Portar el rompeladrillos de `references/started-games/04-arkanoid/` como motor TypeScript en canvas vectorial neón dentro de `/games/brickstorm/play`, con su fila en el catálogo de Supabase y su ranking real en la ficha y el Salón.

---

## Por qué existe esta spec

BRICKSTORM es el tercer juego real del Vault. Sale de `references/started-games/04-arkanoid/` (JavaScript vanilla con spritesheet, sonidos y 5 niveles en `levels.js`). Sigue el patrón de las SPEC 05 y 07: el motor no usa React, dibuja en un canvas y emite eventos a React. React se encarga del HUD, la pausa, el modal y el guardado.

Las piezas comunes ya existen desde la SPEC 07: `components/games/GameShell.tsx` y `app/games/actions.ts`. Esta spec solo las **usa**; no toca asteroids ni blockfall.

El juego no usa el nombre de la referencia (marca comercial): el id es `brickstorm` y el título `BRICKSTORM`.

El port no es literal. El original invierte `vy` en la paleta, así que el ángulo de la pelota nunca cambia, y además no tiene final para un ranking (acaba en el nivel 5). Por eso se añaden un ángulo de salida según el punto de impacto, un saque con `Espacio`, un bucle infinito de niveles y un bonus por nivel.

---

## Scope

**In:**

- Motor de BRICKSTORM en TypeScript, sin React, en `lib/brickstorm/`, portado desde `references/started-games/04-arkanoid/game.js` y `levels.js`:
  - Área lógica de 800×600. Paleta de 81×14 en `y = 560`. Pelota de 16×16.
  - Controles:
    - El ratón sobre el canvas centra la paleta en el cursor (limitada al área).
    - `←` `→` y `A` `D` mueven la paleta a 400 px/s.
    - `Espacio` saca la pelota.
  - Saque: la pelota espera pegada al centro de la paleta (fase `serving`) al empezar la partida, tras perder una vida y tras completar un nivel. `Espacio` la lanza a 30° de la vertical, hacia la derecha.
  - Velocidad de la pelota: módulo constante `BALL_SPEED × 1,1^(nivel − 1)`. Coincide con la tabla del original en los niveles 1–5 (×1,00 / 1,10 / 1,21 / 1,33 / 1,46) y sigue creciendo después.
  - Rebote en las paredes izquierda y derecha y en el techo: se invierte `vx` o `vy`, como el original.
  - Rebote en la paleta (con `vy > 0` y la misma tolerancia de 8 px del original):
    - El ángulo de salida depende del punto de impacto. `offset = (centro pelota − centro paleta) / (ancho paleta / 2)`, limitado a [−1, 1].
    - Ángulo = `offset × 60°` respecto a la vertical, siempre hacia arriba, conservando el módulo de la velocidad.
  - Bloques: rejilla de 10×6 celdas de 64×24 px con origen en (80, 80). Se rompen de un golpe.
  - Colisión con bloques: AABB como el original. Como mucho, un bloque por paso; al romperlo se invierte `vy`.
  - Puntuación:
    - 10 puntos por bloque roto.
    - Al completar un nivel, bonus de `100 × nivel completado`.
  - Niveles:
    - Los 5 patrones de `levels.js` (parrilla completa, pirámide, ajedrez, filas con huecos y marco con cruz).
    - Al vaciar un nivel se pasa al siguiente. El patrón del nivel `n` es `LEVELS[(n − 1) % 5]`, en un bucle infinito.
  - 3 vidas. La pelota se pierde cuando su borde superior pasa de `y = 600`.
    - Si quedan vidas, se resta una y se vuelve a `serving`.
    - Con 0 vidas llega el fin de partida.
  - Destello al romper un bloque: el rectángulo del bloque en su color se expande un 20 % y se desvanece de opacidad 1 a 0 en 150 ms. Los destellos van en paralelo y sin límite.
- Render vectorial neón con la paleta del Vault (ver Data model). No usa spritesheet ni assets.
- Se eliminan del original:
  - El HUD del canvas (`Score`, `Nivel` y las pelotas de vidas).
  - Los overlays `GAME OVER`, `¡Completaste el juego!` y `PAUSA` con el selector de nivel 1–5 (y su listener de `click`).
  - Los sonidos (`ball-bounce.mp3`, `break-sound.mp3`) y el spritesheet (`spritesheet-breakout.png`, `spritesheet.js`).
  - El listener propio de `P` / `Escape`: la pausa es de `GameShell`.
- `components/games/BrickstormGame.tsx`, que monta y destruye el motor.
- Página `app/games/brickstorm/play/page.tsx` con `GameShell` y un HUD con Puntuación, Vidas (`♥`) y Nivel (dos dígitos).
- Pausa con botón, `P`, `Escape` y automática al ocultar la pestaña (ya la da `GameShell`).
- Fin de partida: perder la última vida y el botón FIN abren el modal FIN DEL JUEGO. GUARDAR PUNTUACIÓN usa `saveScoreAction` con `gameId: "brickstorm"`.
- Leyenda bajo el CRT: `← → / RATÓN MOVER · ESPACIO SACAR · P PAUSA`.
- Migración que inserta `brickstorm` en `public.games`.
- Portada: se reutiliza `.cover-bricks` (ya existe en `app/globals.css`).

**Out of scope (para specs futuras):**

- Controles táctiles o botones en pantalla.
- Sacar con un clic del ratón.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida y selector de dificultad.
- Selector de nivel (el original lo tenía en la pausa; en un juego con ranking sería una trampa).
- Rebote por eje según el lado del impacto con un bloque.
- Tope de velocidad de la pelota en el bucle infinito.
- Power-ups, bloques de varios golpes y bloques indestructibles.
- Animación o pantalla de transición entre niveles.
- Tests automatizados.

---

## Data model

### Catálogo

```sql
-- supabase/migrations/<timestamp>_add_brickstorm.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'brickstorm', 'BRICKSTORM', 'Rompe muros de ladrillos neón.',
  'Una pelota, una paleta y un muro de ladrillos de neón. Apunta con el borde de la paleta para cambiar el ángulo y limpia cada muro para cobrar el bonus de nivel. Tras el quinto muro vuelven todos, cada vez más rápidos: aguanta las tres vidas tanto como puedas.',
  'ARCADE', 'cover-bricks', 'magenta'
);
```

No se crean tablas ni columnas. `scores` y el leaderboard se reutilizan tal cual (SPEC 06).

### API del motor

```ts
// lib/brickstorm/engine.ts
export type BrickstormStats = {
  score: number;
  lives: number; // 3 → 0
  level: number; // empieza en 1, sin máximo
};

export type BrickstormCallbacks = {
  /** Solo cuando cambia score, lives o level; nunca en cada frame. */
  onStats(stats: BrickstormStats): void;
  /** Una vez por partida: al perder la última vida o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type BrickstormEngine = {
  pause(): void; // detiene update, input y ratón; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // nivel 1, score 0, 3 vidas, fase serving
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

export function createBrickstormEngine(
  canvas: HTMLCanvasElement,
  callbacks: BrickstormCallbacks,
): BrickstormEngine;
```

Estado interno (no exportado):

```ts
type Phase = "serving" | "playing" | "gameover";
type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";
type Brick = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  alive: boolean;
};
type Flash = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  elapsed: number;
}; // elapsed en s
// paddle { x, y, w, h }, ball { x, y, size, vx, vy }, bricks: Brick[], flashes: Flash[]
// score, lives, level, phase, paused, keys { left, right }, lastTime, rafId, gameOverFired
```

### Niveles

```ts
// lib/brickstorm/levels.ts — port literal de levels.js
export type LevelDef = {
  blocks: { col: number; row: number; color: BlockColor }[];
};
export const LEVELS: readonly LevelDef[]; // 5 patrones; la velocidad sale de SPEED_STEP
```

### Constantes

```ts
// lib/brickstorm/constants.ts
export const W = 800;
export const H = 600;
export const MAX_DT = 0.05; // s

export const PADDLE_W = 81; // valor real de game.js (el CLAUDE.md de la referencia dice 162)
export const PADDLE_H = 14;
export const PADDLE_Y = 560;
export const PADDLE_SPEED = 400; // px/s
export const PADDLE_CATCH_TOLERANCE = 8; // px bajo la paleta que aún rebotan

export const BALL_SIZE = 16;
export const BALL_SPEED = 360; // px/s, ≈ |(200, −300)| del original
export const SPEED_STEP = 1.1; // multiplicador por nivel
export const SERVE_ANGLE = 30; // grados desde la vertical, hacia la derecha
export const MAX_BOUNCE_ANGLE = 60; // grados desde la vertical
export const MAX_STEP = 8; // px máximos por subpaso de la pelota

export const COLS = 10;
export const ROWS = 6;
export const BRICK_W = 64;
export const BRICK_H = 24;
export const BRICKS_X = 80; // (W − COLS × BRICK_W) / 2
export const BRICKS_Y = 80;

export const BRICK_POINTS = 10;
export const LEVEL_BONUS = 100; // × nivel completado
export const START_LIVES = 3;
export const FLASH_DURATION = 0.15; // s
export const FLASH_GROW = 0.2; // +20 % de tamaño al final

export const PALETTE = {
  bg: "#000",
  frame: "rgba(0, 245, 255, 0.25)", // borde del área de juego
  paddle: "#00f5ff", // --cyan
  ball: "#f5ff00", // --yellow
  bricks: {
    red: "#ff006e", // --magenta
    yellow: "#f5ff00", // --yellow
    cyan: "#00f5ff", // --cyan
    magenta: "#aa00ff", // violeta (no repite el rojo → --magenta)
    hotpink: "#ff4fd8",
    green: "#00ff88", // --green
    gray: "#c8d0e0", // gris metálico
  },
} as const;
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba a la izquierda. El canvas tiene `width=800 height=600` y se escala por CSS al 100 % de `.crt-screen`, que ya es 4:3 (sin letterbox).
- El ratón se convierte a coordenadas lógicas con `getBoundingClientRect()` y `W / rect.width`, como el original. Los overlays del CRT tienen `pointer-events: none` y no bloquean el `mousemove`.
- `dt` en segundos con tope de 0,05 s. Velocidades en px/s.
- La pelota se mueve en subpasos de como mucho `MAX_STEP` px por frame, para no atravesar bloques de 24 px a velocidades altas. No cambia la jugabilidad.
- Glow neón con `shadowBlur` / `shadowColor`: fuerte en la paleta, la pelota y los destellos; suave (≤ 6) en los bloques, agrupados por color para no cambiar `shadowColor` en cada bloque.
- El canvas no dibuja ningún texto.

---

## Estructura de archivos

| Archivo                                              | Tipo  | Contenido                                                                                                                                        |
| ---------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/brickstorm/constants.ts`                        | nuevo | dimensiones, físicas, puntuación, tiempos y `PALETTE`                                                                                            |
| `lib/brickstorm/levels.ts`                           | nuevo | `LEVELS` (5 patrones portados de `levels.js`) y `BlockColor`                                                                                     |
| `lib/brickstorm/entities.ts`                         | nuevo | funciones puras: `buildBricks(level)`, `levelSpeed(level)`, `collideAABB`, `paddleBounce`, `drawPaddle`, `drawBall`, `drawBricks`, `drawFlashes` |
| `lib/brickstorm/engine.ts`                           | nuevo | estado, teclado y ratón, `update`, `draw`, bucle y `createBrickstormEngine`                                                                      |
| `components/games/BrickstormGame.tsx`                | nuevo | monta/destruye el motor y sincroniza `paused` y `over`                                                                                           |
| `app/games/brickstorm/play/page.tsx`                 | nuevo | `dynamic(..., { ssr: false })` + `GameShell` con Vidas y Nivel                                                                                   |
| `supabase/migrations/<timestamp>_add_brickstorm.sql` | nuevo | insert en `games`                                                                                                                                |

`GameShell.tsx`, `app/games/actions.ts`, `app/globals.css`, asteroids y blockfall no se modifican.

---

## Implementation plan

1. Crear la migración con `npx supabase migration new add_brickstorm`, aplicarla con el MCP (`apply_migration`) y reiniciar `npm run dev`. Verificación: `execute_sql` → `select id from games` incluye `brickstorm`. `/games` muestra la tarjeta con `.cover-bricks` y `/games/brickstorm` muestra `SIN REGISTROS`.
2. Crear `lib/brickstorm/constants.ts` y `lib/brickstorm/levels.ts`, con el port literal de los 5 patrones. Verificación: `npx tsc --noEmit`.
3. Crear `lib/brickstorm/entities.ts`: construcción de bloques por nivel, velocidad por nivel, AABB, rebote en la paleta con ángulo y funciones de dibujo que reciben `ctx`. Verificación: `npx tsc --noEmit`.
4. Crear `lib/brickstorm/engine.ts`:
   - Fases `serving` / `playing` / `gameover`.
   - Teclado (`←` `→` `A` `D` `Espacio`), con `preventDefault` solo fuera de `input` / `textarea`.
   - `mousemove` sobre el canvas.
   - Subpasos de la pelota, colisiones, puntuación, bonus, vidas, bucle de niveles y destellos.
   - `onStats` solo cuando hay cambios.
   - `pause()` limpia las teclas pulsadas; `destroy()` quita los listeners.

   Verificación: `npx tsc --noEmit`.

5. Crear `components/games/BrickstormGame.tsx` como `BlockfallGame.tsx`: `useEffect` con `createBrickstormEngine` y cleanup `destroy()`, callbacks en refs, `paused` → `pause()` / `resume()` y `over` → `end()`. Verificación: `npx tsc --noEmit`.
6. Crear `app/games/brickstorm/play/page.tsx` con `GameShell`:
   - `gameId="brickstorm"` y `title="BRICKSTORM"`.
   - Stats Vidas (`"♥ ".repeat(lives)`, clase `lives`) y Nivel (`padStart(2, "0")`, clase `level`).
   - La leyenda.

   Verificación manual: `/games/brickstorm/play` se juega de principio a fin y guarda.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `select id from games` incluye `brickstorm`.
- [ ] `/games` muestra la tarjeta BRICKSTORM con la portada `.cover-bricks`; `/games/brickstorm` muestra su ficha y `SIN REGISTROS` si no hay puntuaciones.
- [ ] `/games/brickstorm/play` muestra el canvas dentro del CRT y se juega con el teclado y con el ratón.
- [ ] Con la página más alta que la ventana, `←`, `→` y `Espacio` no desplazan la página.
- [ ] El HUD React muestra la Puntuación, las Vidas y el Nivel reales del motor; el canvas no dibuja texto, HUD ni `GAME OVER`.
- [ ] PAUSA, `P` y `Escape` pausan y reanudan. En pausa, la pelota y la paleta no se mueven (ni con el teclado ni con el ratón) y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Mantener `→` pulsado, pausar y reanudar no deja la paleta moviéndose sola.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, `Espacio` saca la pelota y no vuelve a pausar.
- [ ] Perder la última vida abre el modal FIN DEL JUEGO con la puntuación final real. FIN lo abre con la puntuación actual y el juego deja de responder.
- [ ] Escribir iniciales con espacios en el input del modal funciona, y pulsar `P` dentro del input no pausa.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'brickstorm'`, el nombre en mayúsculas y la puntuación final (comprobado con `execute_sql`).
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y un doble clic no crea dos filas.
- [ ] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [ ] Tras guardar, recargar `/games/brickstorm` y `/hall-of-fame` muestra la nueva puntuación (pestaña BRICKSTORM).
- [ ] JUGAR DE NUEVO cierra el modal y empieza una partida en el nivel 01, con Puntuación 0, `♥ ♥ ♥` y la pelota esperando en la paleta.
- [ ] Salir con SALIR y volver a entrar no duplica la velocidad de la pelota ni la de la paleta.
- [ ] La leyenda `← → / RATÓN MOVER · ESPACIO SACAR · P PAUSA` aparece bajo el CRT.
- [ ] `/games/asteroids/play` y `/games/blockfall/play` siguen funcionando igual (pausa, modal, guardado).
- [ ] La consola del navegador no muestra errores durante una partida completa.

Propios de BRICKSTORM:

- [ ] Al empezar, el nivel 1 muestra la parrilla completa de 10×6 y la pelota espera quieta sobre el centro de la paleta.
- [ ] En fase de saque, la pelota acompaña a la paleta. `Espacio` la lanza hacia arriba y a la derecha.
- [ ] Mover el ratón sobre el CRT centra la paleta en el cursor. `←` `→` y `A` `D` la mueven. En ningún caso sale del área de 800 px.
- [ ] La pelota rebota en la pared izquierda, en la derecha y en el techo.
- [ ] Golpear con el centro de la paleta devuelve la pelota casi vertical; con un extremo sale inclinada (hasta 60°) hacia ese lado.
- [ ] Al tocar un bloque, desaparece con un destello de su color de unos 150 ms y la Puntuación sube 10.
- [ ] Romper el último bloque del nivel 1 suma 10 + 100 puntos, muestra Nivel 02 con la pirámide y la pelota vuelve a esperar en la paleta.
- [ ] Los niveles 1–5 muestran parrilla, pirámide, ajedrez, filas con huecos y marco con cruz, con los colores de `PALETTE.bricks`.
- [ ] Completar el nivel 5 suma 500 de bonus y lleva al nivel 06 con el patrón de la parrilla y una pelota más rápida que en el nivel 05.
- [ ] Dejar caer la pelota resta un `♥` y la devuelve a la paleta en fase de saque.
- [ ] A velocidad de nivel 10 o superior, la pelota no atraviesa los bloques sin romperlos.
- [ ] La paleta y la pelota tienen glow neón (paleta cyan, pelota amarilla).

---

## Decisions

- **Sí:** id `brickstorm` y título `BRICKSTORM`. Slug en inglés coherente con `asteroids` y `blockfall`.
- **No:** id `arkanoid` ni `breakout`. Son marcas comerciales de juegos concretos; el género se porta con nombre propio.
- **Sí:** `cat` ARCADE y `color` magenta. Es un arcade clásico y el magenta lo distingue de blockfall (cyan).
- **Sí:** reutilizar `.cover-bricks`. Ya representa un muro de ladrillos neón, así que no hace falta CSS.
- **Sí:** render vectorial neón. Coherente con asteroids y blockfall, sin assets ni carga asíncrona.
- **No:** spritesheet original. Choca con la estética del Vault y obliga a copiar assets a `public/` y a esperar su carga.
- **Sí:** destello vectorial de 150 ms en lugar de los 4 frames de explosión. Conserva la duración del original sin sprites.
- **Sí:** bucle infinito de niveles con +10 % de velocidad por nivel. Así la partida solo acaba al perder, que es lo que necesita un ranking.
- **No:** terminar la partida tras el nivel 5 (con o sin bonus). Pondría un techo artificial al ranking.
- **Sí:** ángulo de salida según el punto de impacto en la paleta (±60°). Sin él, la trayectoria del original no cambia nunca y no se puede apuntar.
- **Sí:** saque con `Espacio` al empezar, tras perder una vida y tras cambiar de nivel. Da un respiro antes de cada bola.
- **No:** salida inmediata de la pelota, como el original. Hace perder vidas al reanudar o al cambiar de nivel.
- **Sí:** ratón + `←` `→`, con `A` `D` como alternativa. El ratón es el control natural del género y el teclado mantiene la coherencia con los otros juegos.
- **No:** sacar con un clic. No se planteó; se deja fuera del alcance.
- **Sí:** HUD con Vidas (`♥`) y Nivel de dos dígitos. Mismo formato que asteroids.
- **No:** mostrar los bloques restantes. No aporta lo suficiente para ocupar el HUD.
- **Sí:** paleta cyan, pelota amarilla y bloques con el color de fila del original, mapeado a los neones del Vault.
- **Sí:** el `magenta` del original pasa a violeta `#aa00ff`. El `red` ya ocupa `--magenta` y las dos filas no deben confundirse.
- **No:** el naranja `#ffae00` de `.cover-bricks`. Tras el mapeo, ninguna fila del original lo necesita.
- **Sí:** bonus de `100 × nivel` al completar un nivel. Premia avanzar.
- **No:** rebote por eje según el lado del impacto con un bloque. Se mantiene la inversión de `vy` del original.
- **No:** tope de velocidad. La dificultad crece sin límite en el bucle.
- **Sí:** subpasos de movimiento de la pelota (≤ 8 px). Evitan el efecto túnel a velocidades altas sin cambiar las reglas.
- **Sí:** paleta de 81 px, el valor real de `game.js`. El `CLAUDE.md` de la referencia dice 162, pero no es lo que se juega.
- **No:** selector de nivel en la pausa. En un juego con ranking permitiría saltarse niveles.
- **No:** sonidos del original. El Vault todavía no tiene audio; si llega, irá en su propia spec.
- **Sí:** motor TypeScript sin React en `lib/brickstorm/`, como el patrón de las SPEC 05 y 07, con `levels.ts` aparte para reflejar `levels.js`.
- **No:** cargar el `game.js` original con `<Script>`. Usa globals y el DOM, no se limpia al navegar y no está tipado.
- **Sí:** usar `GameShell` y `saveScoreAction` sin modificarlos. Ya cubren HUD, pausa, modal y guardado.
- **Sí:** el leaderboard reutiliza `getTopScores`, la ficha y el Salón sin código nuevo.
- **No:** HUD, PAUSA, `GAME OVER` ni victoria en el canvas. Duplicarían el HUD y los overlays de React.

---

## Risks

| Riesgo                                                                   | Mitigación                                                                                                                                  |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `StrictMode` monta el efecto dos veces y deja dos bucles                 | `destroy()` cancela rAF y quita los listeners; el cleanup siempre lo llama.                                                                 |
| `Espacio` o las flechas activan botones con foco o desplazan la página   | `blur()` en PAUSA/FIN (ya en `GameShell`); `preventDefault` solo en las teclas del juego fuera de inputs.                                   |
| Una tecla queda "pulsada" al pausar o al cambiar de pestaña              | `pause()` pone a `false` las teclas guardadas; los `keyup` se ignoran sin problema.                                                         |
| Efecto túnel a velocidades altas del bucle infinito                      | Subpasos de ≤ 8 px por movimiento de pelota.                                                                                                |
| La pelota queda atrapada en un bucle horizontal (casi sin `vy`)          | El ángulo máximo es de 60° desde la vertical: tras cada rebote en la paleta, el valor absoluto de `vy` es al menos el 50 % de la velocidad. |
| La pelota rebota varias veces dentro de la paleta                        | Solo rebota con `vy > 0` y se recoloca en `PADDLE_Y − BALL_SIZE`, como el original.                                                         |
| Guardar antes de aplicar la migración falla por la FK                    | La migración (paso 1) va antes que el juego y que las pruebas de guardado.                                                                  |
| El juego nuevo no aparece por la caché de `games` (`cacheLife("hours")`) | Reiniciar `npm run dev` tras aplicar la migración.                                                                                          |
| `shadowBlur` en 60 bloques penaliza el rendimiento                       | Glow suave y agrupado por color en los bloques; si baja de 60 fps, se quita el glow solo de los bloques.                                    |
| El ratón y el teclado mueven la paleta a la vez y la paleta salta        | Gana la última entrada: el ratón fija `x` en `mousemove` y las teclas la desplazan en `update`.                                             |

---

## What is **not** in this spec

- Controles táctiles o botones en pantalla.
- Sacar con un clic del ratón.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida y selector de dificultad.
- Selector de nivel.
- Rebote por eje contra los bloques y tope de velocidad.
- Power-ups, bloques de varios golpes e indestructibles.
- Transiciones entre niveles.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
