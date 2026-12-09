# Game jam — SHARDFALL

**Fecha:** 2026-12-09
**Estado de todas las specs:** Borrador

## Tema

> SHARD RAIN: Esquiva lluvias de cristales con patrones; bonus por near-miss y multiplicador sin roces.

## Concepto común

SHARDFALL (`shardfall`, ARCADE, cyan) es un juego de esquivar en canvas vectorial neón. Una nave diminuta (hitbox de 7 px) sobrevive a lluvias de cristales en forma de rombo que caen en patrones reconocibles. Los tres elementos del tema son mecánicas:

- **Lluvias con patrones:** cortinas con hueco, tajos diagonales, peines de columnas, abanicos, serpientes onduladas y dispersiones, con números exactos y huecos aleatorios alcanzables.
- **Bonus por near-miss:** pasar a 18 px o menos de un cristal sin tocarlo (una vez por cristal) da puntos extra.
- **Multiplicador sin roces:** el multiplicador (×1–×10) depende de no recibir golpes (variante A) o de encadenar near-miss para sostenerlo (variante B).

Motor sin React en `lib/shardfall/`, canvas 800×600 sin texto, solo teclado, `GameShell` y `saveScoreAction` sin modificar. Portada nueva `.cover-shardfall` con `public/covers/shardfall.svg`.

Nota de id: la propuesta previa `shard-rain` de `references/game-suggestions-to-do.md` es el mismo concepto. Se usa el id `shardfall` (familia de `blockfall`) para no repetir el id de esa ficha; si se aprueba una variante, esa ficha debería pasar a `Elegida`/`Implementada` con el nuevo id.

## Variantes

| Aspecto              | A — Oleadas (`variante-a-oleadas.md`)                                                         | B — Supervivencia (`variante-b-supervivencia.md`)                                         |
| -------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Estructura           | 12 oleadas con final y bonus de victoria                                                      | Partida continua sin final, dificultad por tramos de 20 s                                 |
| Mecánica central     | Movimiento 2D en la mitad inferior, `Shift` de precisión, 3 vidas, 1,5 s de invulnerabilidad  | Carril horizontal, dash con recarga, salvas telegrafiadas 0,7 s, una sola vida            |
| Multiplicador        | +1 cada 5 s sin golpes (premia la seguridad), reinicia al recibir un golpe                    | Racha de near-miss (+1 por cada 2 roces), decae si pasan 5 s sin rozar (premia el riesgo) |
| Near-miss            | 25 × mult, extra puntual                                                                      | 50 × mult y recarga 0,25 s el dash, motor del multiplicador                               |
| Dificultad           | Media; curva suave y fija, con vidas que perdonan                                             | Alta; un golpe mata, escala hasta el tope a los 180 s                                     |
| Complejidad de impl. | Media: 6 patrones con huecos y ondas (`sway`), subpasos, vidas, bonus de oleada               | Media-baja: 4 patrones verticales, director, dash y telegrafiado                          |
| Rejugabilidad        | Media: 12 oleadas conocidas, se rejuega para mejorar el multiplicador y las oleadas perfectas | Alta: partida infinita sin techo, mejora el dominio del dash y del riesgo                 |
| HUD                  | Puntuación, Vidas, Oleada, Multiplicador                                                      | Puntuación, Multiplicador, Rozes, Tiempo                                                  |
| Controles            | `← ↑ → ↓` / `WASD` + `Shift`                                                                  | `← →` / `AD` + `Espacio`                                                                  |

## Recomendación

**Variante B (Supervivencia).** Aprovecha mejor el tema: el near-miss deja de ser un extra y se convierte en el centro del juego (alimenta el multiplicador y recarga el dash), el telegrafiado hace que los «patrones» se lean y se anticipen, y el ranking no tiene techo, que es lo ideal para un leaderboard. Es además la de menor volumen de patrones y la más rápida de implementar. La A es la opción más amable y con final, si se prefiere una partida completable.

## Cómo se elige

1. El usuario revisa las dos specs y elige una.
2. La variante aprobada se copia a `specs/NN-juego-shardfall.md` (siguiente número libre: `10`), pasando su estado de `Borrador` a `Aprobado` y ajustando el título a `# SPEC NN — Juego SHARDFALL jugable con leaderboard`.
3. Se implementa con `/spec-impl`. La otra variante se descarta (queda en `specs/game-jam/shardfall/` como referencia).
