---
name: pre-pr-audit
description: "Use before opening or updating a PR, or when asked to review a branch's diff: simulates the merge and audits every changed line, blocking unless each change is necessary, logical and efficient."
---

# Pre-PR audit

Goal: before a pull request is opened or updated, prove with evidence that every changed line is NECESSARY, LOGICAL and EFFICIENT. The default verdict for any hunk is "not proven". A hunk passes only with evidence. Any unresolved doubt blocks the PR.

In this repo, also apply the "Repo specifics for `/pre-pr-audit`" section of the root `CLAUDE.md` (intent from the feature document, verification commands, high-risk items).

## Hard rules

- Never open, update or mark ready a PR while the decision is not APPROVED.
- Never accept a hunk because it "looks fine". Every verdict cites evidence: a test, a requirement or outcome, a call site, a command output, a measurement, or a concrete reasoning step someone else can check.
- Never fix silently. List the fixes; apply them only after the user agrees (or if the user explicitly asked for auto-fix); commit; then run the whole audit again. A new commit is a new audit.
- Never skip hunks, files or tests because the diff is large. Batch instead (step 6).
- Write the report in the language the user writes in.

## Step 0. Scope and intent

1. `git fetch origin --prune`.
2. Base branch = the argument if given, otherwise the base named in the root `CLAUDE.md`, otherwise the default branch: `git symbolic-ref --short refs/remotes/origin/HEAD | sed 's#^origin/##'` (fallback: `gh repo view --json defaultBranchRef -q .defaultBranchRef.name`).
3. `git status --porcelain`. If the working tree is dirty, stop and ask the user to commit or stash: the audit covers the commits that will be in the PR.
4. Read the project rules and treat them as hard constraints: `CLAUDE.md` at the root and in every directory with changes, lint and type-check config, contribution guides. If the repo has outcome/spec files (for example `odd/tasks/*.md`) referenced by the branch name or the commits, read them.
5. Build the INTENT LIST: 1 to 5 bullets with what this PR is supposed to achieve, taken from outcome/spec files, the issue or PR text, and `git log --format='%h %s%n%b' <merge-base>..HEAD`. If the intent can't be stated, stop and ask the user. Without intent, "necessary" can't be judged.

## Step 1. Simulate the merge (what git will do at merge time)

1. `MB=$(git merge-base origin/<base> HEAD)`.
2. How far behind: `git rev-list --count HEAD..origin/<base>`.
3. Textual conflicts without touching the working tree: `git merge-tree --write-tree --name-only origin/<base> HEAD` (git 2.38 or newer; exit code 1 means conflicts and lists the files). With older git: a temporary worktree, `git merge --no-commit --no-ff origin/<base>`, read the result, then `git merge --abort` and remove the worktree.
4. Logical conflicts: intersect `git diff --name-only $MB origin/<base>` with the PR's files. For every file in both, read what changed on the base and check that the PR still makes sense with it (renamed functions, changed signatures, new invariants, migrations that ran on the base).
5. Any textual or logical conflict means CHANGES REQUIRED: update the branch from the base and audit again.

## Step 2. Inventory

1. `git diff --find-renames --numstat $MB HEAD` and `git diff --stat $MB HEAD`.
2. Classify every file: source, test, migration, config, dependency manifest, lockfile, generated, docs, binary.
3. Automatic findings:
   - a file that doesn't map to any intent bullet: suspected unnecessary
   - a lockfile that changed without a matching manifest change, or the other way around
   - generated files, build output, `.env` files, secrets, credentials or large binaries committed
   - formatting-only churn: compare `git diff -w --numstat $MB HEAD` with the normal numstat; files whose changes disappear with `-w` are pure whitespace or format changes
   - mode changes or renames that the intent doesn't need
4. If there are more than about 600 changed lines that are neither tests nor generated, recommend splitting the PR. Continue anyway, in batches (step 6).

## Step 3. Hunk-by-hunk audit

For each file, read the diff with context (`git diff -U8 $MB HEAD -- <file>`). When the hunk alone isn't enough, read the whole new file, its callers and its tests. Give every hunk an ID (`F3-H2`: file 3, hunk 2) and a verdict on each of the three axes.

### NECESSARY: does the intent need this exact change?

It passes only if it traces to an intent bullet or a success criterion AND removing it would break that intent. Prefer proof: a test that fails without it (ablation, step 4). Flag:

- refactors, renames, reordering or reformatting unrelated to the intent
- dead code, commented-out code, unused imports, variables, parameters or exports (prove it with grep or the compiler)
- debug leftovers: `console.log`, `debugger`, `print`, temporary flags, TODOs without a ticket
- speculative generality: options, parameters, abstractions or config that nothing uses yet
- re-implementations of helpers that already exist in the repo (search before accepting a new utility)
- new dependencies when the standard library or an existing dependency already does it
- tests that assert nothing related to the intent; snapshot churn

### LOGICAL: is it correct and consistent?

Check against the real code, not the diff alone:

- it does what the intent says and nothing more; names, messages and descriptions match the behavior
- edge cases: null or undefined, empty collections, zero, negatives, boundaries, duplicates, accents and unicode, money (decimal types and rounding, never float), dates and time zones
- errors: surfaced with actionable messages, never swallowed, no generic "Internal Server Error"
- async: missing `await`, unhandled promises, races, missing transactions or locks when two writers can collide, idempotency under retries
- security and data: authorization present; tenant or owner scope taken from trusted context, never from input; input validation; no secrets or personal data in logs; no injection
- consistency with existing patterns and with the project rules from step 0 (for example strict types, no `any`)
- migrations: reversible, no data loss, backfills separated, applied migrations never edited
- tests: they would fail if the code were wrong; no tautologies; mocks don't hide the behavior under test
- no inverted conditions, off-by-one errors, wrong defaults or missing branches for enum or union values

### EFFICIENT: is this the cheapest correct way?

- queries: database calls inside loops (N+1), missing pagination or limits, over-fetching columns, a new filter or sort without a supporting index (check the schema), transactions held open across network calls
- loops: repeated work, quadratic algorithms where a map or set works, independent awaits run one after another (parallelize when safe)
- payloads: responses bigger than the consumer needs
- caching: stable values recomputed on hot paths
- diff economy: could the same result be reached with fewer changed lines or by reusing existing code? A minimal diff is a goal.

Don't flag micro-optimizations that hurt readability without a measurable gain.

Verdict per axis: ✅ proven, ⚠️ needs a fix, ❌ remove. Each one with evidence (`file:line`, the command or test that was run, or the reasoning). "Probably fine" counts as ⚠️.

## Step 4. Prove it, don't guess

1. Run the project's verification: type check, lint, tests, and any project scripts that exist for this (in this repo `npm run verify`: typecheck, lint, tests and build; a check that didn't run is reported as pending, never as passed). Any failure means CHANGES REQUIRED.
2. Prove every "unused" or "duplicated" claim with grep or the compiler.
3. Ablation, for every doubtful NECESSARY verdict (and for every non-test hunk when the diff is small):
   1. create a scratch worktree at HEAD with `git worktree add` in a temporary directory
   2. revert only that hunk there (edit those lines back to the base version, or `git apply -R` a patch containing just that hunk)
   3. run the tests related to that file (link or install dependencies in the scratch worktree first)
   4. if the tests still pass and no requirement covers the hunk, it's either unnecessary (❌) or a test is missing (⚠️ add the test). Decide which using the intent list
   5. remove the scratch worktree with `git worktree remove --force`
4. Back efficiency claims with numbers when that's cheap (`EXPLAIN` on a new query, a quick benchmark); otherwise state the reasoning.

## Step 5. Independent second review

Launch one fresh, read-only subagent with only the intent list, the base and head SHAs, the merge-base and the three-axis rubric from step 3. Don't give it your verdicts. Compare both results hunk by hunk. Every disagreement is resolved with evidence. If it can't be resolved, it stays ⚠️ and blocks the PR.

## Step 6. Large diffs

Group the files by area and launch read-only subagents in parallel, one per group. Each returns hunk verdicts with evidence. Then run steps 4 and 5 over the merged result yourself. Never sample: every hunk gets a verdict.

## Step 7. Decision and report

APPROVED only if all of these hold:

- no textual or logical merge conflicts
- the project's verification is green
- every hunk is ✅ on all three axes
- the second review is reconciled

Otherwise the decision is CHANGES REQUIRED, with a numbered fix list: the smallest change that resolves each finding.

Write the report to `$(git rev-parse --git-common-dir)/pre-pr-audit/<HEAD-sha>.md` (inside `.git`, so it's never committed) with:

- base, head and merge-base SHAs; how far behind; the merge simulation result
- the intent list
- a table: hunk ID | file:lines | necessary | logical | efficient | evidence | action
- the verification commands that were run and their results
- the second-review disagreements and how each was resolved
- the final decision

If APPROVED, also create the empty marker `$(git rev-parse --git-common-dir)/pre-pr-audit/<HEAD-sha>.ok`. A new commit changes the SHA, so the marker stops applying and the audit has to run again.

Show the user a summary: the decision, hunks reviewed, hunks to remove, hunks to fix, and the top findings.

## Step 8. After the decision

- CHANGES REQUIRED: show the fix list. Apply fixes only with the user's OK, commit, and run the whole audit again from step 0.
- APPROVED: if the user asked to open the PR, open it and add a short section at the end of the body:

  ```
  Pre-PR audit: APPROVED <HEAD-sha>
  Hunks reviewed: N · removed: N · fixed: N
  Verification: <commands run>
  ```

  Use the full 40-character SHA. Don't paste the whole report. In this repo, when the diff touches a `highRisk` path (`.claude/hooks/odd-paths.json`), a hook blocks `gh pr create` without the `.ok` marker and CI checks the SHA in the PR body against the PR head.
