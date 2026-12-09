# SPEC 10 — Controles táctiles y layout móvil para los juegos

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Date:** 2026-12-09
> **Objective:** Hacer que asteroids, blockfall, brickstorm y snake se jueguen en móviles mediante botones táctiles en pantalla que emiten teclas sintéticas, sin modificar ningún motor, y con un layout del reproductor adaptado a pantallas verticales.

---

## Por qué existe esta spec

Hoy los cuatro juegos reales solo leen teclado: escuchan `keydown`/`keyup` en `window` y comparan `e.code` (brickstorm además usa `mousemove`). En un móvil no hay teclado físico, así que los juegos arrancan pero no se pueden controlar. Además, la pausa (`P`/`Escape`) no existe en táctil: ya la cubre el botón PAUSA del HUD y la pausa automática al ocultar la pestaña.

La decisión de fondo es **no tocar los motores**. `GameShell` (el marco común creado en la SPEC 07) pinta unos botones táctiles que despachan `KeyboardEvent` sintéticos sobre `window` con el mismo `code` que la tecla real. Así los motores, la lógica de pausa y el modal siguen funcionando tal cual, y los juegos futuros solo declaran un layout de botones.

---

## Scope

**In:**

- Componente `components/games/TouchControls.tsx` (Client Component) que pinta los botones y despacha `keydown`/`keyup` sintéticos sobre `window`.
- Declaración de los layouts por juego en `lib/touch-controls.ts` (datos puros, sin React).
- Nueva prop opcional `touchControls` en `GameShell`, que renderiza `TouchControls` bajo el CRT.
- Layouts de los 4 juegos reales:
  - **asteroids:** `◀` `▶` (mantener, giro), `EMPUJE` (mantener, `ArrowUp`), `DISPARO` (`Space`).
  - **blockfall:** `◀` `▶` `▼` (mantener, con autorrepetición), `ROTAR` (`ArrowUp`), `CAÍDA` (`Space`, hard drop).
  - **brickstorm:** `◀` `▶` (mantener, mueven la pala), `SERVIR` (`Space`).
  - **snake:** cruz direccional `▲` `◀` `▶` `▼` (`ArrowUp`, `ArrowLeft`, `ArrowRight`, `ArrowDown`).
- Multitáctil: cada botón es independiente, de modo que se puede mantener `◀` y pulsar `DISPARO` a la vez.
- Visibilidad por tipo de dispositivo: los controles solo se muestran con `@media (pointer: coarse)`; en escritorio no aparecen.
- Layout móvil del reproductor (`@media (max-width: 720px)`): CRT a todo el ancho con menos padding, HUD compacto, y leyenda de teclado (`.crt-legend`) oculta en dispositivos táctiles.
- Robustez táctil: `touch-action: none`, sin selección de texto, sin menú contextual ni zoom por doble toque sobre los botones.
- Liberar todas las teclas sintéticas pulsadas al pausar, al abrir el modal y al desmontar, para que no se quede ninguna «pegada».
- Los botones se deshabilitan (y se sueltan) mientras `paused` o `over` son `true`.
- Orientación vertical como diseño principal; en horizontal no debe romperse (se apila igual, con scroll si hace falta).

**Out of scope (para specs futuras):**

- Gestos (deslizar para girar, arrastrar la pala, tocar el canvas para disparar).
- Controles que flanquean el CRT en horizontal u orientación bloqueada.
- Modificar los motores (`lib/blockfall/`, `lib/brickstorm/`, `lib/snake/`, `AsteroidsGame.tsx`) o añadir una API de input a los motores.
- Vibración háptica (`navigator.vibrate`), sonido y wake lock de pantalla.
- Reproductor genérico simulado `/games/[id]/play`, que no tiene controles reales.
- Escalado del canvas por `devicePixelRatio`.
- Personalizar o reubicar los botones por el jugador, y modo zurdo.
- PWA, instalación en pantalla de inicio y pantalla completa.
- Tests automatizados.

---

## Data model

Solo se añaden tipos de configuración. No hay cambios en Supabase ni en `localStorage`.

```ts
// lib/touch-controls.ts
export type TouchTone = "cyan" | "magenta" | "yellow" | "green";

export type TouchButton = {
  id: string; // estable, p. ej. "fire"
  label: string; // símbolo o texto visible, p. ej. "◀", "DISPARO"
  ariaLabel: string; // lectura para accesibilidad, en español
  code: string; // KeyboardEvent.code que se emite, p. ej. "Space"
  repeat?: boolean; // autorrepetición mientras se mantiene (solo blockfall)
  tone?: TouchTone; // por defecto "cyan"
};

export type TouchLayout = {
  /** Cluster izquierdo (movimiento). */
  move: TouchButton[];
  /** "row": botones en fila. "cross": cruz direccional de 4 (snake). */
  moveShape: "row" | "cross";
  /** Cluster derecho (acciones). Puede estar vacío. */
  actions: TouchButton[];
};

export const TOUCH_LAYOUTS: Record<
  "asteroids" | "blockfall" | "brickstorm" | "snake",
  TouchLayout
>;
```

Constantes y convenciones:

```ts
// lib/touch-controls.ts
export const REPEAT_DELAY = 170; // ms hasta la primera repetición
export const REPEAT_INTERVAL = 70; // ms entre repeticiones
```

- Cada botón escucha `pointerdown` / `pointerup` / `pointercancel` y usa `setPointerCapture`, de modo que soltar fuera del botón también suelta la tecla.
- `pointerdown` despacha `new KeyboardEvent("keydown", { code, key, bubbles: true })` sobre `window`. `pointerup` y `pointercancel` despachan `keyup`.
- Con `repeat: true`, mientras se mantiene el botón se despacha un `keydown` extra tras `REPEAT_DELAY` y luego cada `REPEAT_INTERVAL`. Se cancela al soltar. Esto replica la autorrepetición del teclado, que blockfall necesita porque mueve una celda por `keydown`.
- El componente mantiene un `Set` de botones pulsados; `releaseAll()` emite el `keyup` de cada uno y vacía el set.
- Los motores ignoran `e.isTrusted`, así que los eventos sintéticos funcionan sin cambios. El objetivo del evento es `window`, no un `input`, por lo que no chocan con el filtro «escribiendo en un input».
- Los `key` de los eventos sintéticos: `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown` → mismo nombre; `Space` → `" "`.

Layout del DOM, bajo `.crt` y sobre `.crt-legend`:

```html
<div class="touch-controls" role="group" aria-label="Controles táctiles">
  <div class="touch-move touch-move-row | touch-move-cross">…botones…</div>
  <div class="touch-actions">…botones…</div>
</div>
```

---

## Estructura de archivos

| Archivo                              | Tipo      | Contenido                                                                                                      |
| ------------------------------------ | --------- | -------------------------------------------------------------------------------------------------------------- |
| `lib/touch-controls.ts`              | nuevo     | tipos, `TOUCH_LAYOUTS` de los 4 juegos y constantes de repetición                                              |
| `components/games/TouchControls.tsx` | nuevo     | botones con Pointer Events, teclas sintéticas, multitáctil, autorrepetición y `releaseAll()`                   |
| `components/games/GameShell.tsx`     | modificar | prop opcional `touchControls?: TouchLayout`; renderiza `TouchControls` y le pasa `disabled={paused \|\| over}` |
| `app/games/asteroids/play/page.tsx`  | modificar | pasa `touchControls={TOUCH_LAYOUTS.asteroids}`                                                                 |
| `app/games/blockfall/play/page.tsx`  | modificar | pasa `touchControls={TOUCH_LAYOUTS.blockfall}`                                                                 |
| `app/games/brickstorm/play/page.tsx` | modificar | pasa `touchControls={TOUCH_LAYOUTS.brickstorm}`                                                                |
| `app/games/snake/play/page.tsx`      | modificar | pasa `touchControls={TOUCH_LAYOUTS.snake}`                                                                     |
| `app/globals.css`                    | modificar | clases `.touch-*` y reglas móviles de `.av-player`, `.player-hud`, `.crt`, `.crt-legend`                       |

No se modifican `lib/blockfall/`, `lib/brickstorm/`, `lib/snake/`, `components/games/{Asteroids,Blockfall,Brickstorm,Snake}Game.tsx`, `app/games/actions.ts` ni Supabase.

---

## Implementation plan

1. Crear `lib/touch-controls.ts` con los tipos, las constantes y `TOUCH_LAYOUTS` de los 4 juegos. Verificación: `npx tsc --noEmit`.
2. Crear `components/games/TouchControls.tsx`: botones con Pointer Events, `keydown`/`keyup` sintéticos sobre `window`, `setPointerCapture`, autorrepetición, `releaseAll()` al desmontar y cuando `disabled` pasa a `true`. Verificación: `npx tsc --noEmit`.
3. Añadir en `app/globals.css` las clases `.touch-controls`, `.touch-move`, `.touch-actions` y `.touch-btn` (con variantes de color), ocultas por defecto y visibles solo con `@media (pointer: coarse)`. Botones de al menos 56×56 px, `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y `padding-bottom: env(safe-area-inset-bottom)`. Verificación: con emulación táctil en el navegador la regla se aplica; en escritorio no hay cambios visibles.
4. Integrar en `GameShell`: prop opcional `touchControls`, `TouchControls` bajo `.crt` con `disabled={paused || over}`, y `onContextMenu` con `preventDefault` en el contenedor. Sin la prop, el marco se comporta como hoy. Verificación: `npx tsc --noEmit`; los juegos siguen igual en escritorio.
5. Pasar `touchControls` desde `app/games/snake/play/page.tsx`. Verificación manual con emulación móvil: la serpiente se controla con la cruz.
6. Pasar `touchControls` desde `app/games/brickstorm/play/page.tsx`. Verificación manual: `◀`/`▶` mueven la pala y `SERVIR` lanza la pelota.
7. Pasar `touchControls` desde `app/games/blockfall/play/page.tsx`. Verificación manual: mover, rotar, bajar con autorrepetición y caída directa.
8. Pasar `touchControls` desde `app/games/asteroids/play/page.tsx`. Verificación manual: girar y disparar a la vez (dos dedos).
9. Añadir en `app/globals.css` las reglas `@media (max-width: 720px)` para el reproductor: `.crt` con padding reducido y radio menor, `.player-hud` compacto con `hud-actions` que envuelve, y `.crt-legend` oculta bajo `@media (pointer: coarse)`. Verificación: a 390×844 el CRT ocupa el ancho disponible sin scroll horizontal.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] En escritorio (puntero fino) no se ve ningún botón táctil y los 4 juegos se juegan con teclado exactamente igual que antes.
- [ ] Con emulación móvil táctil (390×844, `pointer: coarse`), `/games/{asteroids,blockfall,brickstorm,snake}/play` muestran sus botones táctiles bajo el CRT.
- [ ] Con emulación móvil, no hay scroll horizontal en las 4 páginas de juego.
- [ ] El canvas sigue dentro del CRT a todo el ancho disponible y mantiene el aspecto 4:3.
- [ ] La leyenda de teclado (`.crt-legend`) no se muestra en dispositivos táctiles.
- [ ] Los botones miden al menos 56×56 px y no seleccionan texto, no abren menú contextual al mantener pulsado y no hacen zoom por doble toque.
- [ ] Mientras se juega con los botones, la página no se desplaza ni hace zoom.
- [ ] PAUSA del HUD pausa y reanuda, y mientras está en pausa los botones táctiles no tienen efecto.
- [ ] Al pausar mientras se mantiene un botón, el juego no queda con la tecla «pegada» al reanudar.
- [ ] Al abrir el modal FIN DEL JUEGO, los botones táctiles dejan de responder y el input de iniciales y GUARDAR PUNTUACIÓN se pueden usar con el teclado del móvil.
- [ ] Desmontar la página (SALIR) no deja teclas pulsadas ni listeners duplicados al volver a entrar.
- [ ] `/games/[id]/play` (reproductor simulado) no se ve afectado.

Propios de cada juego (con emulación táctil):

- [ ] **snake:** la cruz `▲` `◀` `▶` `▼` gira la serpiente; la primera pulsación distinta de `◀` arranca la partida; la dirección opuesta no tiene efecto.
- [ ] **brickstorm:** mantener `◀`/`▶` desplaza la pala de forma continua y al soltar se detiene; `SERVIR` lanza la pelota.
- [ ] **blockfall:** `◀` `▶` `▼` mueven la pieza una celda por toque y siguen moviéndola mientras se mantienen; `ROTAR` rota una vez por toque; `CAÍDA` hace caer la pieza de golpe.
- [ ] **asteroids:** `◀`/`▶` giran la nave, `EMPUJE` la acelera mientras se mantiene, `DISPARO` dispara una vez por toque y se puede girar y disparar a la vez.
- [ ] Tocar el canvas directamente no produce movimientos inesperados en ninguno de los 4 juegos.

---

## Decisions

- **Sí:** botones en pantalla. Mantienen la estética arcade y funcionan igual en los 4 juegos, incluido asteroids, que necesita girar, empujar y disparar a la vez.
- **No:** gestos (deslizar, arrastrar). Son ambiguos con varias acciones simultáneas y obligan a motores distintos por juego. Pueden ser una spec futura.
- **No:** esquema mixto (gestos en unos juegos y botones en otros). Mucho más trabajo y una UX distinta por juego.
- **Sí:** teclas sintéticas despachadas sobre `window`. Cero cambios en los motores, y las reglas de pausa, modal y filtro de inputs siguen valiendo. Los motores no comprueban `isTrusted`.
- **No:** API de input por motor (`setInput`/`press`). Es más limpia y testeable, pero toca los 4 motores y sus componentes, y asteroids tiene el motor dentro del componente.
- **Sí:** modo `repeat` solo para blockfall. Es el único juego que mueve una celda por `keydown` y depende de la autorrepetición del teclado; asteroids y brickstorm leen estado mantenido.
- **Sí:** Pointer Events con `setPointerCapture`. Unifican ratón, táctil y lápiz, y soltar fuera del botón libera la tecla.
- **Sí:** mostrar los controles con `@media (pointer: coarse)` y resolverlo solo con CSS. Evita errores de hidratación y permite probar en escritorio con la emulación táctil del navegador.
- **No:** mostrarlos por ancho de viewport. Un portátil con la ventana estrecha los vería sin tener pantalla táctil.
- **Sí:** diseño para vertical. Es la postura habitual en móvil y el CRT 4:3 más los botones caben en un 390×844.
- **No:** controles a los lados en horizontal. Requiere bastante más CSS y pruebas; en horizontal solo se exige que no se rompa.
- **Sí:** reutilizar el botón PAUSA del HUD y la pausa por visibilidad de pestaña. No hace falta un botón de pausa táctil propio.
- **No:** arrastrar la pala en brickstorm. Con botones `◀`/`▶` queda coherente con el resto; el arrastre es una mejora futura. Tocar el canvas puede mover la pala por el `mousemove` emulado; es inocuo y no se corrige aquí.
- **Sí:** `GameShell` recibe la configuración como prop opcional. Los juegos que no la pasan (y los futuros sin controles) no cambian.

---

## Risks

| Riesgo                                                                             | Mitigación                                                                                                                      |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Una tecla queda «pegada» (movimiento infinito) si se pausa o se suelta fuera       | `setPointerCapture`, `pointercancel` y `releaseAll()` al pausar, abrir el modal y desmontar.                                    |
| iOS Safari hace zoom por doble toque o selecciona texto al mantener pulsado        | `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y `contextmenu` con `preventDefault` en los botones.   |
| Blockfall se vuelve injugable sin autorrepetición                                  | Modo `repeat` con `REPEAT_DELAY` 170 ms y `REPEAT_INTERVAL` 70 ms; se ajustan en `lib/touch-controls.ts` sin tocar el motor.    |
| Asteroids dispara varias veces con un solo toque                                   | Solo hay un `keydown` por `pointerdown`; el motor ya cuenta una pulsación por tecla (`justPressed`).                            |
| El CRT 4:3 es muy pequeño en móviles pequeños                                      | Padding reducido bajo 720 px para ganar ancho; se acepta el tamaño resultante en esta spec.                                     |
| Los botones quedan fuera de la pantalla en móviles bajos o con barra del navegador | Contenedor en flujo bajo el CRT, con `env(safe-area-inset-bottom)`; se verifica a 390×844 y 360×640.                            |
| `pointer: coarse` no se cumple en híbridos (portátil táctil con ratón)             | Se acepta: ahí funciona el teclado. No se añade selector manual en esta spec.                                                   |
| La emulación táctil de escritorio difiere de un dispositivo real                   | Los criterios se comprueban con emulación y se hace al menos una pasada en un móvil real antes de dar la spec por implementada. |

---

## What is **not** in this spec

- Gestos (deslizar, arrastrar, tocar el canvas).
- Controles que flanquean el CRT en horizontal, bloqueo de orientación y pantalla completa.
- Cambios en los motores o una API de input por motor.
- Vibración háptica, sonido y wake lock.
- El reproductor simulado `/games/[id]/play`.
- Escalado del canvas por `devicePixelRatio`.
- Personalización o reubicación de botones y modo zurdo.
- PWA e instalación en pantalla de inicio.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
