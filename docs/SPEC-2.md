# SPEC — Slice 2: "Planning a celebration"

Goal: a leader plans next Saturday **inside the app**, without SQL or the
Supabase dashboard: create the event (or a weekly series), get the program
from the template, adjust items, pick songs with keys, assign people with
warnings, publish it, and send it on WhatsApp. Members see it in the pages
that already exist (Início, Celebração, Calendário, Minhas escalas).

Starting point: `docs/STATUS.md` (Slices 1 and 1.5). Read `CLAUDE.md` first.
Build with `/feature 2.N`. First update `CLAUDE.md` → "Current milestone".

## Decisions taken for this slice (change them here if you disagree)

| Question | Decision |
| --- | --- |
| Members see a program while it is still being planned (STATUS open problem) | **Draft / published.** A new event's program starts as a **rascunho**: members see the event in the calendar and "Programação em preparação" on the celebration page; the team, leaders and admin see the draft with a "Rascunho" banner. "Publicar programação" makes it visible to everyone. Changes after publishing appear right away (no re-publish). |
| Who creates a Celebração | Any leader and admin (same as other events). The creator becomes the **organizer**. |
| Template times | The 16 items of `docs/SEED.md`, as offsets from 09:30. Confirm with the community before the first real use; editing the template screen comes in Slice 6, so for now a change is a migration. |
| Momento CASA | Kept as its own item type, as in the old app. Rename later if needed (it is data, not code). |
| Avisos tab (STATUS open question) | Stays on Início until Slice 4. |
| RLS has no automated tests (STATUS open problem) | Slice 2 adds the first **writes** by leaders, so add a small **RLS check script** (Step 2.2). It runs by hand against the dev project, not in `npm test`. This is an exception to "Vitest only for domain functions"; record it in `DECISIONS.md`. |
| Reordering program items | **↑ ↓ buttons**, no drag and drop. Simpler to build, works well on phones. |
| Changing one item's time | Does **not** move the others. A separate "Mover os seguintes" can come later if people ask. |

## Out of this slice
Louvor month/year grid, Escalas gerais grid, Pessoas screens, Mídia area,
announcements, public agenda, file uploads, comments, emails, template
editor, month view in management, drag and drop.

---

## Step 2.0 — Schema additions (one new migration)
- `program_templates` (name, category_id) and `program_template_items`
  (template_id, position, offset_minutes from the event start,
  duration_minutes nullable, title, type_id, visibility, description).
- `event_categories.default_template_id`.
- `events.organizer_id` (→ people), `events.created_by` (→ people),
  `events.program_published_at timestamptz null` (null = rascunho).
- `unavailability` (person_id, starts_on date, ends_on date, note).
- Reference data (in the migration, inserted by name, like Slice 1.5): the
  template "Sábado — Celebração" with the 16 items of `docs/SEED.md`, linked
  to the Celebração category (found by name). Demo events in `seed.sql` get
  `program_published_at = now()` so the dev app looks the same as today.
- RLS (reuse the existing helpers: `is_member`, `is_admin`, `is_leader`,
  `can_edit_ministry`, `can_view_event`, `can_view_item`…):
  - Create events: `is_leader()` or admin. Edit/cancel an event and its
    program structure (`program_items`): its organizer or admin.
  - `can_view_item` also hides **program items** of an unpublished event
    from people who are not on the team, not leaders and not admin.
  - `songs` and `program_item_songs` write: `can_edit_ministry(Louvor)`.
  - `assignments` insert/delete: `can_edit_ministry(position's ministry)`
    (the existing update guard for answers stays).
  - `unavailability`: a person manages their own rows; leaders and admin read
    all rows **without** the note column (a view `unavailability_dates`).
  - Templates: read for members, write for admin.

**Done when:** `db push` applies on dev; the template exists with 16 items;
the dev app looks unchanged.

## Step 2.1 — Domain functions + tests
In `src/lib/domain/` (`domain-test` skill):
- `generateSeries(start, end, rule, until)` — rules `none | weekly |
  biweekly | monthly_nth_weekday` (e.g. "1º sábado"; a month without a 5th
  Saturday is skipped); max 12 months; local dates in
  `America/Sao_Paulo`, returned as UTC instants.
- `selectScope(seriesEvents, fromEventId, 'this' | 'following')`.
- `findLocationConflicts(event, others)` — same location, overlapping
  times; cancelled events never conflict; touching edges (12:00–14:00 and
  14:00–16:00) don't conflict.
- `instantiateTemplate(templateItems, eventStart)` → program items with real times.
- `checkOverload(person, newAssignment, assignmentsOfThatDay)` →
  `none | same_day | overlapping` + what and where; ignores declined
  assignments and cancelled events.
- `checkUnavailable(person, date, unavailabilityRows)`.
- `programReadiness(event, items, songs, assignments)` → the "Falta para
  sábado" list (Louvor item without song, item with an empty position, not
  published).
- `buildWhatsAppText(…)` — format in Step 2.7.

**Done when:** tests cover normal, empty and boundary cases plus the tricky
one for each rule; total tests still green.

## Step 2.2 — RLS check script
`scripts/check-rls.ts` (run with `npx tsx scripts/check-rls.ts`), using the
dev project and the dashboard test users' passwords from `.env.local`
(`RLS_TEST_*` variables, never committed). It signs in as each user and
prints ✓/✗ for about 12 statements, e.g.:
- Victor (member) cannot insert an event; cannot update Beatriz's assignment.
- Beatriz (Louvor leader) can add a song to a program; cannot assign Recepção.
- Juliana (Recepção leader) can assign Recepção; cannot change songs.
- Victor cannot read program items of an unpublished celebration he is not on.
- Anonymous cannot read `people` or non-public events.

**Done when:** all lines print ✓ on dev, and the script is listed in
`CLAUDE.md` → Commands ("run after any policy change").

## Step 2.3 — Management shell `/gestao`
- Layout from the mockups: desktop sidebar (Calendário, Programação,
  Escalas gerais, Pessoas · ÁREAS: Louvor, Mídia e Comunicação · ADMIN:
  Configurações); on phones a simple stacked list. Items not built yet show
  an "Em breve" page, never a broken link.
- Entry point: a **"Gestão"** card on Início and a link in the header menu,
  only for leaders and admin.
- Others opening `/gestao` see "Área restrita às lideranças".
- On `/celebracoes/[id]`, editors (organizer, admin, Louvor leaders for
  songs) see **"Editar programação"** → the editor of Step 2.5.

**Done when:** Beatriz reaches `/gestao` from Início; Victor sees the
restricted message.

## Step 2.4 — `/gestao/calendario`
Mockup "Gestão · Calendário". Week view (default) and a simple list of the
next 8 weeks.
- **+ Novo evento:** title, category (fills visibility and template),
  location, date, start and end, visibility, recurrence (Não repete /
  Semanal / Quinzenal / Mensal no mesmo dia da semana, até [data]). Shows a
  location **conflict warning** (amber, never blocks) before saving.
- A Celebração created here copies the template into `program_items`, as a
  rascunho.
- Click an event → Abrir programação · Editar · Cancelar.
- Edit / cancel on a series asks **"Só este evento"** or **"Este e os
  seguintes"**. Cancel asks for a reason; cancelled events stay visible,
  struck through.

**Done when:** you create a weekly Celebração from Sat 31 Oct until mid
December; 7 events appear, each with 16 items; cancelling 7 Nov "Este e os
seguintes" asks a reason and strikes them through on `/calendario` too.

## Step 2.5 — `/gestao/programacao` and the program editor
Mockup "Gestão · Programação do evento".
- List: upcoming events with badges "Rascunho", "Falta música", "Vaga
  aberta" (from `programReadiness`).
- Editor `/gestao/programacao/[eventId]`: rows with time, title +
  description, type, visibility, people, songs. Add item, edit inline,
  ↑ ↓, remove (confirm). Structure editable by organizer + admin; others see
  it read-only with "Somente leitura".
- Right panel: **Falta para sábado** (from `programReadiness`) and the team
  by ministry.
- **"Publicar programação"** (primary button while draft) → sets
  `program_published_at`; afterwards the banner says "Publicada em …".

**Done when:** you add an item, reorder it, change a time and publish; as
Victor the celebration page shows "Programação em preparação" before
publishing and the full program after.

## Step 2.6 — Songs: repertoire basics + picker
- `/gestao/louvor` with only the **Repertório** tab for now: search
  (accent-insensitive, title, artist, hymnal number), create/edit song
  (title, artist, hymnal number, default key, links label + URL, notes).
  Edit: Louvor leaders + admin.
- **Song picker** (mockup "Seletor de música") on any program item: search,
  results with "última vez" and "×N", key for this day (default = song key),
  "Adicionar '…' ao repertório" (quick-create, title only), "Usar '…' só
  neste dia (avulsa)". Several songs per item (medley), ↑ ↓.
- "Do repertório" references appear automatically; "Só deste dia" is a note
  field for now (files in Slice 6).

**Done when:** Beatriz adds "Tu és" (G) + "Águas Purificadoras" (A) to
Louvor 2 of 31 Oct, creates a new song from the picker, and both show in
Músicas do dia.

## Step 2.7 — Assignments in the editor + unavailability
- Event-wide team section and "+ Pessoa" on each item.
- Picker: choose the position (grouped by ministry; only ministries the user
  can edit are selectable), then the person: people who can fill that
  position (`person_positions`), alphabetical, plus "Mostrar todas as
  pessoas". People without login are listed normally.
- **Warnings only** (never block, never suggest, never reorder): "Já escalado
  neste dia · Mídia · Filmagem", "Horários coincidem", "Indisponível de 20 a
  27 out".
- New assignments are `pending`; remove asks for confirmation.
- Members: **"Marcar indisponibilidade"** in `/minhas-escalas` (date range +
  optional note, list with remove).

**Done when:** assigning Kadu to Vocal and Filmagem on 31 Oct shows
"Horários coincidem" and still saves; Juliana cannot pick a Louvor position;
an unavailability marked by Victor shows as a warning to Beatriz.

## Step 2.8 — Share on WhatsApp
"Copiar p/ WhatsApp" on the editor and, for leaders, on `/celebracoes/[id]`:

```
*Celebração · sábado, 31 de outubro*
Salão principal · 09:50–12:25

*Cronograma*
10:00 Abertura com oração — Alexandre
10:03 Louvor 1 — Sede (D)
…

*Equipe escalada*
Louvor: Beatriz, Andréa, Kadu, Rennan
Banda: Victor, Abimael, Manu
Recepção: Juliana · Epokids: Adilza

Confirme no app: https://canto-epopeia.vercel.app/minhas-escalas
```
WhatsApp shows `*text*` as bold. Only public items (no preparation items).
In the team list, people with a phone get a WhatsApp icon link (`wa.me`)
with: "Oi, {nome}! Você está escalado(a) em {função} na Celebração de
{data}. Confirme no app: {link}".

**Done when:** the pasted text looks right in a WhatsApp chat with yourself,
and the `wa.me` link opens a chat with the message filled in.

## Step 2.9 — Polish, check, status
Phone width (the editor table may scroll inside its own box, never the
page), pt-BR empty states, `lint` / `typecheck` / `test` / `build`,
`scripts/check-rls.ts` all ✓. Update `CLAUDE.md`, `docs/DECISIONS.md`,
`docs/ROADMAP.md` (Slice 2 ✔), and write the Slice 2 section of
`docs/STATUS.md`. Push to `main` → Vercel deploys → run the new migration on
**prod** (`supabase link` to prod, `db push`, link back to dev).

**Done when:** a real leader plans the next real Saturday in production.
