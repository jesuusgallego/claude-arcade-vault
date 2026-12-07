# SPEC 01 — MVP visual de Arcade Vault (5 pantallas)

> **Status:** Implementado
> **Depends on:** —
> **Date:** 2026-12-07
> **Objective:** Portar a Next.js App Router las cinco pantallas de `references/templates/` (Biblioteca, Detalle, Reproductor, Auth y Salón de la Fama) con datos simulados y sin ningún juego real.

---

## Por qué existe esta spec

El proyecto tiene la configuración y los estilos (`app/globals.css` ya contiene todas las clases de `references/templates/styles.css`), pero `app/page.tsx` sigue siendo la página por defecto de `create-next-app`. Las plantillas son un prototipo React 18 con router por hash en un único `App`. Esta spec las convierte en rutas reales de Next 16 manteniendo la apariencia idéntica, para tener una base visual sobre la que las siguientes specs añadan juegos, backend y rankings reales.

---

## Scope

**In:**

- Layout global con `Nav` (escritorio + panel móvil con hamburguesa), `<main className="av-main">` y footer `© 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0`.
- Ruta `/` — Biblioteca: hero, buscador por nombre, chips de categoría (`TODOS`, `ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`), grid de tarjetas con efecto tilt y estado "NO HAY RESULTADOS".
- Ruta `/juegos/[id]` — Detalle: portada, tags, descripción larga, stat-strip, botones "▶ JUGAR AHORA" y "VOLVER AL VAULT", leaderboard lateral de 10 filas simuladas.
- Ruta `/juegos/[id]/jugar` — Reproductor: HUD (jugador, puntuación, vidas, nivel), botones PAUSA/REANUDAR, FIN y SALIR, pantalla CRT con arena decorativa, overlay "EN PAUSA" y modal "FIN DEL JUEGO" con guardado de puntuación.
- Simulación de partida en el Reproductor: la puntuación sube sola cada 220 ms (+10 a +99), el nivel sube como en la plantilla, se detiene en pausa o fin.
- Ruta `/auth` — pestañas "INICIAR SESIÓN" / "CREAR CUENTA" (la segunda añade el campo correo), botón "JUGAR COMO INVITADO", botones sociales Google/GitHub sin acción.
- Ruta `/salon` — Salón de la Fama: pestañas por juego, podio top 3, tabla de 12 filas simuladas y fila "TU MEJOR MARCA" cuando hay usuario.
- Sesión simulada en `localStorage` (`av_user`) y guardado de puntuaciones en `localStorage` (`av_scores`).
- Página 404 estilizada (`app/not-found.tsx`) usada cuando el `id` de juego no existe.
- Nav con estado activo: "Biblioteca" activo en `/`, `/juegos/*`; "Salón de la Fama" activo en `/salon`.

**Out of scope (para specs futuras):**

- Cualquier juego jugable (la arena del Reproductor es decorativa).
- Autenticación real, backend, base de datos o API routes.
- Login con Google/GitHub (los botones se muestran pero no hacen nada).
- Rankings reales: las puntuaciones guardadas en `av_scores` **no** se mezclan en los rankings del Detalle ni del Salón.
- Sistema de créditos (el contador `CRÉDITOS · 03` es fijo).
- Menú desplegable de usuario (clic en el nombre cierra sesión directamente, como en la plantilla).
- Tests automatizados (no hay framework configurado).

---

## Data model

Datos estáticos portados de `references/templates/data.jsx` a TypeScript.

```ts
// lib/games.ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export type Game = {
  id: string;          // "bloque-buster", "caida", ... (slug usado en la URL)
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;       // clase CSS: "cover-bricks", "cover-tetro", ...
  color: GameColor;
  best: number;
  plays: string;       // "12.4K"
};

export const GAMES: Game[];                       // los 8 juegos de data.jsx, mismos textos
export const CATS: readonly ["TODOS", ...GameCategory[]];
export function getGame(id: string): Game | undefined;
```

```ts
// lib/scores.ts
export type ScoreRow = { rank: number; name: string; score: number; date: string }; // date "DD/MM/2026"
export function seededScores(seed: number, count?: number): ScoreRow[]; // mismo algoritmo LCG que data.jsx
```

Semillas (idénticas a la plantilla): Detalle usa `seededScores(id.length * 17 + 3, 10)`; Salón usa `seededScores(id.length * 23 + 7, 12)`.

```ts
// lib/session.ts  ("use client")
export type User = { name: string };              // nombre en mayúsculas, máx. 10 caracteres
export type SavedScore = { game: string; score: number; name: string; at: number }; // at = Date.now()

// Claves de localStorage
// "av_user"   -> User | null (JSON)
// "av_scores" -> SavedScore[] (JSON)

export function useUser(): User | null;           // basado en useSyncExternalStore; null en el servidor
export function signIn(user: User): void;
export function signOut(): void;
export function saveScore(entry: Omit<SavedScore, "at">): void;
export function getBestScore(game: string, name: string): SavedScore | null;
```

Convenciones:

- Números formateados con `toLocaleString("es-ES")`.
- Login: `name = (usuario || "PLAYER1").toUpperCase().slice(0, 10)`.
- "JUGAR COMO INVITADO" deja `av_user` en `null`; en el Reproductor el jugador se llama `INVITADO`.
- Si `localStorage` lanza error o contiene JSON inválido, se trata como vacío.

---

## Estructura de archivos

| Archivo | Tipo | Contenido |
| --- | --- | --- |
| `lib/games.ts` | nuevo | `Game`, `GAMES`, `CATS`, `getGame` |
| `lib/scores.ts` | nuevo | `ScoreRow`, `seededScores` |
| `lib/session.ts` | nuevo (client) | `useUser`, `signIn`, `signOut`, `saveScore`, `getBestScore` |
| `components/nav.tsx` | nuevo (client) | Nav + panel móvil, usa `usePathname` y `useUser` |
| `components/footer.tsx` | nuevo | footer |
| `components/game-card.tsx` | nuevo (client) | tarjeta con tilt |
| `components/library.tsx` | nuevo (client) | buscador, chips y grid |
| `components/leaderboard.tsx` | nuevo | lista de `ScoreRow` del Detalle |
| `components/game-player.tsx` | nuevo (client) | HUD, CRT, simulación, pausa y modal |
| `components/auth-form.tsx` | nuevo (client) | pestañas y formulario |
| `components/hall-of-fame.tsx` | nuevo (client) | pestañas, podio, tabla, "tu mejor marca" |
| `app/layout.tsx` | modificado | añade `Nav`, `<main className="av-main">` y `Footer` |
| `app/page.tsx` | reemplazado | Biblioteca |
| `app/juegos/[id]/page.tsx` | nuevo | Detalle + `generateStaticParams` |
| `app/juegos/[id]/jugar/page.tsx` | nuevo | Reproductor + `generateStaticParams` |
| `app/auth/page.tsx` | nuevo | Auth |
| `app/salon/page.tsx` | nuevo | Salón de la Fama |
| `app/not-found.tsx` | nuevo | 404 arcade |

Las páginas son Server Components; la interactividad vive en los componentes `"use client"`. Los componentes usan las clases existentes de `app/globals.css` con el mismo `className` que la plantilla. Los `style={{}}` inline de la plantilla se sustituyen por utilidades Tailwind usando los tokens de `@theme` (`text-ink-faint`, `font-pixel`, `text-magenta`…).

La interfaz se implementa con la skill `/frontend-design`, como indica `CLAUDE.md`, respetando fielmente el diseño de las plantillas.

---

## Implementation plan

1. Crear `lib/games.ts` y `lib/scores.ts` con los datos y `seededScores` portados a TypeScript. Verificación: `npx tsc --noEmit` sin errores.
2. Crear `lib/session.ts` con `useUser` (`useSyncExternalStore` + evento propio para notificar cambios en la misma pestaña), `signIn`, `signOut`, `saveScore` y `getBestScore`. Verificación: `npx tsc --noEmit`.
3. Crear `components/footer.tsx` y `components/nav.tsx` (links con `next/link`, estado activo por `usePathname`, hamburguesa y panel móvil, botón "Iniciar Sesión" o `NOMBRE ▾` que cierra sesión). Integrarlos en `app/layout.tsx` envolviendo `children` en `<main className="av-main">`. Verificación: `npm run dev`, el Nav y el footer se ven en `/`.
4. Crear `components/game-card.tsx` y `components/library.tsx`; reemplazar `app/page.tsx` por la Biblioteca. Las tarjetas y el botón JUGAR enlazan a `/juegos/[id]`. Verificación: filtrar por "caí" muestra solo CAÍDA; chip PUZZLE muestra solo CAÍDA; "zzz" muestra "NO HAY RESULTADOS".
5. Crear `app/not-found.tsx` (texto "GAME OVER · 404" y botón a `/`).
6. Crear `components/leaderboard.tsx` y `app/juegos/[id]/page.tsx` con `generateStaticParams` sobre `GAMES` y `notFound()` si `getGame` devuelve `undefined`. Verificación: `/juegos/caida` muestra el detalle; `/juegos/xyz` muestra la 404.
7. Crear `components/game-player.tsx` y `app/juegos/[id]/jugar/page.tsx` (mismo patrón de params y 404). Incluye simulación, pausa, FIN, modal, guardado con `saveScore`, "JUGAR DE NUEVO" (reinicia a 0 / 3 vidas / nivel 1), "VOLVER AL VAULT" (a `/`) y SALIR (a `/juegos/[id]`).
8. Crear `components/auth-form.tsx` y `app/auth/page.tsx`. Enviar el formulario llama a `signIn` y navega a `/`; "JUGAR COMO INVITADO" llama a `signOut` y navega a `/`.
9. Crear `components/hall-of-fame.tsx` y `app/salon/page.tsx`. La fila "TU MEJOR MARCA EN {TÍTULO}" aparece solo con usuario: muestra rango `#--`, el nombre, la puntuación y fecha de `getBestScore(juego, user.name)`, o el texto "SIN PUNTUACIÓN TODAVÍA" si no hay ninguna.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/auth` y `/salon` cargan sin errores en la consola del navegador (ni de hidratación).
- [ ] No queda ningún resto de la página por defecto de Next (`next.svg`, "To get started…").
- [ ] La Biblioteca muestra 8 tarjetas con "TODOS" activo y sin búsqueda.
- [ ] Escribir "caí" en el buscador deja solo la tarjeta CAÍDA.
- [ ] El chip SHOOTER deja solo INVASORES y ROCAS.
- [ ] Una búsqueda sin coincidencias muestra "NO HAY RESULTADOS".
- [ ] Clic en una tarjeta navega a `/juegos/{id}` y la URL cambia.
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` muestran la 404 arcade.
- [ ] El Detalle muestra 10 filas de leaderboard, con estilos top1/top2/top3 en las tres primeras.
- [ ] En el Reproductor la puntuación sube sola; PAUSA la detiene y muestra "EN PAUSA"; REANUDAR la continúa.
- [ ] FIN abre el modal con la puntuación final; "GUARDAR PUNTUACIÓN" muestra "▸ PUNTUACIÓN GUARDADA_" y añade una entrada a `av_scores`.
- [ ] "JUGAR DE NUEVO" reinicia puntuación a 0, vidas a 3 y nivel a 01.
- [ ] En `/auth`, la pestaña "CREAR CUENTA" muestra el campo "Correo electrónico" y la de "INICIAR SESIÓN" no.
- [ ] Iniciar sesión con usuario "px_kai" navega a `/` y el Nav muestra `PX_KAI ▾`.
- [ ] Recargar la página mantiene la sesión; clic en `PX_KAI ▾` la cierra y vuelve a mostrar "Iniciar Sesión".
- [ ] Sin sesión, el Reproductor muestra el jugador `INVITADO`.
- [ ] El Salón muestra podio (02 · 01 CAMPEÓN · 03) y 12 filas; cambiar de pestaña cambia los datos.
- [ ] Con sesión, el Salón muestra la fila "TU MEJOR MARCA" con la mejor puntuación guardada de ese usuario para ese juego, o "SIN PUNTUACIÓN TODAVÍA".
- [ ] Sin sesión, el Salón no muestra la fila "TU MEJOR MARCA".
- [ ] El link activo del Nav es "Biblioteca" en `/`, `/juegos/*` y "Salón de la Fama" en `/salon`.
- [ ] Con viewport < 768 px aparece la hamburguesa y abre el panel móvil; clic en el fondo lo cierra.
- [ ] Comparadas lado a lado con `references/templates/Arcade Vault.html`, las cinco pantallas tienen la misma estructura, textos y colores.

---

## Decisions

- **Sí:** rutas reales de App Router (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/auth`, `/salon`). URLs compartibles y navegación nativa de Next.
- **No:** SPA con router por hash como la plantilla. Desaprovecha Next y complica el prerender.
- **Sí:** mantener la simulación de partida en el Reproductor. Permite ver HUD, pausa y modal en acción sin implementar un juego.
- **No:** Reproductor estático. No dejaría probar los estados del modal y la pausa.
- **Sí:** sesión y puntuaciones mock en `localStorage` (`av_user`, `av_scores`), mismas claves que la plantilla.
- **No:** estado solo en memoria o UI puramente visual. Se pierde el flujo login → Nav → Salón.
- **Sí:** reusar las clases ya portadas en `app/globals.css`. Garantiza fidelidad visual con mínimo trabajo.
- **No:** reescribir todo en utilidades Tailwind. Más trabajo y riesgo de desviarse del diseño.
- **Sí:** `notFound()` con 404 arcade para ids inexistentes.
- **No:** `redirect("/")` silencioso. Oculta errores de enlace.
- **Sí:** rankings del Detalle y del Salón 100 % simulados con `seededScores`. `av_scores` solo alimenta "tu mejor marca".
- **No:** mezclar puntuaciones guardadas en el ranking. Va en la spec de rankings reales.
- **Sí:** el nombre de la UI es "Arcade Vault". El "Arcade Bot" del encargo era una errata.
- **Sí:** botones sociales sin acción, créditos fijos en 03 y clic en el usuario = cerrar sesión, igual que la plantilla.
- **No:** login simulado con Google/GitHub. Sin valor visual añadido.
- **Sí:** `generateStaticParams` en las rutas `[id]`. Los 8 juegos son conocidos y encaja con `cacheComponents`.
- **Sí:** `useSyncExternalStore` para leer `localStorage`. Evita errores de hidratación (en el servidor el usuario es `null`).

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| `cacheComponents` exige que los datos dinámicos (`params`) estén dentro de `<Suspense>` o sean estáticos | `generateStaticParams` en ambas rutas `[id]`; revisar `node_modules/next/dist/docs/` antes de escribir las páginas, como pide `AGENTS.md`. |
| Desajuste de hidratación al leer `localStorage` (Nav muestra "Iniciar Sesión" en servidor y el nombre en cliente) | `useSyncExternalStore` con `getServerSnapshot` que devuelve `null`; se acepta el cambio tras montar. |
| `localStorage` deshabilitado o JSON corrupto | Todas las lecturas/escrituras van en `try/catch` y caen a valores vacíos; la UI sigue funcionando sin persistir. |
| `seededScores` genera nombres repetidos si `count` > 18 jugadores | Solo se usa con `count` 10 y 12. |
| El `setInterval` del Reproductor sigue vivo al salir de la ruta | Limpiar el intervalo en el cleanup del `useEffect`. |

---

## What is **not** in this spec

- Juegos jugables.
- Autenticación real, backend o base de datos.
- Login social con Google/GitHub.
- Rankings que incluyan las puntuaciones guardadas.
- Sistema de créditos.
- Menú desplegable de usuario.
- Tests automatizados.

Cada uno de esos puntos, si llega, va en su propia spec.
