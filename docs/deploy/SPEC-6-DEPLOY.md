# Deploy guide — Slice 6 ("Notifications")

Everything production needs from Slice 6, in the order to do it. Run it
**once, at the end of the slice**, after every check in `docs/SPEC-6.md`
passes on dev, and **after `docs/deploy/SPEC-5-DEPLOY.md`** (the branch
`slice-6` starts from `slice-5`: its migrations need Slice 5's tables).
Claude Code adds a line here whenever a step needs something in prod (a
migration, an env var, a dashboard setting), so nothing is left to memory.

You (the developer) run it: the prod database password, the secret key
and the Gmail app password never go to Claude Code or into a chat. Rules
that apply to every deploy: `docs/PRODUCTION.md`, Part B. Prod stays
**without real data** until the whole roadmap is done: the smoke test at
the end leaves nothing behind.

If anything fails or looks different from what is written here, **stop**
and ask Claude Code before going on. In particular, never push the code
(item 3) if the migrations (item 2) failed.

## 1. Before you start
- [ ] Slice 5 is deployed (`docs/deploy/SPEC-5-DEPLOY.md` done).
- [ ] Every "Done when" check of `docs/SPEC-6.md` passes on dev.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- [ ] `node --env-file=.env.local scripts/check-rls.mts` prints only ✓ (dev).
- [ ] You are on the branch `slice-6` and `git status` is clean.

## 2. Database migrations (prod)

Apply them in this order. The table grows as steps add migrations.

| Migration | Added in | What it does on prod |
| --- | --- | --- |
| `20261019210000_notifications.sql` | Step 6.0 | Enums `email_kind`, `email_status`; table `email_outbox` (RLS: the admin reads; no write policies, the secret key writes); `people.email_prefs` (all on by default) and `people.last_digest_at`; `people_guard` keeps `email_prefs` to its person and `last_digest_at` to the daily job; `email_recipients()` (secret key only); `announcements.send_email` and `emailed_at` (+ a check: never on Público) and the guard keeps `emailed_at` out of the API; table `assignment_log` (admin reads) with the triggers `assignments_log` and `events_deleted_log`; `position_label()`. Changes no rows (existing people get the default preferences) |

In PowerShell, in the repo folder:
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the Session pooler string; not saved in history
npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # must list exactly the migrations in the table
npx supabase db push --db-url $env:PROD_DB_URL
```
Never `--include-seed` on prod.

- **Check** (Step 6.0, SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from information_schema.tables
      where table_schema = 'public' and table_name in ('email_outbox', 'assignment_log')) as tables, -- 2
    (select count(*) from public.people where email_prefs ->> 'escalas' = 'true')          as prefs_on, -- = people
    (select count(*) from public.people)                                                   as people;
  ```
