# SPEC — Slice 3: "Celebrações and the year"

Goal: the **Celebração is always there**. Every Saturday morning already has
its celebration, built from a configurable template, without anyone
creating it or setting up a recurrence; leaders only adjust the program and
staff it, then publish. A dedicated page lists the celebrations, upcoming
and past, so the history is easy to find. The leadership plans and checks
the **whole year** in one view, with every event and meeting. And an event
created by mistake can be **deleted**.

Starting point: `docs/STATUS.md` (end of Slice 2). Read `CLAUDE.md` first.
Build on the branch `slice-3` with `/feature 3.N`. Before starting, check
this SPEC against the code (ROADMAP, "Between slices", step 6).

## Decisions taken for this slice (change them here if you disagree)

| Question | Decision |
| --- | --- |
| How the Saturday celebrations exist (developer, 2026-10-19) | A **fixed schedule** ("Celebração, todo sábado, 09:30–12:25, Salão principal, Público, modelo 'Sábado — Celebração'") is configuration. The app keeps a real event for **every Saturday of this year and the next** (about 100 rows), each with its program copied from the template. Real rows, not "virtual" ones: assignments, songs and history need an event to point to, and every page already reads events. |
| Who creates them | Nobody by hand. A database function, `ensure_fixed_events()`, creates the missing ones. It runs in the migration (so dev and prod are filled at once) and every day from the existing Vercel cron. It is idempotent: running it twice creates nothing new. |
| Structure vs people (developer) | The structure rarely changes; the people change every week. A change to **one** Saturday is made on that celebration (program editor). A change for **all** future Saturdays is made in the template ("Modelo da Celebração"), then "Aplicar às próximas" updates the future celebrations **nobody has touched yet**; the touched ones are listed, never overwritten. |
| What "touched" means | The program was edited (items or songs), or someone was assigned. Tracked by `events.program_edited_at`, set by a trigger. |
| Who edits a celebration (developer: "a leader can edit directly the celebration") | **Any leader and admin** edit a celebration's structure and publish it. Ministries still staff only their own positions (Slice 2 rule). Other events keep "organizer + admin", **extra celebrations too** (developer, 2026-10-19: only the fixed Saturdays are open to every leader). |
| Who edits the template and the fixed schedule | **Admin.** Times and location changes also reach the untouched future celebrations; the weekday (Saturday) is fixed in this slice. |
| Visibility (developer: the rule continues) | Unchanged: each celebration starts as a **rascunho**; members see the date and "Programação em preparação" until a leader publishes it. |
| A Saturday without celebration (camp, special event) | **Cancel** it with a reason ("Sem celebração: acampamento"); it stays in the list, struck through. Fixed celebrations are never deleted, because the generator would create them again. **"Reativar"** undoes a cancel (any event). |
| Extra celebrations (another day, e.g. a baptism on a holiday) | Admin, on the Celebrações page: **"+ Celebração extra"** (date and times), from the same template. "Celebração" leaves the category list of "+ Novo evento". |
| Celebrations already created in Slice 2 (dev) | The migration links an existing celebration on a Saturday to the fixed schedule instead of creating a second one. One celebration per Saturday, guaranteed by a unique key. |
| Deleting an event (developer: "if it was miscreated") | **Excluir** removes the event and everything under it (program, songs used, assignments, guests). Allowed for the **organizer and admin**, on events that are **not fixed celebrations**. If the event is in the past or someone already answered an escala, only the **admin** can delete, after a question that says what will be lost. On a series: "Só este evento" or "Este e os seguintes". Cancel stays the normal way to call an event off. |
| Year view (developer: the leadership closes the year agenda at its start) | `/calendario?vista=ano`, for **everyone** with the usual visibility ("Reservado" for private events). 12 months, every event and meeting, celebrations as one row of Saturday marks per month. Leaders also see each celebration's state (publicada, rascunho, falta gente, falta música, cancelada). A **print** version for the leadership meeting. |
| Celebrations page | `/celebracoes` becomes the **list** (the next or today's on top, then upcoming, then past by year). The current single view moves to `/celebracoes/[id]`, which already exists. The "Celebração" tab in the bottom nav keeps opening this list. |

## Out of this slice
People screens and ministry grids (Slice 4), a weekday other than
Saturday or several fixed schedules in the UI (the table supports it, the
screen doesn't), other templates' editor, notifications about deleted or
cancelled events (Slice 6), exporting the year to a spreadsheet.

---

## Step 3.0 — Schema additions (one or more migrations)
- `fixed_schedules`: name, category_id, weekday (0–6), start_time,
  end_time, location_id, visibility, template_id, active. Seed row (in the
  migration, by name): "Celebração de sábado", Celebração, 6, 09:30, 12:25,
  Salão principal, `public`, "Sábado — Celebração".
- `events.fixed_schedule_id` (→ fixed_schedules, null for normal events) and
  `events.fixed_date date`; unique (`fixed_schedule_id`, `fixed_date`).
- `events.program_edited_at timestamptz`, set by triggers on
  `program_items`, `program_item_songs` and `assignments` changes
  (insert/update/delete) of that event. Generated rows start with null.
- Function `ensure_fixed_events(until date default <31 Dec of next year>)`,
  security definer, idempotent: for each active fixed schedule and each
  matching weekday from today to `until`, create the event (status
  scheduled, rascunho, no organizer) and copy the template (reuse the logic
  of `create_events`). Returns how many were created. Called at the end of
  the migration.
- **Link existing celebrations first:** before generating, set
  `fixed_schedule_id` / `fixed_date` on scheduled Celebração events that
  fall on a Saturday at the schedule's start time (earliest one per date
  wins; others stay normal events and are listed in the migration notice).
- Function `apply_template_to_untouched(schedule_id)`, admin only: for
  future events of that schedule with `program_edited_at is null`, replace
  the program with the template and update times/location from the
  schedule; returns updated and skipped counts.
- RLS and helpers:
  - `can_edit_event(event)`: for fixed events, any leader or admin;
    otherwise as today (organizer or admin). Check `events_guard_lines`
    still lets leaders change only their lines on non-fixed events.
  - `fixed_schedules`: read for members, write for admin.
  - **Delete** on `events`: organizer or admin, never when
    `fixed_schedule_id` is set; when the event started already or has an
    answered assignment (`confirmed` or `declined`), admin only.
    `on delete cascade` for program items, songs used, assignments,
    guests (check each foreign key; change only what's needed).
  - `delete_events(ids)`: one transaction for a series scope, caller's
    rights.
  - "Reativar": `status` back to `scheduled`, `cancel_reason` cleared, same
    rights as cancelling.

**Done when:** `db push` on dev creates the Saturdays through 31 Dec 2027
(about 62 new events), links the existing Slice 2 celebrations without
duplicates, and running `select ensure_fixed_events()` again returns 0.

## Step 3.1 — Domain functions + tests
In `src/lib/domain/` (`domain-test` skill):
- `fixedDates(weekday, from, until)` — local dates in `America/Sao_Paulo`.
- `isProgramTouched(event)` and `splitForTemplateUpdate(events)` →
  `{ toUpdate, skipped }`.
- `canDeleteEvent(viewer, event, answeredCount, now)` → `allowed |
  admin_only | fixed | not_allowed`, with the reason for the question.
- `deletionSummary(event, counts)` → the text "Serão excluídos: 16 itens
  da programação, 4 músicas e 7 escalas (2 já respondidas)".
- `yearAgenda(events, slots, year, filters)` → 12 months with events by
  day, celebrations as one row of marks, private events as "Reservado".
- `celebrationState(event, readiness)` → `publicada | rascunho |
  falta_gente | falta_musica | cancelada` (reuse `programReadiness`).
- `celebrationList(events, today)` → `{ current, upcoming, pastByYear }`
  (today's celebration counts as current all day, like Slice 1).

**Done when:** tests cover a year starting on a Saturday, 31 Dec, a
cancelled Saturday, a touched vs untouched celebration, each delete case,
and an empty year.

## Step 3.2 — RLS check script
Add to `scripts/check-rls.mts`, e.g.:
- Juliana (a leader) edits a fixed celebration's item ✓; edits a normal
  event she doesn't organize ✗.
- Victor (member) cannot edit or publish a celebration ✗; reads a draft's
  items ✗.
- Nobody deletes a fixed celebration ✗ (also admin, through RLS).
- The organizer deletes their future event with no answers ✓; with an
  answered escala ✗; the admin ✓.
- A leader cannot write `fixed_schedules` or call
  `apply_template_to_untouched` ✗; the admin can ✓.

**Done when:** all lines (old and new) print ✓ on dev.

## Step 3.3 — The daily generation
- The daily cron calls `ensure_fixed_events()` (keep `/api/health` for the
  keep-alive; add the call there or a second route with the same
  `CRON_SECRET` check: one daily cron is enough on Vercel Hobby). It needs
  no secret key: the function is security definer and can be called by the
  server with the cron secret check in front.
- `seed.sql` (dev only): stop creating celebrations by hand where the
  generator now does it; keep the demo program, songs and assignments on
  the two seeded Saturdays (17 and 24 Oct), linked to the fixed schedule.
- "+ Novo evento": Celebração is no longer a category choice.

**Done when:** deleting one future untouched celebration directly in SQL
and running the cron route brings it back; the event form doesn't offer
Celebração.

## Step 3.4 — Celebrações page (`/celebracoes`)
- Top: **today's or the next celebration** as a large card (date, "Mensagem
  com …", "Louvor com …", my part if any, state for leaders) → its page.
- **Próximas:** the next 8 Saturdays as cards; leaders see the state chip
  (Rascunho, Publicada, Falta gente, Falta música, Cancelada) and
  "Editar programação"; members see published ones normally and drafts as
  "Programação em preparação". "Ver mais" loads 8 more.
- **Anteriores:** by year (`?ano=2026`), newest first, month headings; each
  past celebration opens its page with program, team and songs as they
  were (history).
- Admin: **"+ Celebração extra"** (date, start, end; location and
  visibility from the schedule; template copied; organizer = admin).
- Desktop: cards in 2–3 columns (DESIGN rule 8); motion as usual.

**Done when:** the tab shows the list with the next Saturday on top; a past
celebration opens with its full history; as Victor, a draft shows only
"Programação em preparação".

## Step 3.5 — Editing and cancelling a celebration
- On a fixed celebration, every leader sees "Editar programação" (the Slice
  2 editor) and "Publicar programação".
- **"Sem celebração neste sábado"** = Cancelar with a reason; the card and
  the year show it struck through. **"Reativar"** on any cancelled event
  (organizer/admin; leaders on fixed celebrations).
- The editor shows a quiet line on fixed celebrations: "Celebração fixa ·
  criada a partir do modelo. Alterações aqui valem só para este sábado."

**Done when:** Juliana changes an item's time on 31 Oct only; cancelling 7
Nov with "acampamento" and reactivating it both work.

## Step 3.6 — Modelo da Celebração (admin)
Route `/gestao/configuracoes/celebracao` (the first real page of
Configurações; the rest stays "Em breve").
- **Horário fixo:** start and end time, location, visibility (weekday shown
  as "Todo sábado", not editable here).
- **Programação do modelo:** the template items with the same editing as
  the program editor (time as offset from the start, title, type,
  visibility, needed position, "Precisa de música", ↑ ↓, add, remove).
  Reuse the editor's components in a "template" mode.
- **"Aplicar às próximas celebrações"**: shows "N celebrações futuras sem
  alterações serão atualizadas; M já foram alteradas e ficam como estão"
  with the list of the M dates, then runs `apply_template_to_untouched`.
- Saving the template alone never changes existing celebrations.

**Done when:** the admin adds an item to the template, applies it, and only
the untouched Saturdays get it; 31 Oct (edited in 3.5) is listed as
skipped.

## Step 3.7 — Excluir evento
- In the event menu (calendar, Programação list, editor): **Excluir**, only
  where `canDeleteEvent` allows. Fixed celebrations show "Cancelar"
  instead, never Excluir.
- The question names the event and the loss (`deletionSummary`) and needs a
  second click on "Excluir definitivamente" (danger button, DESIGN rule 3).
  Past events or events with answers: the admin sees the same question with
  the answered count in bold.
- Series: "Só este evento" or "Este e os seguintes" (`delete_events`).
- After deleting, go back to where the user came from with "Evento
  excluído" (status message).

**Done when:** the organizer deletes a test meeting created by mistake;
deleting a series "este e os seguintes" removes only those; a leader who
isn't the organizer sees no Excluir; the 24 Oct celebration offers only
Cancelar.

## Step 3.8 — Year view (`/calendario?vista=ano`)
- `SegmentedLinks` in Calendário: **Lista · Semana · Ano**. Year selector
  (‹ 2026 ›), today's month highlighted.
- 12 month blocks (desktop: 3–4 columns; phones: one column, scrolled to
  the current month). Each block: the **celebrations row** (one mark per
  Saturday; leaders see the state with icon + word on focus/hover and for
  screen readers, never color alone; members see "Celebração"), then the
  other events by date: day, time, title, category chip, location;
  cancelled struck through; private ones as "Reservado".
- Filters (leaders and admin): category, ministry (events with that
  ministry's visibility or assignments), "Ocultar celebrações".
- Click an event → its page or editor (by access); leaders: "+ Novo evento"
  on a day opens the form with that date.
- **"Imprimir ano"**: A4 landscape, two pages at most, one block per month,
  no navigation or buttons (DESIGN "Print").

**Done when:** 2027 shows all 52 Saturdays plus the seeded meetings; the
filter "Reunião" leaves only meetings; the print preview fits two A4
pages; Victor sees private events as "Reservado".

## Step 3.9 — Polish, check, status, deploy guide
360 px and desktop widths, motion on the new screens, pt-BR empty states,
`lint` / `typecheck` / `test` / `build`, `check-rls.mts` all ✓. Update
`CLAUDE.md` (domain model: fixed schedules, deletion rule, celebration
editing; pages: `/celebracoes` list, year view, Configurações ›
Celebração), `docs/DECISIONS.md`, `docs/ROADMAP.md` (Slice 3 ✔) and the
Slice 3 section of `docs/STATUS.md`. `docs/deploy/SPEC-3-DEPLOY.md`: the
migrations (they **generate the Saturdays on prod**: structural data, not
real people, so it fits "prod stays empty until the roadmap ends"), the
cron change, and a smoke test that deletes only what it creates.

**Done when:** every check above passes on dev and the deploy guide is
complete, ready to run.
