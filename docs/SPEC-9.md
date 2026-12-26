# SPEC — Slice 9: "The year's agenda"

> Built on 2026-12-26. Kept as the reason behind the choices; what exists is in
> `FEATURES.md`.

Goal: at the start of the year the leadership opens Canto in a meeting, plans
the whole year as **proposals**, and publishes it. During the year everyone
sees **when a space is in use**, leaders leave **notes** on the calendar, and
each meeting keeps its **pauta, ata and decisões** where they can be found.

The first new feature of the approved direction (`PRODUCT.md`). It comes after
Slice 8, so its screens are built once, in the new design. The drawings are in
the page "Agenda da liderança" of the approved design (`DESIGN.md`).

Written from `main` at the end of Slice 7. Check it against the code at the end
of Slice 8 before Step 9.0. Build with `/feature 9.N`, one step per thread.

## What already exists

- `/calendario`: Lista · Semana · Ano (print, filters, "+ Novo evento" on a
  day), recurrence up to 12 months, edit / cancel / delete with scope.
- Location conflicts: checked on save against `event_slots`, amber list and
  "Salvar mesmo assim". They warn and never block.
- "Reservado": `event_slots` (members) and `public_slots` (visitors).
- Private events (Liderança, Ministério) with guests (`event_guests`).
- Any leader creates events; the organizer and admin edit them; any leader
  edits a fixed celebration. A plain member creates nothing.
- Missing: a **month** view, proposals, use of a space without an event, periods of several
  days (`eventTimesOnDay` ends an event on the day it starts), notes, minutes.

## Decisions taken for this slice

Rows marked **(L)** are the developer's own words or picks. The others are
defaults that follow from them: change them here if you disagree.

| Question | Decision and why |
| --- | --- |
| Who books and frees a space | **(L)** Any leader. A plain member only when given that access. |
| Does the app block? | **(L)** Never a leader. It warns, asks to confirm, and tells whoever made the restriction. The rule "conflicts warn, never block" stays. |
| Who sees the use of a space | **(L)** Every member, with the reason and who booked it: the point is that everybody knows. Private **events** stay "Reservado". Visitors see "Reservado" for both. |
| How a proposal is stored | A column, `events.proposed_at` (null = confirmed), **not** a third `event_status`. Many screens and jobs read "not cancelled" as "it happens"; a new status would show proposals to members wherever one was missed. |
| Who sees a proposal | Leaders and admin, within the event's own visibility. Guests and members see nothing, not even "Reservado": it doesn't take the place yet. |
| Who edits a proposal | **Any leader** who sees it, because in the planning meeting one person types for everybody. Once published, organizer + admin, as today. |
| Who is the organizer | "Responsável" in the form of a proposal (a leader; default: me). Otherwise whoever types in the meeting would own the whole year. |
| Who publishes | Any leader: all the proposals on screen or the ones picked. Publishing sends no aviso and no email. |
| Escalas on a proposal | None until it is published, so nobody is called to something that may not happen. |
| Views of the agenda | **(L)** Lista, Semana, Mês and Ano, above all for management. Members get the same four: the calendar is one for everyone, and only what each person may see and do changes. |
| Which view opens first | Mês for leaders and admin, because they plan by month; Lista for members, the easiest to read on a phone. A link with `?vista=` always opens that view. |
| Celebrations | Never proposals: the fixed schedule makes them, as today. |
| Several days | Events and space bookings may last up to 31 days. No recurrence together with several days. Celebrations stay on one day. |
| Which events have pauta and ata | Any event that isn't a celebration, through "Adicionar pauta". No new behavior flag on categories. |
| Who reads the pauta | Whoever the private event is for (its level, guests, organizer, admin). On a Membros or Público event: organizer, guests, people assigned, admin. |
| Who reads the ata | The people listed as participants, guests, the organizer, who writes it and the admin; every leader when the organizer turns on "Aberta à liderança". |
| Who writes the ata | The organizer, one person they pick ("Quem faz a ata") and the admin. |
| A closed ata | Its text, participants and decisions can't change, not even by the admin. A correction is an **adendo** with name and date. An event with a closed ata is cancelled, never deleted. |
| Decisions | Text, optional responsible, optional date. **No status, reminders or task list**: that would be another product. |
| Participants | Only the ata's list of who was there. No attendance reports (out of scope in `CLAUDE.md`). |
| Address | The menu says "Agenda" (Slice 8); the route stays `/calendario`, because `/agenda` is the public page. |

## Out of this slice

The Saturday page, Mensagem and program changes; the ministry form and "Quem
pode o quê"; confirming an escala by personal link; Canto Diário; task
tracking; outside people asking for a space.

---

## Step 9.0 — Schema

New migrations only, each table with RLS in the same file. **Ask the
developer before applying on dev.** Never on prod.

- `events`: `proposed_at timestamptz`, `decision_id` (nullable, `on delete set
  null`). A CHECK keeps a proposal `scheduled`; a guard refuses proposals that
  are fixed celebrations or have escalas.
- `space_booking_kind` enum: `use` (Uso do espaço) | `restriction` (Período
  restrito).
- `space_bookings`: kind, reason (required), starts_at, ends_at (after the
  start, at most 31 days), created_by, decision_id (nullable).
  `space_booking_locations`: booking × location, at least one.
- `access_grants`: person × area (`access_area` enum, only `spaces` for now),
  granted_by, granted_at. The admin writes. The ministries-and-access stage
  adds more areas here.
- `calendar_notes`: body (at most 500 characters), starts_on, ends_on,
  created_by. Leaders read and add; the author and admin edit and delete.
- `meeting_records` (one per event): secretary_id, body (markdown lite),
  open_to_leaders, closed_at, closed_by. `meeting_topics` (pauta: event,
  position, title, added_by), `meeting_participants` (event × person),
  `meeting_decisions` (event, position, text, responsible_id, due_on),
  `meeting_addenda` (event, body, author, created_at; insert only).
- Helpers: `can_book_spaces()` (leader, admin, or a `spaces` grant),
  `can_view_topics(e)`, `can_view_minutes(e)`, `can_write_minutes(e)`.
- `space_bookings` RLS: members read; `can_book_spaces()` inserts a `use`;
  only leaders and admin insert a `restriction`; leaders and admin change or
  free any booking; a member with the grant only their own.
- `publish_proposals(ids)` (security definer, leaders and admin, only
  proposals the caller can see): all or nothing.
- A participant who can't see the event becomes its guest in the same call.
- Guards for a closed ata, and a restrictive delete policy on its event.

**Every `security definer` function skips RLS, so each needs the proposal
rule by hand.** Go through the whole list: `can_view_event`,
`visibility_allows`, `can_view_item`, `can_view_program`, `can_edit_event`,
`public_events`, `public_event`, `public_slots`, `public_program`,
`public_attachments`, `attachment_visible`, `assignments_on_day`, the avisos
triggers, `log_deleted_event`, and the view `event_slots`.

- `event_slots` and `public_slots` also return the bookings. `event_slots`
  gains `kind` and `proposed`; proposals only reach leaders.
- Two new `system_kind` values, each aimed at one person:
  `over_restriction` ("Marcaram um evento no período que você restringiu")
  and `space_freed` ("Liberaram o espaço que você reservou").

**Done when:** the migrations apply on dev; as a member and as a visitor, no
table, view or function returns a proposal.

## Step 9.1 — Domain functions and tests

- `planning.ts`: `canSeeProposal`, `canEditProposal`, `proposalsToPublish`,
  `planSummary` ("23 propostas, 2 com conflito").
- `spaces.ts`: `canBook`, `canFree`, `bookingProblem` (end before start, no
  place, no reason, over 31 days), `overlapsRestriction`.
- `spanByDay(startsAt, endsAt)`: the days an entry covers in São Paulo time,
  with the hours of each. Lista, Semana, Mês and Ano all use it.
- `meetings.ts`: who reads and writes pauta and ata, `minutesProblem` before
  closing, `searchDecisions` (accents and case ignored).
- WhatsApp: `buildAgendaWhatsAppText` (a month, only what every member may
  see) and `buildMeetingWhatsAppText` (title, date, decisions).
- Extend `seriesConflicts` to bookings and proposals.

**Done when:** tests cover a retreat from Friday to Sunday crossing a month,
midnight, a proposal over a restriction, a member with and without the grant,
and a closed ata.

## Step 9.2 — RLS check

`scripts/check-rls.mts`: a member can't read a proposal through any path of
9.0; a leader edits another leader's proposal, and can't once it is
published; a member can't book, and can with the grant, only their own; a
leader frees anyone's; only participants read the ata; nobody changes a
closed one; a leader who isn't a participant can't see its decisions.

**Done when:** all ✓, old checks included.

## Step 9.3 — Four views: Lista, Semana, Mês, Ano

- **Mês** (`?vista=mes&mes=2027-03`): whole weeks, Sunday to Saturday, with
  the Saturday column highlighted. Each day shows its first entries with time
  and title, then "+2", which opens the day. ‹ › and "Hoje".
- Leaders get "+" on a day, as in Ano, and the same filters (category,
  ministry, "Ocultar celebrações").
- On phones a day cell is too narrow for titles: it shows marks and a count,
  and the chosen day's list sits below the month.
- One control, in the same order in every view, that keeps the date and the
  filters when the view changes: Mês of March opens Semana in March.
- Domain, with tests: `monthGrid(month)` (4 to 6 weeks), `dayOverflow`, the
  date kept between views. Print of the month: A4 landscape, one page.

**Done when:** the same event is found in the four views; going round the
four comes back to the same month; at 360 px nothing scrolls sideways.

## Step 9.4 — Several days, and uses of a space

- Event form: "Vários dias" shows an end date and hides recurrence.
- **"+ Uso do espaço"**, next to "+ Novo evento": Lugar, Dia, Das / Até,
  Motivo, with quick picks (Limpeza, Arrumação, Preparação). One screen, no
  category, program or visibility.
- **"Período restrito"**, in the same form for leaders: several places and
  days.
- They show in Lista, Semana, Mês and Ano with icon, reason and who booked.
  **Liberar** asks first, like Cancelar.
- Conflict list: restrictions on top, with reason and author, then
  "Marcar mesmo assim".
- The admin gives "Pode reservar espaços" in the person's panel in Pessoas.

**Done when:** at 360 px a leader books a cleaning in under 5 fields; a
member sees it with its reason; a visitor sees "Reservado".

## Step 9.5 — Planning the year

- In Ano and Mês, leaders get **"Planejar"** (`?planejar=1`): each new event is a
  proposal, with a dashed outline and the word "Proposto" (never the outline
  alone). The short form stays open after saving, for the next event.
- "Mostrar só propostas" and the summary line on top.
- **"Publicar agenda"**: the list by month, all ticked, conflicts first;
  untick what waits; confirm. Then "18 eventos publicados".
- One proposal can also be published or deleted on its card.
- "Copiar agenda do mês p/ WhatsApp".

**Done when:** 20 proposals across the year, two in conflict, are published
except one; a member sees nothing before and 19 after.

## Step 9.6 — Notes on the calendar

- "+ Apontamento" (leaders): one day or a period, and the text.
- Lista, Semana, Mês and Ano show it as a note, clearly not an event, with the
  author. Never for members, never in the members' print or WhatsApp text.
- The celebration page and its program editor show the day's notes to leaders.

**Done when:** a note on a Saturday shows on that celebration for a leader,
and nowhere for a member.

## Step 9.7 — Reuniões: pauta e ata

- `/calendario/[id]/reuniao`: one page in three parts, **Pauta**, **Ata**,
  **Decisões**. "Adicionar pauta" on the event creates it.
- Before: whoever reads the pauta adds topics; the organizer orders them
  (drag, or ↑ ↓).
- During: participants (suggested from guests and assigned), notes, decisions
  one per line. Saves by itself and always shows "Salvo às 20:14" or the
  error. When someone else changed the text since it was opened, it says so
  and keeps both, never overwrites in silence.
- After: **"Encerrar ata"** asks first and explains that it locks. Then
  "+ Adendo", "Aberta à liderança", print, "Copiar resumo p/ WhatsApp".

**Done when:** a whole meeting is recorded on a phone, closed, corrected by
an adendo, and a leader who wasn't there can't open it until it is opened.

## Step 9.8 — Decisões

- `/calendario/decisoes` (leaders and admin): the decisions I may see, newest
  first, search, link to the meeting.
- "Criar evento" and "Restringir período" from a decision, already filled in
  and linked back ("Decidido em 12 de janeiro").

**Done when:** "ceia" and "CÉIA" find the same decision; the event shows where
it was decided.

## Step 9.9 — Polish

Every role over every changed page, 360 px, dark, print of the year. `lint`,
`typecheck`, `test`, `build`. `CLAUDE.md`, `STATUS.md`, `DECISIONS.md` and
`docs/deploy/SPEC-9-DEPLOY.md`.

## To confirm with the developer before Step 9.0

1. Should the admin read every ata, including a small reserved meeting?
   Default: yes, as everywhere in Canto.
2. Who gives a member the access to book spaces: only the admin (default), or
   any leader?
