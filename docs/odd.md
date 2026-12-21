# Organic Driven Development (ODD) en Interclubes

Metodología adaptada de la que usa Paily (`docs/odd.md` de ese repo), que a su vez parte del ODD de Gentle-AI. Misma idea: el agente trabaja en proporción al riesgo, deja por escrito lo que el usuario pidió con sus palabras, prueba cada regla con un test y cierra con evidencia. Los guardarraíles (hooks y CI) hacen cumplir lo que no puede depender de la memoria del agente.

## 1. Principios

- **Lo que pidió la persona manda.** Las specs son sus palabras textuales, no una reinterpretación.
- **Proporción.** Un cambio chico no necesita documento ni auditoría; uno grande o de alto riesgo sí.
- **Evidencia, no confianza.** Cada regla tiene un test; cada cierre tiene comandos corridos y su resultado.
- **El humano decide y mergea.** El agente propone, implementa y verifica.

## 2. Protocolo de 7 pasos

Está en `CLAUDE.md`: autorizar, explorar en proporción, resolver la incertidumbre, clasificar, registrar el trabajo grande, implementar con tests primero y cerrar con comandos verificados.

## 3. Documento de feature (`odd/tasks/<feature>.md`)

```
# <feature>: <una línea>

Issue #<n> · branch `<tipo>/<n>-<desc>` · base `develop`.

## Specs
- S1: "<palabras del usuario, textuales>"

Acceptance:
- <resultado verificable> (S1)

## Tasks
- [ ] T1 [S1] <tarea> — commit: pending

## Log
- L1 (user, <fecha>, pedido original): S1, textual.
- L2 (decision | evidence | question, ...): ...
```

El log es append-only: decisiones (con quién las tomó y si son reversibles), evidencia (comandos y resultados) y preguntas abiertas.

## 4. Clasificación

- **Chico**: un lugar, sin ítems de alto riesgo. Se hace directo, con su test si cambia una regla.
- **Grande**: varios lugares, una regla nueva o un ítem de alto riesgo. Lleva documento de feature.
- **Alto riesgo**: toca algo de la lista de `CLAUDE.md` (rutas en `.claude/hooks/odd-paths.json`, `highRisk`).

## 5. Niveles de verificación

- **Pasivo**: solo documentación. Sin CI de código.
- **Ordinario**: `npm run verify` (typecheck, lint, tests, build).
- **Alto riesgo**: lo ordinario, más un revisor independiente de solo lectura (`.claude/agents/`), más `/pre-pr-audit` APROBADO sobre el SHA del PR, más una sección "Qué revisar" en el cuerpo del PR. Una tanda de correcciones y una revisión de nuevo; si sigue habiendo dudas, decide el humano.

## 6. PRs y merge

- Rama `<tipo>/<issue>-<desc>` contra `develop`; título `[TIPO] Descripción (#issue)`; commits en español `tipo(alcance): descripción`.
- Un PR que toca rutas `highRisk` lleva en el cuerpo `Pre-PR audit: APPROVED <sha completo>` (lo controla `odd-pr-guards.yml`).
- Un PR que toca rutas `humanOwned` necesita la etiqueta `human-approved`, que solo pone el humano, como último paso.
- Solo el humano mergea.

## 7. Guardarraíles

- `.claude/hooks/odd-hook.mjs` (configurado en `.claude/settings.json`):
  - `session-status`: al arrancar, lista los documentos de feature con tareas abiertas.
  - `protect-paths`: bloquea editar archivos `humanOwned`, migraciones aplicadas y `.env`.
  - `guard-bash`: bloquea `prisma migrate reset`, force push, push directo a `develop`/`main`, merges de PR, leer `.env`, escribir rutas `humanOwned` por shell, y los hosts de producción de `ODD_PROD_HOSTS`.
  - `require-pre-pr-audit`: no deja abrir un PR que toca rutas `highRisk` sin la marca de `/pre-pr-audit` aprobado para el HEAD.
  - `fast-feedback`: después de cada edición en `src/`, `prisma/` o `tests/`, corre ESLint y tsc sobre el archivo y rechaza `any`.
- CI (`.github/workflows/`): `ci.yml` (verify completo), `odd-pr-guards.yml` (etiqueta y auditoría, con `pull_request_target` leyendo las reglas de la rama por defecto), `validate-branch-name.yml`, `validate-pr-title.yml`.
- Son guardarraíles, no un sandbox: un script nuevo, un `cd` a una carpeta protegida o un comando entre comillas pueden esquivar el parseo. Los huecos conocidos están comentados en el hook.

## 8. Agentes y skills

- Agentes revisores (solo lectura): `scoring-reviewer`, `organizer-isolation-auditor`, `security-reviewer`.
- Skills: `pre-pr-audit`, `torneos-conventions`, `prisma-migration-safety`.

## Créditos

Hook, guardas de CI y skill `pre-pr-audit` copiados de Paily y adaptados a un solo paquete en la raíz, sin los chequeos del servidor MCP ni los hosts de producción de Paily.
