# Contenido de una spec de juego

La **estructura** de la spec (secciones, cabecera, estados, reglas de escritura) la marca el skill `/spec` con su `template.md`. Este archivo solo aporta el **contenido específico de un juego de Arcade Vault** para cada una de esas secciones, en el estilo de las specs 05 y 06 (en español, mismos encabezados). Todo lo que hay debajo de la primera línea horizontal es un ejemplo de spec rellenada. **No se copia literal**: sustituye cada `<…>` y elimina lo que no aplique. Los bloques marcados `[SOLO SI FALTAN PIEZAS COMUNES]` se incluyen únicamente cuando `GameShell.tsx` o `app/games/actions.ts` no existen.

---

# SPEC NN — Juego <TITLE> jugable con leaderboard

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06
> **Date:** <fecha del contexto>
> **Objective:** <Una frase: portar/crear <TITLE> como motor TypeScript en canvas dentro de /games/<id>/play, con su fila en el catálogo de Supabase y su ranking real en la ficha y el Salón.>

---

## Por qué existe esta spec

<Por qué este juego, de dónde sale (referencia `references/started-games/NN-x/` o idea nueva) y qué patrón reutiliza de asteroids. [SOLO SI FALTAN PIEZAS COMUNES] Por qué se extraen ahora `GameShell` y la action compartida: es el segundo juego real y copiar la página de asteroids duplicaría HUD, modal y guardado.>

---

## Scope

**In:**

- [SOLO SI FALTAN PIEZAS COMUNES] `saveScoreAction` movida a `app/games/actions.ts`.
- [SOLO SI FALTAN PIEZAS COMUNES] `components/games/GameShell.tsx` extraído de la página de asteroids, con estados de guardado `saving` / `saved` / `error`; asteroids migrado sin cambios de comportamiento.
- Motor de <TITLE> en TypeScript, sin React, en `lib/<id>/`, <portado desde `references/started-games/NN-x/game.js` | diseñado en esta spec>:
  - <Controles.>
  - <Reglas de juego: movimiento, colisiones, progresión.>
  - <Puntuación con valores exactos.>
  - <Vidas / niveles / velocidad.>
  - <Extras (power-ups, pieza siguiente, partículas…).>
- Paleta neón del Vault en el canvas (ver Data model).
- Se eliminan del canvas/DOM del original: <HUD, overlay de pausa, GAME OVER, "pulsa X para reiniciar">. Esa información pasa a la UI React.
- `components/games/<Game>Game.tsx` que monta y destruye el motor.
- Página `app/games/<id>/play/page.tsx` con `GameShell` y HUD: Puntuación, <stats>.
- Pausa con botón, `P`, `Escape` y automática al ocultar la pestaña.
- Fin de partida: <condición> y el botón FIN abren el modal FIN DEL JUEGO; GUARDAR PUNTUACIÓN usa `saveScoreAction` con `gameId: "<id>"`.
- Leyenda bajo el CRT: `<CONTROLES EN MAYÚSCULAS · …>`.
- Migración que inserta `<id>` en `public.games`.
- Portada `<cover-x existente | nueva .cover-<id>>`.

**Out of scope (para specs futuras):**

- Controles táctiles o botones en pantalla.
- Sonido y música.
- Escalado del canvas por `devicePixelRatio`.
- Supabase Auth, anti-trampas y rate limiting.
- Récord personal en partida, selector de dificultad.
- Tests automatizados.
- <Lo que se habló en las preguntas y se dejó fuera.>

---

## Data model

### Catálogo

```sql
-- supabase/migrations/<timestamp>_add_<id>.sql
insert into public.games (id, title, short, long, cat, cover, color)
values ('<id>', '<TITLE>', '<short>', '<long>', '<CAT>', '<cover>', '<color>');
```

No se crean tablas ni columnas. `scores` y el leaderboard se reutilizan tal cual (SPEC 06).

### API del motor

```ts
// lib/<id>/engine.ts
export type <Game>Stats = {
  score: number;
  <stat>: number; // <rango y significado>
};

export type <Game>Callbacks = {
  onStats(stats: <Game>Stats): void;
  onGameOver(finalScore: number): void;
};

export type <Game>Engine = {
  pause(): void;
  resume(): void;
  restart(): void;
  end(): void;
  destroy(): void;
};

export function create<Game>Engine(
  canvas: HTMLCanvasElement,
  callbacks: <Game>Callbacks,
): <Game>Engine;
```

Estado interno (no exportado):

```ts
type <Game>Status = "playing" | <…> | "gameover";
// <lista de campos del estado>
```

### Constantes

```ts
// lib/<id>/constants.ts
export const W = <ancho lógico>;
export const H = <alto lógico>;
// <tablas y valores del original o del diseño>

export const PALETTE = {
  bg: "#000",
  <entidad>: "#00f5ff", // --cyan
  // …
} as const;
```

[SOLO SI FALTAN PIEZAS COMUNES]

### GameShell

```ts
// components/games/GameShell.tsx ("use client")
type HudStat = { label: string; value: string; className?: string };
type Props = {
  gameId: string;
  title: string;
  legend: string;
  stats: HudStat[];
  children: (api: {
    paused: boolean;
    onStats(score: number): void; // o la forma decidida
    onGameOver(finalScore: number): void;
    onTogglePause(): void;
    onAutoPause(): void;
  }) => React.ReactNode;
};
type SaveState = "idle" | "saving" | "saved" | "error";
```

Convenciones:

- Coordenadas lógicas `<W>×<H>`, origen arriba a la izquierda. <Cómo encaja en el 4:3 del CRT: escala directa | letterbox | panel lateral.>
- `dt` en segundos con tope 0,05 s.
- Glow neón con `shadowBlur` / `shadowColor` por grupo de entidades.

---

## Estructura de archivos

| Archivo                                        | Tipo        | Contenido                                                     |
| ---------------------------------------------- | ----------- | ------------------------------------------------------------- |
| `app/games/actions.ts`                         | nuevo*      | `saveScoreAction` compartida                                  |
| `app/games/asteroids/play/actions.ts`          | eliminado*  | sustituido por `app/games/actions.ts`                         |
| `components/games/GameShell.tsx`               | nuevo*      | HUD, pausa, CRT, leyenda y modal con estados de guardado      |
| `app/games/asteroids/play/page.tsx`            | modificado* | usa `GameShell`                                               |
| `lib/<id>/constants.ts`                        | nuevo       | dimensiones, reglas y `PALETTE`                               |
| `lib/<id>/entities.ts`                         | nuevo       | <entidades>                                                   |
| `lib/<id>/engine.ts`                           | nuevo       | estado, input, `update`, `draw`, bucle y `create<Game>Engine` |
| `components/games/<Game>Game.tsx`              | nuevo       | monta/destruye el motor, `paused`, `P`/`Escape`, visibilidad  |
| `app/games/<id>/play/page.tsx`                 | nuevo       | `dynamic(..., { ssr: false })` + `GameShell`                  |
| `supabase/migrations/<timestamp>_add_<id>.sql` | nuevo       | insert en `games`                                             |
| `app/globals.css`                              | modificado  | <portada `.cover-<id>`>, estilos de `GameShell` / leyenda     |

\* Solo si faltan las piezas comunes.

---

## Implementation plan

1. [SOLO SI FALTAN PIEZAS COMUNES] Mover `saveScoreAction` a `app/games/actions.ts` y actualizar el import de asteroids. Verificación: `npx tsc --noEmit` y guardar una partida de asteroids.
2. [SOLO SI FALTAN PIEZAS COMUNES] Extraer `components/games/GameShell.tsx` de `app/games/asteroids/play/page.tsx` con los estados `idle|saving|saved|error` y migrar asteroids. Verificación manual: asteroids se juega, pausa y guarda igual que antes.
3. Crear la migración con `npx supabase migration new add_<id>`, aplicarla con el MCP (`apply_migration`) y añadir la portada. Verificación: `execute_sql` → `select id from games` incluye `<id>`; `/games` muestra la tarjeta.
4. Crear `lib/<id>/constants.ts` y `lib/<id>/entities.ts`. Verificación: `npx tsc --noEmit`.
5. Crear `lib/<id>/engine.ts` (sin HUD ni overlays en canvas, `onStats` solo en cambios, listeners quitados en `destroy`). Verificación: `npx tsc --noEmit`.
6. Crear `components/games/<Game>Game.tsx`. Verificación: `npx tsc --noEmit`.
7. Crear `app/games/<id>/play/page.tsx` con `GameShell`, HUD y leyenda. Verificación manual: `/games/<id>/play` se juega de principio a fin y guarda.
8. Estilos (portada, leyenda, ajustes del CRT para <proporción>) en `app/globals.css` con `/frontend-design`. Verificación manual en escritorio y ancho móvil.

---

## Acceptance criteria

<Criterios base de `checklist.md` §3, adaptados.>

<Criterios propios del juego, todos verificables. Ejemplos:>

- [ ] <Acción concreta> suma <N> puntos a la Puntuación del HUD.
- [ ] <Condición> sube el Nivel en 1 y <efecto medible>.
- [ ] <Condición de derrota> abre el modal FIN DEL JUEGO.

---

## Decisions

- **Sí:** id `<id>` en inglés. Coherente con `asteroids` y con las rutas `/games/<id>`.
- **Sí:** motor TypeScript sin React en `lib/<id>/`, como asteroids/SPEC 05.
- **No:** cargar el `game.js` original con `<Script>`. Usa globals, no se limpia al navegar y no está tipado.
- **Sí:** el leaderboard reutiliza `getTopScores`, la ficha y el Salón sin código nuevo.
- **No:** HUD ni `GAME OVER` en el canvas. Duplicarían el HUD React.
- [SOLO SI FALTAN PIEZAS COMUNES] **Sí:** extraer `GameShell` y `app/games/actions.ts` ahora. Con dos juegos reales, copiar la página duplicaría HUD, modal y guardado.
- <Una línea Sí/No por cada respuesta de las preguntas, con su motivo.>

---

## Risks

| Riesgo                                                                   | Mitigación                                                                        |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `StrictMode` monta el efecto dos veces y deja dos bucles                 | `destroy()` cancela rAF y quita listeners; el cleanup siempre lo llama.           |
| `Espacio`/flechas activan botones con foco o desplazan la página         | `blur()` en PAUSA/FIN; `preventDefault` solo en teclas del juego fuera de inputs. |
| Guardar antes de aplicar la migración falla por FK                       | La migración es un paso previo a probar el guardado.                              |
| El juego nuevo no aparece por la caché de `games` (`cacheLife("hours")`) | Reiniciar `npm run dev` tras aplicar la migración.                                |
| [SOLO SI FALTAN PIEZAS COMUNES] Extraer `GameShell` rompe asteroids      | Paso propio con verificación manual de asteroids antes de seguir.                 |
| <Riesgos propios del juego (proporción del CRT, rendimiento del glow…)>  | <…>                                                                               |

---

## What is **not** in this spec

- <Repite en forma de lista los puntos de "Out of scope".>

Cada uno de esos puntos, si llega, va en su propia spec.
