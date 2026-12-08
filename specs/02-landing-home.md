# SPEC 02 — Landing de inicio (Home)

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-07
> **Objective:** Portar la landing de `references/templates/home-about/home.jsx` a la ruta `/`, mover la Biblioteca a `/biblioteca` y añadir "Inicio" y "Acerca de" (deshabilitado) al Nav, sin implementar la página About.

---

## Por qué existe esta spec

La SPEC 01 dejó la Biblioteca en `/`. La nueva plantilla `references/templates/home-about/` añade una landing de presentación (hero, ventajas, juegos, estadísticas, actividad, precios y CTA final) que debe ser la portada. La plantilla también incluye una página About + Contacto (`about.jsx`) que **no** entra en esta spec.

---

## Scope

**In:**

- Ruta `/` — Landing con las secciones de `home.jsx`, en este orden y con los mismos textos:
  1. **Hero:** siluetas pixel flotantes (8 SVG), eyebrow "▸ INSERTA UNA MONEDA_" con cursor parpadeante, título en tres líneas "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA", subtítulo, botones "▶ EXPLORAR JUEGOS" y "✦ CREAR CUENTA", indicador "DESLIZA ▼".
  2. **// 01 ¿POR QUÉ ARCADE VAULT?:** 4 tarjetas (JUEGOS CLÁSICOS, 100% GRATIS, LADDER BOARDS, SIEMPRE CRECIENDO) con iconos pixel.
  3. **// 02 JUEGOS DISPONIBLES AHORA:** mini-rail con los 6 primeros juegos de `GAMES` y botón "VER TODOS LOS JUEGOS →".
  4. **Stats:** "12+ JUEGOS", "MILES DE PARTIDAS", "GLOBAL RANKING" (textos fijos de la plantilla).
  5. **// 03 ACTIVIDAD EN VIVO:** "▸ ÚLTIMAS PUNTUACIONES" (7 filas fijas) y "▸ TOP JUGADORES · HOY" (5 filas fijas con barra) + link "VER SALÓN →".
  6. **// 04 PRECIOS:** tarjeta "JUGADOR VAULT · $0 / SIEMPRE" con lista, botón "EMPEZAR GRATIS →", sello "FREE PLAY" y 3 FAQ.
  7. **CTA final:** "¿LISTO PARA JUGAR?" + "INSERTAR MONEDA →".
- Animación de aparición al hacer scroll (`.reveal` → `.reveal.in`) con `IntersectionObserver`, como en la plantilla.
- Ruta `/biblioteca` — la Biblioteca actual de la SPEC 01, sin cambios funcionales.
- Todos los enlaces que hoy llevan a la Biblioteca (`href="/"` / `router.push("/")`) pasan a `/biblioteca`.
- Nav: links "Inicio · Biblioteca · Salón de la Fama · Acerca de" en escritorio y en el panel móvil. "Acerca de" se muestra deshabilitado (no navega). El logo lleva a `/`.
- Estilos: portar a `app/globals.css` los bloques `HOME PAGE`, `ACTIVITY (leaderboard + ticker)` y `PRICING` de `references/templates/home-about/styles.css`.

**Out of scope (para specs futuras):**

- Página About / Contacto (`about.jsx`), su formulario y sus estilos (`ABOUT PAGE`, `.about-*`, `.contact-*`, `.terminal-success`, `.highlight*`).
- Los bloques CSS `GAMEPAD` y `Theme variants` de la plantilla (no los usa la home).
- Datos reales en la landing: estadísticas, últimas puntuaciones y top jugadores son textos fijos; `av_scores` no se muestra.
- Abrir `/auth` directamente en la pestaña "CREAR CUENTA" desde los botones de la landing.
- Tests automatizados.

---

## Data model

No se introducen estructuras persistentes ni claves de `localStorage` nuevas. El contenido fijo de la landing se tipa en un módulo propio:

```ts
// lib/home-content.ts
import type { GameColor } from "./games";

export type Feature = { icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET"; title: string; desc: string; color: GameColor };
export type HomeStat = { n: string; u: string; s: string };
export type TickerRow = { player: string; game: string; score: number; ago: string; color: GameColor };
export type TopPlayer = { rank: number; player: string; score: number };

export const FEATURES: Feature[];      // 4 entradas, textos de home.jsx
export const HOME_STATS: HomeStat[];   // 3 entradas
export const TICKER: TickerRow[];      // 7 entradas (NEONFOX … CYBER_LU)
export const TOP_TODAY: TopPlayer[];   // 5 entradas (NEONFOX … GLITCHA)
export const PRICING_FEATURES: string[]; // 6 líneas "✔ …"
export const FAQ: { q: string; a: string }[]; // 3 entradas
```

El mini-rail usa `GAMES.slice(0, 6)` de `lib/games.ts`. Los números se formatean con `toLocaleString("es-ES")`, como en la SPEC 01.

---

## Estructura de archivos

| Archivo | Tipo | Contenido |
| --- | --- | --- |
| `app/globals.css` | modificado | añade bloques HOME PAGE, ACTIVITY y PRICING de la plantilla |
| `lib/home-content.ts` | nuevo | contenido fijo tipado de la landing |
| `components/home/pixel-art.tsx` | nuevo | `FloatingSilhouettes` y `FeatureIcon` (SVG pixel) |
| `components/home/mini-card.tsx` | nuevo | tarjeta del mini-rail como `Link` a `/juegos/[id]` |
| `components/home/reveal-observer.tsx` | nuevo (client) | añade `.in` a los `.reveal` al entrar en viewport |
| `app/page.tsx` | reemplazado | Landing (Server Component) |
| `app/biblioteca/page.tsx` | nuevo | renderiza `<Library />` |
| `components/nav.tsx` | modificado | links Inicio / Acerca de, nuevo cálculo de activo, logo a `/` |
| `components/auth-form.tsx` | modificado | `router.push("/")` → `/biblioteca` (login e invitado) |
| `components/game-player.tsx` | modificado | "VOLVER AL VAULT" → `/biblioteca` |
| `components/hall-of-fame.tsx` | modificado | enlace a Biblioteca → `/biblioteca` |
| `app/juegos/[id]/page.tsx` | modificado | "VOLVER AL VAULT" → `/biblioteca` |
| `app/not-found.tsx` | modificado | botón → `/biblioteca` |

Los `onClick={() => navigate(...)}` de la plantilla se convierten en `next/link`. Los `style={{}}` inline (`transitionDelay`, `animationDelay`, ancho de `.tp-fill`) se mantienen como `style` porque son valores calculados por índice; el resto se sustituye por utilidades Tailwind con los tokens de `@theme`. La interfaz se implementa con la skill `/frontend-design`, como indica `CLAUDE.md`, respetando fielmente la plantilla.

---

## Implementation plan

1. Portar a `app/globals.css` los bloques `HOME PAGE`, `ACTIVITY (leaderboard + ticker)` y `PRICING` de `references/templates/home-about/styles.css`, sin duplicar keyframes ni clases que ya existan (`fadeIn`, `slideIn`, `.fade-in`). Añadir una regla `@media (prefers-reduced-motion: reduce)` que deje `.reveal` visible sin transición. Verificación: `npx tsc --noEmit` y `npm run dev` arrancan sin errores; `/` sigue mostrando la Biblioteca.
2. Mover la Biblioteca: crear `app/biblioteca/page.tsx` con `<Library />` y actualizar todos los enlaces a la Biblioteca (`auth-form`, `game-player`, `hall-of-fame`, `juegos/[id]`, `not-found`) a `/biblioteca`. Verificación: `/biblioteca` muestra las 8 tarjetas; `grep` no encuentra `href="/"` ni `push("/")` salvo el logo del Nav.
3. Actualizar `components/nav.tsx`: links "Inicio" (`/`), "Biblioteca" (`/biblioteca`), "Salón de la Fama" (`/salon`) y "Acerca de" deshabilitado (`<span aria-disabled="true" title="Próximamente">`, opacidad reducida, `cursor: not-allowed`, sin hover) en escritorio y panel móvil. Activo: Inicio en `/`; Biblioteca en `/biblioteca` y `/juegos/*`; Salón en `/salon`. Logo a `/` con `aria-label` "Arcade Vault, ir al inicio".
4. Crear `lib/home-content.ts`, `components/home/pixel-art.tsx` y `components/home/mini-card.tsx`. Verificación: `npx tsc --noEmit`.
5. Crear `components/home/reveal-observer.tsx` (`"use client"`, `IntersectionObserver` con `threshold: 0.12`, desconecta en el cleanup) y reemplazar `app/page.tsx` por la landing completa con las 7 secciones y los enlaces: EXPLORAR JUEGOS / VER TODOS / INSERTAR MONEDA → `/biblioteca`; CREAR CUENTA / EMPEZAR GRATIS → `/auth`; VER SALÓN → `/salon`; mini-cards → `/juegos/[id]`.
6. Verificación final: `npx tsc --noEmit`, `npm run build` y revisión visual lado a lado con `references/templates/home-about/arcade-vault-standalone.html`.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `/` muestra la landing con las 7 secciones en orden: hero, // 01, // 02, stats, // 03, // 04, CTA final.
- [ ] `/` y `/biblioteca` cargan sin errores en la consola del navegador (ni de hidratación).
- [ ] `/biblioteca` muestra la Biblioteca de la SPEC 01 con 8 tarjetas y sus filtros funcionando.
- [ ] El mini-rail muestra exactamente 6 juegos (los 6 primeros de `GAMES`) y clic en uno navega a `/juegos/{id}`.
- [ ] "▶ EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS →" e "INSERTAR MONEDA →" navegan a `/biblioteca`.
- [ ] "✦ CREAR CUENTA" y "EMPEZAR GRATIS →" navegan a `/auth`; "VER SALÓN →" navega a `/salon`.
- [ ] Las secciones con `.reveal` aparecen (opacidad 1) al hacer scroll hasta ellas.
- [ ] Con `prefers-reduced-motion: reduce`, todas las secciones son visibles sin hacer scroll.
- [ ] El Nav muestra "Inicio · Biblioteca · Salón de la Fama · Acerca de" en escritorio y en el panel móvil.
- [ ] Clic en "Acerca de" no cambia la URL; se ve atenuado y tiene `aria-disabled="true"`.
- [ ] Link activo: "Inicio" en `/`; "Biblioteca" en `/biblioteca` y `/juegos/*`; "Salón de la Fama" en `/salon`.
- [ ] Clic en el logo navega a `/`.
- [ ] Iniciar sesión o "JUGAR COMO INVITADO" en `/auth` navega a `/biblioteca`.
- [ ] "VOLVER AL VAULT" (Detalle y modal del Reproductor), el enlace del Salón y el botón de la 404 navegan a `/biblioteca`.
- [ ] `app/globals.css` no contiene clases `.about-`, `.contact-`, `.terminal-success`, `.gp` ni `.gp-vapor`.
- [ ] No existe ninguna ruta `/about` ni `/acerca` (devuelve la 404 arcade).
- [ ] Comparada lado a lado con `arcade-vault-standalone.html`, la landing tiene la misma estructura, textos y colores.

---

## Decisions

- **Sí:** landing en `/` y Biblioteca en `/biblioteca`. La portada es la presentación, como en la plantilla.
- **No:** landing en `/inicio` manteniendo la Biblioteca en `/`. La landing dejaría de ser la entrada natural.
- **Sí:** login, invitado y "VOLVER AL VAULT" van a `/biblioteca`. Conservan su significado actual ("ir a los juegos").
- **Sí:** "Acerca de" visible pero deshabilitado en el Nav. Mantiene la apariencia de la plantilla y anticipa la spec de About.
- **No:** enlace a una ruta `/about` vacía o a la 404. Sería un link roto.
- **Sí:** contenido de stats, actividad y top jugadores fijo, idéntico a la plantilla. Es una portada de marketing; los datos reales van en la spec de rankings.
- **No:** derivar stats de `GAMES.length` o mezclar `av_scores` en el ticker. Cambia textos ("12+") y amplía el alcance.
- **Sí:** portar solo los bloques CSS que usa la home (HOME PAGE, ACTIVITY, PRICING).
- **No:** portar About, GAMEPAD y Theme variants "por si acaso". CSS muerto sin spec que lo use.
- **Sí:** la landing es un Server Component; solo `RevealObserver` es cliente. Menos JS y encaja con `cacheComponents` (la página es estática).
- **Sí:** contenido fijo en `lib/home-content.ts` tipado. Separa datos de marcado y facilita sustituirlo por datos reales más adelante.
- **Sí:** respetar `prefers-reduced-motion` en `.reveal`. Evita contenido invisible para usuarios sin animaciones.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Si el JS no se hidrata o el observer falla, las secciones `.reveal` quedan con `opacity: 0` | `RevealObserver` marca como `.in` todo lo que ya está en viewport al montar; regla `prefers-reduced-motion`; se verifica en `npm run build` + navegador. |
| Al navegar entre rutas con `next/link`, el observer de una visita anterior no ve los nuevos `.reveal` | `RevealObserver` vive dentro de `app/page.tsx`, se monta con la página y se desconecta en el cleanup. |
| Quedan enlaces a `/` que debían ir a la Biblioteca | Paso 2 incluye un `grep` de `href="/"` y `push("/")`; criterio de aceptación específico. |
| Clases del CSS nuevo colisionan con las existentes (`.kicker`, `.section-head`, `.stat-*`, `.top-row`…) | Al portar, comparar con `app/globals.css` y revisar visualmente Detalle y Salón tras el paso 1. |
| Los keyframes `float`, `bounce`, `tickin`, `pulse-led` no existen en `globals.css` | Se portan junto con su bloque; `fadeIn`/`slideIn` ya existen y no se duplican. |

---

## What is **not** in this spec

- Página About / Contacto y su formulario.
- Estilos de About, GAMEPAD y Theme variants.
- Datos reales en stats, actividad y top jugadores.
- Preselección de la pestaña "CREAR CUENTA" en `/auth`.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
