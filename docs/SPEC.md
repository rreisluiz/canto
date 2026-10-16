# SPEC — Slice 1: "Celebração end to end"

Goal for today: a **working version running locally** that a member can log
into and use on Saturday morning. It covers the read side of the app with
seeded data. Management screens (creating events, editing programs) come in
Slice 2.

Read `CLAUDE.md` first: it has the full product, rules and vocabulary. This
file says **what to build now**, in order. Each step ends with acceptance
criteria ("Done when"). Build one step at a time, commit, then move on.

## Out of this slice

Event/program editing, recurrence, templates, Louvor and Mídia areas,
Pessoas management screens, announcements, attachments upload, comments,
unavailability, email, push, dark-mode switch, PWA install. Tables for these
come in later migrations, not now.

---

## Step 0 — Scaffold

- Next.js 16 (App Router, `src/` dir, TypeScript strict, ESLint, Tailwind v4),
  shadcn/ui initialized, Vitest, `@supabase/supabase-js` + `@supabase/ssr`,
  `date-fns`, `zod`.
- Scripts: `dev`, `build`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`).
- `src/app/globals.css`: paste `design/tokens.css` (light + dark tokens) and
  map them to Tailwind with `@theme` (see `docs/DESIGN.md`). shadcn variables
  (`--background`, `--primary`…) point to our tokens.
- Fonts via `next/font/google`: Fraunces (display) and Inter (sans).
- `src/i18n/pt-BR.ts`: one exported object `t` with all UI strings used so far.
- `src/lib/supabase/{client,server}.ts` (browser and server clients) and
  root `src/proxy.ts` that refreshes the session (Next 16 name for middleware).
- `.env.example` copied to `.env.local` by the developer (never committed).
- `<html lang="pt-BR">`, timezone helpers in `src/lib/domain/time.ts`
  (store UTC, display `America/Sao_Paulo`).

**Done when:** `npm run dev` shows a placeholder home with the Canto header
(navy `chrome` bar, "Canto" in Fraunces) and bottom nav (Calendário,
Celebrações, Minhas escalas, Avisos); `lint`, `typecheck` and `test` (one
sample test) pass.

## Step 1 — Schema for the slice (one migration)

`supabase/migrations/<timestamp>_slice1_core.sql`. Every table gets RLS in
the same file (use the `migration` skill). Use `uuid` PKs
(`gen_random_uuid()`), `created_at timestamptz default now()`.

| Table | Columns (main) |
| --- | --- |
| `people` | name (not null), phone, email (unique, nullable, lowercase), notes, active (default true), `user_id` (unique, nullable → `auth.users`), `role` (`app_role`: admin \| member, default member) |
| `ministries` | name, full_name, area (`ministry_area`: worship \| media, nullable), guidelines (text, markdown), sort_order |
| `positions` | ministry_id, name, sort_order |
| `ministry_members` | person_id, ministry_id, is_leader (default false); unique (person, ministry) |
| `person_positions` | person_id, position_id; unique pair |
| `locations` | name, sort_order |
| `event_categories` | name, is_worship (default false), default_visibility |
| `program_item_types` | name, sort_order |
| `events` | title, category_id, location_id, starts_at, ends_at, notes, visibility (`visibility_level`: public \| members \| team), status (`event_status`: scheduled \| cancelled), cancel_reason, series_id (uuid, nullable) |
| `program_items` | event_id, position (int order), title, type_id, starts_at (timestamptz), ends_at (nullable), description, visibility |
| `songs` | title, artist, hymnal_number, default_key, notes, links (jsonb array of `{label,url}`) |
| `program_item_songs` | program_item_id, song_id (nullable), free_title (nullable), position, key, notes; CHECK exactly one of song_id / free_title |
| `assignments` | event_id, program_item_id (nullable), position_id, person_id, status (`assignment_status`: pending \| confirmed \| declined), responded_at |

SQL helpers (`security definer`, `stable`, `search_path = public`):
`current_person_id()`, `is_admin()`, `is_leader()` (leader of any ministry),
`is_leader_of(ministry_id)`, `can_edit_ministry(ministry_id)`,
`is_assigned_to(event_id)`, `can_view_event(event_id)`, `can_view_item(item_id)`.

RLS for this slice:
- Logged-in users read `ministries`, `positions`, `locations`,
  `event_categories`, `program_item_types`, `songs`, `ministry_members`,
  `person_positions`.
- `people`: everyone logged in reads `id, name` (expose a view
  `people_public(id, name)`); full row (phone, email) only for self, leaders,
  admin.
- `events` / `program_items` / `program_item_songs`: read when
  `can_view_event` / `can_view_item`. Anonymous read only for `public`
  events (prepare it; the public agenda page comes later).
- `assignments`: logged-in users read all (name + position + time are
  needed for the team list and overload warnings); a person may **update
  only `status` and `responded_at` of their own rows**; insert/delete only
  `can_edit_ministry(position's ministry)`.
- Writes to everything else: admin only (seed runs as owner).
- Trigger on `auth.users` insert: link to `people` by lowercase email
  (set `people.user_id`).

**Done when:** `npx supabase db push` applies cleanly; a quick SQL check as
an anon role cannot read `people` or non-public events.

## Step 2 — Seed (`supabase/seed.sql`)

Use exactly the data in `docs/SEED.md` (from the community's real program).
The celebration is **Saturday 17 Oct 2026** (and a second one on 24 Oct) so
"Agora / A seguir" can be tested tomorrow morning; times in
`America/Sao_Paulo`, stored as UTC (`'2026-10-17 10:03 America/Sao_Paulo'::timestamptz`).

**Done when:** `npx supabase db push --include-seed` loads it; the Supabase
table editor shows the 16 program items, 6 songs, ~20 assignments.

## Step 3 — Auth

- `/entrar`: email field → "Enviar link de acesso" (magic link, `emailRedirectTo`
  `/auth/callback`). If `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN=true`, also show
  "Entrar com senha (desenvolvimento)".
- `/auth/callback` route exchanges the code for a session.
- Signed-out users visiting app pages go to `/entrar`. Signed-in users with
  no linked `people` row see: "Seu acesso ainda não foi liberado. Fale com a
  liderança."
- Header shows the person's first name and "Sair".

**Done when:** you can log in with a dashboard-created test user whose
email matches a seeded person, see your name, and log out.

## Step 4 — Domain functions + tests (`src/lib/domain/`)

Pure functions, no Supabase imports, each with Vitest tests:
- `itemEndTimes(items)` → each item's end = its `ends_at` or the next item's start.
- `currentAndNext(items, now)` → `{ current, next }` ("Agora" / "A seguir");
  before the first item: current null, next = first; after the last: both null.
- `deriveSetlist(items)` → songs in program order, numbered.
- `groupTeamByMinistry(assignments)` → ordered groups for "Equipe escalada".
- `formatDate`, `formatTime` (pt-BR, `America/Sao_Paulo`): "sábado, 17 de outubro", "10:03".
- `assignmentStatusLabel(status)` → "Pendente" / "Confirmado" / "Recusado".

**Done when:** `npm test` passes with cases for edges (empty program, now
exactly at a start time, last item, medley of 2 songs).

## Step 5 — `/calendario`

Upcoming events (from today, 8 weeks), grouped by day, as `EventCard`s:
date line, title (Fraunces), time range, location, Sábado badge for worship
events, "Cancelado" style for cancelled ones. Toggle "Só os meus" filters to
events where I have an assignment (removed after Step 7: Minhas escalas does
this job; see DECISIONS.md). A worship card links to `/celebracoes/[id]`.

**Done when:** the seeded events show in order with correct local times;
"Só os meus" works for the logged-in test user.

## Step 6 — `/celebracoes` and `/celebracoes/[id]` (the heart of the slice)

- `/celebracoes`: upcoming worship events (cards). (Changed after Step 7: the
  tab is now "Celebração" and shows today's or the next celebration; see
  DECISIONS.md.)
- `/celebracoes/[id]` (match the mockup "Celebração (membro)"):
  1. Header: Sábado badge, date, time range, title, location; button
     "Baixar cronograma" (opens the browser print dialog). "Copiar p/
     WhatsApp" is not shown until Slice 2 (no disabled buttons).
  2. If I am assigned: "Você está escalado" card with my positions, status,
     my ministry's **Orientações** (collapsible), Confirmar / Recusar.
  3. **Cronograma**: `ProgramTimeline`, items I can see (team-only items
     only for the team), time · title · songs/keys · people. "Agora" (brass
     bar, brass-tint) and "A seguir" computed with `currentAndNext` on the
     day; past items in `stone`. Client component re-renders every 30 s.
     Dev override `?agora=HH:MM`.
  4. **Equipe escalada**: grouped by ministry, names with status icon.
  5. **Músicas do dia**: derived setlist with key box and the song's links.
- Print stylesheet: hide header/nav/buttons, black on white, program +
  team + songs on one or two pages.

**Done when:** on 17 Oct (or with `?agora=10:05`) Louvor 1 shows "Agora" and
Louvor 2 "A seguir"; a non-team user does not see the 09:30/09:40 preparation
items; print preview looks like a clean bulletin.

## Step 7 — `/minhas-escalas`

My upcoming assignments grouped by event (Próximas / Anteriores tabs),
position, status badge, guidelines link, Confirmar / Recusar as a Server
Action that updates only my row (RLS enforces it; the action re-checks).
After confirming, the badge changes without a full reload.

**Done when:** confirming as the test user changes the status, and the change
shows in the celebration's Equipe escalada; trying to update someone else's
assignment through the API fails (RLS).

## Step 8 — Polish and check

360 px wide: no horizontal scroll, touch targets ≥ 44 px, focus visible
(brass ring), status = icon + word. Empty states in pt-BR. Run `lint`,
`typecheck`, `test`, `build`. Update `CLAUDE.md` commands and
`docs/DECISIONS.md`.

**Done when:** all four commands pass and the 3 pages work on a phone-sized
window.

(Changed in Step 8: `/` became **Início** — welcome with my ministries and
escalas waiting for my answer, the next event, and an Avisos empty state —
and the Avisos tab is hidden until Slice 4, because it led to a 404. Nav:
Início, Celebração, Calendário, Minhas escalas. See DECISIONS.md.)
