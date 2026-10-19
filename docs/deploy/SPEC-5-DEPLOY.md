# Deploy guide — Slice 5 ("Communication")

Everything production needs from Slice 5, in the order to do it. Run it
**once, at the end of the slice**, after every check in `docs/SPEC-5.md`
passes on dev. Claude Code adds a line here whenever a step needs something
in prod (a migration, an env var, a dashboard setting), so nothing is left to
memory.

You (the developer) run it: the prod database password and the secret key
never go to Claude Code or into a chat. Rules that apply to every deploy:
`docs/PRODUCTION.md`, Part B. Prod stays **without real data** until the
whole roadmap is done: the smoke test at the end leaves nothing behind.

If anything fails or looks different from what is written here, **stop**
and ask Claude Code before going on. In particular, never push the code
(item 3) if the migrations (item 2) failed.

## 1. Before you start
- [ ] Every "Done when" check of `docs/SPEC-5.md` passes on dev.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- [ ] `node --env-file=.env.local scripts/check-rls.mts` prints only ✓ (dev).
- [ ] You are on the branch `slice-5` and `git status` is clean.
- [ ] `git log --oneline main..slice-5` lists the slice's commits, and
      `main` matches GitHub (`git status` on `main` says "up to date with
      'origin/main'").

## 2. Database migrations (prod)

Apply them in this order. The table grows as steps add migrations.

| Migration | Added in | What it does on prod |
| --- | --- | --- |
| `20261019200000_announcements.sql` | Step 5.0 | Enums `audience`, `announcement_source`, `system_kind`; tables `announcements` and `announcement_targets` with RLS (posters: Mídia e Comunicação leaders and admin; readers by audience, anon for Público) and the guard `announcements_guard`; `people.announcements_seen_at`; the helpers `can_post_announcement`, `announcement_targets_me`, `announcement_visible`, `can_view_announcement`; the triggers on `events` that write the automatic avisos; `apply_template_to_untouched` now moves the events before replacing their items; `people_guard` keeps `announcements_seen_at` to its person; the public agenda's functions `public_events`, `public_event`, `public_slots`, `public_program` (anon may call them). Changes no rows |

In PowerShell, in the repo folder:
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the Session pooler string; not saved in history
npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # must list exactly the migrations in the table
npx supabase db push --db-url $env:PROD_DB_URL
```
Never `--include-seed` on prod (the seed has fake people and avisos).

- **Check** (Step 5.0, SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from information_schema.tables
      where table_schema = 'public'
        and table_name in ('announcements', 'announcement_targets'))     as tables,       -- 2
    (select count(*) from pg_trigger
      where tgname in ('events_system_announcements', 'events_deleted_announcement')) as triggers, -- 2
    (select count(*) from public.announcements)                          as avisos,       -- 0
    (select count(*) from public.public_events(now(), now() + interval '56 days')) >= 0 as agenda_ok; -- true
  ```

## 3. Code
Only after item 2: the new code reads the new tables, so it must never
reach prod before the migrations.
```powershell
git checkout main
git merge --no-ff slice-5 -m "Merge Slice 5: communication"
git push
```
Keep the branch `slice-5` until Slices 6 and 7 are merged too: `slice-6`
starts from it (DECISIONS 2026-10-19). Delete it after the last merge
(`git branch -d slice-5`).
- [ ] Vercel builds `main`; the deployment must turn green (Vercel →
      Deployments).

## 4. Dashboards and environment variables
- Nothing new: Slice 5 needs no env var, no dashboard setting and no email
  template.

## 5. Smoke test on prod (empty app)
Log in with the email code as yourself (admin). Everything you create is
named "Teste" and removed in the test itself (prod stays without real
data).
- [ ] The navbar has **Avisos** (empty: "Nenhum aviso por enquanto.") and
      **Áreas › Mídia e Comunicação** opens (Escalas with this month's
      Saturdays; Avisos; Equipe).
- [ ] Mídia › Avisos → **Novo aviso**: title "Teste", text
      "**Olá**", Público → **Publicar** → "Aviso publicado." The card shows
      "Olá" in bold.
- [ ] In a **private window** (no login), open
      `https://canto-epopeia.vercel.app/agenda`: "Agenda", the Saturdays'
      celebrations, and the "Teste" aviso. It can take up to 5 minutes to
      appear (the agenda is cached). The page source has
      `<meta name="robots" content="noindex, nofollow">`.
- [ ] Back in the app: **Excluir** on "Teste" → "Excluir aviso" → "Aviso
      excluído."
- [ ] Clean up check in the SQL editor:
      ```sql
      select count(*) as avisos from public.announcements;  -- 0
      ```

## 6. After the deploy
- [ ] Tell Claude Code it is done, so `docs/STATUS.md` records the date and
      this guide is marked as run.
