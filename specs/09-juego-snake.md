# SPEC 09 — Juego SNAKE jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-08
> **Objective:** Crear un juego de serpiente sobre rejilla como motor TypeScript en canvas vectorial neón dentro de `/games/snake/play`, con su fila en el catálogo de Supabase y su ranking real en la ficha y el Salón.

---

## Por qué existe esta spec

SNAKE es el cuarto juego real del Vault. No sale de `references/started-games/`: se diseña en esta spec, dentro del género clásico de serpiente sobre rejilla. Sigue el patrón de las SPEC 05, 07 y 08: el motor no usa React, dibuja en un canvas y emite eventos a React. React se encarga del HUD, la pausa, el modal y el guardado.

Las piezas comunes ya existen desde la SPEC 07: `components/games/GameShell.tsx` y `app/games/actions.ts`. Esta spec solo las **usa**; no toca asteroids, blockfall ni brickstorm.

El punto de partida fue `references/source-assets/snake-assets/` (`fruits.png` + `sprites.js`). Según su propio comentario, esos sprites están extraídos del Snake de Google, así que **no se usan**: son arte de otro juego concreto. Además, las coordenadas de `sprites.js` no coinciden con la imagen. De ese material solo se toma la idea de tener varias frutas distintas. Las frutas se dibujan como formas vectoriales neón originales, coherentes con el resto del Vault.

---

## Scope

**In:**

- Motor de SNAKE en TypeScript, sin React, en `lib/snake/`, diseñado en esta spec:
  - Rejilla de 32×24 celdas de 25 px (área lógica de 800×600).
  - Salida: serpiente de longitud 3 en las celdas (14, 12), (13, 12) y (12, 12), mirando a la derecha, en fase `ready` (quieta).
  - Controles: `←` `↑` `→` `↓` y `W` `A` `S` `D`.
    - En `ready`, la primera tecla de dirección que no sea `←`/`A` (giro de 180°) arranca la partida en esa dirección.
    - Cola de giros de como mucho 2. Un giro se descarta si es igual u opuesto a la última dirección encolada (o a la actual, si la cola está vacía). Cada paso consume un giro.
  - Movimiento por pasos discretos de una celda. Intervalo de paso por nivel: `max(0,06, 0,14 − 0,01 × (nivel − 1))` s. Llega al mínimo en el nivel 9.
  - Fruta:
    - Siempre hay exactamente una, en una celda libre aleatoria (fuera de la serpiente y de los obstáculos).
    - Tipo aleatorio entre 4 (`apple`, `lemon`, `berry`, `cherry`), solo visual: todos valen lo mismo.
    - Comerla suma `10 × nivel actual` puntos y alarga la serpiente en 1 segmento.
    - Al comerla aparece un destello: un anillo del color de la fruta que crece de 0,5 a 1,5 celdas de radio y pasa de opacidad 1 a 0 en 200 ms.
  - Niveles: cada 5 frutas comidas, sube el nivel en 1, sin máximo. La fruta que provoca la subida puntúa con el nivel anterior.
  - Obstáculos, acumulativos:
    - Al llegar a cada nivel desde el 2, se añaden 3 bloques de 1 celda en celdas libres aleatorias, hasta un tope de 30 en total.
    - Nunca se colocan sobre la serpiente ni sobre la fruta.
    - Nunca a distancia Manhattan ≤ 3 de la cabeza ni en las 6 celdas en línea recta delante de la cabeza.
    - Si no hay suficientes celdas válidas, se colocan las que quepan.
    - Orden al comer: crecer → puntuar → subir de nivel (si toca) → añadir obstáculos → generar fruta nueva.
  - Fin de partida:
    - La cabeza sale de la rejilla, choca con un obstáculo o entra en su propio cuerpo. Entrar en la celda que ocupa la cola **sí** está permitido cuando en ese paso no crece, porque la cola se mueve.
    - Al chocar, la serpiente no avanza y la cabeza se dibuja en `--magenta` en el último frame.
  - Victoria: si tras comer no queda ninguna celda libre para la fruta, se suma un bonus de 1000 y la partida termina (`onGameOver`).
- Render vectorial neón con la paleta del Vault (ver Data model). No usa sprites, imágenes ni assets.
- `components/games/SnakeGame.tsx`, que monta y destruye el motor.
- Página `app/games/snake/play/page.tsx` con `GameShell` y un HUD con Puntuación, Longitud y Nivel (dos dígitos).
- Pausa con botón, `P`, `Escape` y automática al ocultar la pestaña (ya la da `GameShell`).
- Fin de partida: chocar, ganar o pulsar FIN abren el modal FIN DEL JUEGO. GUARDAR PUNTUACIÓN usa `saveScoreAction` con `gameId: "snake"`.
- Leyenda bajo el CRT: `← ↑ → ↓ / WASD MOVER · P PAUSA`.
- Migración que inserta `snake` en `public.games`.
- Portada: se reutiliza `.cover-snake` (ya existe en `app/globals.css`).

**Out of scope (para specs futuras):**

- Sprites de `references/source-assets/snake-assets/` (arte de otro juego) o cualquier imagen externa.
- Movimiento interpolado (deslizamiento suave entre celdas).
- Patrones fijos de obstáculos u obstáculos que se renuevan por nivel.
- Frutas con valores distintos, fruta bonus temporal y power-ups.
- Atravesar los bordes (wrap-around).
- Controles táctiles o botones en pantalla.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida y selector de dificultad.
- Semilla reproducible para la aleatoriedad.
- Tests automatizados.

---

## Data model

### Catálogo

```sql
-- supabase/migrations/<timestamp>_add_snake.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'snake', 'SNAKE', 'Come, crece y no te muerdas.',
  'Una serpiente de neón en una rejilla de 32×24. Cada fruta te alarga un segmento y vale 10 puntos por nivel. Cada cinco frutas subes de nivel: la serpiente acelera y aparecen nuevos bloques en el tablero. Chocar con la pared, con un bloque o con tu propia cola termina la partida.',
  'ARCADE', 'cover-snake', 'green'
);
```

No se crean tablas ni columnas. `scores` y el leaderboard se reutilizan tal cual (SPEC 06).

### API del motor

```ts
// lib/snake/engine.ts
export type SnakeStats = {
  score: number;
  length: number; // empieza en 3
  level: number; // empieza en 1, sin máximo
};

export type SnakeCallbacks = {
  /** Solo cuando cambia score, length o level; nunca en cada frame. */
  onStats(stats: SnakeStats): void;
  /** Una vez por partida: al chocar, al ganar o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type SnakeEngine = {
  pause(): void; // detiene update e input; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // nivel 1, score 0, longitud 3, sin obstáculos, fase ready
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeEngine;
```

Estado interno (no exportado):

```ts
type Phase = "ready" | "playing" | "gameover";
type Dir = "up" | "down" | "left" | "right";
type Cell = { x: number; y: number }; // columna 0–31, fila 0–23
type FruitKind = "apple" | "lemon" | "berry" | "cherry";
type Fruit = Cell & { kind: FruitKind };
type Flash = { x: number; y: number; color: string; elapsed: number }; // centro en px, elapsed en s
// snake: Cell[] (índice 0 = cabeza), dir: Dir, turnQueue: Dir[] (≤ 2)
// fruit: Fruit, obstacles: Cell[], flashes: Flash[]
// score, level, fruitsEaten, stepAcc, phase, paused, crashed, lastTime, rafId, gameOverFired
```

### Constantes

```ts
// lib/snake/constants.ts
export const COLS = 32;
export const ROWS = 24;
export const CELL = 25; // px
export const W = COLS * CELL; // 800
export const H = ROWS * CELL; // 600
export const MAX_DT = 0.05; // s

export const START_LENGTH = 3;
export const START_HEAD = { x: 14, y: 12 } as const;
export const MAX_QUEUED_TURNS = 2;

export const STEP_BASE = 0.14; // s por paso en el nivel 1
export const STEP_DEC = 0.01; // s menos por nivel
export const STEP_MIN = 0.06; // s

export const FRUIT_POINTS = 10; // × nivel
export const FRUITS_PER_LEVEL = 5;
export const WIN_BONUS = 1000;

export const OBSTACLES_PER_LEVEL = 3; // desde el nivel 2
export const MAX_OBSTACLES = 30;
export const SAFE_RADIUS = 3; // Manhattan alrededor de la cabeza
export const SAFE_AHEAD = 6; // celdas en línea recta delante de la cabeza

export const FLASH_DURATION = 0.2; // s
export const FLASH_R_FROM = 0.5; // × CELL
export const FLASH_R_TO = 1.5; // × CELL

export const PALETTE = {
  bg: "#000",
  grid: "rgba(0, 245, 255, 0.06)", // líneas de la rejilla
  frame: "rgba(0, 245, 255, 0.25)", // borde del área de juego
  head: "#00ff88", // --green
  body: "#00ff88", // --green, opacidad 1 → 0,35 hacia la cola
  crash: "#ff006e", // --magenta, cabeza tras chocar
  obstacle: "#c8d0e0", // gris metálico
  obstacleEdge: "rgba(0, 245, 255, 0.5)", // borde cyan suave
  fruits: {
    apple: "#ff006e", // --magenta
    lemon: "#f5ff00", // --yellow
    berry: "#00f5ff", // --cyan
    cherry: "#ff4fd8", // rosa neón
  },
} as const;
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba a la izquierda. La celda `(x, y)` ocupa `[x × CELL, (x + 1) × CELL)`. El canvas tiene `width=800 height=600` y se escala por CSS al 100 % de `.crt-screen`, que ya es 4:3 (sin letterbox).
- `dt` en segundos con tope de 0,05 s. Los pasos de la serpiente usan un acumulador (`stepAcc`) y un bucle `while`. Los destellos avanzan con `dt` real, también entre pasos.
- En `ready` y `gameover` no se acumulan pasos. En `gameover` se ignoran las teclas.
- Aleatoriedad con `Math.random()` sobre la lista de celdas válidas (no se reintenta al azar).
- Formas de las frutas, todas dentro de su celda:
  - `apple`: círculo con una hoja.
  - `lemon`: elipse horizontal.
  - `berry`: racimo de 3 círculos.
  - `cherry`: 2 círculos con tallo.
- Segmentos como cuadrados redondeados con 2 px de margen dentro de la celda.
- Glow neón con `shadowBlur` / `shadowColor`: fuerte en la cabeza, la fruta y los destellos; suave (≤ 6) en el cuerpo y los obstáculos, agrupados para no cambiar `shadowColor` en cada segmento.
- El canvas no dibuja ningún texto.

---

## Estructura de archivos

| Archivo                                         | Tipo  | Contenido                                                                                                                                                 |
| ----------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/snake/constants.ts`                        | nuevo | rejilla, tiempos, puntuación, obstáculos y `PALETTE`                                                                                                      |
| `lib/snake/entities.ts`                         | nuevo | funciones puras: `stepInterval(level)`, `freeCells`, `placeObstacles`, `isOpposite`, `drawGrid`, `drawSnake`, `drawFruit`, `drawObstacles`, `drawFlashes` |
| `lib/snake/engine.ts`                           | nuevo | estado, teclado y cola de giros, `update`, `draw`, bucle y `createSnakeEngine`                                                                            |
| `components/games/SnakeGame.tsx`                | nuevo | monta/destruye el motor y sincroniza `paused` y `over`                                                                                                    |
| `app/games/snake/play/page.tsx`                 | nuevo | `dynamic(..., { ssr: false })` + `GameShell` con Longitud y Nivel                                                                                         |
| `supabase/migrations/<timestamp>_add_snake.sql` | nuevo | insert en `games`                                                                                                                                         |

`GameShell.tsx`, `app/games/actions.ts`, `app/globals.css`, asteroids, blockfall y brickstorm no se modifican. `references/source-assets/` no se copia a `public/`.

---

## Implementation plan

1. Crear la migración con `npx supabase migration new add_snake`, aplicarla con el MCP (`apply_migration`) y reiniciar `npm run dev`. Verificación: `execute_sql` → `select id from games` incluye `snake`. `/games` muestra la tarjeta con `.cover-snake` y `/games/snake` muestra `SIN REGISTROS`.
2. Crear `lib/snake/constants.ts`. Verificación: `npx tsc --noEmit`.
3. Crear `lib/snake/entities.ts`: intervalo de paso por nivel, celdas libres, colocación de obstáculos con la zona segura y funciones de dibujo que reciben `ctx` (rejilla, serpiente, 4 frutas, obstáculos, destellos). Verificación: `npx tsc --noEmit`.
4. Crear `lib/snake/engine.ts`:
   - Fases `ready` / `playing` / `gameover`.
   - Teclado (flechas y `WASD`) con la cola de giros, y `preventDefault` solo en esas teclas y fuera de `input` / `textarea`.
   - Acumulador de pasos, colisiones (pared, obstáculo, cuerpo con la excepción de la cola), comer, crecer, puntuar, niveles, obstáculos, victoria y destellos.
   - `onStats` solo cuando hay cambios.
   - `pause()` vacía la cola de giros; `destroy()` quita los listeners.

   Verificación: `npx tsc --noEmit`.

5. Crear `components/games/SnakeGame.tsx` como `BrickstormGame.tsx`: `useEffect` con `createSnakeEngine` y cleanup `destroy()`, callbacks en refs, `paused` → `pause()` / `resume()` y `over` → `end()`. Verificación: `npx tsc --noEmit`.
6. Crear `app/games/snake/play/page.tsx` con `GameShell`:
   - `gameId="snake"` y `title="SNAKE"`.
   - Stats Longitud (`String(length)`, clase `length`) y Nivel (`padStart(2, "0")`, clase `level`).
   - La leyenda.

   Verificación manual: `/games/snake/play` se juega de principio a fin y guarda.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `select id from games` incluye `snake`.
- [ ] `/games` muestra la tarjeta SNAKE con la portada `.cover-snake`; `/games/snake` muestra su ficha y `SIN REGISTROS` si no hay puntuaciones.
- [ ] `/games/snake/play` muestra el canvas dentro del CRT y se juega con el teclado.
- [ ] Con la página más alta que la ventana, las flechas no desplazan la página.
- [ ] El HUD React muestra la Puntuación, la Longitud y el Nivel reales del motor; el canvas no dibuja texto, HUD ni `GAME OVER`.
- [ ] PAUSA, `P` y `Escape` pausan y reanudan. En pausa, la serpiente no se mueve, las flechas no cambian su dirección y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, las teclas del juego no reactivan el botón.
- [ ] Chocar abre el modal FIN DEL JUEGO con la puntuación final real. FIN lo abre con la puntuación actual y el juego deja de responder.
- [ ] Escribir iniciales con espacios en el input del modal funciona, y pulsar `P` o `W` dentro del input no pausa ni mueve la serpiente.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'snake'`, el nombre en mayúsculas y la puntuación final (comprobado con `execute_sql`).
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y un doble clic no crea dos filas.
- [ ] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [ ] Tras guardar, recargar `/games/snake` y `/hall-of-fame` muestra la nueva puntuación (pestaña SNAKE).
- [ ] JUGAR DE NUEVO cierra el modal y empieza una partida en el nivel 01, con Puntuación 0, Longitud 3, sin obstáculos y la serpiente quieta.
- [ ] Salir con SALIR y volver a entrar no duplica la velocidad de la serpiente ni la respuesta a las teclas.
- [ ] La leyenda `← ↑ → ↓ / WASD MOVER · P PAUSA` aparece bajo el CRT.
- [ ] `/games/asteroids/play`, `/games/blockfall/play` y `/games/brickstorm/play` siguen funcionando igual (pausa, modal, guardado).
- [ ] La consola del navegador no muestra errores durante una partida completa.

Propios de SNAKE:

- [ ] Al entrar, la serpiente de 3 segmentos está quieta en el centro, mirando a la derecha, y hay una fruta en una celda libre.
- [ ] En fase `ready`, `←` o `A` no la mueven. `↑`, `→`, `↓` o sus equivalentes `WASD` arrancan la partida en esa dirección.
- [ ] Pulsar la dirección opuesta a la actual no tiene efecto.
- [ ] Pulsar `↑` y `←` muy seguidos mientras va a la derecha hace los dos giros en dos pasos consecutivos, sin chocar consigo misma.
- [ ] Comer una fruta en el nivel 1 suma 10 puntos, sube la Longitud en 1, muestra un destello de su color y genera otra fruta en una celda libre.
- [ ] Las frutas aparecen con las 4 formas (manzana, limón, racimo y cereza) y los 4 colores de `PALETTE.fruits`.
- [ ] La quinta fruta suma 10 puntos, cambia el HUD a Nivel 02, acelera la serpiente y añade 3 obstáculos grises.
- [ ] En el nivel 2, cada fruta suma 20 puntos.
- [ ] Ningún obstáculo nuevo aparece sobre la serpiente, sobre la fruta, a 3 celdas o menos de la cabeza ni en las 6 celdas delante de ella.
- [ ] Los obstáculos se acumulan entre niveles y nunca pasan de 30.
- [ ] A partir del nivel 9, la velocidad ya no aumenta (un paso cada 60 ms).
- [ ] Chocar con el borde, con un obstáculo o con el propio cuerpo termina la partida y la cabeza se queda en magenta.
- [ ] Avanzar hacia la celda que acaba de dejar la cola (sin comer) no termina la partida.
- [ ] La cabeza tiene glow verde neón y el cuerpo se atenúa hacia la cola.

---

## Decisions

- **Sí:** id `snake` y título `SNAKE`. Es el nombre genérico del género, no una marca, y la portada `.cover-snake` ya existe con ese nombre.
- **Sí:** `cat` ARCADE y `color` green. Es un arcade clásico y el verde casa con la portada y con la serpiente.
- **Sí:** reutilizar `.cover-snake`. Ya representa una serpiente verde con fruta magenta, así que no hace falta CSS.
- **No:** usar los sprites de `references/source-assets/snake-assets/fruits.png`. Son arte extraído del Snake de Google; además, `sprites.js` tiene las coordenadas desalineadas.
- **Sí:** 4 frutas vectoriales neón originales, solo como variedad visual. Mantiene la idea de los assets con arte propio y la estética del Vault.
- **No:** frutas con valores distintos ni fruta bonus temporal. Se eligió que todas valgan lo mismo.
- **Sí:** rejilla de 32×24 celdas de 25 px (800×600). Encaja en el 4:3 del CRT sin bandas, igual que brickstorm.
- **No:** rejillas de 40×30 o 24×18. Celdas demasiado pequeñas o partidas demasiado cortas.
- **Sí:** los bordes matan. Es la regla clásica y da más tensión.
- **No:** wrap-around. Reduce el peligro y con obstáculos complica la zona segura.
- **Sí:** niveles cada 5 frutas, `10 × nivel` por fruta y paso de 140 ms que baja 10 ms por nivel hasta 60 ms. Premia avanzar y la velocidad tiene un techo jugable.
- **No:** velocidad continua por fruta ni velocidad fija. Sin niveles, los obstáculos no tendrían cuándo aparecer.
- **Sí:** HUD con Longitud y Nivel de dos dígitos. Mismo formato que brickstorm.
- **No:** vidas. Una colisión termina la partida, como es habitual en el género.
- **Sí:** flechas + `WASD` con cola de 2 giros y arranque con la primera tecla. La cola evita perder giros rápidos y el arranque en espera da un respiro.
- **No:** arranque inmediato. La serpiente se movería antes de que el jugador esté listo.
- **Sí:** destello de 200 ms al comer. Da feedback sin sprites.
- **Sí:** obstáculos aleatorios acumulativos (3 por nivel desde el 2, tope 30) con zona segura alrededor y delante de la cabeza. Aumentan la dificultad sin colocar bloques donde el choque sería inevitable.
- **No:** patrones fijos de obstáculos ni obstáculos que se renuevan. Los patrones podrían aparecer encima de la serpiente; renovarlos es menos legible.
- **Sí:** bonus de 1000 si la serpiente llena el tablero. Da un final a la partida perfecta.
- **No:** movimiento interpolado. Más complejo y no se eligió; los pasos discretos son lo propio del género.
- **Sí:** serpiente `--green`, frutas magenta/amarillo/cyan/rosa, obstáculos gris metálico con borde cyan y rejilla cyan tenue.
- **Sí:** se permite entrar en la celda de la cola si no se crece. Es la regla estándar: la cola se mueve en ese mismo paso.
- **Sí:** motor TypeScript sin React en `lib/snake/`, como el patrón de las SPEC 05, 07 y 08.
- **Sí:** usar `GameShell` y `saveScoreAction` sin modificarlos. Ya cubren HUD, pausa, modal y guardado.
- **Sí:** el leaderboard reutiliza `getTopScores`, la ficha y el Salón sin código nuevo.
- **No:** HUD, PAUSA, `GAME OVER` ni textos en el canvas. Duplicarían el HUD y los overlays de React.

---

## Risks

| Riesgo                                                                   | Mitigación                                                                                                                |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `StrictMode` monta el efecto dos veces y deja dos bucles                 | `destroy()` cancela rAF y quita los listeners; el cleanup siempre lo llama.                                               |
| Las flechas o `Espacio` activan botones con foco o desplazan la página   | `blur()` en PAUSA/FIN (ya en `GameShell`); `preventDefault` solo en las teclas del juego fuera de inputs.                 |
| Dos giros en el mismo paso provocan un giro de 180° y un choque injusto  | La cola compara cada giro con la última dirección encolada, no solo con la actual.                                        |
| Un giro pulsado durante la pausa se ejecuta al reanudar                  | `pause()` vacía la cola y el input se ignora en pausa.                                                                    |
| Aparece un obstáculo justo delante de la cabeza                          | Zona segura: Manhattan ≤ 3 y 6 celdas en línea recta delante quedan excluidas.                                            |
| Bucle infinito buscando una celda libre con el tablero casi lleno        | Se elige al azar de la lista de celdas válidas; si está vacía no se coloca (obstáculo) o se gana la partida (fruta).      |
| Al reanudar o tras un tirón, el acumulador da varios pasos de golpe      | `dt` con tope de 0,05 s y `lastTime` reiniciado en `resume()`.                                                            |
| Guardar antes de aplicar la migración falla por la FK                    | La migración (paso 1) va antes que el juego y que las pruebas de guardado.                                                |
| El juego nuevo no aparece por la caché de `games` (`cacheLife("hours")`) | Reiniciar `npm run dev` tras aplicar la migración.                                                                        |
| `shadowBlur` en cientos de segmentos penaliza el rendimiento             | Glow fuerte solo en la cabeza y la fruta; el cuerpo, con glow suave y agrupado. Si baja de 60 fps, se quita en el cuerpo. |

---

## What is **not** in this spec

- Sprites de `references/source-assets/snake-assets/` o cualquier imagen externa.
- Movimiento interpolado.
- Patrones fijos de obstáculos u obstáculos que se renuevan.
- Frutas con valores distintos, fruta bonus temporal y power-ups.
- Wrap-around en los bordes.
- Controles táctiles o botones en pantalla.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida y selector de dificultad.
- Semilla reproducible.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
