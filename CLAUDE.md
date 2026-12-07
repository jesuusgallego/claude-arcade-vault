# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar juegos online y competir por la mayor cantidad de puntos. El repositorio está todavía en estado de scaffold (plantilla de `create-next-app`); `app/page.tsx` y la `metadata` de `app/layout.tsx` siguen siendo los de la plantilla.

El desarrollo sigue **Spec Driven Design** con las skills `/spec` y `/spec-impl` de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills) (`npx skills@latest add Klerith/fernando-skills`). Las nuevas funcionalidades se especifican primero y después se implementan a partir de la spec.

## Comandos

```bash
npm run dev     # servidor de desarrollo (Turbopack)
npm run build   # build de producción
npm run start   # servir el build
npm run lint    # ESLint (flat config, eslint-config-next core-web-vitals + typescript)
npx tsc --noEmit  # chequeo de tipos
```

No hay framework de tests configurado todavía.

## Stack y configuración relevante

- **Next.js 16.5 (App Router)** con React 19.3. La API difiere de versiones anteriores: consulta `node_modules/next/dist/docs/` antes de escribir código (ver AGENTS.md).
- `next.config.ts` activa `cacheComponents` y `partialPrefetching` (afectan cómo se cachean y prerenderizan los Server Components; revisa la documentación de ambos antes de usar `fetch`, datos dinámicos o `"use cache"`), además de `experimental.agentFeedback`.
- **Tailwind CSS v4** cargado mediante el loader `@tailwindcss/turbopack` declarado en `turbopack.rules` de `next.config.ts` (no hay `postcss.config` ni `tailwind.config`). Los tokens de tema se definen en `app/globals.css` con `@theme inline`.
- Los layouts usan los tipos globales generados por Next (`LayoutProps<"/">`, `PageProps`), no tipos de props escritos a mano.
- Alias de imports: `@/*` apunta a la raíz del repositorio.
- `AGENTS.md` lo regenera `next dev`; no lo edites a mano y haz commit de sus cambios junto con tu trabajo.
