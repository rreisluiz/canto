# Production — setup checklist and everyday rules

Production is the community's real app: `https://canto-epopeia.vercel.app`,
the Supabase project `canto-prod`, and login emails from the community Gmail.
Dev (`canto-dev`, `localhost:3000`) stays as it is.

- **Part A** is done once (Step 1.5.4 of `docs/v1/SPEC-1.5.md`), in this order.
- **Part B** applies to every change after that.
- **Part C** is for when real people use the app (after `docs/LAUNCH.md`):
  backups, a login with the wrong email, the Gmail app password.

Never write passwords, keys, the `CRON_SECRET` or the database connection
string in this file, in git or in a chat. Project refs are fine: they are part
of the public URL.

Dashboards change names from time to time. If a screen looks different from
what is written here, ask Claude Code before guessing.

---

## Part A — One-time setup

### 1. GitHub repository
- [x] Install the GitHub CLI: `winget install --id GitHub.cli -e`, then open
      a **new** terminal.
- [x] `gh auth login` → GitHub.com → HTTPS → "Login with a web browser".
- [x] Rename the branch: `git branch -m master main`.
- [x] `gh repo create canto --private --source . --remote origin --push`.
      Private, under your **personal** account: Vercel Hobby cannot import a
      private repo owned by an organization.
- **Check:** `git status` says "Your branch is up to date with 'origin/main'".

### 2. Supabase project `canto-prod`
- [x] supabase.com → New project → name `canto-prod`, region **South America
      (São Paulo)**.
- [x] Database password: use **letters and digits only** (no `@`, `#`, `/`…),
      so it never needs URL-encoding. Save it in your password manager.
- [x] Security options: **keep the defaults** (Data API on, public schema,
      new tables exposed automatically). Our migrations rely on Supabase's
      default grants, like dev. Without them every query fails with
      "permission denied".
- Free plan: 2 active projects. Dev + prod uses both.
- [x] Copy the connection string: **Connect** (top of the project) →
      Connection string → **Session pooler** (works on IPv4). Replace
      `[YOUR-PASSWORD]` with the password.
- [x] Apply the migrations, in PowerShell, in the repo folder:
      ```powershell
      $env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the string; it is not saved in history
      npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # lists the 3 migrations, changes nothing
      npx supabase db push --db-url $env:PROD_DB_URL
      ```
      **Never** add `--include-seed` here: the seed has fake people. The CLI
      stays linked to dev, so `npx supabase db push` without `--db-url`,
      `--include-seed` and `npm run db:types` always go to dev.
- **Check** (SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from public.ministries)         as ministries,  -- 9
    (select count(*) from public.positions)          as positions,   -- 18
    (select count(*) from public.event_categories)   as categories,  -- 5
    (select count(*) from public.program_item_types) as item_types,  -- 10
    (select count(*) from public.locations)          as locations,   -- 2
    (select count(*) from public.people)             as people,      -- 0
    (select count(*) from public.events)             as events,      -- 0
    has_table_privilege('authenticated', 'public.events', 'select') as api_grants;  -- true
  ```
- [x] Tell Claude Code the prod **project ref** (the `xxxx` in
      `https://xxxx.supabase.co`) for `docs/STATUS.md`.

### 3. Auth → URL Configuration
- [x] Site URL: `https://canto-epopeia.vercel.app`
- [x] Redirect URLs: `https://canto-epopeia.vercel.app/**` only (localhost
      uses the dev project).

### 4. Auth → Emails → SMTP Settings
Before: the community Gmail needs 2-Step Verification on; then Google
Account → Security → 2-Step Verification → **App passwords** → create one
named "Canto".
- [x] Enable custom SMTP.
- [x] Sender email: **the community Gmail address** (Gmail rewrites any other
      sender). Sender name: `Canto · Epopeia`.
- [x] Host `smtp.gmail.com`, port `465`, username = the Gmail address,
      password = the app password (16 letters, without spaces).
- **If an email fails** ("Error sending invite email"): Logs & Analytics →
  **Auth** (not "API Gateway") has the real error. `535 5.7.8 Username and
  Password not accepted` means Gmail refused the login: make a new app
  password while logged in to the **community** account (a private window
  helps), paste it with no spaces, and check that the username is that same
  full address (it happened on 2026-10-17).
- **Since Slice 6 the same Gmail account also sends the app's own emails**
  (digests, urgent changes, avisos, the leaders' summary), from Vercel with
  `GMAIL_USER` and `GMAIL_APP_PASSWORD` (item 9). Changing the Google
  password **revokes every app password**: login codes and app emails stop
  together (`535`). Gmail allows about 500 emails a day for both; the app
  stops at 400 and leaves the rest for the next morning.
- **Rotating the app password** (a leak, or the Google password changed):
  in the community account create a new app password, then, the same day,
  paste it in **Supabase → Auth → SMTP Settings** (password field) and in
  **Vercel → Settings → Environment Variables → `GMAIL_APP_PASSWORD`**
  (Production) → Redeploy. Then delete the old app password in Google. Check:
  `/entrar` sends a code, and Configurações → E-mails → "Enviar e-mail de
  teste para mim" arrives.

### 5. Auth → Emails → Templates → Magic link
Since 2026-10-18 this email carries the **login code**, not a link. Paste it
again in **both** projects (canto-prod and canto-dev) after a template change.
- [x] Subject: `Seu código de acesso ao Canto`
- [x] Body: paste all of `supabase/templates/magic-link.html`.
- Leave "Email OTP Length" at **6** (Auth → Sign In / Providers → Email); the
  code field accepts 6 to 10 digits.
- [x] Leave the email OTP expiration at **3600** seconds (Auth → Sign In /
      Providers → Email). The email says "O link vale por 1 hora".

Never run `npx supabase config push`: `supabase/config.toml` holds local
values (`site_url = 127.0.0.1`, `enable_signup = true`) that would overwrite
prod and reopen sign-ups. Templates are pasted by hand.

### 6. Auth → Sign In / Providers
- **New version:** comments on Canto Diário need this turned on; when and why
  it is safe: `docs/deploy/V2-DEPLOY.md`, Part 2, step 5.
- [x] Turn off **Allow new users to sign up**. Only invited users can log in
      (`require_linked_person` already blocks strangers; closed is cleaner).

### 7. SQL editor → people
- [x] Run your filled-in `supabase/prod/people.sql` (copy of
      `people.example.sql`, git-ignored), with **you as `admin`**. It must run
      before any invite: the `on_auth_user_created` trigger links a new login
      to the person with the same email.
- **Check:** the script's last query lists everyone with their ministries.
- **Never run `people.example.sql` itself**: it inserts three fake people
  (Ana, Bruno and Carla Exemplo, Ana as `admin`). `people.sql` doesn't exist
  until you copy the example. If the example ran by mistake, delete its rows
  by name **and** email in one transaction (on 2026-10-17 a one-off
  `fix-example-run.sql` did it; ministries and positions go with the person,
  `on delete cascade`).

### 8. Auth → Emails → Templates → Invite user
The invite also carries a code (open the site → "Já tenho um código"). Paste
it in both projects too.
- [x] Subject: `Seu convite para o Canto`
- [x] Body: paste all of `supabase/templates/invite.html`.
- Don't invite anyone yet: the link goes to the site, which comes next.

### 9. Vercel
- [x] vercel.com → Add New → Project → import the `canto` repo. Project name
      `canto-epopeia`. Framework: Next.js (detected). Root directory: `./`.
- [x] **Before the first build**, Environment Variables:
  - `NEXT_PUBLIC_SUPABASE_URL` = `https://<prod ref>.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = prod Project Settings → API
    Keys → publishable key (`sb_publishable_…`)
  - `CRON_SECRET` = a long random string:
    `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
  - `SUPABASE_SECRET_KEY` (Slice 4, Sensitive): prod Project Settings → API
    Keys → secret key (`sb_secret_…`). Invites, and since Slice 6 the email
    outbox.
  - `GMAIL_USER`, `GMAIL_APP_PASSWORD` (Sensitive) and `EMAIL_MODE=smtp`
    (Slice 6): the app's emails (item 4).
  - **Do not set** `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN`.
  `NEXT_PUBLIC_*` values are baked in at build time: after changing one,
  redeploy.
- [x] Deploy.
- [x] If the address is not `canto-epopeia.vercel.app` (name taken), change
      the Site URL and the Redirect URL (item 3) to the real address.
- **Check:** the deployment is green; `https://canto-epopeia.vercel.app/entrar`
  opens, with no password field. Claude Code can check the public pages
  from the terminal.

### 10. Invite yourself
- [x] Auth → Users → **Invite user** → your email.
- [x] Open the email on your phone (check spam) → "Aceitar convite" → you
      land on **Início** as Administrador.
- This tests SMTP, the template, the `token_hash` link and the trigger
  before anyone else sees them. The leaders are invited in Step 1.5.5.

---

## Part B — Everyday in production

- **One deploy per slice, at its end** (developer's choice, 2026-10-18).
  Each slice has its guide, `docs/deploy/SPEC-N-DEPLOY.md`: Claude Code adds
  every migration, env var or dashboard setting to it as the steps are
  built, and you run it once when the slice is done.
- **No real data in prod until the whole roadmap is done.** All testing
  happens in dev with the test users. The rows from Slice 1.5 (you and the
  leaders in `people.sql`) stay; add no new people, invites or events.
- **`git push` to `main` is a production deploy.** Vercel builds every push.
  Work goes into the integration branch (`docs/STATUS.md`); `main` changes only
  when a deploy guide merges it. Run `lint`, `typecheck`, `test`
  and `build` first. A pushed branch also gets a Vercel preview build.
- **New migration:** dev first (`npx supabase db push`), check the app; it
  goes into the slice's deploy guide, which runs it on prod:
  ```powershell
  $env:PROD_DB_URL = Read-Host "Prod DB URL"
  npx supabase db push --db-url $env:PROD_DB_URL --dry-run
  npx supabase db push --db-url $env:PROD_DB_URL
  ```
  Migrations reach prod **before** the code that needs them is pushed.
  Never `--include-seed` on prod.
- The next two items are for **after the roadmap**, when real people start
  using the app.
- **New person:** Pessoas → "+ Adicionar pessoa" (Secretaria or admin;
  the name is enough), then "Convidar para o app" when there is an email.
  (`supabase/prod/people.sql` was the way before Slice 4.)
- **Invites:** send one only when the person can open it soon (tell them by
  WhatsApp first): the code expires. Expired → "Reenviar convite" in Pessoas
  (it works until the invite is accepted). While an invite is not accepted, "Enviar
  código" on `/entrar` sends nothing (sign-ups are off): they use the invite's
  code under "Já tenho um código". If Supabase answers "already registered",
  they already accepted: they ask for a code on `/entrar`.
- **Never give a prod user a password.** The code hides the password form,
  but Supabase's API still accepts a password for any user who has one.
  Invited users have none.
- **Email templates** are changed in the files here first, then pasted by
  hand into the prod dashboard. Never `npx supabase config push`.
- **Daily cron:** Vercel → Settings → Cron Jobs → `/api/health` once a day
  at 11:00 UTC (08:00 in São Paulo; Hobby crons fire within that hour):
  keeps the free Supabase project from pausing after 7 idle days, keeps a
  celebration on every Saturday, and (Slice 6) sends the morning emails.
  Its answer (Vercel → Logs) lists the emails queued and sent and any
  errors; each task runs on its own, so one failure doesn't stop the rest.
- **E-mails** (admin, Configurações → E-mails): every email the app sent
  or will send, the failed ones with their error and "Reenviar", today's
  count against the 400, and "Enviar e-mail de teste para mim".

---

## Part C — When real people use the app

### Backups (every week)

Supabase Free keeps **no backup you can download**: if the database is lost
or a wrong change deletes rows, only your own copy brings them back. The
schema is already in git (`supabase/migrations/`), so the weekly backup is
the **data**: the app's tables and the logins.

`npx supabase db dump` needs Docker, which this computer doesn't have (seen
2026-10-19), so the backup uses `pg_dump` from the PostgreSQL tools.

**Once:**
- [ ] Install the PostgreSQL **17** tools (the same major version as
      Supabase): https://www.postgresql.org/download/windows/ → the
      installer → in "Select Components" tick only **Command Line Tools**.
      They go to `C:\Program Files\PostgreSQL\17\bin\`.
- [ ] Make a **private** folder for the backups, outside the repo, e.g.
      `C:\Users\<you>\Backups\canto`. The files have names, phones and
      emails (LGPD): never put them in git, a shared drive or a chat.

**Every week** (PowerShell, any folder):
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # the Session pooler string (Part A, step 2)
$day = Get-Date -Format "yyyy-MM-dd"
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" $env:PROD_DB_URL `
  --data-only --no-owner --no-privileges `
  --table='public.*' --table=auth.users --table=auth.identities `
  --file="$HOME\Backups\canto\canto-$day.sql"
Remove-Item Env:PROD_DB_URL
```
- **Check:** the new file is a few MB at most and has the data:
  ```powershell
  Select-String -Path "$HOME\Backups\canto\canto-$day.sql" -Pattern "^COPY public\.(people|events) "
  ```
  shows two lines. (Nothing found means an empty or failed backup: read
  the error `pg_dump` printed.)
- Keep the last 12 weekly files; delete older ones.
- **Files are not in the backup** (anexos, fotos): the database keeps only
  their names. Keep the originals of important files (cifras, guide audios)
  where the leaders keep them today; the Armazenamento page lists them.

**Restoring** is for a real loss only, and it overwrites data: ask Claude
Code to go through it with you. In short: the migrations rebuild the
schema in an empty project (`npx supabase db push --db-url …`), then the
data goes in with the triggers off, so restoring doesn't write automatic
avisos or escala logs again:
```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" --single-transaction --variable ON_ERROR_STOP=1 `
  --command "SET session_replication_role = replica" --file canto-2027-01-10.sql --dbname $env:PROD_DB_URL
```

### A login with the wrong email

The email of a login never changes in the app (Pessoas refuses it: "O
e-mail é o login desta pessoa e não muda por aqui."), so a person invited with a typo can't get
in, and the right email gets nothing (sign-ups are off).

1. Supabase prod → **Authentication → Users** → find the wrong email →
   **Delete user**. The person in Pessoas stays, with their ministries,
   escalas and history; only the link to the login goes (`people.user_id`
   becomes empty, "Sem acesso").
2. Pessoas → the person → fix the email → Guardar.
3. **Convidar para o app**. When they accept, the new login links to the
   same person (the trigger matches the email).

The same works when someone wants to use another email (e.g. a new
address): delete the old login, change the email, invite again.

### Rotating the Gmail app password

When the app password leaks, or the community's Google password changes
(which revokes every app password: login codes and app emails stop at
once). The steps are in Part A, step 4 ("Rotating the app password"):
Supabase SMTP and Vercel's `GMAIL_APP_PASSWORD` change **the same day**,
then Redeploy, then delete the old one in Google. Check: a login code
arrives, and Configurações → E-mails → "Enviar e-mail de teste para mim".
