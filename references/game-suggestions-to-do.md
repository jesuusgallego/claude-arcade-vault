# Propuestas de juegos

Registro de las propuestas del agente `game-planner` (`.claude/agents/game-planner.md`). Estados: `Propuesta` | `Elegida` | `Descartada` | `Implementada`. Los juegos ya implementados están en `references/implemented-games.md`.

## Resumen

| id              | Título        | Categoría | Color   | Estado       |
| --------------- | ------------- | --------- | ------- | ------------ |
| `fusion`        | FUSION        | PUZZLE    | magenta | Propuesta    |
| `neon-swarm`    | NEON SWARM    | SHOOTER   | green   | Propuesta    |
| `chroma-link`   | CHROMA LINK   | PUZZLE    | yellow  | Propuesta    |
| `flux-line`     | FLUX LINE     | PUZZLE    | green   | Propuesta    |
| `orb-cascade`   | ORB CASCADE   | PUZZLE    | magenta | Propuesta    |
| `prism-path`    | PRISM PATH    | PUZZLE    | yellow  | Propuesta    |
| `grid-sweep`    | GRID SWEEP    | PUZZLE    | cyan    | Propuesta    |
| `echo-nodes`    | ECHO NODES    | PUZZLE    | green   | Propuesta    |
| `voltwing`      | VOLTWING      | SHOOTER   | cyan    | Propuesta    |
| `grid-riot`     | GRID RIOT     | SHOOTER   | magenta | Propuesta    |
| `skyguard`      | SKYGUARD      | SHOOTER   | yellow  | Propuesta    |
| `vortex-rim`    | VORTEX RIM    | SHOOTER   | yellow  | Propuesta    |
| `spore-crawl`   | SPORE CRAWL   | SHOOTER   | magenta | Propuesta    |
| `pulse-maze`    | PULSE MAZE    | ARCADE    | yellow  | Propuesta    |
| `neon-crossing` | NEON CROSSING | ARCADE    | cyan    | Implementada |
| `orbit-hop`     | ORBIT HOP     | ARCADE    | magenta | Propuesta    |
| `shard-rain`    | SHARD RAIN    | ARCADE    | cyan    | Propuesta    |
| `hex-collapse`  | HEX COLLAPSE  | ARCADE    | yellow  | Propuesta    |
| `touchdown`     | TOUCHDOWN     | ARCADE    | cyan    | Propuesta    |
| `neon-volley`   | NEON VOLLEY   | ARCADE    | yellow  | Propuesta    |
| `dash-line`     | DASH LINE     | ARCADE    | green   | Propuesta    |
| `orbit-golf`    | ORBIT GOLF    | ARCADE    | cyan    | Propuesta    |
| `tilt-zone`     | TILT ZONE     | ARCADE    | magenta | Propuesta    |

## Fichas

### FUSION (`fusion`)

- **Fecha:** 2026-12-08
- **Categoría / color:** PUZZLE · magenta
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Desliza fichas neón en una rejilla 4×4 y fusiona valores iguales (potencias de 2) hasta bloquear el tablero.
- **Notas:** Recomendada. Cubre el hueco de PUZZLE (solo hay BLOCKFALL).

### NEON SWARM (`neon-swarm`)

- **Fecha:** 2026-12-08
- **Categoría / color:** SHOOTER · green
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Nave fija abajo contra oleadas de enjambres que bajan en formación y disparan; vidas y oleadas crecientes.
- **Notas:** Alternativa. Segundo SHOOTER del catálogo.

### CHROMA LINK (`chroma-link`)

- **Fecha:** 2026-12-08
- **Categoría / color:** PUZZLE · yellow
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Intercambia gemas neón con cursor de teclado para alinear 3+ del mismo color contra reloj.
- **Notas:** Alternativa. Más arte y lógica de cascadas que FUSION.

### FLUX LINE (`flux-line`)

- **Fecha:** 2026-12-08
- **Categoría / color:** PUZZLE · green
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Tiende tuberías neón desde una cola de piezas antes de que el flujo de energía salga del circuito.
- **Notas:** Recomendada (PUZZLE). Complejidad media.

### ORB CASCADE (`orb-cascade`)

- **Fecha:** 2026-12-08
- **Categoría / color:** PUZZLE · magenta
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Dispara orbes a una rejilla hexagonal y revienta racimos de 3+ del mismo color; el techo baja.
- **Notas:** Complejidad media-alta (rejilla hexagonal).

### PRISM PATH (`prism-path`)

- **Fecha:** 2026-12-08
- **Categoría / color:** PUZZLE · yellow
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Gira espejos y prismas para guiar el láser hasta los receptores contrarreloj, por niveles.
- **Notas:** Complejidad media.

### GRID SWEEP (`grid-sweep`)

- **Fecha:** 2026-12-08
- **Categoría / color:** PUZZLE · cyan
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Destapa casillas sin tocar minas; sectores cada vez más grandes. Primera casilla siempre segura.
- **Notas:** Complejidad baja.

### ECHO NODES (`echo-nodes`)

- **Fecha:** 2026-12-08
- **Categoría / color:** PUZZLE · green
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Memoriza y repite secuencias de nodos neón que crecen y aceleran cada ronda.
- **Notas:** Complejidad baja; mejor con pitidos WebAudio.

### VOLTWING (`voltwing`)

- **Fecha:** 2026-12-08
- **Categoría / color:** SHOOTER · cyan
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Shoot 'em up vertical: nave libre, oleadas con trayectorias, mejoras de disparo, bomba y jefe cada 5 oleadas.
- **Notas:** Recomendada (SHOOTER). Complejidad media.

### GRID RIOT (`grid-riot`)

- **Fecha:** 2026-12-08
- **Categoría / color:** SHOOTER · magenta
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Twin-stick en arena cerrada (WASD + flechas) contra enemigos con conductas distintas y multiplicador por fragmentos.
- **Notas:** Complejidad media.

### SKYGUARD (`skyguard`)

- **Fecha:** 2026-12-08
- **Categoría / color:** SHOOTER · yellow
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Defensa antimisiles: mira y tres baterías con explosiones expansivas para proteger 6 ciudades.
- **Notas:** Complejidad baja. Color cambiado a yellow para no coincidir con NEON SWARM.

### VORTEX RIM (`vortex-rim`)

- **Fecha:** 2026-12-08
- **Categoría / color:** SHOOTER · yellow
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Tube shooter en perspectiva: muévete por el borde de una figura con carriles y dispara al fondo.
- **Notas:** Complejidad media-alta (proyección a mano).

### SPORE CRAWL (`spore-crawl`)

- **Fecha:** 2026-12-08
- **Categoría / color:** SHOOTER · magenta
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Trocea un ciempiés segmentado que baja en zigzag entre esporas.
- **Notas:** Complejidad media. Ritmo parecido a NEON SWARM.

### PULSE MAZE (`pulse-maze`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · yellow
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Laberinto en rejilla con nodos y 4 centinelas con IA distinta; los núcleos de pulso invierten la persecución.
- **Notas:** Recomendada (ARCADE reflejos). Complejidad media-alta.

### NEON CROSSING (`neon-crossing`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · cyan
- **Origen:** Diseño propio
- **Estado:** Implementada
- **Resumen:** Cruza carriles de tráfico de luz y un canal de plataformas móviles hasta ocupar 5 metas.
- **Notas:** Complejidad media. Color cambiado a cyan para no coincidir con SNAKE.

### ORBIT HOP (`orbit-hop`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · magenta
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Juego de un botón: salta de anillo en anillo esquivando obstáculos que giran.
- **Notas:** Complejidad baja-media.

### SHARD RAIN (`shard-rain`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · cyan
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Esquiva lluvias de cristales con patrones; bonus por near-miss y multiplicador sin roces.
- **Notas:** Complejidad baja (la más rápida de sacar).

### HEX COLLAPSE (`hex-collapse`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · yellow
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Gira alrededor de un hexágono y alinéate con el hueco de los muros que se cierran.
- **Notas:** Complejidad baja-media. Color cambiado a yellow para no coincidir con SHARD RAIN.

### TOUCHDOWN (`touchdown`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · cyan
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Aterrizaje con gravedad, propulsor y combustible sobre plataformas de un terreno vectorial.
- **Notas:** Recomendada (ARCADE habilidad). Complejidad media.

### NEON VOLLEY (`neon-volley`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · yellow
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Pala contra IA; la bola acelera y la IA sube de nivel en cada set ganado.
- **Notas:** Complejidad baja. Física parecida a BRICKSTORM.

### DASH LINE (`dash-line`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · green
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Corredor infinito lateral con salto variable y deslizamiento entre huecos, pinchos y barreras.
- **Notas:** Complejidad baja. Renombrado (era PULSE RUNNER) para no chocar con PULSE MAZE.

### ORBIT GOLF (`orbit-golf`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · cyan
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Golf espacial de 9 hoyos donde los planetas curvan la trayectoria de la bola.
- **Notas:** Complejidad media. El más original, ritmo pausado.

### TILT ZONE (`tilt-zone`)

- **Fecha:** 2026-12-08
- **Categoría / color:** ARCADE · magenta
- **Origen:** Diseño propio
- **Estado:** Propuesta
- **Resumen:** Pinball vertical con flippers, bumpers, dianas y 3 bolas.
- **Notas:** Complejidad alta (colisiones con flippers). Renombrado (era FLUX BALL) para no chocar con FLUX LINE.
