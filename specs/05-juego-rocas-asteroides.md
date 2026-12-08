# SPEC 05 — Juego ROCAS (asteroides) jugable

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-08
> **Objective:** Portar el juego de asteroides de `references/started-games/02-asteroids/` a un motor TypeScript que se ejecuta en un canvas dentro del reproductor de `/juegos/rocas/jugar` y comunica puntuación, vidas, nivel y fin de partida a la UI React existente.

---

## Por qué existe esta spec

Hasta ahora `components/game-player.tsx` simula todas las partidas: la puntuación sube con un `setInterval` y la arena es decorativa. ROCAS es el primer juego real del Vault. Esta spec fija el patrón que seguirán los siguientes juegos: **motor sin React** que dibuja en un canvas y **emite eventos** a React, que sigue siendo dueño del HUD, la pausa, el modal de fin y el guardado de puntuación.

---

## Scope

**In:**

- Motor de ROCAS en TypeScript, sin React, en `lib/rocas/`, portado desde `references/started-games/02-asteroids/game.js` con la misma jugabilidad:
  - Nave con rotación (`←` `→`), propulsión (`↑`), inercia, fricción y disparo (`Espacio`, cooldown 0,2 s).
  - Espacio toroidal (envolvimiento en los bordes) en un área lógica de 800×600.
  - Asteroides de 3 tamaños que se parten (grande → 2 medianos → 2 pequeños). Puntos: grande 20, mediano 50, pequeño 100.
  - 3 vidas, 2 s de espera tras morir e invencibilidad de 3 s con parpadeo al reaparecer.
  - Niveles: al vaciar el campo se pasa al siguiente con `3 + nivel` asteroides.
  - Power-up de triple disparo (3x, 5 s): 15 % de probabilidad por asteroide destruido, garantizado al quinto, máximo uno por nivel, desaparece a los 12 s.
  - Partículas de explosión.
- Paleta neón del Vault en el canvas (ver Data model). Mismas formas vectoriales que el original.
- Se eliminan del canvas el HUD (`SCORE`, `NIVEL`, iconos de vida, contador 3x) y el overlay `GAME OVER` / `ESPACIO PARA REINICIAR`. Esa información pasa a la UI React.
- Componente cliente `components/games/rocas-canvas.tsx` que monta el motor en un `useEffect`, lo destruye al desmontar y expone `restart()` y `end()` por `ref`.
- `components/game-player.tsx` modificado: cuando `game.id === "rocas"` el canvas sustituye a `.game-arena` dentro de `.crt-screen`, y el HUD (puntuación, vidas, nivel) muestra los datos reales del motor.
- Indicador 3x en el HUD React con los segundos restantes, visible solo mientras el power-up está activo.
- Pausa: botón PAUSA/REANUDAR existente, teclas `P` y `Escape`, y pausa automática al ocultar la pestaña (`visibilitychange`).
- Fin de partida: el botón FIN y perder la última vida abren el modal FIN DEL JUEGO existente con la puntuación real. GUARDAR PUNTUACIÓN usa `saveScore` de `lib/session.ts` con `game: "rocas"`. JUGAR DE NUEVO reinicia el motor.
- Leyenda de controles bajo el CRT, solo para ROCAS: `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA`.
- Las teclas del juego (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `Space`) no desplazan la página mientras se juega.

**Out of scope (para specs futuras):**

- Controles táctiles o botones en pantalla.
- Sonido y música.
- OVNIs enemigos (los menciona el texto `long` de ROCAS en `lib/games.ts`, que no se cambia en esta spec).
- Guardar puntuaciones en Supabase o mostrar puntuaciones reales en el Salón o en la ficha del juego.
- Portar los demás juegos de `references/started-games/` (`03-tetris`, `04-arkanoid`).
- Cambios en la simulación de los demás juegos del catálogo.
- Escalado del canvas por `devicePixelRatio`.
- Selector de dificultad, récord personal en partida y tabla de niveles.
- Tests automatizados.

---

## Data model

No se crean claves de `localStorage` nuevas ni tablas. Se reutiliza `av_scores` vía `saveScore({ game: "rocas", score, name })`.

API pública del motor:

```ts
// lib/rocas/engine.ts
export type RocasStats = {
  score: number;
  lives: number; // 0..3
  level: number; // empieza en 1
  tripleShot: number; // segundos restantes de 3x, redondeado a 0.1; 0 = inactivo
};

export type RocasCallbacks = {
  /** Solo se llama cuando cambia algún valor de RocasStats, no en cada frame. */
  onStats(stats: RocasStats): void;
  /** Una vez por partida: al perder la última vida o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type RocasEngine = {
  pause(): void; // detiene update; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt
  restart(): void; // partida nueva: score 0, 3 vidas, nivel 1
  end(): void; // fuerza game over y llama onGameOver
  destroy(): void; // cancela requestAnimationFrame y quita listeners de teclado
};

export function createRocasEngine(
  canvas: HTMLCanvasElement,
  callbacks: RocasCallbacks,
): RocasEngine;
```

Estado interno (no exportado), igual que el original:

```ts
type RocasStatus = "playing" | "dead" | "gameover";
// ship, bullets, asteroids, particles, powerUps, score, lives, level,
// status, deadTimer, powerUpSpawned, killsSinceSpawn
```

Constantes (`lib/rocas/constants.ts`), con los valores del original:

```ts
export const W = 800;
export const H = 600;
export const RADII = [0, 16, 30, 50];
export const SPEEDS = [0, 85, 55, 32];
export const POINTS = [0, 100, 50, 20];
export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_DURATION = 5;
export const POWERUP_TTL = 12;
export const TRIPLE_SPREAD = 0.18;

export const PALETTE = {
  bg: "#000",
  ship: "#00f5ff", // --cyan
  thrust: "#ff006e", // --magenta
  asteroid: "#ff006e", // --magenta
  bullet: "#f5ff00", // --yellow
  powerUp: "#00ff88", // --green
  particle: "#00f5ff",
} as const;
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba a la izquierda. El canvas tiene `width=800 height=600` y se escala por CSS al 100 % de `.crt-screen` (ya es 4:3).
- Velocidades en px/s, `dt` en segundos con tope de 0,05 s.
- El glow neón se hace con `ctx.shadowBlur` y `ctx.shadowColor` del color de cada entidad.

Componente:

```ts
// components/games/rocas-canvas.tsx  ("use client")
export type RocasHandle = { restart(): void; end(): void };
type Props = {
  ref: React.Ref<RocasHandle>;
  paused: boolean;
  onStats(stats: RocasStats): void;
  onGameOver(finalScore: number): void;
  onTogglePause(): void; // teclas P / Escape
  onAutoPause(): void; // visibilitychange → hidden
};
```

---

## Estructura de archivos

| Archivo                             | Tipo       | Contenido                                                                                  |
| ----------------------------------- | ---------- | ------------------------------------------------------------------------------------------ |
| `lib/rocas/constants.ts`            | nuevo      | dimensiones, tablas por tamaño, constantes del power-up y `PALETTE`                        |
| `lib/rocas/entities.ts`             | nuevo      | clases `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`; `draw(ctx)` recibe el contexto |
| `lib/rocas/engine.ts`               | nuevo      | estado, input, `update`, `draw`, bucle y `createRocasEngine`                               |
| `components/games/rocas-canvas.tsx` | nuevo      | monta/destruye el motor, sincroniza `paused`, atajos `P`/`Escape` y `visibilitychange`     |
| `components/game-player.tsx`        | modificado | rama ROCAS: canvas, stats reales, indicador 3x, fin por `onGameOver`, reinicio, leyenda    |
| `app/globals.css`                   | modificado | estilos del canvas en `.crt-screen`, indicador 3x y leyenda de controles                   |

La carpeta es `lib/rocas/` y no `lib/games/rocas/` porque `lib/games.ts` ya existe y `@/lib/games` sería ambiguo.

---

## Implementation plan

1. Crear `lib/rocas/constants.ts` y `lib/rocas/entities.ts` portando las clases del original a TypeScript. Cada `draw` recibe `ctx: CanvasRenderingContext2D` en lugar de usar un global y aplica `PALETTE` con glow. `Ship.update` recibe el estado de teclas como parámetro. Verificación: `npx tsc --noEmit`.
2. Crear `lib/rocas/engine.ts` con el estado, `initGame`, `nextLevel`, `killShip`, `update`, `draw` y el bucle `requestAnimationFrame`. Los listeners de teclado se registran en `createRocasEngine` y se quitan en `destroy`. `preventDefault` solo en las teclas del juego y solo si el foco no está en un `input` o `textarea`. Sin HUD ni overlay en el canvas. `onStats` se llama solo cuando cambia algún valor. Verificación: `npx tsc --noEmit`.
3. Crear `components/games/rocas-canvas.tsx`: monta el motor en `useEffect` con cleanup `destroy()`, llama `pause()`/`resume()` según `paused`, expone `restart`/`end` con `useImperativeHandle`, escucha `P`/`Escape` (llama `onTogglePause`) y `visibilitychange` (llama `onAutoPause`). Verificación: `npx tsc --noEmit`.
4. Integrar en `components/game-player.tsx`: si `game.id === "rocas"` se renderiza `RocasCanvas` en lugar de `.game-arena`, no corre el `setInterval` de simulación y el HUD lee de `RocasStats`. `onGameOver` abre el modal. FIN llama `ref.end()`. JUGAR DE NUEVO llama `ref.restart()` y resetea el estado del modal. Los botones PAUSA y FIN pierden el foco tras el clic (`blur`) para que `Espacio` no los active. Los demás juegos se comportan igual que antes. Verificación manual: `/juegos/rocas/jugar` se puede jugar de principio a fin.
5. Añadir el indicador 3x al HUD y la leyenda de controles bajo el CRT, y sus estilos en `app/globals.css` usando la skill `/frontend-design` (según `CLAUDE.md`). El texto del overlay de pausa para ROCAS pasa a `PULSA P O REANUDAR PARA CONTINUAR`. Verificación manual en escritorio y en ancho móvil.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `/juegos/rocas/jugar` muestra un canvas dentro del marco CRT con la nave cyan en el centro y 4 asteroides magenta.
- [ ] `←` y `→` rotan la nave, `↑` la propulsa y `Espacio` dispara.
- [ ] Con la página más alta que la ventana, pulsar `←`, `→`, `↑` o `Espacio` durante la partida no desplaza la página.
- [ ] La nave, las balas y los asteroides reaparecen por el borde opuesto al salir del canvas.
- [ ] Destruir un asteroide grande suma 20, uno mediano 50 y uno pequeño 100 a la Puntuación del HUD React.
- [ ] Un asteroide grande se parte en 2 medianos y un mediano en 2 pequeños; los pequeños no se parten.
- [ ] Chocar con un asteroide resta una vida en el HUD React; la nave reaparece a los 2 s y parpadea mientras es invencible.
- [ ] Al vaciar el campo, el Nivel del HUD sube en 1 y aparecen `3 + nivel` asteroides.
- [ ] Recoger el power-up muestra el indicador 3x con segundos decrecientes y la nave dispara 3 balas; a los 5 s el indicador desaparece.
- [ ] El canvas no dibuja textos de puntuación, nivel, vidas ni `GAME OVER`.
- [ ] El botón PAUSA, `P` y `Escape` pausan y reanudan; en pausa nada se mueve y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Perder la tercera vida abre el modal FIN DEL JUEGO con la puntuación final real.
- [ ] El botón FIN abre el modal FIN DEL JUEGO con la puntuación actual y el juego deja de responder a las teclas.
- [ ] GUARDAR PUNTUACIÓN añade a `av_scores` una entrada con `game: "rocas"` y la puntuación final.
- [ ] Escribir iniciales con espacios en el input del modal funciona (el motor no bloquea `Espacio` en inputs).
- [ ] JUGAR DE NUEVO cierra el modal y empieza una partida con puntuación 0, 3 vidas y nivel 1.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, pulsar `Espacio` dispara y no vuelve a pausar.
- [ ] Navegar con SALIR y volver a entrar no duplica la velocidad del juego ni los disparos (sin bucles ni listeners huérfanos).
- [ ] La leyenda `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA` aparece bajo el CRT solo en ROCAS.
- [ ] `/juegos/bloque-buster/jugar` (y el resto de juegos) siguen mostrando la simulación actual sin cambios.
- [ ] La consola del navegador no muestra errores durante una partida completa.

---

## Decisions

- **Sí:** usar la entrada `rocas` existente del catálogo. Ya tiene portada, ficha y ruta; no se toca `lib/games.ts`.
- **No:** crear un id nuevo `asteroides`. Duplicaría un juego que ya está en el catálogo.
- **Sí:** motor TypeScript sin React en `lib/rocas/`. Un bucle a 60 fps no debe pasar por el render de React, y el patrón es reutilizable para los siguientes juegos.
- **No:** lógica en hooks con `useState`/`useRef`. Acopla el bucle a React y provoca renders por frame.
- **No:** cargar `game.js` tal cual desde `public/` con `<Script>`. Usa globals, no se limpia al navegar y no está tipado.
- **Sí:** el canvas comunica a React mediante callbacks (`onStats`, `onGameOver`), y React controla al motor con `pause`/`resume`/`restart`/`end`. React sigue siendo dueño del HUD, el modal y el guardado.
- **Sí:** `onStats` solo cuando cambia un valor y `tripleShot` redondeado a 0,1 s. Evita 60 renders por segundo.
- **No:** HUD y `GAME OVER` dibujados en el canvas. Duplicarían el HUD React existente.
- **Sí:** paleta neón del Vault con glow. Encaja con el CRT y el resto de la app.
- **No:** blanco monocromo del original.
- **Sí:** mantener el power-up de triple disparo con su indicador en el HUD React.
- **Sí:** pausa con botón, `P`, `Escape` y automática con `visibilitychange`. El original no tenía pausa.
- **Sí:** FIN y la última vida abren el mismo modal. Se elimina "ESPACIO PARA REINICIAR"; el reinicio es JUGAR DE NUEVO.
- **Sí:** solo teclado. Los controles táctiles van en otra spec aunque la ficha diga TECLADO / TÁCTIL.
- **Sí:** guardar con `saveScore` en `localStorage`. Supabase para puntuaciones llega en su propia spec.
- **Sí:** área lógica fija 800×600 escalada por CSS. `.crt-screen` ya es 4:3.
- **No:** escalado por `devicePixelRatio`. Mejora la nitidez pero no es necesario para la primera versión.
- **Sí:** carpeta `lib/rocas/` en lugar de `lib/games/rocas/`. Evita la ambigüedad con `lib/games.ts`.
- **No:** cambiar el texto de la ficha que menciona OVNIs. Se decide cuando se especifiquen los OVNIs o se revise el catálogo.

---

## Risks

| Riesgo                                                                                    | Mitigación                                                                                                                 |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `StrictMode` monta y desmonta el efecto dos veces en desarrollo y deja dos bucles activos | `destroy()` cancela el `requestAnimationFrame` y quita los listeners; el cleanup del `useEffect` siempre lo llama.         |
| `Espacio` activa el botón PAUSA o FIN si tienen el foco                                   | Los botones hacen `blur()` tras el clic; el motor hace `preventDefault` en `Space` fuera de inputs.                        |
| `preventDefault` global bloquea escribir espacios en el input del modal                   | El motor ignora eventos cuyo `target` es `input` o `textarea`, y no procesa teclas en estado `gameover`.                   |
| Salto de `dt` al reanudar tras una pausa larga                                            | `resume()` reinicia `lastTime`; además `dt` tiene tope de 0,05 s.                                                          |
| `shadowBlur` en muchas entidades baja los fps en equipos lentos                           | Glow aplicado por grupo de entidades (no por vértice) y desactivado en partículas si hace falta.                           |
| `cacheComponents` intenta prerenderizar algo del canvas                                   | El canvas vive en un Client Component y el motor solo se crea en `useEffect`; no se accede a `window` al importar módulos. |
| `game-player.tsx` crece con dos ramas (simulación y ROCAS)                                | La lógica de juego vive en `lib/rocas/` y `rocas-canvas.tsx`; `game-player.tsx` solo elige la fuente de los datos.         |

---

## What is **not** in this spec

- Controles táctiles.
- Sonido y música.
- OVNIs y cambios en el texto de la ficha de ROCAS.
- Puntuaciones en Supabase, Salón o ficha con datos reales.
- Tetris, Arkanoid y los demás juegos del catálogo.
- Escalado por `devicePixelRatio`.
- Dificultad, récord personal en partida y tabla de niveles.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
