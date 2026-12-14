# 🕹️ Arcade Vault

**Plataforma de juegos arcade en el navegador, con cuentas de usuario y rankings, construida de principio a fin con Spec Driven Design y Claude Code.**

[![Demo](https://img.shields.io/badge/▶_Jugar_ahora-Demo_en_Vercel-ff006e?style=for-the-badge)](https://claude-arcade-vault-vercel.vercel.app/)

![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19.3-61dafb?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_Auth-3ecf8e?logo=supabase&logoColor=white)
![Claude Code](https://img.shields.io/badge/Built_with-Claude_Code-d97757)

![Página de inicio de Arcade Vault](docs/screenshots/home.png)

## Índice

- [Qué es](#qué-es)
- [Funcionalidades](#funcionalidades)
- [Capturas](#capturas)
- [Stack](#stack)
- [Arquitectura](#arquitectura)
- [Metodología de trabajo](#metodología-de-trabajo)
- [Rendimiento medido](#rendimiento-medido)
- [Seguridad](#seguridad)
- [Ejecutar en local](#ejecutar-en-local)
- [Créditos](#créditos)

## Qué es

Arcade Vault es una web para jugar a juegos de estilo arcade y competir por la mayor puntuación. Se puede jugar como invitado desde el navegador, sin descargar nada; con una cuenta, las puntuaciones quedan guardadas en el ranking de cada juego.

El objetivo del proyecto no era solo el resultado, sino **practicar una forma de desarrollar software con IA que sea ordenada y revisable**: primero la especificación, después la implementación, y cada cambio en su rama y su pull request.

## Funcionalidades

### Cinco juegos propios

|                                   Portada                                   | Juego             | Categoría | De qué va                             |
| :-------------------------------------------------------------------------: | ----------------- | --------- | ------------------------------------- |
|     <img src="public/covers/asteroids.svg" width="140" alt="Asteroids">     | **ASTEROIDS**     | Shooter   | Pulveriza rocas en gravedad cero.     |
|     <img src="public/covers/blockfall.svg" width="140" alt="Blockfall">     | **BLOCKFALL**     | Puzzle    | Encaja bloques neón y limpia líneas.  |
|    <img src="public/covers/brickstorm.svg" width="140" alt="Brickstorm">    | **BRICKSTORM**    | Arcade    | Rompe muros de ladrillos neón.        |
|         <img src="public/covers/snake.svg" width="140" alt="Snake">         | **SNAKE**         | Arcade    | Come, crece y no te muerdas.          |
| <img src="public/covers/neon-crossing.svg" width="140" alt="Neon Crossing"> | **NEON CROSSING** | Arcade    | Cruza la autopista y el canal de luz. |

### La plataforma

- **Biblioteca** con buscador y filtro por categoría, y una ficha por juego con sus mejores puntuaciones.
- **Salón de la Fama** con el ranking de cada juego.
- **Tres skins** en los juegos: clásico, neón y retro (solo cambian la apariencia, nunca las reglas).
- **Móvil de verdad:** gamepad táctil propio (cruceta + botones A y B), con multitáctil y un diseño distinto según el juego.
- **Pausa automática** al cambiar de pestaña, además de pausa manual con `P` o `Escape`.
- **Cuentas:** registro con correo (confirmación obligatoria), inicio de sesión con usuario o correo, y acceso con **Google** o **GitHub**.
- **Formulario de contacto** que envía correos con Resend.

## Capturas

![Salón de la Fama](docs/screenshots/hall-of-fame.png)

| Biblioteca                                | Ficha de juego                                      |
| ----------------------------------------- | --------------------------------------------------- |
| ![Biblioteca](docs/screenshots/games.png) | ![Ficha de juego](docs/screenshots/game-detail.png) |

| En partida (skin neón)                                               | En el móvil                                                                             |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| ![Partida de Neon Crossing](docs/screenshots/play-neon-crossing.png) | <img src="docs/screenshots/mobile-play.png" width="260" alt="Snake con gamepad táctil"> |

## Stack

| Capa         | Tecnología                                                       |
| ------------ | ---------------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, `cacheComponents`, `partialPrefetching`) |
| UI           | React 19, TypeScript, Tailwind CSS v4                            |
| Juegos       | Canvas 2D, sin librerías de juegos                               |
| Datos y auth | Supabase (Postgres, Auth, Row Level Security)                    |
| Correo       | Resend                                                           |
| Despliegue   | Vercel                                                           |
| Calidad      | ESLint, Prettier, comprobación de tipos con `tsc`                |

## Arquitectura

```text
app/                  Rutas (App Router), Server Actions y Route Handlers
components/games/     Componentes de cada juego y marco común (GameShell)
lib/<juego>/          Motor de cada juego, sin React
lib/supabase/         Clientes de Supabase según el contexto
supabase/migrations/  Esquema, RLS y catálogo como código
specs/                Especificaciones de cada funcionalidad
.claude/              Skills, agentes y hooks propios de Claude Code
```

Decisiones principales:

- **Motores independientes de React.** Cada motor expone `pause`, `resume`, `setSkin`, `end` y `destroy`, y avisa con `onStats` y `onGameOver`. React solo pinta la interfaz. (El de Asteroids, el primero, vive todavía dentro de su componente.)
- **Un marco común para todos los juegos.** `GameShell` resuelve el HUD, la pausa, las skins, el mando táctil, el fin de partida y el guardado de la puntuación.
- **Controles táctiles sin tocar los motores.** El gamepad emite eventos de teclado sintéticos, así que cada juego solo necesita leer el teclado.
- **Caché que no guarda errores.** Las lecturas usan `"use cache"` y lanzan si Supabase falla; la función pública devuelve un valor vacío y el fallo no queda cacheado.

```mermaid
flowchart LR
    A[Motor del juego] -->|onGameOver| B[GameShell]
    B -->|saveScoreAction| C[Server Action]
    C -->|RLS: sesión propia| D[(Supabase)]
    C -->|invalida la caché| E[Rankings]
    D --> E
```

## Metodología de trabajo

Esta es la parte del proyecto en la que más he aprendido.

### 1. Spec Driven Design

Ninguna funcionalidad importante empieza por el código:

```mermaid
flowchart LR
    I[Idea] --> S["/spec<br/>escribir la spec"]
    S --> R[Revisar y aprobar]
    R --> P["/spec-impl<br/>implementar"]
    P --> V[Verificar]
    V --> M[Pull request]
```

Cada spec define el objetivo, lo que **entra y lo que no entra**, el modelo de datos, el plan paso a paso, los criterios de aceptación y los riesgos. Se usan las skills `/spec` y `/spec-impl` de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills), que crean una rama por spec.

| #   | Especificación                                                                             |
| --- | ------------------------------------------------------------------------------------------ |
| 01  | [MVP visual (5 pantallas)](specs/01-mvp-pantallas-arcade-vault.md)                         |
| 02  | [Landing de inicio](specs/02-landing-home.md)                                              |
| 03  | [Acerca de + contacto con Resend](specs/03-acerca-contacto-resend.md)                      |
| 04  | [Integración con Supabase](specs/04-integracion-supabase.md)                               |
| 05  | [Juego de asteroides](specs/05-juego-rocas-asteroides.md)                                  |
| 06  | [Leaderboard en Supabase](specs/06-leaderboard-supabase.md)                                |
| 07  | [Juego BLOCKFALL](specs/07-juego-blockfall.md)                                             |
| 08  | [Juego BRICKSTORM](specs/08-juego-brickstorm.md)                                           |
| 09  | [Juego SNAKE](specs/09-juego-snake.md)                                                     |
| 10  | [Controles táctiles y layout móvil](specs/10-controles-tactiles-moviles.md)                |
| 11  | [Gamepad MK-II](specs/11-gamepad-movil.md)                                                 |
| 12  | [Juego NEON CROSSING (nacido de una game jam)](specs/game-jam/frogger/01-neon-crossing.md) |
| 13  | [Rendimiento de NEON CROSSING](specs/13-rendimiento-neon-crossing.md)                      |
| 14  | [Autenticación con correo](specs/14-autenticacion-correo.md)                               |
| 15  | [Acceso con Google y GitHub](specs/15-autenticacion-google-github.md)                      |
| 16  | [Seguridad básica](specs/16-seguridad-basica.md)                                           |

### 2. Skills y agentes propios

Las tareas que se repetían las convertí en skills y agentes de Claude Code (en [`.claude/`](.claude)):

| Nombre              | Tipo           | Qué hace                                                                |
| ------------------- | -------------- | ----------------------------------------------------------------------- |
| `/add-game`         | Skill          | Escribe la spec de un juego nuevo, sin implementarlo.                   |
| `/spec-impl-game`   | Skill          | Implementa esa spec y lanza después los agentes de skins y de móvil.    |
| `/game-performance` | Skill + agente | Mide y mejora el rendimiento sin cambiar el aspecto ni las reglas.      |
| `game-planner`      | Agente         | Propone el próximo juego y recuerda indicaciones entre sesiones.        |
| `game-jam`          | Agente         | A partir de un tema, escribe specs de varias variantes para elegir una. |
| `skin-designer`     | Agente         | Completa las skins clásico, neón y retro de un juego.                   |
| `mobile-porter`     | Agente         | Revisa y corrige la vista móvil sin romper la de escritorio.            |
| `security-auditor`  | Agente         | Audita y corrige la seguridad de la base de datos y de la app.          |

Así, añadir un juego es una cadena repetible:

```mermaid
flowchart LR
    A["game-planner / game-jam<br/>idea"] --> B["/add-game<br/>spec"]
    B --> C["/spec-impl-game<br/>código"]
    C --> D[skin-designer]
    D --> E[mobile-porter]
```

### 3. Contexto para la IA

- [`CLAUDE.md`](CLAUDE.md) y [`AGENTS.md`](AGENTS.md) recogen las reglas del proyecto, el mapa del código y las convenciones.
- Una única fuente de verdad para los juegos: [`references/implemented-games.md`](references/implemented-games.md).
- Memoria persistente del agente que planifica los juegos.
- La interfaz se diseña con la skill `frontend-design`.
- Plugins: `superpowers`, `context7` (documentación actualizada de las librerías) y `security-guidance`.

### 4. Calidad automática

- Un **hook `PostToolUse`** pasa Prettier y ESLint a cada archivo que la IA crea o edita; si quedan errores, tiene que corregirlos.
- Comprobación de tipos con `npx tsc --noEmit`.
- El proyecto todavía no tiene tests automatizados: la verificación se hace contra los criterios de aceptación de cada spec.

### 5. Herramientas conectadas por MCP

- **Supabase MCP:** consultar la base de datos de desarrollo, aplicar migraciones y revisar avisos de seguridad.
- **Playwright MCP:** abrir la app en un navegador real para revisar pantallas, probar la vista móvil y medir el rendimiento.

### 6. Base de datos como código

- **Todo cambio** de esquema, permisos, funciones o catálogo va en una [migración](supabase/migrations); nada se toca a mano en el panel.
- Los tipos de TypeScript se generan a partir del esquema.
- Desarrollo y producción separados, con un rol de solo lectura para consultar producción.

### 7. Git

Una rama por spec o mejora y todo integrado mediante **pull requests** (28 fusionados en el momento de escribir esto).

## Rendimiento medido

NEON CROSSING iba con tirones. En lugar de optimizar a ojo, la [spec 13](specs/13-rendimiento-neon-crossing.md) obligó a medir antes y después, en build de producción y con la CPU sin limitar:

| Skin    | FPS antes → después | Frames de más de 20 ms | Latencia media |
| ------- | ------------------- | ---------------------- | -------------- |
| Clásico | 40,9 → **59,5**     | 89,8 % → **1,4 %**     | 38 → **26 ms** |
| Neón    | 28,7 → **60,0**     | 100 % → **0,7 %**      | 53 → **26 ms** |
| Retro   | 60,0 → 60,0         | 0,6 % → 0,3 %          | 27 → 26 ms     |

La causa principal era aplicar `shadowBlur` en cada frame. Ahora los sprites y las capas estáticas se dibujan una sola vez en canvas ocultos y después se copian con `drawImage`, con el mismo aspecto.

> Uno de los criterios (frames lentos con la CPU limitada a 4×) no se cumplió del todo, y así quedó anotado en la spec.

## Seguridad

- **Row Level Security** en todas las tablas: lectura pública, y cada usuario solo puede insertar puntuaciones a su propio nombre.
- Contraseñas de 8 caracteres como mínimo y **rechazo de contraseñas filtradas** (HaveIBeenPwned, enviando solo un prefijo del hash).
- **Límite de peticiones por IP** en registro e inicio de sesión, reenviando a Supabase la IP real del jugador.
- **Headers de seguridad** en todas las rutas.
- Permisos (`GRANT`) reducidos al mínimo y claves secretas solo en el servidor.

Limitación conocida: las puntuaciones se calculan en el cliente y todavía no hay sistema anti-trampas.

## Ejecutar en local

Necesitas Node.js y un proyecto de [Supabase](https://supabase.com).

```bash
git clone https://github.com/jesuusgallego/claude-arcade-vault.git
cd claude-arcade-vault
npm install
cp .env.template .env.local   # y rellena las variables
npx supabase link             # enlaza tu proyecto
npx supabase db push          # aplica las migraciones
npm run dev                   # http://localhost:3000
```

El formulario de contacto necesita una API key de Resend. El acceso con Google y GitHub requiere configurar las apps OAuth en los paneles correspondientes.

| Script                   | Para qué                               |
| ------------------------ | -------------------------------------- |
| `npm run dev`            | Servidor de desarrollo                 |
| `npm run build`          | Build de producción                    |
| `npm run lint`           | ESLint                                 |
| `npm run format`         | Prettier                               |
| `npm run supabase:check` | Comprueba la conexión con Supabase     |
| `npm run supabase:types` | Regenera los tipos de la base de datos |

## Créditos

- Proyecto desarrollado por [@jesuusgallego](https://github.com/jesuusgallego) durante el curso **Claude Code: Guía Completa** de DevTalles.
- Skills de Spec Driven Design: [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills).
- Los juegos toman mecánicas de géneros clásicos, con nombres e identidad propios del proyecto.
