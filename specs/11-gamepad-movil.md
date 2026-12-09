# SPEC 11 — Gamepad MK-II para los controles táctiles

> **Status:** Implementado
> **Depends on:** SPEC 10 (y, a través de ella, SPEC 05, 07, 08 y 09)
> **Date:** 2026-12-09
> **Objective:** Sustituir los botones sueltos de los controles táctiles por el gamepad neón «MK-II» de `references/gamepad-assets/` (D-pad en cruz + botones A y B), manteniendo las teclas sintéticas, el multitáctil y los layouts por juego de la SPEC 10, sin tocar ningún motor.

---

## Por qué existe esta spec

La SPEC 10 hizo jugables los cuatro juegos en móvil con botones genéricos (`.touch-btn`) repartidos en dos clusters. Funcionan, pero no tienen la identidad visual de Arcade Vault. El equipo de diseño dejó un mando completo en `references/gamepad-assets/gamepad.html` (carcasa oscura con borde neón, D-pad de cuatro teclas con gema central, botones redondos A magenta y B cian) y una captura de referencia en `gamepad-neon.png`.

Esta spec **solo cambia el skin y la disposición**. La mecánica (Pointer Events, `setPointerCapture`, `KeyboardEvent` sintéticos sobre `window`, autorrepetición de blockfall, `releaseAll()`, deshabilitado en pausa y modal) es la de la SPEC 10 y se reutiliza tal cual. Los motores y `GameShell` no se tocan.

---

## Scope

**In:**

- Rediseñar `components/games/TouchControls.tsx` para que pinte el gamepad MK-II: carcasa, D-pad de cuatro teclas con hub central y dos botones circulares A y B.
- Cambiar el modelo de `TouchLayout` en `lib/touch-controls.ts`: de «`move` + `actions`» a «cuatro direcciones + A + B», donde cada control es opcional.
- Mapear los 4 juegos al gamepad:
  - **asteroids:** `◀` `▶` giro, `▲` empuje (`ArrowUp`), **A** disparo (`Space`).
  - **blockfall:** `◀` `▶` `▼` mover con autorrepetición, `▲` rotar (`ArrowUp`), **A** caída directa (`Space`).
  - **brickstorm:** `◀` `▶` mover la pala, **A** servir (`Space`).
  - **snake:** `▲` `◀` `▶` `▼` (D-pad completo), sin A ni B.
- Los controles que un juego no usa se pintan **atenuados e inertes** (sin evento, `aria-hidden`), para que el mando conserve siempre la misma forma.
- Leyenda de función bajo los botones A y B activos (p. ej. «DISPARO», «CAÍDA», «SERVIR»), porque «A» por sí solo no dice nada al jugador.
- Iluminar los controles del mando (clase `.on`) cuando se pulsa la tecla física equivalente, como hace `gamepad.html`.
- Gema pulsante del hub (`pulse-led`), desactivada con `prefers-reduced-motion`.
- Reutilizar las fuentes ya cargadas por `app/layout.tsx` (`--font-press-start`, `--font-jetbrains-mono`); no se añade Google Fonts.
- Mantener la visibilidad solo con `@media (pointer: coarse)` y las reglas de robustez táctil de la SPEC 10 (`touch-action: none`, sin selección, sin menú contextual, safe area).
- Que el mando quepa sin scroll horizontal desde 360 px de ancho.

**Out of scope (para specs futuras):**

- Mostrar el mando en escritorio con puntero fino.
- Gestos, arrastre de la pala, controles que flanquean el CRT en horizontal, bloqueo de orientación y pantalla completa.
- Botones adicionales (START/SELECT, hombros, joystick analógico).
- Soporte de la Gamepad API del navegador (mandos físicos Bluetooth/USB).
- Mapeo de WASD, Z/X o J/K (el HTML de referencia los lee, pero los juegos de Arcade Vault no).
- Modificar motores, `GameShell`, `app/games/actions.ts` o Supabase.
- Personalizar el mando (colores, posición, modo zurdo), vibración háptica, sonido.
- Skins del mando por juego.
- Tests automatizados.

---

## Data model

No hay cambios en Supabase ni en `localStorage`. Cambia el tipo de configuración de `lib/touch-controls.ts`:

```ts
// lib/touch-controls.ts
export type PadDirection = "up" | "left" | "right" | "down";
export type PadAction = "a" | "b";

export type TouchButton = {
  id: string; // estable, p. ej. "fire"
  label: string; // leyenda visible bajo A/B, p. ej. "DISPARO"; en el D-pad solo se usa como tooltip
  ariaLabel: string; // lectura para accesibilidad, en español
  code: string; // KeyboardEvent.code que se emite, p. ej. "Space"
  repeat?: boolean; // autorrepetición mientras se mantiene (solo blockfall)
};

export type TouchLayout = {
  /** Cruz direccional. Una dirección ausente se pinta atenuada e inerte. */
  dpad: Partial<Record<PadDirection, TouchButton>>;
  /** Botón A (magenta, el más a la derecha). Ausente → atenuado e inerte. */
  a?: TouchButton;
  /** Botón B (cian, a la izquierda de A). Ausente → atenuado e inerte. */
  b?: TouchButton;
};

export const TOUCH_LAYOUTS: Record<
  "asteroids" | "blockfall" | "brickstorm" | "snake",
  TouchLayout
>;
```

Cambios respecto a la SPEC 10:

- **Desaparecen** `TouchTone`, `TouchLayout.move`, `moveShape` y `actions`. El color ya no lo elige el layout: A es siempre magenta y B siempre cian, como en la referencia.
- **Se mantienen** `REPEAT_DELAY`, `REPEAT_INTERVAL` y `KEY_BY_CODE` sin cambios.

Mapeo completo:

| Juego        | ▲                  | ◀             | ▶              | ▼             | A                 | B   |
| ------------ | ------------------ | ------------- | -------------- | ------------- | ----------------- | --- |
| `asteroids`  | `ArrowUp` (EMPUJE) | `ArrowLeft`   | `ArrowRight`   | —             | `Space` (DISPARO) | —   |
| `blockfall`  | `ArrowUp` (ROTAR)  | `ArrowLeft` ⟳ | `ArrowRight` ⟳ | `ArrowDown` ⟳ | `Space` (CAÍDA)   | —   |
| `brickstorm` | —                  | `ArrowLeft`   | `ArrowRight`   | —             | `Space` (SERVIR)  | —   |
| `snake`      | `ArrowUp`          | `ArrowLeft`   | `ArrowRight`   | `ArrowDown`   | —                 | —   |

⟳ = `repeat: true`.

Estructura del DOM (sustituye a la de la SPEC 10; sigue bajo `.crt` y sobre `.crt-legend`):

```html
<div class="gp" role="group" aria-label="Controles táctiles">
  <div class="gp-body">
    <div class="gp-col gp-col-left">
      <div class="gp-dpad">
        <button class="dp dp-up | dp-left | dp-right | dp-down">
          <svg class="dp-arrow" />
        </button>
        <div class="dp-hub" aria-hidden="true"><span class="dp-hub-gem" /></div>
      </div>
    </div>
    <div class="gp-col gp-col-right">
      <div class="gp-actions">
        <div class="gp-action">
          <button class="ab b" /><span class="gp-hint">…</span>
        </div>
        <div class="gp-action">
          <button class="ab a" /><span class="gp-hint">…</span>
        </div>
      </div>
    </div>
  </div>
</div>
```

Convenciones:

- Las clases usan el prefijo `gp-`/`dp`/`ab` de la referencia. Las clases `.touch-*` de la SPEC 10 se eliminan de `app/globals.css`.
- Los iconos de las flechas son los `<svg>` de `gamepad.html`, escritos en JSX dentro del componente (sin archivos nuevos en `public/`).
- Control inerte: `<button disabled aria-hidden="true" tabIndex={-1}>` con `opacity` reducida y sin hover.
- **Estado «iluminado»:** `TouchControls` escucha `keydown`/`keyup` en `window` y marca con `.on` el control cuyo `code` coincide. Como los botones táctiles también despachan sus teclas sobre `window`, un único listener ilumina tanto la pulsación táctil como la del teclado físico. Los listeners se retiran al desmontar. Se ignoran eventos con `e.repeat` para no re-renderizar en cada autorrepetición.
- Dimensiones (ajustables con `clamp()`/variables CSS): celdas del D-pad ≥ 48 px, botones A/B ≥ 60 px, hueco entre A y B ≥ 16 px.

---

## Estructura de archivos

| Archivo                              | Tipo      | Contenido                                                                                                                                            |
| ------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/touch-controls.ts`              | modificar | nuevo `TouchLayout` (`dpad`/`a`/`b`), `PadDirection`, `PadAction`; layouts de los 4 juegos; se eliminan `TouchTone`, `move`, `moveShape` y `actions` |
| `components/games/TouchControls.tsx` | modificar | markup del gamepad, flechas SVG, controles inertes, leyendas, listener de iluminación; misma mecánica de pulsación                                   |
| `app/globals.css`                    | modificar | sustituir las clases `.touch-*` por `.gp-*`, `.dp*`, `.ab*`; media queries de ancho/alto; `prefers-reduced-motion`                                   |
| `CLAUDE.md`                          | modificar | añadir la fila de la spec 11 en la tabla de estado                                                                                                   |

No se modifican `components/games/GameShell.tsx` (su prop `touchControls?: TouchLayout` sigue igual), las cuatro `app/games/*/play/page.tsx` (siguen pasando `TOUCH_LAYOUTS.<id>`), los motores, `app/games/actions.ts` ni Supabase.

---

## Implementation plan

1. Reescribir el modelo en `lib/touch-controls.ts`: `PadDirection`, `PadAction`, nuevo `TouchLayout` y los cuatro layouts según la tabla de mapeo. Conservar `REPEAT_DELAY`, `REPEAT_INTERVAL` y `KEY_BY_CODE`. Verificación: `npx tsc --noEmit` falla solo en `TouchControls.tsx` (esperado hasta el paso 2).
2. Reescribir `TouchControls.tsx` con el markup del gamepad. Reutilizar `press`/`release`/`releaseAll`, los Pointer Events y la autorrepetición tal cual; los controles ausentes se renderizan inertes. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
3. En `app/globals.css`, reemplazar las clases `.touch-*` por las del gamepad: carcasa `.gp` (degradado, borde neón, trama de puntos), `.dp`/`.dp-arrow`/`.dp-hub`, `.ab`/`.ab-ring`, `.gp-hint`, estados `.on`, `:active` y `:disabled`. Todo dentro de `@media (pointer: coarse)` salvo lo que deba existir siempre; `.gp` oculto por defecto. Usar los tokens de color ya definidos en `globals.css` (cian y magenta) y `var(--pixel)`/`var(--mono)`. Verificación: con emulación táctil en `/games/snake/play` se ve el mando; en escritorio no se ve nada nuevo.
4. Añadir `@media (max-width: 400px)` (D-pad y A/B más compactos, como en la referencia a 620 px pero ajustado a los mínimos de tamaño) y `@media (max-height: 700px)` (menos padding vertical). Verificación: a 360×640 y 390×844 el mando cabe en ancho sin scroll horizontal.
5. Añadir `@media (prefers-reduced-motion: reduce)` que desactive `pulse-led`, y `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y `-webkit-tap-highlight-color: transparent` en todos los controles, más `padding-bottom: env(safe-area-inset-bottom)` en la carcasa.
6. Implementar el listener de iluminación por teclado dentro de `TouchControls` y comprobar que los controles se iluminan al pulsar las teclas físicas equivalentes (con emulación táctil activa para que el mando sea visible).
7. Verificación manual con emulación móvil de los 4 juegos (`/games/{snake,brickstorm,blockfall,asteroids}/play`): snake con la cruz; brickstorm mantener `◀`/`▶` y A para servir; blockfall con autorrepetición, `▲` rotar y A caída; asteroids girar con `◀`/`▶` y disparar con A a la vez (dos dedos).
8. Añadir la fila de la spec 11 en la tabla de estado de `CLAUDE.md`. Verificación final: `npx tsc --noEmit`, `npm run lint` y `npm run build`.

---

## Acceptance criteria

Base:

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] En escritorio (puntero fino) no se ve el gamepad y los 4 juegos se juegan con teclado exactamente igual que antes.
- [ ] Con emulación táctil (390×844, `pointer: coarse`), `/games/{asteroids,blockfall,brickstorm,snake}/play` muestran el gamepad MK-II bajo el CRT, con D-pad en cruz, hub con gema y botones A (magenta) y B (cian).
- [ ] El aspecto coincide con `references/gamepad-assets/gamepad-neon.png`: carcasa oscura con borde neón, D-pad a la izquierda, B y A a la derecha con A en el extremo.
- [ ] No hay scroll horizontal en las 4 páginas de juego a 360×640, 390×844 y 844×390.
- [ ] Cada celda del D-pad mide al menos 48×48 px y cada botón A/B al menos 60×60 px.
- [ ] Los controles no usados por el juego aparecen atenuados y no reaccionan al toque ni disparan teclas (verificable: tocar `▼` en asteroids no hace nada).
- [ ] Bajo A (y B si existe) se lee la leyenda de función del juego: «DISPARO» en asteroids, «CAÍDA» en blockfall, «SERVIR» en brickstorm.
- [ ] Los controles no seleccionan texto, no abren menú contextual al mantener pulsado y no hacen zoom por doble toque.
- [ ] Mientras se juega con el mando la página no se desplaza ni hace zoom.
- [ ] Los controles se iluminan mientras se mantienen pulsados, ya sea con el dedo o con la tecla física equivalente.
- [ ] La gema del hub pulsa y se detiene con `prefers-reduced-motion: reduce`.
- [ ] PAUSA del HUD pausa y reanuda, y mientras está en pausa el mando está atenuado y no tiene efecto.
- [ ] Al pausar manteniendo un control no queda ninguna tecla «pegada» al reanudar.
- [ ] Al abrir el modal FIN DEL JUEGO el mando deja de responder y el input de iniciales y GUARDAR PUNTUACIÓN se usan con el teclado del móvil.
- [ ] Desmontar la página (SALIR) no deja teclas pulsadas ni listeners duplicados al volver a entrar.
- [ ] No quedan referencias a `.touch-btn`, `TouchTone`, `moveShape`, `move` ni `actions` en `app/`, `components/` ni `lib/`.
- [ ] `/games/[id]/play` (reproductor simulado) no se ve afectado.

Propios de cada juego (con emulación táctil):

- [ ] **snake:** `▲` `◀` `▶` `▼` giran la serpiente; A y B están atenuados.
- [ ] **brickstorm:** mantener `◀`/`▶` mueve la pala de forma continua y al soltar se detiene; A lanza la pelota; `▲` y `▼` están atenuados.
- [ ] **blockfall:** `◀` `▶` `▼` mueven la pieza una celda por toque y siguen mientras se mantienen; `▲` rota una vez por toque; A hace caer la pieza de golpe.
- [ ] **asteroids:** `◀`/`▶` giran la nave, `▲` la acelera mientras se mantiene, A dispara una vez por toque y se puede girar y disparar a la vez.

---

## Decisions

- **Sí:** reemplazar el skin de `TouchControls` y mantener su mecánica. Reutiliza lo ya probado en la SPEC 10 (Pointer Events, `releaseAll`, autorrepetición) y no obliga a cambiar `GameShell` ni las páginas.
- **No:** componente nuevo en paralelo, ni selector entre «botones» y «gamepad». Duplica código y añade estado y UI para algo que no aporta jugabilidad.
- **Sí:** D-pad en `▲` para acciones tipo empuje o rotar. blockfall y asteroids necesitan cinco acciones y el mando tiene cuatro direcciones más A y B; `▲` ya emitía `ArrowUp` en esos juegos, así que se aprovecha y se evita compactar dos acciones en B.
- **No:** usar B por ahora. Ningún juego actual lo necesita; queda atenuado hasta que un juego futuro lo reclame con un campo `b` en su layout.
- **Sí:** mostrar los controles inertes atenuados en vez de ocultarlos. El mando mantiene siempre la misma forma y el jugador crea memoria muscular entre juegos.
- **Sí:** leyenda de función bajo A/B. Sin ella, «A» no comunica «disparar» o «servir», y la spec 10 sí mostraba etiquetas de texto.
- **Sí:** el color de A/B es fijo (magenta/cian) y desaparece `tone` de los layouts. Es la identidad del mando de referencia; los tonos amarillo y verde de la SPEC 10 ya no tienen dónde aplicarse.
- **Sí:** un único listener de `window` para iluminar controles. Como los botones táctiles también emiten teclas sintéticas, el mismo mecanismo cubre dedo y teclado, sin estado doble.
- **Sí:** solo `pointer: coarse`, igual que la SPEC 10. Evita errores de hidratación y no ocupa espacio en escritorio. El efecto del teclado físico solo se ve cuando el mando es visible (móvil con teclado, híbridos o emulación).
- **Sí:** reutilizar las fuentes de `app/layout.tsx` en lugar de importar Google Fonts desde un `<link>`. Ya están cargadas con `next/font` y no hay petición externa extra.
- **Sí:** flechas como `<svg>` inline en el componente. Son cuatro triángulos; un archivo por flecha o una hoja de sprites no compensa.
- **Sí:** bajar el mínimo táctil a 48 px (D-pad) y 60 px (A/B) respecto a los 56 px uniformes de la SPEC 10. Con la cruz de 3×3 celdas y 360 px de ancho, 56 px por celda no cabe junto a A/B; 48 px sigue por encima del mínimo de 44 px de las guías de accesibilidad táctil.
- **No:** WASD, Z/X, J/K ni Gamepad API. Los juegos solo leen flechas y `Space`; añadir más teclas es una spec distinta.

---

## Risks

| Riesgo                                                                                                 | Mitigación                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El mando es más alto que los botones de la SPEC 10 y deja poco espacio al CRT en móviles bajos         | `@media (max-height: 700px)` con menos padding y D-pad compacto; se acepta scroll vertical en 360×640 mientras el CRT mantenga 4:3 y el mando quede a la vista. |
| La cruz y A/B juntas no caben a 360 px de ancho                                                        | Medidas con `clamp()` y media query a 400 px; se verifica a 360×640 sin scroll horizontal.                                                                      |
| Un pulgar toca dos celdas del D-pad a la vez en blockfall (mover y bajar) y dispara teclas no deseadas | Hueco mínimo de 4 px entre celdas (la cruz de la referencia no se solapa) y `setPointerCapture` por botón; no se resuelven diagonales en esta spec.             |
| El listener de iluminación dispara re-renders y consume rendimiento durante la partida                 | Estado reducido a un `Set` de `code` y se ignora `e.repeat`; solo cambia al pulsar y soltar.                                                                    |
| Los efectos de `box-shadow` y `drop-shadow` en `pointer: coarse` pesan en móviles modestos             | No se animan sombras: solo `transform`, `opacity` y `box-shadow` en cambio de estado, y la gema usa `opacity`/`transform`.                                      |
| Eliminar `.touch-*` rompe algún estilo que se reutilizara fuera de `TouchControls`                     | Antes de borrar, buscar con Grep `touch-btn`/`touch-move`/`touch-actions` en `app/`, `components/` y `lib/`; el criterio de aceptación lo comprueba.            |
| La emulación táctil de escritorio difiere de un móvil real (sombras, tamaños, safe area)               | Los criterios se comprueban con emulación y se hace al menos una pasada en un móvil real antes de dar la spec por implementada.                                 |

---

## What is **not** in this spec

- Mostrar el mando en escritorio.
- Gestos, arrastre de la pala, controles en horizontal a los lados, orientación bloqueada y pantalla completa.
- START/SELECT, hombros, joystick analógico y botón B funcional (queda reservado).
- Gamepad API (mandos físicos) y mapeo de WASD/Z/X/J/K.
- Cambios en motores, `GameShell`, Supabase o el reproductor simulado.
- Personalización del mando, modo zurdo, vibración háptica y sonido.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
