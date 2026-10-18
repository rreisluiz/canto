# SPEC — Slice 1.5: "Online"

Goal: the Slice 1 app running at a public address, with real people logging
in from their phones with a magic link, a production database separate from
the dev one, and nothing that can embarrass us on a Saturday morning (paused
database, emails that never arrive, test logins left open).

Starting point: `docs/STATUS.md` (end of Slice 1). Read `CLAUDE.md` first.
Steps marked **(you)** are done by the developer in a dashboard; Claude Code
prepares and checks them. Build with `/feature 1.5.N`.

## Decisions taken for this slice (change them here if you disagree)

| Question (ROADMAP) | Decision |
| --- | --- |
| Which account sends login emails? | A **community Gmail account** (e.g. `canto.epopeia@gmail.com`) with an app password, not a personal one: it survives people changing roles. |
| Address | `canto-epopeia.vercel.app` (free; a custom domain can come later). |
| First users | The developer + 3–5 leaders (names and emails filled in Step 1.5.2, never committed). |
| Reference data in production | Ministries, positions, categories, item types and locations go in a **migration** (same rows in dev and prod). Fake people, events and songs stay in `seed.sql` (dev only). |
| Ids of the reference rows | Inserted **by name** (`where not exists`), like `seed.sql`; no fixed UUIDs. Dev already has these rows with random ids, so new fixed ids would break `db push` (see Step 1.5.0). Prod gets random ids; everything finds these rows by name. |
| Login links in production | ~~The prod email templates link to `/auth/callback?token_hash=…`~~ **Changed in Step 1.5.5 (2026-10-18): login by email code only, no links** (the iPhone home-screen app never got the session from a link). Same templates in dev and prod. See DECISIONS. |

## Out of this slice
Custom domain, management screens, email notifications (only login emails
now), push, analytics.

---

## Step 1.5.0 — Split reference data from demo data
- New migration `<timestamp>_reference_data.sql`: ministries (short + full
  name, area, guidelines), positions, the "Liderança geral" group,
  event categories, program item types, locations — exactly as in
  `supabase/seed.sql` today, inserted **by name** with `where not exists`
  (the seed's own pattern, DECISIONS "Seed choices").
- Remove those rows from `seed.sql`; it keeps only demo people, events,
  program, songs and assignments (and still runs twice safely). Update the
  `seed.sql` header and `docs/SEED.md`: reference rows now live in the
  migration.
- Why: production needs the reference rows but must never get fake people.
- Why by name and not fixed UUIDs: in dev these rows already exist with
  random ids. A migration with new fixed ids and `on conflict (id) do
  nothing` would **fail** on dev (Louvor and Mídia hit the
  `ministries_area_key` unique index, and `on conflict (id)` only handles id
  conflicts) and would **duplicate** the other rows (their names are not
  unique). By name, the migration changes nothing on dev and inserts
  everything on prod.
- Changing these rows later (the real locations, categories…) means a new
  migration, until the Settings screens exist (Slice 6).

**Done when:** `npx supabase db push` on dev applies the migration with no
duplicates; `--include-seed` still works; all pages look the same.

## Step 1.5.1 — Production safety in code
- Password login must be impossible in production: guard the form
  (`src/app/entrar/page.tsx`) and `signInWithPassword`
  (`src/app/entrar/actions.ts`) with `process.env.NODE_ENV !== 'production'`
  **and** `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN === 'true'`, so a wrong env var
  cannot reopen it. (`?agora=` already checks `NODE_ENV` in
  `CelebrationView.tsx`; nothing to change there.)
- Already done, keep it: `/auth/callback` and the magic link's
  `emailRedirectTo` use the request's origin (works on localhost and on
  Vercel without code changes).
- `/auth/callback` also accepts `?token_hash=…&type=…` (types `email` and
  `invite`) and calls `supabase.auth.verifyOtp({ token_hash, type })`. The
  `?code=` exchange stays: dev uses Supabase's default email templates.
  Why: a dashboard invite is not a PKCE login, so with the default template
  Supabase puts the tokens after `#` in the URL. The server never sees that
  part, and the invited person lands on `/entrar`, logged out. The prod
  templates (Step 1.5.4) link to `/auth/callback?token_hash=…`, so an
  invited person clicks the email and lands logged in on Início. Bonus: a
  `token_hash` link works in whichever browser opens it, not only in the
  browser that asked for it.
- `GET /api/health`: requires `Authorization: Bearer ${CRON_SECRET}` and
  answers 401 when the header is wrong **or when `CRON_SECRET` is not set**
  (otherwise the header `Bearer undefined` would pass). It runs one tiny
  query, a 1-row select on `locations` with the publishable key, and returns
  `{ ok: true }`. Anon gets **0 rows** there (RLS); that is fine, because it
  is still a real database request. Only an error fails the check. Vercel
  cron calls it **once a day** (`vercel.json` → `crons`; Vercel sends the
  Bearer header itself when `CRON_SECRET` is set), which keeps the free
  Supabase project from pausing after 7 idle days. Slice 5's email job
  extends this cron.
- `.env.example`: add `CRON_SECRET=`.

**Done when:** a production build (`npm run build && npm start`) hides the
password form even with the flag set; `/api/health` answers 401 without the
secret (also with `CRON_SECRET` unset) and 200 with it; the `?code=` magic
link still works on dev. The `token_hash` links are checked in Step 1.5.5.

## Step 1.5.2 — Production people bootstrap (template only)
- `supabase/prod/people.example.sql`: an example `insert` into `people`
  (name, email, role) and `ministry_members` (person, ministry, is_leader),
  finding ministries **by name** (prod ids are random, see Step 1.5.0), with
  comments in English explaining each column. Emails in lower case (a CHECK
  requires it).
- Optional: `supabase/prod/celebration.example.sql`: one Celebração and its
  16 program items (copied from the program block of `seed.sql`), for the
  smoke test in Step 1.5.5.
- `.gitignore`: `supabase/prod/*.sql` but keep `!supabase/prod/*.example.sql`.
- Why: real names and emails are personal data (LGPD); they must not live in
  git. Until the Pessoas screens exist (Slice 3), the admin adds people with
  this script in the Supabase SQL editor.

**Done when:** the example file exists, is ignored correctly, and `git status`
shows no real data.

## Step 1.5.3 — Small PWA (add to home screen)
- `src/app/manifest.ts`: name "Canto", short_name "Canto", `display:
  standalone`, `start_url: "/"`, background `#F6F1E7`, theme `#1E2A3F`,
  `lang: "pt-BR"`.
- Icons 192, 512 and maskable 512 (a simple "C" in Fraunces, brass on navy)
  and an `apple-touch-icon` (180). Make them with Next's built-in `next/og`
  `ImageResponse` (no new dependency; it needs a Fraunces `.ttf` file, not
  the `next/font` one): either the `src/app/icon.tsx` /
  `src/app/apple-icon.tsx` file conventions (Next adds the `<link>` tags) or
  a one-off script that writes PNG files to `public/icons/`. Choose in the
  step's plan.
- `viewport.themeColor` `#1E2A3F` in `src/app/layout.tsx`: the browser bar
  color (the manifest's `theme_color` only covers the installed app).
- No service worker yet (offline is out of scope).
- Why now: people will open the app every Saturday; an icon on the home
  screen is the difference between using it and forgetting it.

**Done when:** Chrome DevTools → Application → Manifest shows no errors.

## Step 1.5.4 — Create production (you, with a checklist from Claude Code)
The click-by-click checklist is `docs/PRODUCTION.md` (Part A). Changed from
the first draft of this step: Vercel comes **before** any invite (an invite
link goes to the site and expires), and only you are invited here; the
leaders in Step 1.5.5.

1. **GitHub:** the local branch is `master` and there is no remote yet:
   `git branch -m master main`, then create a private repo **under your
   personal GitHub account** (Vercel Hobby cannot import private repos owned
   by an organization) and push `main`. With the GitHub CLI: `gh auth login`,
   then `gh repo create canto --private --source . --remote origin --push`.
2. **Supabase `canto-prod`** (São Paulo region). Then
   `npx supabase db push --db-url "<prod connection string>"` (**no**
   `--include-seed`; Project Settings → Database → **Session pooler**
   string, which works on IPv4; URL-encode special characters in the
   password). The CLI stays linked to dev, so `--include-seed` and
   `npm run db:types` can never reach prod by mistake. Note both project
   refs in `docs/STATUS.md` (refs only, never keys or passwords).
3. **Auth → URL Configuration:** Site URL `https://canto-epopeia.vercel.app`;
   Redirect URLs `https://canto-epopeia.vercel.app/**` only (localhost uses
   the dev project).
4. **Auth → SMTP:** host `smtp.gmail.com`, port `465`, user and **sender
   email** = the community Gmail (Gmail rewrites any other sender),
   password = its **app password** (Google Account → Security → 2-Step
   Verification → App passwords), sender name "Canto · Epopeia".
5. **Auth → Email templates → Magic link:** subject "Seu link de acesso ao
   Canto"; short pt-BR body with the button "Entrar no Canto", linking to
   `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email`.
   Claude Code writes the HTML with the tokens' colors in
   `supabase/templates/magic-link.html`; paste it into the dashboard by hand.
   Never run `npx supabase config push`: `supabase/config.toml` holds local
   values (`site_url = 127.0.0.1`, `enable_signup = true`) that would
   overwrite prod and reopen sign-ups.
6. **Auth → Sign In / Providers:** turn off "Allow new users to sign up".
   With it off, only existing users can sign in, so strangers can't create
   accounts. (`require_linked_person` already blocks them, but closed is
   cleaner.)
7. **SQL editor:** run your filled-in `supabase/prod/people.sql`.
8. **Auth → Email templates → Invite user:** translate it to pt-BR (subject
   "Seu convite para o Canto": neutral, it needs no "convidado/convidada"),
   linking to
   `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite`
   (HTML in `supabase/templates/invite.html`). Don't invite anyone yet.
   Never give a prod user a password: the code hides the password form, but
   Supabase's API still accepts a password for any user who has one.
   Invited users have none.
9. **Vercel:** import the repo; on the import screen, before the first
   build, set the env vars `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (prod), `CRON_SECRET` (a long
   random string). `NEXT_PUBLIC_*` values are baked in at build time, and the
   build fails without them. **Do not set**
   `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN`. Project name `canto-epopeia`. Then set
   the Supabase Site URL (item 3) to the final Vercel address if it differs.
10. **Invite yourself:** Auth → Users → Invite user. Sign-ups are off, so a
    magic link to an email with no login sends nothing: you need an invite
    too. It tests SMTP, the template, the `token_hash` link and the trigger
    before any leader sees them. The invite creates the login (the trigger
    links it to the person) and emails the link.

**Done when:** the Vercel deployment is green, `/entrar` opens on the
public address, and your own invite logs you in on Início.

## Step 1.5.5 — Smoke test on a phone
- Magic link to your email arrives (check spam), opens the app logged in.
- Invite the leaders (Auth → Users → Invite user, once per person in
  `people` with an email), after a WhatsApp message so they open it before
  it expires; an expired invite is sent again. An invited leader accepts
  the invite and lands on Início; later logins with a magic link work. An
  email that was never invited gets no access.
- Início, Celebração, Calendário, Minhas escalas load (empty states are fine:
  no events in prod yet — add next Saturday's celebration by SQL, e.g. with
  `supabase/prod/celebration.example.sql`, or wait for Slice 2).
- Add to home screen on Android and on iPhone (Safari → Share → "Adicionar à
  Tela de Início").
- On iPhone, open the app from the home-screen icon and log in **there**. The
  home-screen app keeps its own cookies, separate from Safari, so a link
  opened from the email may log in Safari but not the app. If that happens,
  add a 6-digit code to the magic-link email (`{{ .Token }}`) and a "Digite
  o código" field on `/entrar` (`verifyOtp({ email, token, type: "email" })`)
  before real use. **It happened (2026-10-18):** the login became **code
  only** (links removed, invites carry a code too); then test again: from the
  home-screen icon, "Enviar código", type the code → Início, in the app.
- Vercel → Cron Jobs shows the daily job; run it once by hand → 200.
- Update `docs/STATUS.md` (Slice 1.5 section) and `docs/ROADMAP.md` (✔);
  record the slice's decisions in `docs/DECISIONS.md` (`token_hash` links
  replace "the link works only in the browser that asked"; reference rows by
  name; prod `db push --db-url`).

**Done when:** all of the above on a real phone.
