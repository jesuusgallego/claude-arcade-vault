# SPEC 13 — Rendimiento de NEON CROSSING

> **Status:** Aprobado
> **Depends on:** SPEC 12 (`specs/game-jam/frogger/01-neon-crossing.md`)
> **Date:** 2026-12-12
> **Objective:** Hacer que NEON CROSSING vaya a 60 FPS y responda sin retraso, sin cambiar su aspecto ni sus reglas, eliminando el coste de dibujo por frame de su motor y, si la medición lo confirma, el de las capas CSS compartidas.

---

## Por qué existe esta spec

En Chrome, en un portátil, NEON CROSSING muestra tirones (FPS bajos) y retraso en los controles. De la lectura del código salen estas hipótesis, **todavía sin medir**:

1. **`shadowBlur` en cada frame.** `lib/neon-crossing/entities.ts` redibuja vehículos, troncos, plataformas, metas y rana como vectores, con glow activo en casi cada relleno y contorno. Son del orden de cien o más operaciones con blur por frame, que es la operación más cara de canvas 2D.
2. **Capas estáticas redibujadas.** Agua, carretera, líneas discontinuas, zonas seguras, muro y metas se repintan 60 veces por segundo aunque no cambian.
3. **CSS compartido.** `.av-bg::before` anima `background-position` (obliga a repintar en cada frame), y `.av-bg::after` y `.crt-screen::after` usan `mix-blend-mode` sobre contenido que cambia.

El retraso en los controles se trata como consecuencia de los frames perdidos: `onKeyDown` ya aplica el salto en el momento y solo falta que se pinte.

---

## Scope

**In:**

- Medición inicial y final en Chrome, con build de producción, en las tres skins.
- Caché de sprites para las entidades de NEON CROSSING: se dibujan una vez con su glow en canvas ocultos y después se copian con `drawImage`.
- Capas estáticas pre-renderizadas para el fondo del tablero y la fila de metas.
- Optimización del CSS compartido (fondo animado, capas con `mix-blend-mode`, `backdrop-filter` del `Nav`) **solo** para los efectos que la medición señale, aplicada a todas las páginas.

**Out of scope (para specs futuras):**

- Los motores de asteroids, blockfall, brickstorm y snake.
- Cambiar reglas, velocidades, duración del salto (`JUMP_DURATION`) o la cola de pulsaciones.
- Reducir o quitar glow, scanlines o la rejilla animada, en cualquier dispositivo.
- Medir u optimizar en móvil y en otros navegadores.
- Escalado del canvas por `devicePixelRatio`.
- WebGL, `OffscreenCanvas` en un Web Worker y contador de FPS visible para el jugador.
- Tests automatizados de rendimiento.

---

## Data model

No hay cambios en Supabase ni en `localStorage`. Solo estructuras en memoria del motor:

```ts
// lib/neon-crossing/sprites.ts
export type Sprite = {
  canvas: HTMLCanvasElement;
  /** Margen alrededor de la forma para que el glow no se recorte, en px. */
  pad: number;
};

export type SpriteCache = {
  /** Fondo sin reflejos: agua, carretera, discontinuas, mediana y salida. */
  board: HTMLCanvasElement; // W × H
  /** Muro, metas y ranas que las ocupan, sobre transparente. */
  goals(goals: readonly boolean[]): HTMLCanvasElement; // se regenera solo si cambia
  log(width: number): Sprite;
  diver(width: number, state: "solid" | "dim" | "hidden"): Sprite;
  vehicle(lane: LaneDef): Sprite; // por tipo, ancho, color y sentido
  frog(extendStep: number): Sprite; // mirando arriba, 0..FROG_EXTEND_STEPS
};

export function createSpriteCache(skin: Skin): SpriteCache;
```

Convenciones:

- Los sprites se generan con las mismas funciones de dibujo actuales de `entities.ts`, para que el resultado sea el mismo.
- La caché pertenece al motor: se crea al arrancar y se descarta entera en `setSkin`.
- Cada sprite se genera la primera vez que se pide.
- La rana se rota con `ctx.rotate` al copiarla (solo múltiplos de 90°). `extend` se cuantiza en `FROG_EXTEND_STEPS = 8` pasos.
- El parpadeo y la inmersión de las plataformas usan un sprite por estado, con su opacidad ya aplicada (1, 0,35 y 0,15).
- `pad` se calcula a partir del `shadowBlur` de la skin (hasta 30 px en `neon`).

Orden de dibujo por frame (el mismo que hoy):

1. Copiar `board`.
2. Reflejos del canal (siguen siendo `fillRect`, sin blur).
3. Copiar la capa `goals`.
4. Copiar un sprite por cada entidad visible de los carriles.
5. Copiar la rana, o dibujar `drawDeath` en vectorial como hoy.

---

## Estructura de archivos

| Archivo                         | Tipo        | Contenido                                                                            |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `lib/neon-crossing/sprites.ts`  | nuevo       | caché de sprites y capas estáticas                                                   |
| `lib/neon-crossing/entities.ts` | modificar   | funciones de dibujo reutilizables por la caché; `drawBoard` separado de los reflejos |
| `lib/neon-crossing/engine.ts`   | modificar   | crear la caché, renovarla en `setSkin`, dibujar con sprites                          |
| `app/globals.css`               | condicional | animación del fondo por `transform`, quitar `mix-blend-mode`, `backdrop-filter`      |
| `app/layout.tsx`                | condicional | elemento hijo en `.av-bg` para animar la rejilla                                     |

`components/games/NeonCrossingGame.tsx`, `GameShell.tsx`, los demás motores y Supabase no se tocan.

---

## Implementation plan

1. **Medición inicial.** `npm run build && npm start` y abrir `/games/neon-crossing/play` en Chrome (no medir con `npm run dev`). Grabar 10 s de partida en el panel Performance en `classic`, `neon` y `retro`, sin simulación y con CPU 4×. Anotar en esta spec, en «Mediciones», los FPS medios, el porcentaje de frames de más de 20 ms y el tiempo de `draw()` (con `performance.now()` temporal, sin commitear).
2. **Aislar las causas.** Repetir en `neon` con CPU 4× desactivando en DevTools, de uno en uno: la animación de `.av-bg::before`, los `mix-blend-mode` de `.av-bg::after` y `.crt-screen::after`, y el `backdrop-filter` de `.av-nav`. Anotar la diferencia de cada uno.
3. **Capas estáticas.** Crear `sprites.ts` con `board` y `goals`, separar los reflejos en `entities.ts` y usar las capas desde `engine.ts`. El juego se ve igual.
4. **Sprites de carriles.** Añadir `log`, `diver` y `vehicle` a la caché y sustituir el dibujo vectorial en el bucle. El juego se ve igual en las tres skins.
5. **Sprite de la rana.** Añadir `frog` y usarlo en el bucle y en las metas ocupadas.
6. **CSS compartido (condicional).** Aplicar el cambio solo a los efectos que en el paso 2 recuperen al menos 1 ms por frame, o que hagan falta para cumplir la meta:
   - Rejilla: animar `transform` en un hijo de `.av-bg` con su propio `@keyframes` (`gridscroll` se deja como está, lo usa `.game-arena`).
   - `.crt-screen::after`: quitar `mix-blend-mode: multiply`; con color negro, la mezcla normal da el mismo resultado.
   - `.av-bg::after`: quitar `mix-blend-mode: overlay` y ajustar el alfa para igualar el aspecto.
   - `.av-nav`: sustituir `backdrop-filter` por un fondo más opaco.
7. **Verificación final.** Repetir las mediciones del paso 1, comparar capturas antes y después en las tres skins, y ejecutar `npx tsc --noEmit`, `npm run lint` y `npm run build`.

---

## Mediciones

Se rellena al implementar.

| Skin    | CPU | FPS antes | FPS después | Frames > 20 ms antes / después | `draw()` antes / después |
| ------- | --- | --------- | ----------- | ------------------------------ | ------------------------ |
| classic | 1×  |           |             |                                |                          |
| classic | 4×  |           |             |                                |                          |
| neon    | 1×  |           |             |                                |                          |
| neon    | 4×  |           |             |                                |                          |
| retro   | 1×  |           |             |                                |                          |
| retro   | 4×  |           |             |                                |                          |

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [ ] La tabla «Mediciones» está rellena con los valores de antes y después.

Rendimiento (build de producción, Chrome, grabación de 10 s jugando en `classic` y `neon`):

- [ ] Con CPU 4×, los FPS medios son 58 o más.
- [ ] Con CPU 4×, como mucho el 5 % de los frames pasan de 20 ms.
- [ ] Sin simulación, `draw()` tarda menos de 4 ms de media.
- [ ] Con CPU 4×, desde que se pulsa una tecla hasta el frame que muestra el salto pasan menos de 50 ms.
- [ ] En el bucle de juego no se asigna `shadowBlur` mayor que 0, salvo en la animación de muerte.

Aspecto y comportamiento:

- [ ] En las tres skins, las capturas antes y después no muestran diferencias visibles en glow, colores, formas ni orden de las capas.
- [ ] Las plataformas siguen parpadeando antes de hundirse y quedan como sombra al hundirse.
- [ ] La rana estira las patas al saltar y mira hacia la dirección del último salto.
- [ ] Las metas ocupadas muestran la rana y se vacían al completar la ronda.
- [ ] Cambiar de skin en plena partida, en pausa o tras el game over repinta al momento, sin restos de la skin anterior.
- [ ] «JUGAR DE NUEVO» empieza con las metas vacías.
- [ ] Puntuación, vidas, nivel, tiempo y colisiones funcionan como antes.
- [ ] Si se cambia el CSS, `/`, `/games`, `/hall-of-fame` y los otros juegos se ven igual que antes.

---

## Decisions

- **Sí:** pre-renderizar sprites con el glow incluido. Mantiene el aspecto y deja el coste por frame en copias de imagen.
- **No:** bajar `shadowBlur` o desactivar efectos en equipos modestos. El aspecto debe quedar idéntico.
- **No:** WebGL ni Web Worker. Es una reescritura que este juego no necesita.
- **No:** optimizar las asignaciones de `laneEntities()`. Es un coste menor de memoria; solo se revisa si las mediciones finales muestran pausas del recolector.
- **No:** cambiar el salto ni la cola de pulsaciones. El retraso se atribuye a los frames perdidos.
- **Sí:** medir en build de producción. El modo desarrollo añade coste que el jugador no sufre.
- **Sí:** condicionar los cambios de CSS a la medición, para no tocar todas las páginas por una sospecha.
- **Sí:** si el CSS resulta costoso, arreglarlo para todos en lugar de solo en la página de NEON CROSSING.
- **No:** los otros cuatro motores. El usuario limitó esta spec a NEON CROSSING.

---

## Risks

| Riesgo                                                                                      | Mitigación                                                                                                                    |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Copiar un sprite en posiciones fraccionarias suaviza los bordes, sobre todo en `retro`      | Comparar capturas; si se nota, redondear la posición a píxel entero solo en las skins pixeladas.                              |
| El glow se recorta en el borde del sprite                                                   | `pad` calculado desde el `shadowBlur` de la skin; verificar en `neon`.                                                        |
| La simulación de CPU 4× no frena la GPU, que es donde pesan el blur y la composición        | Medir también sin simulación y confirmar jugando en el portátil.                                                              |
| `performance.now()` alrededor de `draw()` no incluye el rasterizado que canvas hace después | El criterio principal son los FPS y los frames lentos del panel Performance.                                                  |
| Las hipótesis son erróneas y la causa es otra                                               | Los pasos 1 y 2 van antes de cambiar código; si `retro` va igual de mal que `neon`, se revisa el diagnóstico antes de seguir. |
| La medición no alcanza la meta solo con estos cambios                                       | Anotar el resultado real en la spec y abrir otra con la causa identificada; no degradar el aspecto para cumplirla.            |

---

## What is **not** in this spec

- Optimizar asteroids, blockfall, brickstorm o snake.
- Cambios de jugabilidad o de controles.
- Recortes visuales.
- Rendimiento en móvil y otros navegadores.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
