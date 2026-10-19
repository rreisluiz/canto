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

## 3. Environment variables (Vercel), before the code
In Vercel → the project → Settings → Environment Variables, for
**Production** only, each marked **Sensitive** where it says so:
- [ ] `GMAIL_USER` = the community Gmail address (the same as Supabase's
      SMTP username, `docs/PRODUCTION.md` item 4).
- [ ] `GMAIL_APP_PASSWORD` (Sensitive) = an app password of that account:
      the one Supabase uses, or a second one named "Canto app" (Google
      Account → Security → 2-Step Verification → App passwords). 16 letters,
      no spaces. Never in a chat or a file in the repo.
- [ ] `EMAIL_MODE` = `smtp` (without it the app only writes emails to the
      server log).
- [ ] `SUPABASE_SECRET_KEY` is already there since Slice 4 (the outbox
      needs it). If not: Slice 4's guide, item 4.

## 4. Code
Only after items 2 and 3.
```powershell
git checkout main
git merge --no-ff slice-6 -m "Merge Slice 6: notifications"
git push
```
Keep the branch until Slice 7 is merged too (`slice-7` starts from it).
- [ ] Vercel builds `main`; the deployment must turn green.
- [ ] Vercel → Settings → **Cron Jobs**: `/api/health` now says
      `0 11 * * *` (08:00 in São Paulo; it came with `vercel.json`).

## 5. Smoke test on prod (emails only to you)
The app is still empty of real people: only you (admin) and the leaders of
`people.sql` have logins, and nobody has escalas, so the morning job sends
nobody anything yet.
- [ ] Log in as yourself → **Meu perfil**: the section **Notificações**
      with five switches (you lead nothing? then four) and "Os e-mails vão
      para …". Turn **Lembretes** off and on: "Salvo" each time.
- [ ] **Configurações → E-mails**: "Hoje: 0 de 400 enviados", "Os e-mails
      saem pelo Gmail da comunidade." → **Enviar e-mail de teste para mim**
      → within a minute the row says **Enviado**, and the email "Teste de
      e-mail do Canto" arrives in your inbox (check spam; open it on the
      phone in light and dark mode: it must be readable in both).
- [ ] Open the email's "Mudar as notificações" link: Meu perfil opens at
      Notificações.
- [ ] Vercel → Cron Jobs → `/api/health` → **Run**. Its log answers
      `"ok":true` with `"outbox":true` and zero emails (nobody has escalas).
- If the test email says **Falhou** with `535`: the app password is wrong
  (`docs/PRODUCTION.md` item 4); fix `GMAIL_APP_PASSWORD`, redeploy, and
  "Reenviar".

## 6. After the deploy
- [ ] Tell Claude Code it is done, so `docs/STATUS.md` records the date and
      this guide is marked as run.
