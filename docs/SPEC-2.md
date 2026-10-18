# SPEC — Slice 2: "Planning a celebration"

Goal: a leader plans next Saturday **inside the app**, without SQL or the
Supabase dashboard: create the event (or a weekly series), get the program
from the template, adjust items, pick songs with keys, assign people with
warnings, publish it, and send it on WhatsApp. Members see it in the pages
that already exist (Início, Celebração, Calendário, Minhas escalas).

Starting point: `docs/STATUS.md` (Slices 1 and 1.5). Read `CLAUDE.md` first.
Build with `/feature 2.N`. Checked against the code on 2026-10-18 (ROADMAP,
"Between slices", step 6); the fixes are in the steps and the table below.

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
| Moving an event (date or time) | Its program items move **by the same amount**. On a series, "Este e os seguintes" can change time, title, location and visibility, not the date. |
| What "Falta para sábado" checks (developer, 2026-10-18) | Each template item can name the **position it needs** (`needed_position_id`, e.g. Oração da oferta → Dízimos e Ofertas · Oração da oferta) and whether it **needs a song** (`needs_song`). Both are copied into `program_items` and editable per event. A needed position is filled by someone not declined in it, on the item or event-wide. A new per-item setting, approved by the developer. |
| Which events start as rascunho | Only events created **from a template** (today: Celebração). Other events are created published: they have no program to plan. |
| A draft, seen from outside the team | Header + "Programação em preparação"; Cronograma, Equipe and Músicas hidden. RLS hides items and songs; assignments stay readable by members (overload warnings need them). |
| Navigation (developer, 2026-10-18) | **One navbar on the left of every page**, filtered by access; no separate Gestão menu (Step 2.3). |
| Calendar for leaders (developer, 2026-10-18) | **One `/calendario` for everyone**; leaders and admin create and manage events there. No `/gestao/calendario`. |
| Private events (developer, 2026-10-18) | Event levels: **Público**, **Membros**, **Liderança** (today's `team`: all leaders + admin) and the new **Ministério** (one ministry's members and leaders + admin). At both private levels, the people **assigned** to the event and its **guests** ("Convidados", e.g. someone called to one leadership meeting) see it too. The organizer and admin always see their events. Members who can't see an event still see **"Reservado"** with its time and place. Seeing an event never gives management rights: those stay with leaders (create) and organizer + admin (edit, cancel). |
| Mensagem and Louvor on the card (developer, 2026-10-18) | Cards and the celebration header show **"Mensagem com {pregador} — {tema}"** and **"Louvor com {grupo} · {formato}"** (Step 2.8). The preacher is read from the sermon assignment (`positions.is_sermon`, a new setting approved by the developer), never typed twice; groups (e.g. Ministério EON, the invited Vocal Livre) and formats (Acústico, Banda) are configurable lists. Identification only: assignments by position stay as they are. On public events these may be public, the preacher's name included. |
| Team in the WhatsApp text (developer, 2026-10-18) | **By position**, one line each, in ministry then position order: `Louvor · Vocal: Andréa, Kadu, Rennan`; just `Recepção: Juliana` when the position has the ministry's name. Declined people are left out. |

## Out of this slice
Louvor month/year grid, Escalas gerais grid, Pessoas screens, Mídia area,
announcements, public agenda, file uploads, comments, emails, template
editor, month view in management, drag and drop.

---

## Step 2.0 — Schema additions (one new migration)
- `program_templates` (name) and `program_template_items` (template_id,
  position, offset_minutes from the event start, duration_minutes nullable,
  title, type_id, visibility, description, **needed_position_id**,
  **needs_song**). No `category_id` on templates: the category points to its
  template, never both ways.
- `event_categories.default_template_id`.
- `events.organizer_id` (→ people), `events.created_by` (→ people), both
  defaulting to the current person, and `events.program_published_at
  timestamptz null` (null = rascunho). The column is added with `default
  now()` and the default then dropped, so **existing events (dev and prod)
  stay published** and new ones start as rascunho. (The seed's events use
  `on conflict do nothing`, so changing only `seed.sql` would not reach them.)
- `program_items.needed_position_id` (→ positions) and `program_items.needs_song`.
- `unavailability` (person_id, starts_on date, ends_on date, note).
- `unaccent` extension and `search_songs(q)`: accent-insensitive match on
  title and artist, or the hymnal number; returns "last sung" and "times
  sung" (scheduled events that already started). Security invoker, so RLS
  applies. Used by Step 2.6.
- Reference data (in the migration, inserted by name, like Slice 1.5): the
  template "Sábado — Celebração" with the 16 items of `docs/SEED.md` and their
  needed positions / songs (as in the seed's item-linked assignments), linked
  to the Celebração category (found by name). `seed.sql` also sets
  `program_published_at` on its demo events (for fresh databases), an
  organizer (Beatriz on 24 Oct) and the demo items' needed positions / songs.
- RLS (reuse the existing helpers: `is_member`, `is_admin`, `is_leader`,
  `can_edit_ministry`, `can_view_event`, `can_view_item`…):
  - Create events: `is_leader()` or admin. Edit/cancel an event and its
    program structure (`program_items`): its organizer or admin
    (`can_edit_event`). Delete stays admin-only.
  - New helper `can_view_program(event_id)`: published, or admin, leader or
    assigned. Both `can_view_item` and the `program_items` read policy use
    it, so **program items** of an unpublished event are hidden from people
    who are not on the team, not leaders and not admin. (The policy keeps
    checking the row's own columns: a function that looks the item up again
    can't see a new row inside its own `INSERT … RETURNING`.)
  - `songs` (insert/update) and `program_item_songs` write:
    `can_edit_ministry(Louvor)` (`can_edit_worship()`).
  - `assignments` insert/delete by `can_edit_ministry(position's ministry)`:
    **already in place** since Slice 1, with the update guard for answers.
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
- `instantiateTemplate(templateItems, eventStart)` → program items with real
  times, needed positions and needs-song copied.
- `checkOverload(person, newAssignment, assignmentsOfThatDay)` →
  `none | same_day | overlapping` + what and where; ignores declined
  assignments and cancelled events.
- `checkUnavailable(person, date, unavailabilityRows)`.
- `programReadiness(event, items, songs, assignments)` → the "Falta para
  sábado" list (mockup): item that needs a song and has none ("Louvor 3 sem
  música"), needed position not filled ("Oração da oferta sem
  responsável"), pending answers ("Rennan ainda não confirmou"), not
  published.
- `buildWhatsAppText(…)` — format in Step 2.9.
- `buildWaMeUrl(phone, text)` — digits only, adds 55 to Brazilian numbers
  without a country code; null for a phone that can't be used.

**Done when:** tests cover normal, empty and boundary cases plus the tricky
one for each rule; total tests still green.

## Step 2.2 — RLS check script
`scripts/check-rls.mts`, run with `node --env-file=.env.local
scripts/check-rls.mts` (Node 22 runs TypeScript itself: no `tsx`, no new
dependency; `.mts` = ES module). It uses the dev project and the dashboard
test users' passwords from `.env.local` (`RLS_TEST_*` variables, never
committed). Before this step the developer creates dev logins for Victor,
Juliana and Débora. For the draft check, the script signs in as the admin,
creates a temporary unpublished celebration and deletes it at the end. It
signs in as each user and prints ✓/✗ for about 12 statements, e.g.:
- Victor (member) cannot insert an event; cannot update Beatriz's assignment.
- Beatriz (Louvor leader) can add a song to a program; cannot assign Recepção.
- Juliana (Recepção leader) can assign Recepção; cannot change songs.
- Victor cannot read program items of an unpublished celebration he is not on.
- Anonymous cannot read `people` or non-public events.

**Done when:** all lines print ✓ on dev, and the script is listed in
`CLAUDE.md` → Commands ("run after any policy change").

## Step 2.3 — Navigation: one navbar, filtered by access
(Changed by the developer during the step: one navbar for every page
instead of a separate Gestão menu; see DECISIONS 2026-10-18.)
- A **navbar on the left of every app page**: Início, Celebração,
  Calendário, Minhas escalas for everyone; GESTÃO: Programação, Escalas
  gerais, Pessoas · ÁREAS: Louvor, Mídia e Comunicação for leaders and
  admin · ADMIN: Configurações for admins. ☰ in the header: desktop =
  icons + names ↔ icons only (remembered); phones = a drawer from the left,
  next to the bottom nav. Items not built yet show an "Em breve" page,
  never a broken link. No Gestão card, header link or `/gestao` home page.
- Who leads what comes from one cached `getAccess()` in `src/lib/auth.ts`
  (admin, ministries I lead, edits Louvor / Mídia), next to
  `requirePerson()`.
- Others opening a `/gestao/…` page see "Área restrita às lideranças".
- On `/celebracoes/[id]`, editors (organizer, admin, Louvor leaders for
  songs) see **"Editar programação"** → the editor of Step 2.5.

**Done when:** Beatriz sees the Gestão and Áreas items in the navbar and
opens them; Victor sees only the members' pages, and the restricted message
on a `/gestao/…` URL.

## Step 2.4 — Events on `/calendario`, private events
(Rewritten by the developer's decisions of 2026-10-18: one calendar for
everyone, and private events. See the decisions table.)

**Who sees an event** (`visibility_allows`, RLS; admin always sees all):

| Level (code) | UI | Sees the details |
| --- | --- | --- |
| `public` | Público | everyone, no login |
| `members` | Membros | any member |
| `team` | **Liderança** on events (chip: lock "Liderança"); still **Equipe** on program items | leaders of any ministry + admin + assigned + guests + the organizer |
| `ministry` *(new)* | Ministério (chip: lock + the ministry's short name, e.g. "Louvor") | that ministry's members and leaders + admin + assigned + guests + the organizer |

"Members of a ministry" = a `ministry_members` row **or** a position in it
(`person_positions`), the same rule as "Seus ministérios" on Início.
**Assigned** = has an assignment (a job) on the event. **Guests**
("Convidados") = people called to this event only, e.g. to one leadership
meeting: no position, no job, just allowed to see it.
Seeing an event gives **no** management rights: create = leaders + admin;
edit, move, cancel = organizer + admin; delete = admin (as today).

Migrations (`migration` skill):
1. **Enum value alone:** `alter type visibility_level add value 'ministry'`.
   Its own file, because Postgres can't use a new enum value in the same
   transaction that adds it.
2. **Event privacy + creation:**
   - `events.visibility_ministry_id` (→ ministries), with a CHECK: set
     exactly when `visibility = 'ministry'`. `ministry` is refused (CHECK)
     on `program_items`, `program_template_items` and
     `event_categories.default_visibility`: an item can't name a ministry,
     and is already capped by its event.
   - **`event_guests`** (event_id, person_id, added_by, created_at; primary
     key event + person). RLS: read by whoever can see the event; insert and
     delete by `can_edit_event` (organizer + admin).
   - Helpers `belongs_to_ministry(m)`, `is_guest_of(e)` and an updated
     `visibility_allows` (`team`: + organizer and guests; the new
     `ministry` branch with assigned people, guests and the organizer).
   - View **`event_slots`** (owner's rights, so it shows rows RLS hides):
     `id, starts_at, ends_at, location_id` of **scheduled** events only,
     for members (`is_member()`). It is how members see "Reservado" and how
     conflict warnings see private events. Cancelled events free the place,
     so they are not slots.
   - `create_events` SQL function (security invoker, so RLS still applies):
     events + copied template items + guests in **one transaction**, so a
     series never ends up half created.
   - Extend `scripts/check-rls.mts`: Nicolas (in no ministry) and Juliana
     (a leader of another ministry) can't read a Louvor-only event but read
     its slot; Victor (a Louvor member) reads it; the admin reads it; a slot
     has no title; Victor, added as a guest to a Liderança meeting, reads
     it, and can't add guests himself. (Corrected during the step: the
     seed has Victor in Louvor.)

Domain (`domain-test` skill):
- `canSeeEvent(viewer, event)`: the table above, as a pure function the UI
  uses to explain things (the real filter is RLS). Cases: each level, the
  organizer, admin, assigned person, guest, a position without membership.
- `calendarEntries(visibleEvents, slots)`: visible events plus "Reservado"
  entries for slots I can't see (no duplicates, in time order).
- `findLocationConflicts` (Step 2.1) gets the slots, so a private event also
  warns.

`/calendario` (one page for everyone):
- Members: what they can see, plus **"Reservado"** blocks (time + location;
  no title, category or people). The current list (next 8 weeks) and the
  mockup's week view ("Gestão · Calendário") as a toggle.
- Leaders and admin also get **+ Novo evento**: title, category (fills
  visibility and template), location, date, start and end, visibility
  (Público / Membros / Liderança / Ministério → ministry picker),
  **Convidados** (only for Liderança and Ministério: search people by name,
  accent-insensitive; people without login allowed; a series copies them
  to every date), recurrence (Não repete / Semanal / Quinzenal / Mensal no
  mesmo dia da semana, até [data]). Location **conflict warning** (amber,
  never blocks) before saving, also against "Reservado" slots. The person
  search is reused by the assignment picker of Step 2.7.
- A guest's calendar card shows "Você: Convidado(a)". Guests get no
  confirm/decline, no notification and no entry in Minhas escalas (later,
  if people ask; emails are Phase 2).
- A Celebração created here copies the template into `program_items`, as a
  rascunho.
- Moving an event moves its program items by the same amount.
- Click an event → Abrir programação · and, for its organizer and admin,
  Editar · Cancelar.
- Edit / cancel on a series asks **"Só este evento"** or **"Este e os
  seguintes"**. Cancel asks for a reason; cancelled events stay visible,
  struck through.

**Done when:** you create a weekly Celebração from Sat 31 Oct until mid
December; 7 events appear, each with 16 items; cancelling 7 Nov "Este e os
seguintes" asks a reason and strikes them through on `/calendario`.
Beatriz creates an Ensaio private to Louvor: Victor (a Louvor member) sees
its title, Nicolas sees "Reservado" with its time and place, the admin
sees it, and an event in the same place and time warns about the conflict.
A Liderança meeting with Victor as a guest: Victor sees it ("Você:
Convidado(a)"), Nicolas (a member, not a guest) sees "Reservado". (People
corrected during the step: in the seed Victor is in Louvor and Débora is a
leader.) `check-rls.mts` all ✓.

## Step 2.5 — `/gestao/programacao` and the program editor
Mockup "Gestão · Programação do evento".
- List: upcoming events with badges "Rascunho", "Falta música", "Vaga
  aberta" (from `programReadiness`).
- Editor `/gestao/programacao/[eventId]`: rows with time, title +
  description, type, visibility, people, songs. Add item, edit inline,
  ↑ ↓, remove (confirm). The item form also sets the needed position and
  "Precisa de música". Structure editable by organizer + admin; others see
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
  (`search_songs` from Step 2.0: accent-insensitive, title, artist, hymnal
  number), create/edit song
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

## Step 2.8 — "Mensagem com …" and "Louvor com …" on the card
(Developer, 2026-10-18.) **Identification only**: it never replaces the
assignments by position.

```
sábado, 31 de outubro
Celebração                                      [Sábado]
09:30–12:25 · Salão principal
Mensagem com Alexandre — A graça que sustenta
Louvor com Ministério EON · Acústico
```

- **Mensagem com …:** the preacher is **read from the event's assignments**
  (not declined) in the **sermon position**, never typed twice. Which
  position that is: `positions.is_sermon` (at most one; seed: Mensagem ·
  Mensagem). A guest preacher is a person with just a name, assigned like
  anyone. The theme: `events.message_theme` (text, optional on any event).
- **Louvor com …:** `events.worship_group_id` → `worship_groups` ("Grupos
  de louvor": name, sort order, active; the picker quick-creates
  "Adicionar '…'", e.g. an invited group like Vocal Livre) and
  `events.worship_format_id` → `worship_formats` ("Formato"; the migration
  seeds Acústico and Banda). Configurable lists; their Settings screen comes
  with the others in Slice 6.
- **Who edits:** the organizer and admin, as for any event column; also the
  sermon ministry's leaders for the theme, and Louvor leaders for the group
  and format. RLS lets those leaders update the event, and a guard trigger
  (like `assignments_guard_update`) lets them change only their own columns.
- **Public (developer):** on public events, the preacher's name, the theme
  and the group may be shown to visitors, to draw people (e.g. a well-known
  guest preacher): the only exception to "names are never public". The
  public pages come in Slice 4 (with a safe view then); in Slice 2 every
  page is for members.

Migration: `positions.is_sermon` (+ partial unique index), Mensagem ·
Mensagem marked; `events.message_theme`, `worship_group_id`,
`worship_format_id`; `worship_groups` and `worship_formats` (RLS: members
read, `can_edit_worship()` writes) + Acústico and Banda; the events update
policy + guard trigger. `seed.sql` (dev only): the groups Ministério de
Louvor Epopeia, Ministério EON and Vocal Livre, and a theme and group on 31
Oct. Extend `check-rls.mts`: Beatriz can set the group but not the theme;
Juliana can set neither.

Domain: `eventHighlights(event, assignments)` → the card lines. Cases:
"Mensagem com Alexandre — A graça que sustenta"; two preachers ("Mensagem
com Pedro e Débora"); no theme ("Mensagem com Alexandre"); a theme with
nobody assigned yet ("Mensagem — A graça que sustenta"); a declined
preacher left out; "Louvor com Ministério EON · Acústico"; only the group;
only the format ("Louvor · Acústico"); nothing set → no lines.

UI: the program editor's header gets "Tema da mensagem" (text), the
preacher read-only from the escala (or "Escalar" → the sermon item), and
"Grupo de louvor" + "Formato" pickers. `EventCard` (Calendário, Início,
Minhas escalas) and the `/celebracoes` header show the lines; the preacher
goes through `PersonName` (my own name highlighted). "Reservado" entries
show none of it.

**Done when:** on 31 Oct Beatriz sets "Ministério EON · Acústico" and the
admin writes the theme; Victor sees both lines on the calendar card and on
the celebration page; Juliana can change neither (RLS); a guest preacher
added as a person with just a name and assigned to Mensagem · Mensagem
shows as "Mensagem com …".

## Step 2.9 — Share on WhatsApp
"Copiar p/ WhatsApp" on the editor and, for leaders, on `/celebracoes/[id]`:

```
*Celebração · sábado, 31 de outubro*
Salão principal · 09:50–12:25
Mensagem com Alexandre — A graça que sustenta
Louvor com Ministério EON · Acústico

*Cronograma*
10:00 Abertura com oração — Alexandre
10:03 Louvor 1 — Sede (D)
…

*Equipe escalada*
Louvor · Ministração: Beatriz
Louvor · Vocal: Andréa, Kadu, Rennan
Louvor · Teclado: Victor
Louvor · Violão: Abimael
Louvor · Bateria: Manu
Recepção: Juliana
Epokids · Responsável: Adilza

Confirme no app: https://canto-epopeia.vercel.app/minhas-escalas
```
WhatsApp shows `*text*` as bold. The "Mensagem com …" and "Louvor com …"
lines (Step 2.8) appear only when set: `buildWhatsAppText` (Step 2.1) and
its tests get them. Only public items (no preparation items);
the time range runs from the first public item to the event's end. Team by
position (see the decisions table), declined people left out. Links use the
request's host (localhost in dev), so no new env var.
In the team list, people with a phone get a WhatsApp icon link (`wa.me`)
with: "Oi, {nome}! Você está escalado(a) em {função} na Celebração de
{data}. Confirme no app: {link}".

**Done when:** the pasted text looks right in a WhatsApp chat with yourself,
and the `wa.me` link opens a chat with the message filled in.

## Step 2.10 — Polish, check, status
Phone width (the editor table may scroll inside its own box, never the
page), pt-BR empty states, `lint` / `typecheck` / `test` / `build`,
`scripts/check-rls.mts` all ✓. Update `CLAUDE.md`, `docs/DECISIONS.md`,
`docs/ROADMAP.md` (Slice 2 ✔), and write the Slice 2 section of
`docs/STATUS.md`. Check that `docs/deploy/SPEC-2-DEPLOY.md` lists every
migration and setting of the slice; the developer runs it (migrations on
prod with `--db-url`, then `git push`, then the smoke test). Prod stays
without real data until the whole roadmap is done.

**Done when:** in dev, Beatriz (test leader) plans a test Saturday end to end
(event, program, songs, team, publish, WhatsApp text) and Victor sees it as a
member; then `SPEC-2-DEPLOY.md` runs cleanly on prod and the empty app works
there.
