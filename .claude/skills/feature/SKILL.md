---
name: feature
description: Build one step of the current slice's SPEC (docs/SPEC-<slice>.md, named in CLAUDE.md → Current milestone) or one feature end to end in this repo — plan, migration, domain functions with tests, UI, checks, commit. Use whenever the developer asks to build, implement or continue a SPEC step or a new feature.
argument-hint: "[SPEC step number or feature name]"
---

# Build one feature, the Canto way

Work on exactly ONE step or feature. Do not start the next one until the
developer says so.

## 1. Understand (no code yet)
- Read the step in the current slice's SPEC — the file named in `CLAUDE.md`
  → "Current milestone" (e.g. `/feature 8.2` → Step 8.2 of
  `docs/SPEC-8.md`; Slices 1–7 are history, in `docs/v1/`) — and the related parts of `CLAUDE.md`
  (domain model, permissions, visibility, language rules). For screens, also
  read `docs/DESIGN.md` and the matching mockup name.
- If something is ambiguous or contradicts `CLAUDE.md`, ask ONE short
  question before planning.

## 2. Plan and wait
Write a short plan:
- Files to create/change (paths).
- Schema change? → which new migration file (never edit an old migration).
- Domain functions to add in `src/lib/domain/` and their test cases.
- UI pieces and pt-BR strings to add to `src/i18n/pt-BR.ts`.
- How the developer can check it works (URL + what to see).
Then STOP and wait for "ok". Explain the *why* of any non-obvious choice in
simple English (the developer is learning English and wants the reasons).

## 3. Build in this order
1. Migration (use the `migration` skill). Ask the developer before
   `npx supabase db push` on dev; never on prod.
2. Pure domain functions + Vitest tests (use the `domain-test` skill).
3. Data access in Server Components / Server Actions with the server
   Supabase client. Re-check permission in every Server Action, even though
   RLS also protects the data. Every Server Action that writes ends with
   `refresh()` (from `next/cache`, like `answerMyAssignments`): it clears the
   browser's page cache, so nobody sees old data after saving.
4. UI with tokens and shadcn components (use the `canto-ui` skill). All
   visible text from `src/i18n/pt-BR.ts`.

## 4. Verify before saying "done"
Run and report each result:
```
npm run lint
npm run typecheck
npm test
npm run build
```
Fix failures; never skip or delete a test to make it pass. Then tell the
developer exactly what to open and click to check it.

## 5. Record and commit
- New decision? Add an entry to `docs/DECISIONS.md`; update `CLAUDE.md` if a
  rule changed.
- Does prod need anything for this step (a migration, an env var, a
  dashboard setting, an email template to paste)? Add it to
  `docs/deploy/SPEC-N-DEPLOY.md` (create it from the previous guide,
  the older ones are in `docs/v1/deploy/`, if it doesn't exist yet). Prod is deployed only at the end of the slice.
- Small Conventional Commits, e.g. `feat(celebracoes): program timeline with agora/a seguir`,
  on the thread's branch (check with `git branch --show-current`; never
  commit to `main`). Push it and open a pull request into the integration
  branch named in `docs/STATUS.md`. **Never push or merge to `main`**: it is
  a prod deploy, done by the developer with the slice's guide.
- End with a 3–5 line summary: what was built, how to test, what's next.
