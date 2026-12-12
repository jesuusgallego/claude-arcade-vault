---
name: spec-impl-game
description: Implementa una spec de juego aprobada de Arcade Vault siguiendo el proceso de /spec-impl y, al terminar, lanza en secuencia los agentes skin-designer y mobile-porter sobre el juego implementado.
disable-model-invocation: true
argument-hint: "<NN-juego-id> (p. ej. 12-juego-pong)"
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*), Bash(test:*), Bash(npx tsc:*), Bash(npm run lint:*)
---

# /spec-impl-game — Implementa una spec de juego y la remata con skins y móvil

## Contexto de la sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin archivo de config: AutoCreateBranch: true, AutoCommitSteps: false"`

Skill `/spec-impl` (proceso base que sigue este skill):
!`ls ~/.claude/skills/spec-impl/ 2>/dev/null && echo "→ ~/.claude/skills/spec-impl/" || (ls .claude/skills/spec-impl/ 2>/dev/null && echo "→ .claude/skills/spec-impl/") || echo "NO ENCONTRADO"`

Agentes necesarios:
!`test -f .claude/agents/skin-designer.md && echo "skin-designer: SÍ" || echo "skin-designer: NO"; test -f .claude/agents/mobile-porter.md && echo "mobile-porter: SÍ" || echo "mobile-porter: NO"`

Juegos ya integrados:
!`ls app/games/ components/games/ 2>/dev/null`

---

Argumento recibido: `$ARGUMENTS`

Responde siempre en español, con ortografía correcta.

## Cómo se reparte el trabajo

- **La implementación la marca `/spec-impl`.** Antes de nada, lee con `Read` el `SKILL.md` de `/spec-impl` (ruta en el contexto de la sesión; normalmente `~/.claude/skills/spec-impl/SKILL.md`). Sus Fases 1–4 (identificar la spec, validar que está «Aprobada», crear la rama `spec-NN-slug`, implementar paso a paso con pausas), sus mensajes, la lectura de `AutoCreateBranch` / `AutoCommitSteps` y la regla de «implementa lo que dice la spec» **se aplican tal cual**, salvo los ajustes de abajo.
- Si no encuentras el skill `/spec-impl`, díselo al usuario y para: no improvises el proceso.
- **Este skill añade** un ajuste a la Fase 1 y una **Fase 5** de post-proceso con dos agentes.

## Ajuste a la Fase 1 — la spec debe ser de un juego

Una vez localizada la spec, comprueba que es de un juego: nombre `specs/NN-juego-<id>.md` y plan con `lib/<id>/`, `components/games/<Nombre>Game.tsx` y `app/games/<id>/play/page.tsx`.

- Si **no** lo es, para y dile al usuario que use `/spec-impl` para specs que no son de juegos. No crees rama.
- Si lo es, extrae el `<id>` del slug (`NN-juego-<id>` → `<id>`) y recuérdalo para la Fase 5.
- Si falta `.claude/agents/skin-designer.md` o `.claude/agents/mobile-porter.md`, avísalo al empezar (la Fase 5 no podrá ejecutarse completa) y pregunta si continuar.

## Fases 2–4

Exactamente las de `/spec-impl`. Los pasos se implementan con pausa de revisión tras cada uno. **No lances ningún agente antes de terminar el último paso del plan.** Si el usuario detiene o cancela la implementación, no hay Fase 5.

Al terminar el último paso, muestra el mensaje de cierre de `/spec-impl` y continúa directamente con la Fase 5 (avisando de que empieza el post-proceso); no esperes a la verificación de criterios.

## Fase 5 — Post-proceso secuencial (nueva)

Los dos agentes se lanzan **uno detrás de otro, nunca en paralelo**: cada llamada a `Agent` va en su propio mensaje, en primer plano (sin `run_in_background`), y no se lanza la siguiente hasta tener el informe de la anterior.

1. **Comprobación previa.** Ejecuta `npx tsc --noEmit` y `npm run lint`. Si fallan, para, muestra los errores y pide al usuario que decida (corregir o continuar). No lances agentes sobre código roto sin su visto bueno.
2. **Primer agente: `skin-designer`.** Llama a `Agent` con `subagent_type: "skin-designer"` y un prompt autocontenido: el `<id>` del juego, la ruta de la spec, que el juego se acaba de implementar en la rama activa y que debe auditar y completar las tres skins (`classic`, `neon`, `retro`) según sus instrucciones. Espera su informe final.
3. **Resumen 1.** Cuéntale al usuario, en pocas líneas: tabla de auditoría, archivos tocados y resultado de `tsc` / `lint` del agente.
4. **Segundo agente: `mobile-porter`.** Solo cuando hayas recibido el informe anterior, llama a `Agent` con `subagent_type: "mobile-porter"` con alcance `/games/<id>/play` y `/games/<id>`, indicando que las skins ya están añadidas y que no debe cambiar el escritorio. Espera su informe final.
5. **Resumen 2.** Tabla ruta × viewport, archivos modificados, pendientes y lo que no se pudo comprobar (por ejemplo, si el servidor o Playwright no estaban disponibles).
6. **Fallos.** Si un agente falla, dilo con el motivo. Si falla `skin-designer`, lanza igualmente `mobile-porter` avisándole de que las skins pueden estar incompletas. Si falla `mobile-porter`, informa y termina.

## Cierre

Termina con:

```
✅ Implementación + skins + revisión móvil terminadas.

Siguiente paso: verifica los criterios de aceptación de la spec uno a uno.
Si todos pasan, pon su estado en «Implementada» y haz tú el commit antes de fusionar la rama.
```

Los cambios de los agentes quedan **sin commitear**: respeta `AutoCommitSteps` y no hagas commits salvo que el usuario lo pida. Todo lo que quede fuera del alcance de la spec o de los agentes se anota como sugerencia para una spec futura.
