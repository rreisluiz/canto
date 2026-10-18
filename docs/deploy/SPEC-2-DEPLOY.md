# Deploy guide — Slice 2 ("Planning a celebration")

Everything production needs from Slice 2, in the order to do it. Run it
**once, at the end of the slice**, after every check in `docs/SPEC-2.md`
passes on dev. Claude Code adds a line here whenever a step needs something
in prod (a migration, an env var, a dashboard setting), so nothing is left to
memory.

You (the developer) run it: the prod database password never goes to Claude
Code or into a chat. Rules that apply to every deploy: `docs/PRODUCTION.md`,
Part B. Prod stays **without real data** until the whole roadmap is done:
the smoke test at the end leaves nothing behind.

If anything fails or looks different from what is written here, **stop**
and ask Claude Code before going on. In particular, never push the code
(item 3) if the migrations (item 2) failed.

## 1. Before you start
- [ ] Every "Done when" check of `docs/SPEC-2.md` passes on dev.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- [ ] `node --env-file=.env.local scripts/check-rls.mts` prints only ✓ (dev).
- [ ] You are on the branch `slice-2` and `git status` is clean.
- [ ] `git log --oneline main..slice-2` lists the slice's commits, and
      `main` matches GitHub (`git status` on `main` says "up to date with
      'origin/main'").

## 2. Database migrations (prod)

Apply them in this order. The table grows as steps add migrations.

| Migration | Added in | What it does on prod |
| --- | --- | --- |
| `20261018174708_slice2_planning.sql` | Step 2.0 | Program templates + the "Sábado — Celebração" template (linked to Celebração); `events.organizer_id`, `created_by`, `program_published_at` (existing events stay published); `program_items.needed_position_id`, `needs_song`; `unavailability` + `unavailability_dates`; `unaccent` + `search_songs`; the new RLS helpers and policies |

In PowerShell, in the repo folder:
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the Session pooler string; not saved in history
npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # must list exactly the migrations in the table
npx supabase db push --db-url $env:PROD_DB_URL
```
Never `--include-seed` on prod (the seed has fake people).

- **Check** (SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from public.program_template_items) as template_items,  -- 16
    (select count(*) from public.program_template_items
      where needed_position_id is not null)               as with_position,   -- 7
    (select t.name from public.event_categories c
      join public.program_templates t on t.id = c.default_template_id
      where c.name = 'Celebração')                        as template,        -- Sábado — Celebração
    (select count(*) from public.events
      where program_published_at is null)                 as drafts;          -- 0
  ```
  `with_position` below 7 means a ministry or position name differs from
  `reference_data.sql` in prod: ask Claude Code.

## 3. Code
Only after item 2: the new code reads the new columns, so it must never
reach prod before the migrations.
```powershell
git checkout main
git merge --no-ff slice-2 -m "Merge Slice 2: planning a celebration"
git push
git branch -d slice-2   # the merge commit keeps the slice's history
```
- [ ] Vercel builds `main`; the deployment must turn green (Vercel →
      Deployments).

## 4. Dashboards and environment variables
- Nothing new so far in Slice 2.
- Never add the `RLS_TEST_*` variables to Vercel: they are dev passwords for
  the RLS check script, used only on your computer.

## 5. Smoke test on prod (empty app)
Log in with the email code as yourself (admin).
- [ ] Início opens and shows "Administrador".
- [ ] `/celebracoes` and `/calendario` open (empty states are fine).
- Later steps add their checks here (e.g. `/gestao`, creating and deleting a
  test event).

## 6. After the deploy
- [ ] Tell Claude Code it is done, so `docs/STATUS.md` records the date and
      this guide is marked as run.
