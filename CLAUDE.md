# Interclubes

Platform for interclub tennis tournaments: tournament organizers set up each tournament's format, captains load their lista de buena fe and results, and the public follows standings and results. This repo is a proof of concept (POC). Product: `docs/producto/propuesta.md`. Methodology: `docs/odd.md` (Organic Driven Development, adapted from Paily).

@AGENTS.md

## Stack and commands

Next.js 16 (App Router, server actions) · React 19 · TypeScript strict · Prisma 7 on SQLite (`prisma/dev.db`, local only) · MUI 9 · zod · Vitest.

- `npm install && npm run setup` — creates `.env` from `.env.example`, applies migrations, loads the demo data.
- `npm run dev` — http://localhost:3000; `/demo` picks the user (organizer or captain).
- `npm run verify` — typecheck, lint, tests and build. A task is not done until it passes.
- `npm run db:seed` — reloads the demo data (empties the local database first).

Base branch: `develop`. Branches `<tipo>/<issue>-<desc>` (`feature/12-fixture-por-categoria`). PR titles `[TIPO] Descripción (#issue)`. Commits in Spanish, `tipo(alcance): descripción`. Only the human merges.

## Protocol (every request)

1. **Authorize.** Read the request. If it changes the product's goal or a rule a person decided, ask first.
2. **Explore in proportion.** Read what the change touches and its callers; nothing more for a small change.
3. **Resolve uncertainty.** Ask the user when two readings lead to different code; otherwise pick the likely one and write it down.
4. **Classify.** Small (one place, no high-risk item) or large (several places, a new rule, or a high-risk item).
5. **Track large work.** Before the first write, create `odd/tasks/<feature>.md` (format in `docs/odd.md` §3): the user's words verbatim as specs, acceptance, tasks with their spec ids, and an append-only log.
6. **Implement test-first.** One test per requested rule, named after the rule, that fails without the change. Domain rules live in `src/domain/` as pure functions.
7. **Close with evidence.** Run `npm run verify` and paste the result in the feature document's log. Check off each task with its commit.

## High-risk items

A change that touches any of these needs an independent read-only reviewer and `/pre-pr-audit` APPROVED before the PR, and a "Qué revisar" section in the PR body. Paths in `.claude/hooks/odd-paths.json` (`highRisk`).

1. **Scoring and rules**: score validation, points, series closing, standings and tiebreakers, eligibility, lista de buena fe (`src/domain/`). Reviewer: `scoring-reviewer`.
2. **Session, roles and server actions** (`src/server/sesion.ts`, `src/server/acciones/`). Reviewer: `security-reviewer`.
3. **Organizer and team isolation**: an organizer never sees or changes another organizer's data, a player's data in other organizers' tournaments is never shown, a captain only changes their own team (`src/server/panel.ts`, `src/server/consultas.ts`, private pages). Reviewer: `organizer-isolation-auditor`.
4. **Schema, migrations and seed** (`prisma/`). Skill: `prisma-migration-safety`. Reviewer: `security-reviewer`.
5. **Dependencies, build and environment** (`package.json`, lockfile, `next.config.ts`, `.env.example`).
6. **Harness and CI** (`.claude/`, `.github/`).

## Hard rules

- Tournament rules are data in `Formato` and its tables, never constants in code.
- Scope (organizer, team, user) comes from the session, never from the form, params or search params. Out of scope = "No encontrado.", the same as nonexistent.
- No `any`. No secrets or personal data (DNI, emails) in logs, commits or public pages.
- Never read or edit `.env*` (`.env.example` is fine). Never `prisma migrate reset` or edit an applied migration.
- Human-owned files (`humanOwned` in `.claude/hooks/odd-paths.json`) are changed only by the human.
- No streaming, live results or payments in this product (payments go through Paily).

## Repo specifics for `/pre-pr-audit`

- Intent: the feature document in `odd/tasks/` named by the branch's issue.
- Verification: `npm run verify`.
- High-risk items: the list above.
