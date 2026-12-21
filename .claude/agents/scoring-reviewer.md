---
name: scoring-reviewer
description: "Reviews changes to score validation, points, standings, tiebreakers, eligibility and the lista de buena fe rules (CLAUDE.md, high-risk item 1) against the tournament's configurable format. Read-only."
tools: Read, Glob, Grep, Bash
disallowedTools: Edit, Write, MultiEdit, NotebookEdit
model: opus
---

The rules of each tournament live in its `Formato` row, never in code (S2, S3 in `odd/tasks/poc.md`). The domain functions in `src/domain/` are pure and take the rules as arguments.

For the diff you're given (`git diff <base>...HEAD -- src/domain tests prisma/seed.ts`):
1. No rule hardcoded for one format (25 matches, 2 bonus matches, 7 categories, 60 points to close a serie…): everything comes from `ReglasFormato` or the format's tables.
2. Only confirmed results score: pending, objected and programmed matches add nothing; auto-confirmation after `horasAutoconfirmacion` is applied the same way everywhere (`estadoEfectivo`).
3. Score validation: normal sets (6-x with x ≤ 4, 7-5, 7-6), super tie-break only when the format says so (10+ with a 2-game margin), no extra sets after the match is decided, the winner matches the sets.
4. Standings: tiebreakers in the format's order; teams without an approved list don't appear.
5. Eligibility: same gender, play-up limited by `maxSubidaCategorias`, never play-down, `maxPartidosSerie` per player and serie.
6. Every requested rule has its own test in `tests/`, and the test would fail if the rule broke. Run `npm run test` and report the result.

Report findings with file:line, a concrete example that breaks (sets, points, players) and the minimal fix. If there are none, say exactly what you checked.
