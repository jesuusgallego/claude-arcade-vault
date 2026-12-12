# SPEC 12 — Juego NEON CROSSING jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 11
> **Date:** 2026-12-12
> **Objective:** Crear un juego de cruzar carretera y canal con una rana robot neón, como motor TypeScript en canvas dentro de `/games/neon-crossing/play`, con su fila en el catálogo de Supabase y su ranking real en la ficha y el Salón.

---

## Por qué existe esta spec

NEON CROSSING sale de `specs/game-jam/frogger/01-frogger-core.md`, que describe un juego del género «cruzar la carretera y el río». No se implementa tal cual porque no encaja con el código actual:

- Usa el nombre de una marca comercial. Aquí el juego tiene nombre, personaje y arte propios.
- Usa el color `lime`, que la tabla `games` no admite.
- Dibuja HUD dentro del canvas y monta su propio modal de guardado. Eso ya lo hacen el HUD React y `GameShell`.
- No contempla skins ni controles táctiles, que los juegos actuales ya tienen.

Se mantienen sus mecánicas: saltos de una celda, tráfico letal, canal con troncos y plataformas sumergibles, 5 metas, 3 vidas, temporizador y la puntuación. Las piezas comunes (`GameShell`, `saveScoreAction`, `TouchControls`, skins) solo se **usan**.

---

## Scope

**In:**

- Motor de NEON CROSSING en TypeScript, sin React, en `lib/neon-crossing/`:
  - Tablero de 16 × 12 celdas de 50 px (800 × 600). De arriba abajo (filas 0–11):

    | Fila | Zona               |
    | ---- | ------------------ |
    | 0    | Metas (5 huecos)   |
    | 1–4  | Canal (4 carriles) |
    | 5    | Mediana segura     |
    | 6–10 | Carretera (5)      |
    | 11   | Salida segura      |

  - **Salida:** la rana aparece en la columna 7, fila 11.
  - **Controles:** `←` `↑` `→` `↓` y `W` `A` `S` `D`. Cada pulsación es un salto de una celda que dura 120 ms. Se ignora `event.repeat`. Durante un salto se guarda como máximo una pulsación pendiente. No se puede saltar fuera del tablero.
  - **Inicio de partida:** fase `ready`. El tráfico y el canal se mueven, pero el temporizador no corre hasta el primer salto.
  - **Carretera:** coches (1 celda) y camiones (2 o 3 celdas) en bucle continuo, con sentidos alternos. Tocar uno es una muerte, también en mitad de un salto.
  - **Canal:** troncos (3 o 4 celdas) y grupos de plataformas sumergibles (2 o 3 celdas). La rana se desplaza con el apoyo sobre el que está.
  - **Plataformas sumergibles:** ciclo de 3 s visibles y 1,5 s hundidas. Parpadean los últimos 0,6 s antes de hundirse. Cada grupo tiene un desfase distinto.
  - **Metas:** 5 huecos de 2 columnas (columnas 1–2, 4–5, 7–8, 10–11 y 13–14), separados por muro. Al llegar a un hueco libre queda ocupado y la rana vuelve a la salida.
  - **Muertes:** (a) chocar con un vehículo, (b) caer al agua, (c) hundirse la plataforma bajo la rana, (d) salir por un lateral arrastrada por un apoyo, (e) saltar a un muro o a una meta ocupada, (f) agotar el tiempo.
  - **Tiempo por intento:** `max(8, 15 − (nivel − 1))` s. Se reinicia tras cada muerte y tras cada meta.
  - **Vidas:** 3. Cada muerte resta 1 y muestra una marca durante 0,8 s antes de reaparecer. Con 0 vidas termina la partida (`onGameOver`).
  - **Puntuación:**
    - +10 por cada fila alcanzada por primera vez en la ronda (hacia arriba).
    - +50 al ocupar una meta.
    - +10 × segundos enteros restantes al ocupar una meta.
    - +200 al ocupar las 5 metas (ronda completada).
  - **Niveles:** al completar la ronda sube el nivel, se vacían las metas y las velocidades se multiplican por `min(2, 1 + 0,15 × (nivel − 1))`. El ciclo de inmersión no cambia.
- Arte vectorial neón original con las tres skins (`classic`, `neon`, `retro`). No usa imágenes en el canvas.
- `components/games/NeonCrossingGame.tsx`, que monta y destruye el motor.
- Página `app/games/neon-crossing/play/page.tsx` con `GameShell` y un HUD con Puntuación, Vidas, Nivel y Tiempo.
- Pausa con botón, `P`, `Escape` y automática al ocultar la pestaña (ya la da `GameShell`).
- Fin de partida: perder la última vida o pulsar FIN abren el modal FIN DEL JUEGO. GUARDAR PUNTUACIÓN usa `saveScoreAction` con `gameId: "neon-crossing"`.
- Leyenda bajo el CRT: `← ↑ → ↓ / WASD SALTAR · P PAUSA`.
- Controles táctiles: D-pad completo en el gamepad MK-II, sin A ni B.
- Migración que inserta `neon-crossing` en `public.games`.
- Portada nueva `.cover-neon-crossing` con `public/covers/neon-crossing.svg`.
- Filas nuevas en `references/implemented-games.md` y en la tabla de specs de `CLAUDE.md`, y estado actualizado en `references/game-suggestions-to-do.md`.

**Out of scope (para specs futuras):**

- Bonus en las metas, enemigos en el canal y otros eventos especiales.
- Animaciones de muerte elaboradas y partículas.
- Vidas extra y selector de dificultad.
- Gestos (deslizar el dedo para saltar).
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Realtime en el leaderboard.
- Tests automatizados.

---

## Data model

### Catálogo

```sql
-- supabase/migrations/<timestamp>_add_neon-crossing.sql
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'neon-crossing', 'NEON CROSSING', 'Cruza la autopista y el canal de luz.',
  'Tu rana robot tiene que cruzar una autopista de tráfico neón y un canal de troncos y plataformas que se hunden. Ocupa las cinco metas para completar la ronda: cada nivel acelera el tablero y te deja menos tiempo. Tres vidas y ningún paso en falso.',
  'ARCADE', 'cover-neon-crossing', 'cyan'
);
```

No se crean tablas ni columnas. `scores` y el leaderboard se reutilizan tal cual (SPEC 06).

### API del motor

```ts
// lib/neon-crossing/engine.ts
export type NeonCrossingStats = {
  score: number;
  lives: number; // empieza en 3
  level: number; // empieza en 1, sin máximo
  time: number; // segundos restantes, redondeados hacia arriba
};

export type NeonCrossingCallbacks = {
  /** Solo cuando cambia algún valor; nunca en cada frame. */
  onStats(stats: NeonCrossingStats): void;
  /** Una vez por partida: al perder o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type NeonCrossingEngine = {
  pause(): void; // detiene update e input; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // partida nueva en fase ready
  setSkin(id: SkinId): void; // cambia la apariencia sin reiniciar
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

export function createNeonCrossingEngine(
  canvas: HTMLCanvasElement,
  callbacks: NeonCrossingCallbacks,
  initialSkin?: SkinId,
): NeonCrossingEngine;
```

Estado interno (no exportado):

```ts
type Phase = "ready" | "playing" | "dying" | "gameover";
type Dir = "up" | "down" | "left" | "right";
type Frog = { x: number; row: number }; // x en celdas, puede ser fraccionaria en el canal
type Jump = { from: Frog; to: Frog; elapsed: number }; // elapsed en s
// frog, jump: Jump | null, queuedDir: Dir | null, goals: boolean[5]
// lanes, score, lives, level, timeLeft, bestRow, phase, paused,
// dyingElapsed, lastTime, rafId, gameOverFired
```

### Constantes

```ts
// lib/neon-crossing/constants.ts
export const COLS = 16;
export const ROWS = 12;
export const CELL = 50; // px
export const W = COLS * CELL; // 800
export const H = ROWS * CELL; // 600
export const MAX_DT = 0.05; // s

export const START = { x: 7, row: 11 } as const;
export const START_LIVES = 3;
export const JUMP_DURATION = 0.12; // s
export const DEATH_DURATION = 0.8; // s

export const TIME_BASE = 15; // s en el nivel 1
export const TIME_DEC = 1; // s menos por nivel
export const TIME_MIN = 8; // s

export const ROW_POINTS = 10;
export const GOAL_POINTS = 50;
export const TIME_POINTS = 10; // × segundo restante
export const ROUND_POINTS = 200;

export const SPEED_INC = 0.15; // por nivel
export const SPEED_MAX_FACTOR = 2;

export const GOAL_COLS = [1, 4, 7, 10, 13] as const; // cada meta ocupa 2
export const LANE_PERIOD = 20; // celdas; el bucle empieza fuera de pantalla

export const DIVE_VISIBLE = 3; // s
export const DIVE_HIDDEN = 1.5; // s
export const DIVE_WARNING = 0.6; // s de parpadeo, dentro de los visibles

export type EntityKind = "car" | "truck" | "log" | "diver";
export type LaneDef = {
  row: number;
  dir: 1 | -1;
  speed: number; // celdas/s en el nivel 1
  kind: EntityKind;
  width: number; // celdas
  offsets: readonly number[]; // posición inicial dentro de LANE_PERIOD
};
export const LANES: readonly LaneDef[];
export const SKINS: Record<SkinId, Skin>;
```

Valores de `LANES` (ajustables al probar, sin cambiar el resto de reglas):

| Fila | Tipo    | Ancho | Sentido | Celdas/s | Posiciones   |
| ---- | ------- | ----- | ------- | -------- | ------------ |
| 1    | `diver` | 2     | ←       | 1,4      | 0, 5, 10, 15 |
| 2    | `log`   | 4     | →       | 2,2      | 0, 7, 13     |
| 3    | `log`   | 3     | ←       | 1,6      | 0, 5, 10, 15 |
| 4    | `diver` | 3     | →       | 1,2      | 0, 5, 10, 15 |
| 6    | `car`   | 1     | ←       | 3,0      | 0, 10        |
| 7    | `truck` | 3     | →       | 1,8      | 4, 14        |
| 8    | `car`   | 1     | ←       | 2,5      | 2, 8, 15     |
| 9    | `truck` | 2     | →       | 2,0      | 0, 10        |
| 10   | `car`   | 1     | ←       | 1,5      | 0, 7, 14     |

Convenciones:

- Coordenadas lógicas 800 × 600, origen arriba a la izquierda. El canvas se escala por CSS al 100 % de `.crt-screen`, que ya es 4:3.
- `dt` en segundos con tope de 0,05 s.
- La posición de cada entidad es `((offset + dir × recorrido) mod LANE_PERIOD) − 4`, así entra y sale fuera de la pantalla.
- Colisión con vehículos: rectángulos solapados, con la caja de la rana al 70 % de la celda.
- Apoyo en el canal: el centro de la rana (`x + 0,5`) debe quedar dentro de un tronco o plataforma no hundida. Se comprueba al aterrizar y en cada frame mientras no salta. Durante un salto no hay arrastre.
- Al aterrizar fuera del canal, `x` se redondea a la columna más cercana (0–15).
- Arte: rana robot (cuerpo anguloso, dos ópticas y patas articuladas que se extienden al saltar), vehículos como siluetas de luz, troncos como barras segmentadas y plataformas como discos hexagonales.
- El canvas no dibuja texto, puntuación, vidas, barra de tiempo ni `GAME OVER`.
- `classic` usa la paleta del Vault: rana `--green`, coches `--magenta` y `--yellow`, camiones gris metálico, troncos `--yellow` atenuado, plataformas `--cyan`. `neon` sube el glow y `retro` usa colores planos sin glow y con píxel marcado.

---

## Estructura de archivos

| Archivo                                                 | Tipo       | Contenido                                                      |
| ------------------------------------------------------- | ---------- | -------------------------------------------------------------- |
| `lib/neon-crossing/constants.ts`                        | nuevo      | tablero, tiempos, puntuación, `LANES` y `SKINS`                |
| `lib/neon-crossing/entities.ts`                         | nuevo      | posiciones, colisiones, apoyo, metas y funciones de dibujo     |
| `lib/neon-crossing/engine.ts`                           | nuevo      | estado, teclado, `update`, `draw`, bucle y creación del motor  |
| `components/games/NeonCrossingGame.tsx`                 | nuevo      | monta/destruye el motor y sincroniza `paused`, `over` y `skin` |
| `app/games/neon-crossing/play/page.tsx`                 | nuevo      | `dynamic(..., { ssr: false })` + `GameShell`                   |
| `lib/touch-controls.ts`                                 | modificado | layout `neon-crossing` (D-pad completo) y su clave en el tipo  |
| `supabase/migrations/<timestamp>_add_neon-crossing.sql` | nuevo      | insert en `games`                                              |
| `public/covers/neon-crossing.svg`                       | nuevo      | portada original                                               |
| `app/globals.css`                                       | modificado | `.cover-neon-crossing`                                         |
| `references/implemented-games.md`                       | modificado | fila del juego                                                 |
| `references/game-suggestions-to-do.md`                  | modificado | `neon-crossing` pasa a `Implementada`                          |
| `CLAUDE.md`                                             | modificado | fila de la spec 12, ruta de juego y lista de juegos en `games` |

`GameShell.tsx`, `TouchControls.tsx`, `app/games/actions.ts` y los demás juegos no se modifican.

---

## Implementation plan

1. Crear la portada (`public/covers/neon-crossing.svg` y `.cover-neon-crossing`) con `/frontend-design`. Crear la migración con `npx supabase migration new add_neon-crossing`, aplicarla con el MCP (`apply_migration`) y reiniciar `npm run dev`. Verificación: `select id from games` incluye `neon-crossing`; `/games` muestra la tarjeta.
2. Crear `lib/neon-crossing/constants.ts` con los valores de esta spec y las tres skins. Verificación: `npx tsc --noEmit`.
3. Crear en `entities.ts` la lógica pura: posición de entidades, factor de velocidad, ciclo de inmersión, colisión, apoyo y meta. Verificación: `npx tsc --noEmit`.
4. Añadir a `entities.ts` las funciones de dibujo, que reciben `ctx` y la skin. Verificación: `npx tsc --noEmit`.
5. Crear `engine.ts` con el bucle, las fases, el movimiento de los carriles y el dibujo. Verificación: `npx tsc --noEmit`.
6. Añadir al motor el teclado, el salto, las muertes, las metas, la puntuación, los niveles y `onStats` solo en cambios. `preventDefault` solo en las teclas del juego y fuera de `input` / `textarea`. Verificación: `npx tsc --noEmit`.
7. Crear `NeonCrossingGame.tsx` como `SnakeGame.tsx` y la página con `GameShell`, HUD y leyenda. Verificación manual: se juega de principio a fin y guarda.
8. Añadir el layout táctil en `lib/touch-controls.ts` y pasarlo a `GameShell`. Verificación manual con emulación táctil.
9. Actualizar `references/implemented-games.md`, `references/game-suggestions-to-do.md` y `CLAUDE.md`.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [ ] `select id from games` incluye `neon-crossing`.
- [ ] `/games` muestra la tarjeta NEON CROSSING con su portada; `/games/neon-crossing` muestra su ficha y `SIN REGISTROS` si no hay puntuaciones.
- [ ] `/games/neon-crossing/play` muestra el canvas dentro del CRT y se juega con el teclado.
- [ ] Con la página más alta que la ventana, las flechas no desplazan la página.
- [ ] El HUD React muestra Puntuación, Vidas, Nivel y Tiempo reales; el canvas no dibuja texto, HUD ni `GAME OVER`.
- [ ] PAUSA, `P` y `Escape` pausan y reanudan. En pausa nada se mueve, el tiempo no corre y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, las teclas del juego no reactivan el botón.
- [ ] Perder abre el modal FIN DEL JUEGO con la puntuación final real. FIN lo abre con la puntuación actual y el juego deja de responder.
- [ ] Escribir iniciales con espacios, `W` o `A` en el input del modal funciona y no mueve la rana.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'neon-crossing'`, el nombre en mayúsculas y la puntuación final.
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y un doble clic no crea dos filas.
- [ ] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [ ] Tras guardar, recargar `/games/neon-crossing` y `/hall-of-fame` muestra la nueva puntuación.
- [ ] JUGAR DE NUEVO empieza en Nivel 01, Puntuación 0, 3 vidas, 15 s y metas vacías.
- [ ] Salir con SALIR y volver a entrar no duplica la velocidad ni los saltos.
- [ ] La leyenda `← ↑ → ↓ / WASD SALTAR · P PAUSA` aparece bajo el CRT.
- [ ] Asteroids, blockfall, brickstorm y snake siguen funcionando igual, con teclado y con gamepad táctil.
- [ ] La consola del navegador no muestra errores durante una partida completa.

Propios de NEON CROSSING:

- [ ] Antes del primer salto los carriles se mueven y el Tiempo se queda en 15.
- [ ] Cada pulsación mueve la rana exactamente una celda; mantener la tecla no encadena saltos.
- [ ] La rana no puede saltar fuera del tablero.
- [ ] Tocar un coche o camión, también en mitad de un salto, resta una vida.
- [ ] Caer al agua resta una vida.
- [ ] Sobre un tronco o plataforma visible, la rana se desplaza con él.
- [ ] Una plataforma parpadea antes de hundirse, y al hundirse bajo la rana resta una vida.
- [ ] Salir por un lateral arrastrada por un apoyo resta una vida.
- [ ] Agotar el tiempo resta una vida.
- [ ] Alcanzar una fila nueva suma 10 puntos; volver a alcanzarla en la misma ronda no suma, tampoco tras morir.
- [ ] Ocupar una meta suma 50 + 10 × segundos enteros restantes, deja la meta marcada y devuelve la rana a la salida con el tiempo completo.
- [ ] Saltar al muro o a una meta ocupada resta una vida.
- [ ] La quinta meta suma además 200, vacía las metas y sube el Nivel a 02, con carriles más rápidos y 14 s de tiempo.
- [ ] El tiempo nunca baja de 8 s y el factor de velocidad nunca pasa de 2.
- [ ] Perder la tercera vida termina la partida.
- [ ] Cambiar de skin durante la partida cambia la apariencia sin reiniciarla.
- [ ] En táctil, el D-pad mueve la rana en las cuatro direcciones y A y B aparecen atenuados.

---

## Decisions

- **Sí:** id `neon-crossing` y título `NEON CROSSING`. Es un nombre propio y ya estaba propuesto en `references/game-suggestions-to-do.md`.
- **No:** el nombre del juego comercial en el que se basa el género. Es una marca.
- **Sí:** protagonista rana robot neón con diseño vectorial propio. Mantiene la idea de la spec original sin copiar su personaje ni su arte.
- **Sí:** `cat` ARCADE y `color` cyan. El verde ya lo usa snake y `lime` no es válido.
- **Sí:** tablero de 800 × 600 con 16 × 12 celdas. Encaja en el 4:3 del CRT sin bandas.
- **No:** 640 × 560 de la spec original. Dejaba bandas laterales en el CRT.
- **Sí:** 4 carriles de canal y 5 de carretera. Es lo que cabe en 12 filas.
- **Sí:** tiempo de 15 s que baja 1 s por nivel, con mínimo de 8 s. Se eligió el ritmo exigente de la spec original.
- **Sí:** carriles fijos en una tabla. Garantiza que siempre haya huecos cruzables y que se pueda probar.
- **No:** carriles aleatorios. Podrían generar tramos imposibles.
- **Sí:** tope de ×2 en la velocidad. Sin tope, los niveles altos serían imposibles.
- **Sí:** fase `ready` hasta el primer salto. El tiempo no corre antes de que el jugador esté listo.
- **Sí:** parpadeo antes de hundirse. Evita muertes sin aviso.
- **Sí:** pausa de 0,8 s al morir. Deja ver la causa sin añadir animaciones elaboradas.
- **Sí:** las tres skins desde el principio. `GameShell` muestra el selector en todos los juegos.
- **Sí:** D-pad táctil completo, como snake. El juego solo usa las cuatro direcciones.
- **No:** HUD ni barra de tiempo en el canvas. Duplicarían el HUD React.
- **No:** modal ni guardado propios. `GameShell` y `saveScoreAction` ya lo cubren.
- **Sí:** el leaderboard reutiliza `getTopScores`, la ficha y el Salón sin código nuevo.

---

## Risks

| Riesgo                                                   | Mitigación                                                                    |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Con 15 s o menos el juego resulta demasiado difícil      | Los tiempos y `LANES` están en `constants.ts` y se ajustan tras probar.       |
| Muertes en el canal que parecen injustas en los bordes   | El apoyo se decide con el centro de la rana, y solo al aterrizar o en reposo. |
| `StrictMode` monta el efecto dos veces y deja dos bucles | `destroy()` cancela rAF y quita listeners; el cleanup siempre lo llama.       |
| Guardar antes de aplicar la migración falla por la FK    | La migración es el primer paso del plan.                                      |
| El juego no aparece por la caché de `games`              | Reiniciar `npm run dev` tras aplicar la migración.                            |
| `shadowBlur` en muchas entidades baja los fps            | Agrupar el dibujo por color y reducir el glow si baja de 60 fps.              |

---

## What is **not** in this spec

- Bonus en las metas, enemigos en el canal y eventos especiales.
- Animaciones de muerte elaboradas y partículas.
- Vidas extra y selector de dificultad.
- Gestos táctiles.
- Sonido y música.
- Escalado por `devicePixelRatio`.
- Supabase Auth, anti-trampas, rate limiting y Realtime.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
