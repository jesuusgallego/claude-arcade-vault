# Checklist de integración de un juego en Arcade Vault

Contrato que **toda** spec generada por `/add-game` debe cubrir. Está basado en el código actual (no en las rutas antiguas de las specs 05/06). `<id>` es el slug del juego (`tetris`), `<Game>` su nombre en PascalCase (`Tetris`).

---

## 1. Piezas comunes (solo si todavía no existen)

Compruébalo en el contexto de la sesión. La primera spec de juego nuevo las extrae; las siguientes solo las usan.

### 1.1 `app/games/actions.ts` — `saveScoreAction` compartida

- Se mueve desde `app/games/asteroids/play/actions.ts` sin cambiar el contrato:

  ```ts
  export type SaveScoreResult =
    { ok: true } | { ok: false; error: "invalid" | "unavailable" };

  export async function saveScoreAction(input: {
    gameId: string;
    name: string;
    score: number;
  }): Promise<SaveScoreResult>;
  ```

- Validación: nombre `trim().toUpperCase()` de 1 a 10 caracteres; puntuación entera entre 0 y 10 000 000; `getGame(gameId)` de `lib/data.ts` no es `null`.
- Inserta con `createClient()` de `lib/supabase/server.ts` (`user_id: null`) e invalida con `updateTag("scores")`.
- `app/games/asteroids/play/actions.ts` se elimina y asteroids importa la nueva ruta.

### 1.2 `components/games/GameShell.tsx` — marco común del reproductor

Se extrae de `app/games/asteroids/play/page.tsx`. Responsabilidades:

- HUD: Jugador (de `useUser()` de `app/context/UserContext.tsx`), Puntuación (`toLocaleString("es-ES")`) y stats extra que pasa cada juego (lista `{ label, value, className? }` o slot).
- Botones PAUSA/REANUDAR, FIN y SALIR (`/games/<id>`). PAUSA y FIN hacen `blur()` tras el clic para que `Espacio` no los reactive.
- CRT: `.crt` > `.crt-screen` (el canvas del juego) + overlay EN PAUSA (`PULSA P O REANUDAR PARA CONTINUAR`) + `.crt-bottom` con el título del juego.
- Leyenda de controles bajo el CRT (texto que pasa cada juego).
- Modal FIN DEL JUEGO con `SaveState = "idle" | "saving" | "saved" | "error"`:
  - `saving`: botón deshabilitado y `GUARDANDO…` (doble clic no crea dos filas).
  - `saved`: `▸ PUNTUACIÓN GUARDADA_`. Solo se pasa a `saved` cuando la action devuelve `ok: true` (hoy asteroids marca `saved` antes de la respuesta: se corrige).
  - `error`: `NO SE PUDO GUARDAR` y el botón vuelve a estar activo.
  - Botón deshabilitado si el nombre recortado está vacío. Input limitado a 10 caracteres en mayúsculas.
  - JUGAR DE NUEVO reinicia (remontando el juego con `key` o llamando a `restart()` por `ref`) y vuelve a `idle`.
  - VOLVER AL VAULT → `/games`.
- Recibe el juego como render prop / children con `paused`, `onStats`, `onGameOver`, `onTogglePause`, `onAutoPause`.
- Asteroids se migra a `GameShell` **sin cambiar su comportamiento** (criterio de aceptación explícito).

---

## 2. Por juego

### 2.1 Motor sin React — `lib/<id>/`

| Archivo        | Contenido                                                                 |
| -------------- | ------------------------------------------------------------------------- |
| `constants.ts` | `W`, `H`, tablas de reglas, tiempos, `PALETTE` (`as const`)               |
| `entities.ts`  | clases/funciones de entidades; `draw(ctx)` recibe el contexto (si aplica) |
| `engine.ts`    | estado, input, `update`, `draw`, bucle rAF y `create<Game>Engine`         |

API pública (misma forma que la spec 05):

```ts
export type <Game>Stats = { score: number /* + stats del HUD */ };

export type <Game>Callbacks = {
  /** Solo cuando cambia algún valor de <Game>Stats, nunca en cada frame. */
  onStats(stats: <Game>Stats): void;
  /** Una vez por partida: al perder o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type <Game>Engine = {
  pause(): void;   // detiene update; el último frame queda dibujado
  resume(): void;  // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // partida nueva
  end(): void;     // fuerza game over y llama a onGameOver
  destroy(): void; // cancela rAF y quita listeners
};

export function create<Game>Engine(
  canvas: HTMLCanvasElement,
  callbacks: <Game>Callbacks,
): <Game>Engine;
```

Reglas:

- Sin React, sin globals, sin acceso a `window` al importar el módulo (solo dentro de `create<Game>Engine`).
- `dt` en segundos con tope 0,05 s. Velocidades en unidades/s.
- Listeners de teclado registrados en `create…` y quitados en `destroy()`. `preventDefault` solo en las teclas del juego y solo si `event.target` no es `input`/`textarea`. No procesa teclas en `gameover`.
- El canvas **no** dibuja HUD (puntuación, nivel, vidas…) ni `GAME OVER` / `PULSA X PARA REINICIAR`: eso es de React.
- Glow neón con `shadowBlur` / `shadowColor` por grupo de entidades.
- Si el original usa un overlay de pausa propio, se elimina: la pausa la controla React.

### 2.2 Componente — `components/games/<Game>Game.tsx`

- `"use client"`. Monta el motor en `useEffect` con cleanup `destroy()` (seguro en StrictMode).
- Sincroniza `paused` → `pause()` / `resume()`.
- `P` y `Escape` → `onTogglePause()`. `visibilitychange` a `hidden` → `onAutoPause()`.
- Callbacks guardados en refs para no recrear el motor.
- `<canvas width={W} height={H}>` escalado por CSS al 100 % de `.crt-screen`.

### 2.3 Página — `app/games/<id>/play/page.tsx`

- Carga el componente con `dynamic(() => import("@/components/games/<Game>Game"), { ssr: false })`.
- Lo envuelve en `GameShell` con `gameId="<id>"`, título, stats del HUD y leyenda.
- La ruta estática `app/games/<id>/play` tiene prioridad sobre `app/games/[id]/play` (reproductor simulado).

### 2.4 Catálogo en Supabase — `supabase/migrations/<timestamp>_add_<id>.sql`

- Crear con `npx supabase migration new add_<id>`.
- Contenido:

  ```sql
  insert into public.games (id, title, short, long, cat, cover, color)
  values ('<id>', '<TITLE>', '<short>', '<long>', '<CAT>', 'cover-<x>', '<color>');
  ```

- Aplicar con el MCP `supabase` (`apply_migration`). Verificar con `execute_sql`: `select id from games`.
- `npm run supabase:types` **no** hace falta (insertar filas no cambia el esquema).
- La FK de `scores.game_id` rechaza puntuaciones de un juego que no esté en `games`: la migración va **antes** de probar el guardado.

### 2.5 Portada — `app/globals.css`

- Reutilizar una `.cover-*` existente o crear `.cover-<id>` (con `::before` / `::after`, como las demás).
- Estilos nuevos (portada, leyenda, piezas de `GameShell`) con la skill `/frontend-design`, como pide `CLAUDE.md`.

### 2.6 Leaderboard — sin código nuevo

- `getTopScores(gameId, limit)` y `getGames()` de `lib/data.ts` (cacheadas con `"use cache"`, tag `scores` / `games`).
- La ficha `app/games/[id]/page.tsx` (`generateStaticParams` desde `getGames()`) muestra el top 10.
- `/hall-of-fame` crea la pestaña del juego automáticamente.
- `saveScoreAction` invalida con `updateTag("scores")`. El tag `games` tiene `cacheLife("hours")`: tras aplicar la migración puede hacer falta reiniciar `npm run dev` para ver el juego nuevo.

---

## 3. Criterios de aceptación base

Cópialos a la spec y adáptalos (sustituye `<id>`). Añade después los propios del juego.

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `select id from games` incluye `<id>`.
- [ ] `/games` muestra la tarjeta del juego con su portada; `/games/<id>` muestra su ficha y `SIN REGISTROS` si no hay puntuaciones.
- [ ] `/games/<id>/play` muestra el canvas dentro del CRT y se juega con el teclado.
- [ ] Con la página más alta que la ventana, las teclas del juego no desplazan la página.
- [ ] El HUD React muestra la puntuación y las stats reales del motor; el canvas no dibuja HUD ni `GAME OVER`.
- [ ] PAUSA, `P` y `Escape` pausan y reanudan; en pausa nada se mueve y se ve el overlay EN PAUSA.
- [ ] Cambiar de pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón y reanudar, las teclas del juego no reactivan el botón.
- [ ] Perder abre el modal FIN DEL JUEGO con la puntuación final real; FIN lo abre con la puntuación actual y el juego deja de responder.
- [ ] Escribir iniciales con espacios en el input del modal funciona.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = '<id>'`, el nombre en mayúsculas y la puntuación final (comprobado con `execute_sql`).
- [ ] Mientras se guarda, el botón muestra `GUARDANDO…` y un doble clic no crea dos filas.
- [ ] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [ ] Tras guardar, recargar `/games/<id>` y `/hall-of-fame` muestra la nueva puntuación.
- [ ] JUGAR DE NUEVO cierra el modal y empieza una partida desde cero.
- [ ] Salir con SALIR y volver a entrar no duplica la velocidad ni los inputs (sin bucles ni listeners huérfanos).
- [ ] La leyenda de controles aparece bajo el CRT.
- [ ] `/games/asteroids/play` sigue funcionando igual (pausa, modal, guardado).
- [ ] La consola del navegador no muestra errores durante una partida completa.

Si la spec extrae las piezas comunes, añade:

- [ ] `app/games/asteroids/play/actions.ts` ya no existe y `grep -rn "asteroids/play/actions" app components` no devuelve coincidencias.
- [ ] Asteroids usa `GameShell` y su modal tiene los estados `saving` / `saved` / `error`.
