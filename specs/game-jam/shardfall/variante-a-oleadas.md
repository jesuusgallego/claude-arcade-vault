# SPEC JAM — SHARDFALL (variante A: Oleadas)

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-09
> **Objective:** Crear SHARDFALL, un juego de esquivar lluvias de cristales con patrones, como motor TypeScript en canvas vectorial neón dentro de `/games/shardfall/play`: 12 oleadas con final, 3 vidas, puntos por near-miss y un multiplicador que sube mientras no te rozan los golpes, con su fila en el catálogo de Supabase y su ranking real.

---

## Por qué existe esta spec

El tema del jam es **SHARD RAIN: esquiva lluvias de cristales con patrones; bonus por near-miss y multiplicador sin roces**. SHARDFALL lo convierte en un único juego jugable:

- **Lluvias con patrones:** cada oleada es una lluvia con un patrón propio (cortina con hueco, lluvia aleatoria, tajo diagonal, peine de columnas, abanico, serpientes onduladas). Los patrones salen de una tabla en `lib/shardfall/patterns.ts`, con números exactos.
- **Bonus por near-miss:** pasar a 18 px o menos del borde de un cristal sin tocarlo da 25 puntos × multiplicador.
- **Multiplicador sin roces:** empieza en ×1 y sube 1 cada 5 s sin recibir un golpe, hasta ×10. Un golpe lo devuelve a ×1.

**Qué distingue a la variante A:** partida **por oleadas con final**. El jugador se mueve en 2D por la mitad inferior de la pantalla, tiene 3 vidas, y la partida termina al superar la oleada 12 (victoria con bonus) o al perder la última vida. El multiplicador premia la **seguridad** (pasar tiempo sin golpes) y el near-miss es un extra de riesgo. La variante B es una supervivencia continua de una sola vida.

SHARDFALL sigue el patrón de las SPEC 05, 07, 08 y 09: el motor no usa React, dibuja en un canvas y emite eventos a React. React se encarga del HUD, la pausa, el modal y el guardado. Las piezas comunes (`components/games/GameShell.tsx` y `app/games/actions.ts`) ya existen: esta spec solo las **usa**. Es un diseño propio, sin nombres, arte ni niveles de ningún juego comercial.

---

## Scope

**In:**

- Motor de SHARDFALL en TypeScript, sin React, en `lib/shardfall/`, diseñado en esta spec:
  - Área lógica de 800×600. Fases del motor: `ready` (quieto), `playing` y `gameover`.
  - Nave del jugador: rombo con hitbox circular de radio 7 px, en (400, 540) al empezar.
  - Controles:
    - `←` `↑` `→` `↓` y `W` `A` `S` `D` mueven la nave a 320 px/s (la diagonal se normaliza: misma velocidad total).
    - `Shift` (izquierdo o derecho) mantenido: movimiento de precisión a 140 px/s.
    - La nave se limita al rectángulo x ∈ [12, 788], y ∈ [300, 588].
    - En `ready`, la primera tecla de movimiento arranca la partida.
  - Cristales:
    - Cada cristal es un rombo vectorial con radio visual `r` y hitbox circular de radio `0,8 × r`.
    - Nacen en y = −24 (o en el emisor del abanico) y se eliminan al salir del área por más de 40 px por cualquier lado.
    - Velocidad base 200 px/s × factor del patrón × `1 + 0,06 × (oleada − 1)` (oleada 12: ×1,66).
  - Oleadas:
    - 12 oleadas. Cada una ejecuta un patrón de la tabla (ver Data model): 1 cortina, 2 lluvia, 3 tajo, 4 peine, 5 abanico, 6 serpientes, 7 cortina, 8 tajo, 9 peine, 10 abanico, 11 serpientes y 12 tormenta (cortina + lluvia a la vez).
    - Entre oleadas hay una pausa de 1,5 s sin cristales; la primera oleada empieza 1,5 s tras la primera tecla.
    - Una oleada termina cuando ya han nacido todos sus cristales y no queda ninguno en pantalla.
    - Los patrones usan `Math.random()` para huecos y posiciones, con las reglas de alcanzabilidad de la tabla.
  - Vidas y golpes:
    - 3 vidas. Un cristal que toca la hitbox de la nave (distancia entre centros < 7 + hitbox del cristal) quita 1 vida, destruye ese cristal, pone el multiplicador en ×1 y su temporizador a 0.
    - Tras un golpe, 1,5 s de invulnerabilidad: no se reciben golpes ni se conceden near-miss, y la nave parpadea (visible 0,1 s, oculta 0,1 s).
    - Con 0 vidas llega el fin de partida; la nave se dibuja en `--magenta` en el último frame.
  - Near-miss:
    - Hay near-miss cuando un cristal entra en la banda `7 + hitbox + 18` px de la nave sin tocarla y después sale de la banda (o sale del área) sin haberla tocado.
    - Cada cristal da como mucho un near-miss.
    - Suma `25 × multiplicador` y muestra un anillo amarillo en la nave.
  - Multiplicador sin roces:
    - Empieza en ×1. Sube 1 cada 5 s de partida en `playing` sin recibir golpes, hasta un máximo de ×10: `multiplicador = min(10, 1 + floor(tiempoLimpio / 5))`.
    - Un golpe pone `tiempoLimpio` en 0.
  - Puntuación:
    - Cristal esquivado (sale del área sin tocar): `1 × multiplicador`.
    - Near-miss: `25 × multiplicador`.
    - Oleada superada: `200 × número de oleada`.
    - Oleada perfecta (sin ningún golpe durante esa oleada): +500.
    - Los bonus de oleada no se multiplican.
    - Victoria (oleada 12 superada): +5000 y +1000 por vida restante.
    - La puntuación se limita a 10 000 000.
  - Fin de partida: perder la última vida, superar la oleada 12 o pulsar FIN abren el modal (`onGameOver`).
- Render vectorial neón con la paleta del Vault (ver Data model). No usa sprites, imágenes ni assets.
- `components/games/ShardfallGame.tsx`, que monta y destruye el motor.
- Página `app/games/shardfall/play/page.tsx` con `GameShell` y un HUD con Puntuación, Vidas (`♥`), Oleada (dos dígitos) y Multiplicador (`×N`).
- Pausa con botón, `P`, `Escape` y automática al ocultar la pestaña (ya la da `GameShell`).
- GUARDAR PUNTUACIÓN usa `saveScoreAction` con `gameId: "shardfall"`.
- Leyenda bajo el CRT: `← ↑ → ↓ / WASD MOVER · SHIFT PRECISIÓN · P PAUSA`.
- Migración que inserta `shardfall` en `public.games`.
- Portada nueva: `.cover-shardfall` en `app/globals.css` con el SVG `public/covers/shardfall.svg`.

**Out of scope (para specs futuras):**

- Vidas extra, escudos, bombas, power-ups y cualquier arma.
- Cristales que persiguen a la nave.
- Patrones generados por semilla o editor de patrones.
- Selector de oleada o de dificultad.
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
  'Doce oleadas de cristales de neón caen en patrones distintos: cortinas con hueco, tajos diagonales, abanicos y serpientes. Rozar un cristal sin tocarlo da puntos extra, y cada cinco segundos sin un golpe sube tu multiplicador hasta ×10. Tienes tres vidas: supera la oleada 12 para cobrar el bonus final.',
  'ARCADE', 'cover-shardfall', 'cyan'
);
```

No se crean tablas ni columnas. `scores` y el leaderboard se reutilizan tal cual (SPEC 06).

### API del motor

```ts
// lib/shardfall/engine.ts
export type ShardfallStats = {
  score: number;
  lives: number; // 3 → 0
  wave: number; // 1–12
  multiplier: number; // 1–10
};

export type ShardfallCallbacks = {
  /** Solo cuando cambia score, lives, wave o multiplier; nunca en cada frame. */
  onStats(stats: ShardfallStats): void;
  /** Una vez por partida: al perder la última vida, al ganar o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type ShardfallEngine = {
  pause(): void; // detiene update e input y vacía las teclas pulsadas; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // oleada 1, score 0, 3 vidas, ×1, fase ready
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
type WaveState = "intermission" | "running";
type Shard = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hit: number; // hit = SHARD_HIT_FACTOR × r
  color: string;
  inBand: boolean;
  grazed: boolean;
  sway?: { x0: number; amp: number; omega: number; phase: number; age: number };
};
type Spawn = Omit<Shard, "inBand" | "grazed"> & { t: number }; // t = segundo de la oleada
type Ring = {
  x: number;
  y: number;
  color: string;
  elapsed: number;
  duration: number;
  rFrom: number;
  rTo: number;
};
// player {x, y}, keys: Set<string>, shards: Shard[], schedule: Spawn[], rings: Ring[]
// score, lives, wave, waveTime, waveState, intermissionLeft, cleanTime, multiplier,
// invuln, hitThisWave, phase, paused, lastTime, rafId, gameOverFired
```

Cristales con `sway`: su `x` es `x0 + amp × sin(phase + omega × age)` y `age` crece con `dt`; su `vx` se ignora.

### Patrones (`lib/shardfall/patterns.ts`)

`buildWave(wave: number): Spawn[]` devuelve los cristales programados de la oleada, ordenados por `t`. Velocidad de cada cristal: `v = BASE_SPEED × factor × (1 + WAVE_SPEED_STEP × (wave − 1))`. Todos nacen con `y = −24`, `vx = 0` y `vy = v`, salvo el abanico y las serpientes.

| Patrón     | Oleadas | Factor | `r` | Color   | Generación                                                                                                                                                                                                                                         |
| ---------- | ------- | ------ | --- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `curtain`  | 1, 7    | 1,0    | 12  | cyan    | 8 filas (`t = 1,4 × i`, i = 0–7). Cada fila: 16 cristales en `x = 25 + 50k` (k = 0–15) salvo 2 consecutivos (hueco de 100 px). Inicio del hueco `g0` aleatorio en 0–14; el siguiente `g = clamp(g_anterior + entero aleatorio en [−4, 4], 0, 14)`. |
| `rain`     | 2       | 1,1    | 11  | cyan    | 24 salvas (`t = 0,3 × i`). Cada salva: 2 cristales con `x` aleatorio en [20, 780], separados al menos 60 px entre sí.                                                                                                                              |
| `diagonal` | 3, 8    | 1,0    | 12  | magenta | 3 tajos (`t0 = 2,2 × j`). Cada tajo: 16 cristales en `x = 25 + 50k` con `t = t0 + 0,09 × orden`, salvo 2 consecutivos (hueco aleatorio, inicio en 0–14). `orden = k` en los tajos 0 y 2 (de izquierda a derecha) y `15 − k` en el tajo 1.          |
| `comb`     | 4, 9    | 1,1    | 12  | magenta | 4 fases (`t0 = 1,8 × j`). Columnas en `x = 50 + 100c` (c = 0–7): las pares (c par) en las fases 0 y 2, las impares en las 1 y 3. Cada columna emite 6 cristales con `t = t0 + 0,15 × s` (s = 0–5).                                                 |
| `fan`      | 5, 10   | 0,9    | 11  | ice     | Emisor en (400, −24). 6 ráfagas (`t = 1,2 × i`). Ráfagas pares: 11 cristales con ángulos −50°, −40°…+50° respecto a la vertical. Ráfagas impares: 10 cristales con −45°, −35°…+45°. `vx = v × sin(ángulo)`, `vy = v × cos(ángulo)`.                |
| `zigzag`   | 6, 11   | 1,0    | 11  | ice     | 4 hebras (k = 0–3) con `x0 = 160 + 160k`. Cada hebra emite 24 cristales con `t = 0,2 × s` (s = 0–23), `sway = { x0, amp: 60, omega: 3,0, phase: k × π/2, age: 0 }` y `vy = v`.                                                                     |
| `storm`    | 12      | —      | —   | —       | Unión de una `curtain` con solo 6 filas y una `rain` con solo 20 salvas, ambas con `t` desde 0 y la velocidad de la oleada 12.                                                                                                                     |

Reglas de alcanzabilidad: el desplazamiento máximo del hueco entre filas de `curtain` es de 4 posiciones (200 px), menos de lo que la nave recorre en el intervalo entre filas (1,4 s × 320 px/s = 448 px).

### Constantes

```ts
// lib/shardfall/constants.ts
export const W = 800;
export const H = 600;
export const MAX_DT = 0.05; // s

export const PLAYER_R = 7; // hitbox, px
export const PLAYER_START = { x: 400, y: 540 } as const;
export const PLAYER_BOUNDS = {
  left: 12,
  right: 788,
  top: 300,
  bottom: 588,
} as const;
export const PLAYER_SPEED = 320; // px/s
export const PLAYER_SLOW = 140; // px/s con Shift

export const LIVES = 3;
export const INVULN = 1.5; // s tras un golpe
export const BLINK = 0.1; // s visible / s oculta

export const SHARD_HIT_FACTOR = 0.8;
export const SPAWN_Y = -24;
export const CULL_MARGIN = 40; // px fuera del área
export const BASE_SPEED = 200; // px/s
export const WAVE_SPEED_STEP = 0.06;

export const GRAZE_RANGE = 18; // px más allá de la suma de hitboxes
export const GRAZE_POINTS = 25; // × multiplicador
export const DODGE_POINTS = 1; // × multiplicador
export const MULT_MAX = 10;
export const MULT_STEP_S = 5; // s sin golpes por cada +1

export const WAVE_COUNT = 12;
export const INTERMISSION = 1.5; // s
export const WAVE_BONUS = 200; // × número de oleada
export const PERFECT_BONUS = 500;
export const WIN_BONUS = 5000;
export const WIN_LIFE_BONUS = 1000; // por vida restante
export const MAX_SCORE = 10_000_000;

export const RING_GRAZE = { duration: 0.25, rFrom: 10, rTo: 30 } as const; // px
export const RING_HIT = { duration: 0.3, rFrom: 8, rTo: 44 } as const; // px

export const PALETTE = {
  bg: "#000",
  grid: "rgba(0, 245, 255, 0.05)", // líneas de fondo
  frame: "rgba(0, 245, 255, 0.25)", // borde del área
  zone: "rgba(0, 255, 136, 0.06)", // franja inferior jugable (y ≥ 300)
  player: "#00ff88", // --green
  playerHit: "#ff006e", // --magenta, nave tras la última vida
  cyan: "#00f5ff", // --cyan, cristales cyan
  magenta: "#ff006e", // --magenta, cristales magenta
  ice: "#9fe9ff", // cristales hielo
  graze: "#f5ff00", // --yellow, anillo de near-miss
  hitRing: "#ff006e", // --magenta, anillo de golpe
} as const;
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba a la izquierda. El canvas tiene `width=800 height=600` y se escala por CSS al 100 % de `.crt-screen` (4:3, sin letterbox).
- `dt` en segundos con tope de 0,05 s. El movimiento y la detección de golpes se dividen en `ceil(dt × 120)` subpasos iguales (cada uno ≤ 1/120 s).
- Orden por frame: leer teclas → mover nave → avanzar la oleada (`waveTime`, nacimientos) → mover cristales → golpes y bandas de near-miss → eliminar los que salieron (dando puntos por esquivado y por near-miss pendiente) → temporizadores (`invuln`, `cleanTime`, multiplicador) → fin de oleada → anillos.
- Teclas por `event.code` (`ArrowLeft`, `KeyA`, `ShiftLeft`…). `preventDefault` en flechas y `WASD` y solo si `event.target` no es `input`/`textarea`. En `gameover` se ignoran las teclas. `pause()` vacía `keys`.
- El cristal golpeado se elimina sin dar puntos de esquivado ni near-miss.
- El near-miss se concede cuando el cristal sale de la banda sin tocar, o al ser eliminado si seguía dentro de ella. Mientras dura la invulnerabilidad `inBand` se mantiene en `false`.
- Formas: nave = rombo de 9 px de semialtura y 7 de semianchura con núcleo de 2 px; cristal = rombo alargado de semialtura `r × 1,5` y semianchura `r × 0,7`, orientado según su velocidad. Los de `zigzag` se orientan según el vector de movimiento actual.
- Glow neón con `shadowBlur` / `shadowColor`: fuerte en la nave y los anillos; medio (8) en los cristales, agrupados por color para no cambiar `shadowColor` en cada uno.
- La pantalla se dibuja con el fondo, la rejilla de 50 px, el marco, la franja inferior jugable, los cristales, la nave y los anillos. El canvas no dibuja ningún texto.

---

## Estructura de archivos

| Archivo                                             | Tipo       | Contenido                                                                                                                                              |
| --------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/shardfall/constants.ts`                        | nuevo      | área, nave, cristales, near-miss, multiplicador, bonus y `PALETTE`                                                                                     |
| `lib/shardfall/patterns.ts`                         | nuevo      | tabla de patrones y `buildWave(wave)`                                                                                                                  |
| `lib/shardfall/entities.ts`                         | nuevo      | funciones puras: `multiplierFor(cleanTime)`, `shardSpeed`, `moveShard`, `hitTest`, `bandTest`, `drawBackdrop`, `drawShards`, `drawPlayer`, `drawRings` |
| `lib/shardfall/engine.ts`                           | nuevo      | estado, teclado, oleadas, `update`, `draw`, bucle y `createShardfallEngine`                                                                            |
| `components/games/ShardfallGame.tsx`                | nuevo      | monta/destruye el motor y sincroniza `paused` y `over`                                                                                                 |
| `app/games/shardfall/play/page.tsx`                 | nuevo      | `dynamic(..., { ssr: false })` + `GameShell` con Vidas, Oleada y Multiplicador                                                                         |
| `supabase/migrations/<timestamp>_add_shardfall.sql` | nuevo      | insert en `games`                                                                                                                                      |
| `public/covers/shardfall.svg`                       | nuevo      | portada vectorial 640×480                                                                                                                              |
| `app/globals.css`                                   | modificado | solo se añade `.cover-shardfall`, junto a `.cover-snake`                                                                                               |

`GameShell.tsx`, `app/games/actions.ts`, asteroids, blockfall, brickstorm y snake no se modifican.

---

## Implementation plan

1. Crear la migración con `npx supabase migration new add_shardfall`, aplicarla con el MCP (`apply_migration`) y reiniciar `npm run dev`. Verificación: `execute_sql` → `select id from games` incluye `shardfall`.
2. Crear `public/covers/shardfall.svg` (viewBox 640×480, fondo `#05050f` con degradado radial cyan, rejilla tenue, 12 cristales rombo cayendo en cyan y magenta con glow, una nave verde abajo y un anillo amarillo a su alrededor, y scanlines como `snake.svg`) y añadir a `app/globals.css`, justo tras `.cover-snake`, `.cover-shardfall { background: #05050f url("/covers/shardfall.svg") center / cover no-repeat; }`. El estilo se revisa con `/frontend-design`. Verificación: `/games` muestra la tarjeta con su portada.
3. Crear `lib/shardfall/constants.ts`. Verificación: `npx tsc --noEmit`.
4. Crear `lib/shardfall/patterns.ts` con la tabla y `buildWave`. Verificación: `npx tsc --noEmit`; con un `console.log` temporal, `buildWave(12).length` coincide con 6×14 + 20×2 = 124 y todos los `t` están ordenados.
5. Crear `lib/shardfall/entities.ts`: multiplicador por tiempo limpio, movimiento (incluido `sway`), pruebas de golpe y de banda, y funciones de dibujo que reciben `ctx`. Verificación: `npx tsc --noEmit`.
6. Crear `lib/shardfall/engine.ts`:
   - Fases `ready` / `playing` / `gameover` y subestado de oleada (`intermission` / `running`).
   - Teclado por `event.code` con `Shift` de precisión, `preventDefault` solo en flechas y `WASD` y fuera de `input` / `textarea`.
   - Nacimientos por `waveTime`, golpes, vidas, invulnerabilidad, near-miss, esquivados, multiplicador, bonus de oleada y victoria.
   - `onStats` solo cuando hay cambios; `pause()` vacía las teclas; `destroy()` quita los listeners.

   Verificación: `npx tsc --noEmit`.

7. Crear `components/games/ShardfallGame.tsx` como `SnakeGame.tsx`: `useEffect` con `createShardfallEngine` y cleanup `destroy()`, callbacks en refs, `paused` → `pause()` / `resume()` y `over` → `end()`. Verificación: `npx tsc --noEmit`.
8. Crear `app/games/shardfall/play/page.tsx` con `GameShell`:
   - `gameId="shardfall"` y `title="SHARDFALL"`.
   - Stats Vidas (`"♥".repeat(lives)`, clase `lives`), Oleada (`padStart(2, "0")`, clase `level`) y Multiplicador (`×${multiplier}`, clase `mult`).
   - La leyenda.

   Verificación manual: `/games/shardfall/play` se juega de principio a fin y guarda.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `select id from games` incluye `shardfall`.
- [ ] `/games` muestra la tarjeta SHARDFALL con la portada `.cover-shardfall`; `/games/shardfall` muestra su ficha y `SIN REGISTROS` si no hay puntuaciones.
- [ ] `/games/shardfall/play` muestra el canvas dentro del CRT y se juega con el teclado.
- [ ] Con la página más alta que la ventana, las flechas no desplazan la página.
- [ ] El HUD React muestra la Puntuación, las Vidas, la Oleada y el Multiplicador reales del motor; el canvas no dibuja texto, HUD ni `GAME OVER`.
- [ ] PAUSA, `P` y `Escape` pausan y reanudan. En pausa nada se mueve (ni cristales ni nave), las flechas no mueven la nave y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, las teclas del juego no reactivan el botón.
- [ ] Perder la última vida abre el modal FIN DEL JUEGO con la puntuación final real. FIN lo abre con la puntuación actual y el juego deja de responder.
- [ ] Escribir iniciales con espacios en el input del modal funciona, y pulsar `P` o `W` dentro del input no pausa ni mueve la nave.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'shardfall'`, el nombre en mayúsculas y la puntuación final (comprobado con `execute_sql`).
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y un doble clic no crea dos filas.
- [ ] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [ ] Tras guardar, recargar `/games/shardfall` y `/hall-of-fame` muestra la nueva puntuación (pestaña SHARDFALL).
- [ ] JUGAR DE NUEVO cierra el modal y empieza una partida en la oleada 01, con Puntuación 0, 3 vidas, ×1 y la nave quieta en (400, 540).
- [ ] Salir con SALIR y volver a entrar no duplica la velocidad de los cristales ni la respuesta a las teclas.
- [ ] La leyenda `← ↑ → ↓ / WASD MOVER · SHIFT PRECISIÓN · P PAUSA` aparece bajo el CRT.
- [ ] `/games/asteroids/play`, `/games/blockfall/play`, `/games/brickstorm/play` y `/games/snake/play` siguen funcionando igual (pausa, modal, guardado).
- [ ] La consola del navegador no muestra errores durante una partida completa.

Propios de SHARDFALL (variante A):

- [ ] Al entrar, la nave está quieta en (400, 540) y no cae ningún cristal hasta pulsar una tecla de movimiento; la primera oleada empieza 1,5 s después de esa tecla.
- [ ] La nave se mueve a 320 px/s y no sale del rectángulo x ∈ [12, 788], y ∈ [300, 588]; en diagonal no es más rápida que en línea recta.
- [ ] Con `Shift` pulsado la nave se mueve a 140 px/s.
- [ ] Las oleadas 1–12 usan los patrones de la tabla en ese orden, y entre oleadas hay 1,5 s sin cristales.
- [ ] En `curtain` cada fila tiene un hueco de 2 cristales (100 px) y el hueco nunca se desplaza más de 4 posiciones entre filas consecutivas.
- [ ] En `fan` las ráfagas pares tienen 11 cristales y las impares 10, y salen del centro superior abriéndose en abanico.
- [ ] En `zigzag` los cristales de cada hebra describen una onda de ±60 px en torno a su `x0`.
- [ ] La oleada 12 lanza a la vez una cortina de 6 filas y una lluvia de 20 salvas, y su velocidad es 1,66 veces la base del patrón.
- [ ] Un cristal que toca la nave quita 1 vida, desaparece, muestra un anillo magenta y pone el multiplicador en ×1.
- [ ] Tras un golpe la nave parpadea 1,5 s y en ese tiempo ningún cristal le quita vidas ni da near-miss.
- [ ] Pasar a 18 px o menos de un cristal sin tocarlo suma `25 × multiplicador` al salir de esa banda y muestra un anillo amarillo; un mismo cristal no da dos near-miss.
- [ ] Un cristal que golpea a la nave no concede near-miss ni puntos de esquivado.
- [ ] Cada cristal que sale del área sin tocar suma `1 × multiplicador`.
- [ ] Tras 5 s sin golpes el multiplicador pasa de ×1 a ×2, a los 10 s a ×3, y a partir de 45 s se queda en ×10.
- [ ] Cada oleada superada suma `200 × número de oleada`; si no hubo golpes en ella, suma además 500.
- [ ] Superar la oleada 12 suma 5000 más 1000 por vida restante y abre el modal con esa puntuación.
- [ ] El HUD muestra `♥♥♥` al inicio y baja un corazón por golpe; con 0 vidas el modal se abre y la nave queda en magenta.
- [ ] La velocidad de los cristales en la oleada 6 es 1,30 veces la de la oleada 1 (mismo patrón y factor).
- [ ] Ningún valor del HUD se actualiza más de lo necesario: `onStats` solo se llama al cambiar un valor.

---

## Decisions

- **Sí:** id `shardfall` y título `SHARDFALL`. Es propio, sigue la familia de `blockfall` y no coincide con ningún nombre de `implemented-games.md`, `game-suggestions-to-do.md` ni otro jam. La propuesta previa `shard-rain` queda como concepto de origen, no como id.
- **Sí:** `cat` ARCADE y `color` cyan. El catálogo tiene ARCADE magenta y verde; cyan solo lo usa BLOCKFALL (PUZZLE), así que equilibra los colores.
- **Sí:** portada nueva `.cover-shardfall` con SVG propio. Ninguna portada existente representa cristales cayendo.
- **Sí:** 12 oleadas con final y bonus de victoria. Da una meta clara y un ranking con partidas completables.
- **No:** bucle infinito de oleadas. Eso es la variante B.
- **Sí:** 3 vidas con 1,5 s de invulnerabilidad. Permite aprender los patrones sin que un error termine la partida.
- **Sí:** movimiento 2D en la mitad inferior (y ≥ 300) con `Shift` de precisión. Da margen para esquivar y permite rozar cristales a voluntad.
- **No:** movimiento por toda la pantalla. Quitaría el tiempo de reacción que dan los cristales al caer.
- **Sí:** hitbox circular de 7 px frente a cristales de hitbox `0,8 × r`. El choque es justo y legible con la forma de rombo.
- **Sí:** near-miss se concede al salir de la banda (o del área), una vez por cristal, y no durante la invulnerabilidad. Evita puntuar rozando un cristal que luego acaba golpeando y evita cultivar el bonus mientras se es invulnerable.
- **Sí:** multiplicador por tiempo sin golpes (+1 cada 5 s, máximo ×10) que un golpe reinicia. Es la lectura de «multiplicador sin roces» de esta variante: premia la seguridad.
- **No:** que el near-miss suba el multiplicador. En esta variante el near-miss es un extra puntual; la variante B lo usa como motor del multiplicador.
- **Sí:** puntos de 1 por cristal esquivado y 25 por near-miss, ambos × multiplicador. El near-miss vale 25 veces un esquivado: el riesgo compensa.
- **Sí:** bonus de oleada (`200 × n`) y de oleada perfecta (+500) sin multiplicar. Mantiene los números controlados y premia no recibir golpes.
- **Sí:** tabla de 6 patrones con huecos aleatorios acotados y números exactos. Es la parte «patrones» del tema, determinista en estructura y variable en posición.
- **No:** cristales que se curvan o persiguen. Rompería la lectura de patrones.
- **Sí:** velocidad `200 × factor × (1 + 0,06 × (oleada − 1))`. Escala suave hasta ×1,66 en la última oleada.
- **Sí:** pausa de 1,5 s entre oleadas. Da un respiro y separa los patrones.
- **Sí:** `Math.random()` sin semilla para huecos y posiciones. Mismo criterio que SNAKE.
- **Sí:** el motor es TypeScript sin React en `lib/shardfall/`, más `patterns.ts` como `levels.ts` en brickstorm.
- **Sí:** usar `GameShell` y `saveScoreAction` sin modificarlos.
- **Sí:** el leaderboard reutiliza `getTopScores`, la ficha y el Salón sin código nuevo.
- **No:** HUD, PAUSA, `GAME OVER` ni textos en el canvas. Duplicarían el HUD y los overlays de React.

---

## Risks

| Riesgo                                                                      | Mitigación                                                                                                                               |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `StrictMode` monta el efecto dos veces y deja dos bucles                    | `destroy()` cancela rAF y quita los listeners; el cleanup siempre lo llama.                                                              |
| Las flechas o `Espacio` activan botones con foco o desplazan la página      | `blur()` en PAUSA/FIN (ya en `GameShell`); `preventDefault` solo en las teclas del juego fuera de inputs.                                |
| `Shift` queda «pegado» al pausar o cambiar de pestaña                       | `pause()` vacía `keys`, y el `keyup` se procesa también tras reanudar; la pausa automática por pestaña oculta también llama a `pause()`. |
| Un hueco de cortina inalcanzable                                            | El hueco se desplaza como mucho 4 posiciones (200 px) entre filas y la nave recorre 448 px en ese intervalo.                             |
| `storm` (cortina + lluvia) deja un hueco bloqueado por un cristal aleatorio | Es la oleada final y se acepta; el invulnerable de 1,5 s tras el golpe lo compensa y la rareza es baja con 2 cristales cada 0,3 s.       |
| Al reanudar o tras un tirón, los cristales saltan                           | `dt` con tope de 0,05 s y `lastTime` reiniciado en `resume()`.                                                                           |
| Un cristal atraviesa la nave entre dos frames (tunneling) | Movimiento y golpes en subpasos de 1/120 s: con velocidad relativa máxima de 652 px/s (cristal 332 + nave 320) avanzan ≤ 5,5 px por subpaso, menos que la suma de hitboxes (≥ 15,8 px). |
| Guardar antes de aplicar la migración falla por la FK                       | La migración (paso 1) va antes que el juego y que las pruebas de guardado.                                                               |
| El juego nuevo no aparece por la caché de `games` (`cacheLife("hours")`)    | Reiniciar `npm run dev` tras aplicar la migración.                                                                                       |
| `shadowBlur` en decenas de cristales penaliza el rendimiento                | Glow medio (8) agrupado por color, no por cristal; si baja de 60 fps, se reduce a 4.                                                     |

---

## What is **not** in this spec

- Vidas extra, escudos, bombas, power-ups y armas.
- Cristales que persiguen o se curvan.
- Patrones por semilla y editor de patrones.
- Selector de oleada o de dificultad.
- Controles táctiles, ratón o botones en pantalla.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
