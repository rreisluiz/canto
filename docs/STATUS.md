# Status — end of Slice 1.5 ("Online")

Date: 2026-10-18. Specs: `docs/SPEC.md` (Slice 1, Steps 0–8) and
`docs/SPEC-1.5.md` (Steps 1.5.0–1.5.5). Decisions and their reasons:
`docs/DECISIONS.md`. Production setup and everyday rules: `docs/PRODUCTION.md`.
This file is the starting point for the next SPEC (see `docs/ROADMAP.md`,
"Between slices").

## Environments

Refs only: never keys, passwords or connection strings.

| | Supabase project | Ref | App |
| --- | --- | --- | --- |
| Dev | `canto-dev` (linked to the CLI) | `mqaycsscnkhzbvhbthtv` | `http://localhost:3000` |
| Prod | `canto-prod` (`--db-url` only) | `brlnwxubbtzvcvmiacbm` | `https://canto-epopeia.vercel.app` |

- **Code:** private GitHub repo `rreisluiz/canto`, branch `main`. Every push
  to `main` is a production deploy (Vercel Hobby, project `canto-epopeia`).
- **Login emails:** the community Gmail account through Supabase's custom
  SMTP (app password), prod only. Dev keeps Supabase's built-in email (team
  members only, about 2 per hour), so test users log in with a password.
- **Daily cron:** Vercel calls `/api/health` at 10:00 UTC, which keeps the free
  Supabase project from pausing.
- **Who uses prod:** the app is **not announced to the community yet**. Only
  the developer and two leaders follow the development (one invited, the
  other when their details arrive). The rest of the community comes later, by
  the developer's decision.

## What was built

### Slice 1.5 — Online

The Slice 1 app runs at a public address against its own production
database. People log in with a **code from the email**, also from the iPhone
home-screen app, and only invited people can get in.

| Step | What exists |
| --- | --- |
| 1.5.0 Reference data | Ministries (+ the "Liderança geral" group), positions, locations, categories and item types in the migration `20261017020111_reference_data.sql`, inserted by name. `seed.sql` keeps only demo data (dev only). |
| 1.5.1 Production safety | Password login impossible in production builds (`passwordLoginAllowed` checks `NODE_ENV` and the flag). `GET /api/health` with `Bearer ${CRON_SECRET}` (401 without it, also when the secret is unset) + `vercel.json` daily cron. |
| 1.5.2 People bootstrap | `supabase/prod/people.example.sql` (people, ministries, positions, by name) and `celebration.example.sql`; filled copies are git-ignored (LGPD). |
| 1.5.3 PWA | `src/app/manifest.ts`, icons from `scripts/make-icons.mjs` (192, 512, maskable, apple-touch, favicon), `viewport.themeColor`. Added to the home screen on iPhone and Android. |
| 1.5.4 Production | GitHub repo (with `gh`), Supabase `canto-prod` (migrations by `db push --db-url`), URL configuration, Gmail SMTP, pt-BR email templates (`supabase/templates/`), sign-ups off, Vercel. Checklist and rules in `docs/PRODUCTION.md`. The developer is the first admin, invited and logged in. |
| 1.5.5 Smoke test | Found that the iPhone home-screen app never got the session from a login link, so the login became **email code only** (see Differences). Tested on the iPhone: log in from the icon, the app stays logged in. |

### Slice 1 — Celebração end to end

A member logs in, opens **Início**, sees today's or the next **Celebração**
with "Agora / A seguir", checks the **Calendário**, and answers their
escalas in **Minhas escalas**. Data comes from the seed (dev) or SQL scripts
(prod): there are no management screens yet.

| Step | What exists |
| --- | --- |
| 0 Scaffold | Next.js 16.4 (App Router, `cacheComponents`), TypeScript strict, Tailwind v4 with the design tokens (light + dark values), shadcn/ui, Fraunces + Inter, Vitest, Supabase clients, `proxy.ts` session refresh |
| 1 Schema | One core migration with RLS on every table, plus a second one that makes "member" mean "login linked to a person" (`is_member()`) |
| 2 Seed | `supabase/seed.sql` from `docs/SEED.md`: 16 people (7 with test logins), 5 events (celebrations on 17 and 24 Oct), the 16-item program, 6 songs, assignments. Can run twice. Reference rows moved to a migration in 1.5.0. |
| 3 Auth | `/entrar` (invite only; email + password only when `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN=true` and never in production), `/sem-acesso`, "Sair". Magic link in Slice 1, email code since 1.5.5. |
| 4 Domain | Pure functions in `src/lib/domain/` with 136 Vitest tests (times, Agora/A seguir, setlist, team grouping, answers, calendar windows, Início rules) |
| 5 Calendário | `/calendario`: 8 weeks from today, by day, my part on each card |
| 6 Celebração | `/celebracoes` (today's or the next one) and `/celebracoes/[id]`: Cronograma with Agora / A seguir, "Você está escalado" + Confirmar / Recusar, Equipe escalada, Músicas do dia, print view |
| 7 Minhas escalas | `/minhas-escalas`: Próximas / Anteriores, a status badge per position, answer all or one position, Orientações |
| 8 Polish | Início home page, focus ring and tap-target fixes, pt-BR 404 page, docs |

## Differences from the SPECs

### Slice 1.5
- **Login by email code only, no links** (developer's choice in 1.5.5). The
  SPEC planned `token_hash` links; on the iPhone a link opens in Safari, which
  has other cookies than the home-screen app. Now: email → "Enviar código" →
  type the code; "Já tenho um código" is always there. Invites carry a code
  too. `/auth/callback` and the "link expirou" notice are gone. Same two
  templates for dev and prod.
- **Every email gets the same answer** ("Se este email estiver cadastrado…").
  Telling an unknown email "não está cadastrado" was built and rolled back:
  membership in a religious community is sensitive data under LGPD (art. 5,
  II).
- **No code by phone:** SMS needs a paid provider (Twilio, about US$ 0.06 per
  SMS to Brazil). Noted in ROADMAP (Slice 5) as a later option.
- **Vercel came before any invite**, and only the developer was invited in
  1.5.4. The leaders are invited after a WhatsApp message (see Checks).
- **Invite subject "Seu convite para o Canto"**: neutral, not "Você foi
  convidado".
- **`gh` guard:** a Claude Code hook (`.claude/hooks/gh-guard.mjs`) lets
  Claude use the GitHub CLI only on `rreisluiz/canto`.
- **`people.example.sql` also fills `person_positions`**, so Início shows
  "Louvor · Vocal". The example was once run on prod by mistake and cleaned up
  with a one-off script (PRODUCTION.md, item 7).
- **`docs/PRODUCTION.md`** (not in the SPEC): the setup checklist, everyday
  rules and the two lessons (Gmail `535` = wrong app password; never run the
  `.example` script).

### Slice 1
- **Celebração tab shows one celebration, not a list** (`/celebracoes`):
  today's (all day, until midnight), otherwise the next one. The calendar
  lists them all.
- **"Só os meus" was removed** from Calendário: Minhas escalas does that job.
  Calendar cards still show "Você: Louvor · Vocal".
- **Answers per position:** Confirmar / Recusar answers all my positions in an
  event; with 2+ positions, "Responder por função" answers one at a time.
- **Início instead of the Avisos tab:** `/` shows the welcome card, the next
  event and an Avisos empty state. Nav: Início, Celebração, Calendário,
  Minhas escalas.
- **Members must be linked to a person** (`require_linked_person`
  migration): a login with no `people` row is not a member, even if it is
  logged in.
- **My own name is highlighted** in every list of names (DESIGN.md rule 11).
- **Not built (later slices):** "Copiar p/ WhatsApp", "Marcar
  indisponibilidade", the mockup's "Chegar 09:30 · Músicas…" line.

## Current database

Migrations: `20261016180255_slice1_core.sql`,
`20261016183206_require_linked_person.sql`, `20261017020111_reference_data.sql`
(rows only, no new tables). Applied to dev and prod.

- **Enums:** `app_role` (admin | member), `ministry_area` (worship | media),
  `visibility_level` (public | members | team), `event_status` (scheduled |
  cancelled), `assignment_status` (pending | confirmed | declined).
- **Tables:**
  - People and ministries: `people`, `ministries`, `positions`, `ministry_members`, `person_positions`.
  - Settings: `locations`, `event_categories`, `program_item_types`.
  - Events and program: `events`, `program_items`, `songs`, `program_item_songs`, `assignments`.
- **View:** `people_public(id, name)`. It shows names to members only; phones and emails stay in `people`.
- **SQL helpers:** `current_person_id`, `is_member`, `is_admin`, `is_leader`,
  `is_leader_of`, `can_edit_ministry`, `is_assigned_to`, `visibility_allows`,
  `can_view_event`, `can_view_item`.
- **Triggers:**
  - `assignments_guard_update`: a person answering may change only `status` and `responded_at`.
  - `on_auth_user_created`: links a new login to the `people` row with the same email.
- **Prod data:** reference rows, the developer (admin) and the leaders in
  `people.sql` (git-ignored). No events unless `celebration.example.sql` was
  run.

## Current routes

| Route | What |
| --- | --- |
| `/` | Início: "Olá, Nome", my ministries (+ Líder / Administrador), escalas waiting for my answer, next event, Avisos (empty) |
| `/celebracoes` | Today's or the next celebration (`?agora=HH:MM` in dev) |
| `/celebracoes/[id]` | One celebration, "‹ Voltar"; one not-found message for bad, hidden or non-worship ids |
| `/calendario` | Upcoming events by day |
| `/minhas-escalas` | My escalas; `?anteriores=1` for the last 3 months |
| `/entrar` | Login by email code ("Enviar código", "Já tenho um código"); password form in dev only |
| `/sem-acesso` | Logged in, but not linked to a person |
| `/api/health` | Daily cron: 401 without `Bearer ${CRON_SECRET}`, else a 1-row query and `{ ok: true }` |
| `/manifest.webmanifest`, `/icons/*`, `/apple-icon.png`, `/favicon.ico` | PWA manifest and icons |
| any other address | pt-BR "Página não encontrada" |

Server Actions: `answerMyAssignments` (`src/lib/actions/assignments.ts`),
`loginWithCode` and `signInWithPassword` (`src/app/entrar/actions.ts`), `signOut`.
Data loaders (`src/lib/queries/`): `loadUpcomingEvents`, `loadCelebration`,
`loadMySchedule`, `loadMyMinistries`.

## Checks

- `npm run lint`, `npm run typecheck`, `npm test` (136 tests) and `npm run build` pass.
- **Production** (checked from the terminal, 2026-10-18): `/entrar` shows the
  code form with no password field; `/` sends a signed-out visitor to
  `/entrar`; `/api/health` answers 401 without the secret and with a wrong
  one; the manifest and icons load; `/auth/callback` is 404 (removed).
- **On phones** (developer, 2026-10-18): added to the home screen on iPhone and
  Android; the iPhone home-screen app logs in with the code and stays logged
  in.
- **The code form against dev** (posted like a browser without JavaScript):
  an unknown email gets the same "sent" answer; letters in the code, a wrong
  code and a bad email each get their pt-BR message.
- **Step 1.5.5, by the developer (2026-10-18):** the first leader was invited;
  an email that was never invited received nothing; Vercel → Cron Jobs →
  `/api/health` → Run worked. (The action tries the invite code as `type:
  "email"`, then `"invite"`; which of the two Supabase accepts wasn't checked,
  since both are tried.)
- Still to check from Slice 1: the logged-in pages at **360 px** (DevTools),
  and Início with real data (ministries and Líder tags, "N escalas aguardam
  sua resposta" dropping after an answer, the "Administrador" tag).

## Open problems

- **No management screens:** events, programs, songs and assignments change
  only through SQL (prod) or the seed (dev). This is Slice 2.
- **No draft or published states:** members see a celebration's program while
  it is still being planned. `SPEC-2.md` adds rascunho / publicada.
- **RLS has no automated tests:** policies are checked by hand. `SPEC-2.md`
  adds an RLS check script.
- **Avisos has no data:** the `announcements` table and editor come in Slice 4;
  the Avisos section stays on Início until then (SPEC-2 decision).
- **Logins depend on one Gmail account:** if its password changes, every app
  password stops working and no code is sent (Gmail `535`, see PRODUCTION.md
  item 4). Gmail also caps sending at about 500 emails a day, which is plenty
  for now.
- **Reference rows are still the seed's values:** the real locations and
  categories need confirming with the community (ROADMAP open questions); a
  change is a migration until the Settings screens (Slice 6).
- **Início loads 3 months of history** (`loadMySchedule`) to count the escalas
  waiting for an answer. Fine for ~10 users; narrow the query if it gets slow.
- **Dark mode is ready in the tokens but has no switch** (Slice 6).
