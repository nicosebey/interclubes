---
name: prisma-migration-safety
description: "Rules for changing the Prisma schema, migrations and seed safely in Interclubes (new migrations only, reversible, backfills separate, no destructive commands). Use when touching prisma/."
paths:
  - "prisma/**"
---

# Prisma migration safety

1. **Never edit an applied migration** (`prisma/migrations/*/migration.sql` that already exists in git). Create a new one: `npx prisma migrate dev --name <snake_case_description>`.
2. **Never** `prisma migrate reset`, `prisma db push --force-reset` or `--accept-data-loss`. Hooks block them. To reload the demo data, `npm run db:seed` (the seed empties and refills the local SQLite file).
3. Additive first: new columns nullable or with a default. Dropping or renaming columns needs a two-step migration and a human decision (write a question).
4. Data backfills go in a separate, idempotent script (`prisma/scripts/<date>-<name>.ts`; create the folder the first time), not inside schema migrations.
5. Every migration must be reversible: write the down steps in the PR description.
6. Tournament rules are data: a new rule is a column in `Formato` (or a related table) with a default that keeps the current behavior, plus its preset value in the seed.
7. The POC runs on SQLite. Keep the schema portable to PostgreSQL (planned for stage 1): no SQLite-only SQL in migrations.
8. After changing `schema.prisma`: `npx prisma validate`, `npx prisma generate`, then `npm run typecheck` and `npm run db:seed`.
