# SPEC — Slice 2: "Planning a celebration"

Goal: a leader plans next Saturday **inside the app**, without SQL: create
the event (or a weekly series), get the program from the template, adjust
items, pick songs with keys, assign people with warnings, and send it on
WhatsApp. Members see it all in the Slice 1 pages.

Read `CLAUDE.md` first. Build one step at a time with `/feature 2.N`.
Before starting, update `CLAUDE.md` → "Current milestone" to Slice 2.

## Out of this slice
Louvor month/year grid, Escalas gerais grid, Pessoas screens, Mídia area,
announcements, public agenda, attachments upload, comments, email, drag and
drop (use ↑ ↓ buttons), month view of the year.

---

## Step 2.0 — Schema additions (one new migration)
- `program_templates` (name, category_id) and `program_template_items`
  (template_id, position, offset_minutes from event start, duration_minutes
  nullable, title, type_id, visibility, description).
- `event_categories.default_template_id`.
- `events.organizer_id` (→ people), `events.created_by`.
- `unavailability` (person_id, starts_on date, ends_on date, note).
- RLS: organizer + admin edit event and program structure; leaders create
  events; `program_item_songs` and `songs` writable by
  `can_edit_ministry(<Louvor>)`; `assignments` insert/delete by
  `can_edit_ministry(position's ministry)`; a person manages only their own
  `unavailability`; leaders read all unavailability (dates only, no note).
- Seed: template "Sábado — Celebração" = the 16 items of `docs/SEED.md` as
  offsets from 09:30, linked to the Celebração category.

**Done when:** push applies; the template exists with 16 items.

## Step 2.1 — Domain functions + tests
In `src/lib/domain/` (see the `domain-test` skill):
- `generateSeries(start, end, rule, until)` — rules `none | weekly |
  biweekly | monthly_nth_weekday` (e.g. 1st Saturday; if a month has no 5th
  Saturday, skip it); max 12 months; returns dates in local time, stored UTC
  (careful with daylight saving: Brazil has none now, but don't assume).
- `selectScope(series, fromEventId, 'this' | 'following')`.
- `findLocationConflicts(event, others)` — same location, overlapping
  times, ignores cancelled.
- `instantiateTemplate(template, eventStart)` → program items with real times.
- `checkOverload(personId, eventDay, newItemTimes, allAssignments)` →
  `none | same_day | overlapping` (+ what and where), ignoring declined and
  cancelled.
- `checkUnavailable(personId, date, unavailability)`.
- `buildWhatsAppText(event, program, team, songs)` — see format below.

**Done when:** tests cover normal, empty, boundaries, and the tricky case of
each rule (5th Saturday, back-to-back events that touch but don't overlap,
declined assignment ignored).

## Step 2.2 — Management shell `/gestao`
Layout with the desktop sidebar from the mockups (Calendário, Programação,
Escalas gerais, Pessoas · ÁREAS: Louvor, Mídia e Comunicação · ADMIN:
Configurações) and a simple stacked menu on phones. Only leaders and admin
enter; others get a friendly "Área restrita às lideranças". Pages not built
yet show "Em breve" (not a broken link).

**Done when:** Beatriz enters `/gestao`, Victor is redirected with the message.

## Step 2.3 — `/gestao/calendario`
Mockup "Gestão · Calendário". Week view (default) and a simple month list.
- **+ Novo evento** (dialog or sheet): title, category (sets default
  visibility and template), location, date, start/end, visibility,
  recurrence (none / semanal / quinzenal / mensal no mesmo dia da semana,
  até [date]). Shows a **location conflict warning** before saving (amber,
  never blocks).
- Click an event → menu: Abrir programação · Editar · Cancelar.
- **Editar / Cancelar** on a series asks "Só este evento" or "Este e os
  seguintes". Cancel asks for a reason; cancelled events stay visible.
- Creating a Celebração copies the template into `program_items`.

**Done when:** you create "Celebração" for Sat 31 Oct weekly until December;
8 events appear with programs; cancelling 7 Nov "este e os seguintes" asks a
reason and strikes them through.

## Step 2.4 — `/gestao/programacao` and `/gestao/programacao/[eventId]`
Mockup "Gestão · Programação do evento".
- List page: upcoming events; worship events flagged "Falta música",
  "Vaga aberta", "Programação vazia".
- Editor: items as rows (time, title + description, type, visibility,
  responsible people, songs); add item, edit inline, **↑ ↓** to reorder,
  remove (confirm). Changing one start time does **not** move the others
  (keep it simple and predictable; say so in a hint).
- Right panel: "Falta para sábado" checklist (computed), team by ministry.
- Structure edits only for organizer + admin; others see it read-only.

**Done when:** you add an item, reorder it, change a time, and the member
page `/celebracoes/[id]` shows the change.

## Step 2.5 — Songs: repertoire basics + picker
- `/gestao/louvor` with only the **Repertório** tab for now: list with
  search (accent-insensitive, hymnal number, artist), create/edit song
  (title, artist, hymnal number, default key, links label+URL, notes).
  Edit: Louvor leaders + admin.
- **Song picker** (mockup "Seletor de música") from any program item: search,
  results with last sung / times sung, key for this day (default = song
  key), "Adicionar '…' ao repertório" (quick-create), "Usar '…' só neste
  dia (avulsa)" (free title). Medleys: add several songs to one item, ↑ ↓.
- Library references ("Do repertório") show automatically; day-specific
  notes ("Só deste dia") are a text field for now (files in Slice 6).

**Done when:** Beatriz adds "Tu és + Águas" to Louvor 2 with keys G and A, and
a new song created from the picker appears in the repertoire.

## Step 2.6 — Assignments in the Programação editor
- Event-wide team section and a "+ Pessoa" on each item.
- Person picker: choose the position (grouped by ministry; only ministries
  the user can edit are selectable), then the person: people who can fill
  that position (`person_positions`), alphabetical, plus "Mostrar todas as
  pessoas". Never reorder or hide anyone because of warnings.
- **Warnings, never blocks, never suggestions:** "Já escalado neste dia
  (Mídia · Filmagem)", "Horários coincidem", "Indisponível de 20 a 27 out".
- New assignments are `pending`. Remove = confirm.
- Members: "Marcar indisponibilidade" in `/minhas-escalas` (date range +
  optional note).

**Done when:** assigning Kadu to Vocal and Filmagem on 17 Oct shows "Horários
coincidem" and still saves; a Recepção leader cannot assign Vocal.

## Step 2.7 — Share on WhatsApp
On `/gestao/programacao/[id]` and `/celebracoes/[id]` (leaders): "Copiar p/
WhatsApp" copies:

```
*Celebração · sábado, 17 de outubro*
📍 Salão principal · 09:50–12:25

*Cronograma*
10:00 Abertura com oração — Alexandre
10:03 Louvor 1 — Sede (D)
…

*Equipe escalada*
Louvor: Beatriz, Andréa, Kadu, Rennan · Banda: Victor, Abimael, Manu
Recepção: Juliana · Epokids: Adilza

Confirme em: <link do app>
```
(WhatsApp uses `*bold*`; emoji only in this shared text, never in the app
UI.) Each person in the team list gets a `wa.me` link with "Oi, {nome}! Você
está escalado(a) em {função} na Celebração de {data}. Confirme no app:
{link}" — only when the person has a phone.

**Done when:** the pasted text looks right in a WhatsApp chat with yourself.

## Step 2.8 — Polish and check
Phone width (the editor may scroll inside its table box, never the page),
pt-BR empty states, `lint` / `typecheck` / `test` / `build`, update
`CLAUDE.md`, `docs/DECISIONS.md`, and `docs/ROADMAP.md` (mark Slice 2 ✔).
