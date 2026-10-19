# Status — end of Slice 3 ("Celebrações and the year")

Date: 2026-10-19. Specs: `docs/SPEC.md` (Slice 1), `docs/SPEC-1.5.md`,
`docs/SPEC-2.md` (Steps 2.0–2.10) and `docs/SPEC-3.md` (Steps 3.0–3.9).
Decisions and their reasons: `docs/DECISIONS.md`. Production setup and
everyday rules: `docs/PRODUCTION.md`. This file is the starting point for
the next SPEC (see `docs/ROADMAP.md`, "Between slices").

**Slice 3 is built on dev, not deployed yet.** Steps 3.0–3.9 were built in
one go on 2026-10-19 without plan reviews (developer's request: "I will
review all at the end"), one commit per step on `slice-3`. Prod gets it
with `docs/deploy/SPEC-3-DEPLOY.md`, run by the developer after the review.

**Slice 2 is live.** Deployed to prod on **2026-10-19** by the developer with
`docs/deploy/SPEC-2-DEPLOY.md`: the 7 migrations, then `slice-2` merged into
`main` (`4ae46d2`) and pushed; Vercel built it and the smoke test passed.
Steps 2.6–2.10 were built without plan reviews (developer's request) and
reviewed as a whole before the deploy; the review added the desktop layout
and the motion system (DESIGN.md rule 8 and "Motion").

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

### Slice 3 — Celebrações and the year

The Celebração is always there: every Saturday through 31 Dec of next year
has its celebration, made from the Modelo da Celebração as a rascunho,
without anyone creating it. Any leader adjusts one Saturday's program and
staffs it, then publishes. The Celebração tab lists them (upcoming and
past by year), the calendar shows the whole year (and prints it), and an
event created by mistake can be deleted.

| Step | What exists |
| --- | --- |
| 3.0 Schema | `fixed_schedules` ("Celebração de sábado": Saturday 09:30–12:25, Salão principal, Público, template "Sábado — Celebração"); `events.fixed_schedule_id` + `fixed_date` (unique) and `program_edited_at` ("touched", set by triggers on items, songs and escalas); `ensure_fixed_events()` (idempotent, capped at 31 Dec of next year, callable without login for the cron); `apply_template_to_untouched()` (admin); `delete_events()`; any leader edits a fixed celebration (`can_edit_event`, a new update policy, `events_guard_lines`); `events_guard_fixed` keeps the schedule columns out of the API; delete policies (organizer before the start and without answers, admin always, a restrictive one: never a fixed celebration). The migration linked 17, 24 and 31 Oct and made 60 more Saturdays on dev |
| 3.1 Domain | `celebrations.ts` (fixedDates, isProgramTouched, splitForTemplateUpdate, celebrationState, celebrationList), `deletion.ts` (canDeleteEvent, scopeDeleteVerdict, deletionSummary), `year.ts` (yearAgenda), `template.ts` (clock times ↔ minutes from the start), `reactivateRows`, `fixedCelebrationChange`, `internalPath` / `withStatus`; `canEditEvent` lets leaders edit fixed celebrations. 452 tests in 21 files (80 new) |
| 3.2 RLS script | 13 new lines (fixed celebrations, schedule columns, deleting, template order, the cron's anonymous call); "Beatriz cannot delete an event" became "Juliana cannot delete Beatriz's event". 66/66 ✓ on dev |
| 3.3 Daily generation | `/api/health` (the daily cron) runs `ensure_fixed_events()` and answers `{ ok, created }`; the seed links its 17 and 24 Oct celebrations to the schedule (after removing an untouched generated copy) and finds them by id; "+ Novo evento" no longer offers Celebração (form and server) |
| 3.4 Celebrações | `/celebracoes` is a list: today's or the next one large, the next 8 ("Ver mais"), the past ones by year and month; leaders see the state chip and "Editar programação", members "Programação em preparação" on a draft; admin "+ Celebração extra" (`/celebracoes/nova`) |
| 3.5 Editing a celebration | every leader edits, publishes, cancels ("Sem celebração neste sábado") and reactivates a fixed celebration; its date and category stay; the editor says "Celebração fixa · criada a partir do modelo…"; Reativar (`/calendario/[id]/reativar`) for any cancelled event, with the location warning |
| 3.6 Modelo da Celebração | `/gestao/configuracoes` (the first real Configurações page) and `/gestao/configuracoes/celebracao`: Horário fixo, the template's program (the program's item form, ↑ ↓ with `set_template_order`), "Aplicar às próximas celebrações" with the counts and the skipped dates |
| 3.7 Excluir | "Excluir" on calendar cards, Programação list cards and the editor, where `canDeleteEvent` allows; `/calendario/[id]/excluir` with "Só este evento" / "Este e os seguintes", the loss ("Serão excluídos: …") and "Excluir definitivamente"; back with "Evento excluído" |
| 3.8 Year view | `/calendario?vista=ano`: 12 months, Saturday marks (state for leaders), the other events by day, "Reservado"; filters for leaders; "+" on days and months; "Imprimir ano" (A4 landscape) |
| 3.9 Polish | docs, the deploy guide's smoke test, a last RLS run |

### Slice 2 — Planning a celebration

A leader plans next Saturday inside the app: creates the event (or a
weekly series) on the one calendar, gets the program from the template,
adjusts items, picks songs with keys, assigns people with warnings,
publishes it and sends it on WhatsApp. Members see it on the pages that
already existed.

| Step | What exists |
| --- | --- |
| 2.0 Schema | Program templates ("Sábado — Celebração", 16 items, needed positions and songs), `events.organizer_id` / `created_by` / `program_published_at` (rascunho), `program_items.needed_position_id` / `needs_song`, `unavailability` + `unavailability_dates`, `unaccent` + `search_songs`, the Slice 2 RLS helpers and policies |
| 2.1 Domain | Series (weekly, biweekly, monthly nth weekday), edit scope, location conflicts, template copy, overload and unavailability, "Falta para…" (`programReadiness`), WhatsApp text and `wa.me` links |
| 2.2 RLS script | `scripts/check-rls.mts`: 53 statements as admin, Beatriz, Victor, Juliana, Débora, Nicolas and anonymous, all ✓ on dev |
| 2.3 Navigation | One navbar on every page, filtered by access (Gestão, Áreas, Admin); ☰ collapses it on desktop and opens a drawer on phones; "Em breve" for pages not built yet |
| 2.4 Events | `/calendario/novo`, `/[id]/editar`, `/[id]/cancelar` (recurrence, "Só este evento" / "Este e os seguintes", conflict warning, visibility Público / Membros / Liderança / Ministério, Convidados); "Reservado" and the week view (`?vista=semana`) |
| 2.5 Program editor | `/gestao/programacao` (badges Rascunho, Falta música, Vaga aberta) and `/gestao/programacao/[eventId]`: items with times, ↑ ↓, add, edit, remove, needed position and "Precisa de música", "Falta para sábado", "Publicar programação"; "Programação em preparação" for members on a draft |
| 2.6 Songs | `/gestao/louvor` with the Repertório tab (search, Nova música, Editar: title, artist, hymnal number, key, links, notes); the song picker on every program item (search with "última vez" and "×N", quick-create, avulsa, the day's key and note, "Do repertório", medley ↑ ↓) |
| 2.7 Assignments | "+ Pessoa" on each item and on "Equipe do evento" opens Escalar (my ministries' positions, who fills them or everyone, warnings "Horários coincidem", "Já escalado neste dia", "Indisponível de …", Remover with a question); "Marcar indisponibilidade" in Minhas escalas |
| 2.8 Lines | "Mensagem com … — tema" and "Louvor com … · formato" on every event card, Início, Minhas escalas and the celebration header; "Mensagem e louvor" in the editor (preacher from the escala, theme, group, format; each leader only their part) |
| 2.9 WhatsApp | "Copiar p/ WhatsApp" on the editor and, for leaders, on the celebration page; each team member's `wa.me` link with their personal message (leaders only) |
| 2.10 Polish | The editor and its side panel sit side by side only from 1280 px, and the table scrolls inside its own box when narrower; docs |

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

### Slice 3
- **Extra celebrations are ordinary events** (developer's answer in 3.0):
  only the fixed Saturdays are open to every leader; an extra one is edited
  by its organizer (the admin) and admin, and can be deleted.
- **Linking the Slice 2 celebrations, any time of the Saturday** (SPEC: at
  the schedule's start time): dev's 31 Oct was at 10:00, and the SPEC's rule
  would have made a second 31 Oct. Linked ones count as touched. On dev the
  migration made **60** Saturdays (the SPEC said about 62: 24 and 31 Oct
  were linked instead).
- **The states are English in code** (`published`, `draft`,
  `missing_people`, `missing_songs`, `cancelled`), Portuguese on screen (the
  SPEC wrote them in Portuguese): code identifiers stay English. One state
  per celebration, Falta gente before Falta música before Rascunho.
- **`splitForTemplateUpdate(events, now)` and `deletionSummary(counts)`**
  take what they need (the SPEC: `(events)` and `(event, counts)`); the
  delete summary also counts guests and, for a series, the events.
- **More than the SPEC:** the "Sábado" badge says "Celebração" on other
  days; a fixed celebration keeps its date and category; Reativar warns about
  the location; "+ Novo evento" takes `?data=`; `?ok=` messages after
  Excluir and Reativar; `set_template_order` (a second, small migration);
  `/gestao/configuracoes` became a page; the admin's extra celebration can
  have its own title.
- **Year view:** "+ Novo evento" is on each day that has events and on each
  month (the SPEC: "on a day"; empty days have no row). Marks are for fixed
  celebrations only; an extra celebration is a line. A category or ministry
  filter hides "Reservado".
- **Reativar is for one event** (no "Este e os seguintes").
- **Not checked by Claude Code:** the print preview of the year (no browser
  on this computer), and the screens at 360 px. Pages were fetched as the
  test users against a production build, and the delete action was called
  like the browser does.

### Slice 2
- **Forms are pages** (`/calendario/novo`, `…/editar`, `…/cancelar`), and
  the location conflict is checked on save with "Salvar mesmo assim"
  (Step 2.4). Not built: month view, location and category filters,
  "Reativar" a cancelled event.
- **Test people** differ from the SPEC's description: Victor is in Louvor
  and Débora leads Mídia in the seed; Nicolas (no ministry) and Juliana
  (another ministry's leader) check "Reservado".
- **↑ ↓ change the order, never the times** (Step 2.5); a new item goes in
  at its time.
- **Louvor area has only Repertório** (as the SPEC says). Not built in 2.6:
  song tags (no table yet), "Salvar no repertório" for an avulsa,
  highlighting the matched letters, deleting songs (SQL for now). The day's
  key is free text (for "G→A", "Em"). Nothing is created until "Adicionar
  música", also a quick-created song. The mockup's brass on quick-create and
  on "Só deste dia" became neutral (one accent per view).
- **`search_songs` returns notes and links too** (new migration), and
  **`set_song_order`** reorders a medley in one statement.
- **Escalar saves on the click** and stays open for the next person; other
  ministries' positions are hidden with a line saying why, not disabled.
  **`assignments_on_day`** (not in the SPEC) gives leaders the day's
  assignments with times, also on events they can't see, so the overload
  warning is complete; only person, position and times, never titles.
- **"Mensagem e louvor"**: the group is a select with "Outro grupo…" (the
  list is short) instead of a search picker; the editor shows it on
  celebrations and on events that already have a line. The lines show on
  draft events too. The seed puts a theme and group on **24 Oct** (the SPEC
  said 31 Oct, which the seed doesn't have).
- **WhatsApp**: where the browser can't copy (dev opened by IP on a phone,
  not HTTPS) the text opens selected for a manual copy, with "Abrir no
  WhatsApp". The seed has **no phones** (a made-up number could be a real
  stranger), so `wa.me` links need a phone set in SQL until Slice 3.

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

Migrations (applied to dev and prod):
`20261016180255_slice1_core.sql`, `20261016183206_require_linked_person.sql`,
`20261017020111_reference_data.sql`, then Slice 2:
`20261018174708_slice2_planning.sql`, `20261018214723_visibility_ministry.sql`,
`20261018214727_private_events.sql`, `20261018231100_program_order.sql`,
`20261018235000_song_picker.sql`, `20261019000000_assignments_on_day.sql`,
`20261019010000_event_highlights.sql`. Slice 3 (dev only until its deploy):
`20261019035638_fixed_celebrations.sql`, `20261019105857_template_order.sql`.

- **Enums:** `app_role` (admin | member), `ministry_area` (worship | media),
  `visibility_level` (public | members | team | ministry; `ministry` on
  events only), `event_status` (scheduled | cancelled), `assignment_status`
  (pending | confirmed | declined).
- **Tables:**
  - People and ministries: `people`, `ministries`, `positions` (+ `is_sermon`), `ministry_members`, `person_positions`, `unavailability`.
  - Settings: `locations`, `event_categories` (+ `default_template_id`), `program_item_types`, `program_templates`, `program_template_items`, `worship_groups`, `worship_formats`, `fixed_schedules` (Slice 3: "Celebração de sábado").
  - Events and program: `events` (+ organizer, draft, private levels, theme, group, format; Slice 3: `fixed_schedule_id` + `fixed_date`, unique, and `program_edited_at`), `event_guests`, `program_items` (+ needed position, needs song), `songs`, `program_item_songs`, `assignments`.
- **Views:** `people_public(id, name)` (names for members), `unavailability_dates` (dates without the note, leaders and admin), `event_slots` ("Reservado": time and place of scheduled events with a location).
- **SQL helpers:** `current_person_id`, `is_member`, `is_admin`,
  `is_leader`, `is_leader_of`, `can_edit_ministry`, `can_edit_worship`,
  `can_edit_sermon`, `can_edit_event`, `is_assigned_to`, `is_guest_of`,
  `belongs_to_ministry`, `event_visible`, `visibility_allows`,
  `can_view_event`, `can_view_item`, `can_view_program`,
  `has_answered_assignments` (Slice 3). `can_edit_event` also lets any
  leader edit a fixed celebration.
- **Functions (caller's rights unless noted):** `create_events`,
  `update_events` (a series in one transaction), `set_program_order`,
  `set_song_order`, `search_songs`, `assignments_on_day` (security definer,
  leaders and admin). Slice 3: `ensure_fixed_events` (security definer,
  anyone, idempotent, capped at 31 Dec of next year), `apply_template_to_untouched`
  (security definer, admin), `delete_events`, `set_template_order`, and the
  internal `copy_schedule_template` (no one may call it).
- **Policies on events (Slice 3):** "leaders edit fixed celebrations";
  "organizer deletes" (before the start, without answers); the restrictive
  "fixed celebrations are never deleted" (also admin).
- **Triggers:**
  - `assignments_guard_update`: a person answering may change only `status` and `responded_at`.
  - `events_guard_lines`: a leader who is not the organizer may change only the theme (sermon leaders) or the worship group and format (Louvor leaders); on a fixed celebration any leader is a full editor (Slice 3).
  - `events_guard_fixed` (Slice 3): only privileged code sets `fixed_schedule_id`, `fixed_date` and `program_edited_at` (it checks `current_user`, not `auth.uid()`).
  - `program_items_touch_event`, `program_item_songs_touch_event`, `assignments_touch_event` (Slice 3): mark the event touched (`program_edited_at`).
  - `on_auth_user_created`: links a new login to the `people` row with the same email.
- **Prod data:** reference rows, the developer (admin) and the leaders in
  `people.sql` (git-ignored). After the Slice 2 deploy also the template,
  the formats Acústico and Banda, and no worship groups (added in the
  editor). After the Slice 3 deploy: the fixed schedule and a rascunho
  celebration on every Saturday from the deploy day through 31 Dec 2027
  (structural, no people).
- **Dev data (2026-10-19):** 63 fixed celebrations (17, 24 and 31 Oct
  linked and touched, 60 generated and untouched); the cancelled Slice 2
  test "Celebração das Crianças" (24 Oct, 08:00) stays a normal event.

## Current routes

| Route | What |
| --- | --- |
| `/` | Início: "Olá, Nome", my ministries (+ Líder / Administrador), escalas waiting for my answer, next event (with "Mensagem com …"), Avisos (empty) |
| `/celebracoes` | The list (Slice 3): today's or the next celebration, the next 8 (`?proximas=`), the past ones by year (`?ano=`); state chips and "Editar programação" for leaders; "+ Celebração extra" for the admin |
| `/celebracoes/nova` | "+ Celebração extra" (admin): title, date, times; place, visibility and program from the Modelo |
| `/celebracoes/[id]` | One celebration, "‹ Voltar" (`?agora=HH:MM` in dev); "Programação em preparação" on a draft for people outside the team; for leaders "Copiar p/ WhatsApp" and the team's `wa.me` links; "Reativar" on a cancelled one |
| `/calendario` | Lista (8 weeks), Semana (`?vista=semana&semana=…`) or Ano (`?vista=ano&ano=…`, filters `categoria`, `ministerio`, `semCelebracoes`); "Reservado" for events I can't see; "+ Novo evento", Programação, Editar · Cancelar · Reativar · Excluir by access; `?ok=` messages |
| `/calendario/novo` (`?data=`), `/calendario/[id]/editar`, `/calendario/[id]/cancelar` | Event forms (leaders create, never a Celebração; organizer and admin, any leader on a fixed celebration, edit and cancel) |
| `/calendario/[id]/reativar`, `/calendario/[id]/excluir` | Reativar a cancelled event; Excluir one created by mistake (`?voltar=`) |
| `/minhas-escalas` | My escalas (`?anteriores=1`: last 3 months) and Indisponibilidade |
| `/gestao/programacao` | Next 8 weeks with Rascunho / Falta música / Vaga aberta, and Excluir where allowed |
| `/gestao/programacao/[eventId]` | The program editor: items, songs, Escalar, "Mensagem e louvor", "Falta para…", Publicar, Copiar p/ WhatsApp |
| `/gestao/louvor` | Louvor area, Repertório tab (`?q=` search, `?editar=<id>`) |
| `/gestao/configuracoes` | Admin: Modelo da Celebração and the lists still "Em breve" |
| `/gestao/configuracoes/celebracao` | Admin: Horário fixo, the template's program, "Aplicar às próximas celebrações" |
| `/gestao/escalas`, `/gestao/pessoas`, `/gestao/midia` | "Em breve" (catch-all `gestao/[...slug]`) |
| `/entrar` | Login by email code; password form in dev only |
| `/sem-acesso` | Logged in, but not linked to a person |
| `/api/health` | Daily cron: 401 without `Bearer ${CRON_SECRET}`, else runs `ensure_fixed_events()` and answers `{ ok: true, created }` |
| `/manifest.webmanifest`, `/icons/*`, `/apple-icon.png`, `/favicon.ico` | PWA manifest and icons |
| any other address | pt-BR "Página não encontrada" |

Server Actions (`src/lib/actions/`): `answerMyAssignments`, `addAssignment`,
`removeAssignment` (assignments.ts); `createEvents`, `updateEvents`,
`cancelEvents`, `reactivateEvent`, `deleteEvents` (events.ts);
`createExtraCelebration` (celebrations.ts); `saveFixedSchedule`,
`saveTemplateItem`, `moveTemplateItem`, `removeTemplateItem`,
`applyTemplate` (template.ts); `saveProgramItem`, `moveProgramItem`,
`removeProgramItem`, `publishProgram` (program.ts); `searchSongs`,
`saveSong`, `addSongToItem`, `updateSongUse`, `removeSongUse`, `moveSongUse`
(songs.ts); `markUnavailability`, `removeUnavailability`
(unavailability.ts); `saveEventLines`, `addWorshipGroup` (highlights.ts);
plus the login actions in `src/app/entrar/`. Data loaders
(`src/lib/queries/`): events, celebration, my-schedule, my-ministries,
event-form, programacao (editor, list, `loadAssignOptions`), repertoire,
highlights (`HIGHLIGHT_COLUMNS`), share (WhatsApp text and `wa.me` links);
Slice 3: celebrations (list, `loadFixedSchedule`), template, deletion,
year, and `event-writes` (location conflicts and the row mappers shared by
the event actions, server-only).

## Checks

### Slice 3 (2026-10-19)
- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
  `scripts/check-rls.mts` prints 66/66 ✓ on dev.
- **Database, on dev:** the migration linked 3 celebrations and made 60
  Saturdays through 25 Dec 2027 (all 52 of 2027), no duplicate day; a second
  `ensure_fixed_events()` returns 0; 20 permission and trigger checks as the
  test users in a rolled-back transaction (leaders edit fixed ones, nobody
  deletes them, a Louvor leader adding a song and a member answering still
  work, deleting cascades).
- **The cron route** (production build with a test secret): deleting the
  untouched 25 Dec 2027 in SQL and calling `/api/health` brought it back
  (`created: 1`, 16 items), a second call `created: 0`, a wrong secret 401.
- **The seed** runs again without duplicates, and on a simulated fresh
  database (rolled back) it replaces the generator's 24 Oct with its own.
- **Modelo:** as the admin through the API, a new template item applied
  reached the 60 untouched Saturdays and skipped 24 and 31 Oct; undone after.
- **Excluir, called like the browser does** (the Server Action with its
  id): Juliana is refused; Beatriz "Este e os seguintes" from the 2nd of a
  3-meeting series deletes 2 and goes back to `/calendario?ok=excluidos`.
  Test meetings removed after.
- **Pages fetched as the test users** (production build): the Celebrações
  list (Victor: "Programação em preparação"; Beatriz and the admin: states,
  "Editar programação"; the admin: "+ Celebração extra"), past year,
  "Ver mais"; Juliana's editor on 31 Oct (editable, "Celebração fixa",
  "Sem celebração neste sábado"); the calendar's Editar · Cancelar ·
  Excluir by user; Reativar and Excluir pages; the Configurações hub and
  Modelo (Beatriz: "Área restrita à administração"); the year 2027 (52
  marks), the Reunião filter, Victor's "Reservado".
- **For the developer, in a browser** (not possible here): the year's print
  preview (2 A4 pages, landscape); the new screens at 360 px; the dialogs
  ("Aplicar", Remover item on the template); clicking "+ Celebração extra",
  "Reativar", "Excluir definitivamente" and "Salvar horário". The SPEC's
  "Done when" lines: Juliana changes an item's time on 31 Oct; cancel 7 Nov
  with "acampamento" and reactivate it; add an item to the Modelo and apply
  it (31 Oct listed as skipped); delete a test meeting.
- **The dev server on port 3000 kept an old compile** of the editor while
  files changed fast: restart `npm run dev` before checking.

### Slice 2 (2026-10-18)
- `npm run lint`, `npm run typecheck`, `npm test` (372 tests in 17 files)
  and `npm run build` pass. `scripts/check-rls.mts` prints 53/53 ✓ on dev.
- **Pages rendered as the test users** against a production build on dev
  data (a script signs in and fetches each page): Repertório with search
  (Beatriz edits, Juliana reads with the lock), the editor (Beatriz: songs
  and Escalar; Juliana: Escalar for Recepção only, no song buttons),
  Minhas escalas with Indisponibilidade (Victor), the Mensagem / Louvor
  lines on Calendário and the celebration page (Victor), "Copiar p/
  WhatsApp" for leaders only, and a `wa.me` link once a test person had a
  phone (removed again). Calendário, Início, Celebração and Programação
  load for every role.
- **Not clicked through in a browser by Claude Code** (no browser in that
  session): the dialogs (song picker, Escalar), saving forms, the copy
  button and phone widths. These are the "Done when" checks of Steps
  2.6–2.10 for the developer:
  - Create the 31 Oct Celebração (`/calendario/novo`); as Beatriz, add
    "Tu és" (G) + "Águas Purificadoras" (A) to Louvor 2, quick-create a song,
    see both in Músicas do dia.
  - Assign Kadu to Vocal (Louvor 2) and Mídia · Filmagem: "Horários
    coincidem", and it still saves. As Juliana, only Recepção positions. As
    Victor, mark an unavailability; Beatriz sees "Indisponível de …".
  - On 31 Oct, Beatriz sets "Ministério EON · Acústico", the admin writes
    the theme; Victor sees both lines. A guest preacher (a person with just
    a name) assigned to Mensagem · Mensagem shows as "Mensagem com …".
  - Paste the WhatsApp text in a chat with yourself; give a test person
    your own phone (SQL) and open their `wa.me` link.
  - The editor and dialogs at 360 px (DevTools): no page scroll sideways.

### Slice 1.5 and 1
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

- **People, ministries and contacts only through SQL:** Pessoas, Escalas
  gerais and the rest of the Louvor area come in Slice 4. Until then a
  phone for `wa.me` is set in SQL.
- **Lists without a settings screen:** worship groups and formats,
  locations, categories and item types change by SQL or migration (groups
  can be added in the editor) until Slice 7; the Modelo da Celebração has
  its screen since Slice 3. Deleting songs or groups is SQL.
- **One fixed schedule on screen:** the table supports several, and the
  weekday stays Saturday; another fixed event (e.g. a weekly prayer
  meeting) would need the screen to list them.
- **"Aplicar às próximas" overwrites the place** of an untouched
  celebration whose place was changed by hand (only items, songs and escalas
  count as touched), and leaves its visibility as it was (the SPEC: times
  and place only).
- **The year view loads the whole year with every item and escala** (about
  60 events × 16 items) on each visit, for the states. Fine for one
  community; narrow it if it gets slow.
- **The year's print and the 360 px layouts were not seen in a browser** by
  Claude Code (see Checks).
- **Dev keeps a Slice 2 test event,** the cancelled "Celebração das
  Crianças" (24 Oct, 08:00): delete it with Excluir as admin when it gets in
  the way.
- **Avisos has no data:** the `announcements` table and editor come in Slice 5;
  the Avisos section stays on Início until then.
- **Logins depend on one Gmail account:** if its password changes, every app
  password stops working and no code is sent (Gmail `535`, see PRODUCTION.md
  item 4). Gmail also caps sending at about 500 emails a day, which is plenty
  for now.
- **Reference rows and template times are still the seed's values:** the
  real locations, categories, Saturday times and template items need
  confirming with the community (ROADMAP open questions). Since Slice 3 the
  admin changes the Saturday ones in the Modelo da Celebração and applies
  them.
- **Início loads 3 months of history** (`loadMySchedule`) to count the escalas
  waiting for an answer. Fine for ~10 users; narrow the query if it gets slow.
- **The editor loads everything for Escalar** (all active people, who fills
  which position, the day's assignments) on each visit by a leader. Small
  today (tens of rows).
- **Dark mode is ready in the tokens but has no switch** (Slice 7).
