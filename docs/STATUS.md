# Status — end of Slice 1 ("Celebração end to end")

Date: 2026-10-16. Spec: `docs/SPEC.md` (Steps 0–8). Decisions and their
reasons: `docs/DECISIONS.md`. This file is the starting point for the next
SPEC (see `docs/ROADMAP.md`, "Between slices").

## Environments

Refs only: never keys, passwords or connection strings. Setup and rules:
`docs/PRODUCTION.md`.

| | Supabase project | Ref | App |
| --- | --- | --- | --- |
| Dev | `canto-dev` (linked to the CLI) | `mqaycsscnkhzbvhbthtv` | `http://localhost:3000` |
| Prod | `canto-prod` (`--db-url` only) | `brlnwxubbtzvcvmiacbm` | `https://canto-epopeia.vercel.app` |

## What was built

A member logs in, opens **Início**, sees today's or the next **Celebração**
with "Agora / A seguir", checks the **Calendário**, and answers their
escalas in **Minhas escalas**. Everything runs locally against the Supabase
cloud dev project, with seeded data (no management screens yet).

| Step | What exists |
| --- | --- |
| 0 Scaffold | Next.js 16.4 (App Router, `cacheComponents`), TypeScript strict, Tailwind v4 with the design tokens (light + dark values), shadcn/ui, Fraunces + Inter, Vitest, Supabase clients, `proxy.ts` session refresh |
| 1 Schema | One core migration with RLS on every table, plus a second one that makes "member" mean "login linked to a person" (`is_member()`) |
| 2 Seed | `supabase/seed.sql` from `docs/SEED.md`: 16 people (7 with test logins), 8 ministries + 1 group, 5 events (celebrations on 17 and 24 Oct), the 16-item program, 6 songs, assignments. Can run twice. |
| 3 Auth | `/entrar` (magic link, invite only; email + password only when `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN=true`), `/auth/callback`, `/sem-acesso`, "Sair" |
| 4 Domain | Pure functions in `src/lib/domain/` with 136 Vitest tests (times, Agora/A seguir, setlist, team grouping, answers, calendar windows, Início rules) |
| 5 Calendário | `/calendario`: 8 weeks from today, by day, my part on each card |
| 6 Celebração | `/celebracoes` (today's or the next one) and `/celebracoes/[id]`: Cronograma with Agora / A seguir, "Você está escalado" + Confirmar / Recusar, Equipe escalada, Músicas do dia, print view |
| 7 Minhas escalas | `/minhas-escalas`: Próximas / Anteriores, a status badge per position, answer all or one position, Orientações |
| 8 Polish | Início home page, focus ring and tap-target fixes, pt-BR 404 page, docs |

## Differences from the SPEC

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
- **My own name is highlighted** in every list of names (DESIGN.md rule 11):
  not in the SPEC, added in Step 6.
- **Not built (later slices):** "Copiar p/ WhatsApp", "Marcar
  indisponibilidade", the mockup's "Chegar 09:30 · Músicas…" line.

## Current database

Migrations: `20261016180255_slice1_core.sql`, `20261016183206_require_linked_person.sql`.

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

## Current routes

| Route | What |
| --- | --- |
| `/` | Início: "Olá, Nome", my ministries (+ Líder / Administrador), escalas waiting for my answer, next event, Avisos (empty) |
| `/celebracoes` | Today's or the next celebration (`?agora=HH:MM` in dev) |
| `/celebracoes/[id]` | One celebration, "‹ Voltar"; one not-found message for bad, hidden or non-worship ids |
| `/calendario` | Upcoming events by day |
| `/minhas-escalas` | My escalas; `?anteriores=1` for the last 3 months |
| `/entrar`, `/sem-acesso` | Login by email code (since 2026-10-18; `/auth/callback` removed), login without a person |
| any other address | pt-BR "Página não encontrada" |

Server Actions: `answerMyAssignments` (`src/lib/actions/assignments.ts`),
`loginWithCode` and `signInWithPassword` (`src/app/entrar/actions.ts`), `signOut`.
Data loaders (`src/lib/queries/`): `loadUpcomingEvents`, `loadCelebration`,
`loadMySchedule`, `loadMyMinistries`.

## Checks

- `npm run lint`, `npm run typecheck`, `npm test` (136 tests) and `npm run build` pass.
- Checked here on the running dev server:
  - a wrong address shows the pt-BR 404;
  - `/` sends a signed-out visitor to `/entrar`.
- Still to check by hand: the logged-in pages at **360 px** (DevTools), and Início with real data:
  - the ministries and the Líder tags;
  - "N escalas aguardam sua resposta" drops after confirming in Minhas escalas;
  - the "Administrador" tag for admin.

## Open problems

- **No management screens:** events, programs, songs and assignments change only through the seed or
  the Supabase dashboard (Slice 2).
- **Avisos has no data:** the `announcements` table, audiences and the editor come in Slice 4.
  Open question: should Avisos get its own tab back, or stay on Início?
- **Login emails:** Supabase's built-in email sends only to team members, about 2 per hour.
  Real users need SMTP (Slice 1.5).
- **No draft or published states:** members see a celebration's program while it is
  still being planned (ROADMAP open question, Slice 2).
- **RLS has no automated tests:** Vitest covers only the domain functions, so
  the policies are checked by hand.
- **Início loads 3 months of history** (`loadMySchedule`) to count the escalas waiting for an answer.
  This is fine for ~10 users; use a narrower query if the page gets slow.
- **Dark mode is ready in the tokens but has no switch** (Slice 6).
