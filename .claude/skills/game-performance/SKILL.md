---
name: game-performance
description: Lanza el agente game-performance para medir y mejorar el rendimiento de uno o varios juegos de Arcade Vault.
disable-model-invocation: true
argument-hint: "<juego> [juego…] | todos (p. ej. snake brickstorm)"
allowed-tools: Read, Agent
---

# /game-performance — Mejora el rendimiento de juegos

Argumento recibido: `$ARGUMENTS`

Responde siempre en español, con ortografía correcta.

1. Si no hay argumento, lee `references/implemented-games.md`, muestra los juegos disponibles y pide cuáles optimizar. No lances nada.
2. Llama **una sola vez** a `Agent` con `subagent_type: "game-performance"` y un prompt con los juegos recibidos, tal cual. El agente los trabaja uno por uno; no lances varios en paralelo.
3. Al recibir su informe, resume al usuario las tablas antes/después, los archivos modificados, los objetivos no cumplidos y lo que no se pudo comprobar. Los cambios quedan sin commitear.
