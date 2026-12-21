---
name: torneos-conventions
description: "Code conventions for Interclubes (Next.js App Router, server actions, Prisma, MUI, domain in src/domain). Use when writing or reviewing code in src/ or tests/."
paths:
  - "src/**"
  - "tests/**"
---

# Interclubes conventions

## Layers
- `src/domain/`: pure functions and types, no Prisma, no Next. Rules arrive as arguments (`ReglasFormato`, categories, places). This is where scoring, standings, score validation, eligibility and the lista de buena fe live, and where the tests point.
- `src/server/`: `server-only`. `db.ts` (Prisma client), `sesion.ts` (session and roles), `consultas.ts` (public reads, always by tournament), `panel.ts` (private reads, always by the session's organizer or team), `acciones/` (server actions).
- `src/app/`: server components by default. Client components only for interaction (`FormAccion`, `BotonEnviar`, `Filtros`, `SelectorJugadores`, `TabsTorneo`). A server component never passes a function or a component (`component={Link}`) to a client component: links use `href` (the theme sets `LinkComponent`), and selects with grouped options go in a client component that receives plain data.

## Server actions
- Signature `(prev: EstadoAccion, form: FormData) => Promise<EstadoAccion>`, used through `FormAccion`.
- First line: `exigirRol(...)`. Scope from the session, never from the form.
- Validate with zod; return `{ ok: false, mensaje, errores }` for the user, in Spanish, actionable.
- Out of scope or nonexistent: `"No encontrado."`, the same message for both.
- State transitions with `updateMany` guarded on the current `estado`, then `revalidatePath`.

## Types and style
- TypeScript strict, no `any` (a hook rejects it). Text columns hold unions from `src/domain/tipos.ts`; cast only at the boundary.
- Code, names and UI in Spanish (rioplatense: "cargá", "elegí"). Comments say why, not what.
- Dates: store UTC, show in America/Argentina/Buenos_Aires.

## Tests
- Vitest in `tests/`. One test per requested rule (protocol step 6), named after the rule.
- `npm run verify` before closing: typecheck, lint, tests and build.
