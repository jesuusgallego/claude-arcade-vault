# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar juegos online y competir por la mayor cantidad de puntos.

El desarrollo sigue **Spec Driven Design** con las skills `/spec` y `/spec-impl` de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills) (`npx skills@latest add Klerith/fernando-skills`). Las nuevas funcionalidades se especifican primero y después se implementan a partir de la spec.

## Skills

Usa siempre /frontend-design para hacer la interfaz de usuario

## Comandos

```bash
npx tsc --noEmit  # chequeo de tipos
```

No hay framework de tests configurado todavía.

## Stack y configuración relevante

- `next.config.ts` activa `cacheComponents` y `partialPrefetching` (afectan cómo se cachean y prerenderizan los Server Components; revisa la documentación de ambos antes de usar `fetch`, datos dinámicos o `"use cache"`), además de `experimental.agentFeedback`.
- **Tailwind CSS v4** cargado mediante el loader `@tailwindcss/turbopack` declarado en `turbopack.rules` de `next.config.ts` (no hay `postcss.config` ni `tailwind.config`). Los tokens de tema se definen en `app/globals.css` con `@theme inline`.
- Los layouts usan los tipos globales generados por Next (`LayoutProps<"/">`, `PageProps`), no tipos de props escritos a mano.