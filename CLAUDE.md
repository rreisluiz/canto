# CLAUDE.md — Canto (Epopeia worship schedule and calendar app)

This file gives Claude Code the context it needs to work on this repository.
Keep it short and current: update it whenever a decision changes.

## What we are building

**Canto** is a web app (installable as a PWA on phones) for the **Epopeia**
Seventh-day Adventist community. It does two jobs:

1. **Community calendar** — every event in the community space (celebrations,
   rehearsals, meetings, events by people who borrow the space), with
   **location**, **recurrence**, **cancellation** and **visibility**, plus a
   **public agenda** so anyone can check if a space is free.
2. **Worship management** — the detailed program of each celebration (minute by
   minute), the team, the **repertoire** (songs library), songs with keys,
   assignments, ministry guidelines, files and comments.
3. **Announcements** — notices from leaders to the general public, to all
   members, or targeted to people by ministry, by event team, or individually.

The name: an *epopeia* (epic poem) is divided into *cantos*, and *canto* also
means "song" in Portuguese. Each celebration is one canto in the community's story.

Reference: the community's earlier static app
(https://comuniapp-celebracaoepopeia.lovable.app/) — use it for **content and
structure only** (item names, times, teams, guidelines), never for design.

## Core principle: configurable content, fixed behavior

The app must be **flexible without being rigid**. Rule of thumb:

- **Configurable (data in tables, edited in Settings):** event categories,
  program templates and their items/times, program item types, ministries,
  positions, ministry guidelines, locations, song tags, default visibility per
  category, worship groups and formats ("Grupos de louvor", "Formato").
- **Fixed (code, enums):** user roles, visibility levels, assignment status,
  event status, recurrence options. These change behavior and permissions, so
  they stay in code.
- Only **one behavior flag** exists on categories: `is_worship`. Do not add new
  behavior flags without asking the developer. Approved settings elsewhere:
  `ministries.area`, `program_items.needed_position_id` / `needs_song`, and
  `positions.is_sermon` (the position whose assignee is "Mensagem com …",
  Step 2.8; approved by the developer, 2026-10-18).
- Pickers are **search + select, never a dead end**: if the item does not exist,
  offer "Adicionar '…'" to quick-create it (title only, details later).
  Free text is allowed where a library item makes no sense (e.g. "(Instrumental)").

## Users and permissions

At most ~10 active users. Most only **read** the calendar and schedules, and
check their own assignments in "Minhas escalas".

| Role (code)        | UI (pt-BR)          | Can do                                                    |
| ------------------ | ------------------- | --------------------------------------------------------- |
| `admin`            | Administrador       | Everything, including Settings                            |
| ministry leader    | Líder de ministério | Manage assignments of their ministry; Louvor leader also manages repertoire and songs in programs. Stored in `ministry_members.is_leader` (person × ministry) |
| `secretary`        | Secretaria          | Registers people and edits their name, contacts, notes and photo (Pessoas); otherwise like a member or leader (Slice 4) |
| `member`           | Membro              | Read, "Minhas escalas", confirm/decline, unavailability, comment; own phone and photo in "Meu perfil" |
| (no login)         | Visitante           | Public agenda and public events only                      |

Any leader can create events. Global role is `admin` | `secretary` |
`member` (set by the admin); leadership is per ministry. People and teams
(developer, 2026-10-19): only Secretaria and admin register people and edit
their data, only in Pessoas; a ministry's or group's leaders (and admin)
pick registered people into its team, set positions and Líder, and invite
them to the app; every leader sees everyone's contacts. A deactivated
person has no access (`current_person_id()` needs `active`).

### Ministry areas: each leadership edits only its own

- Two ministries have a **dedicated area** with their own management page:
  **Louvor** (`area = worship`) and **Mídia e Comunicação** (`area = media`).
  `ministries.area` is a fixed enum `worship` | `media` | null (null = general
  ministry, managed in `/gestao/escalas`). This is the second approved behavior
  setting after `is_worship`; do not add more without asking.
- **Edit = leaders of that ministry + admin. Nobody else.** A leader of
  Recepção cannot change the Louvor schedule, songs or repertoire, and the
  Louvor leader cannot change the media schedule.
- **Other leaders get read-only views** of what they need to plan around:
  who is scheduled, the day's songs, media coverage of an event. Read-only
  screens show a lock icon + "Somente leitura · gerenciado pelo Louvor".
- Event and program structure (items, times, visibility) is edited by the
  event's organizer + admin. Inside a program, each ministry edits only its
  part: songs and keys → Louvor; media assignments → Mídia e Comunicação;
  general positions → that ministry's leaders.
- Enforce in **RLS**, not only the UI: SQL helpers `is_leader_of(ministry_id)`
  and `can_edit_ministry(ministry_id)` (leader of it or admin) guard
  `assignments`, `program_item_songs`, `songs` and `announcements`.

## Visibility (public / private)

Fixed levels (enum `visibility_level`). Admin always sees everything, and
an event's organizer always sees it:

| Code       | UI (pt-BR)          | Who sees it                                                | Used by |
| ---------- | ------------------- | ---------------------------------------------------------- | ------- |
| `public`   | Público             | Everyone, no login                                         | events, items, attachments |
| `members`  | Membros             | Any logged-in member                                       | events, items, attachments |
| `team`     | **Liderança** on events, **Equipe** on items and attachments | Leaders of any ministry + admin + people assigned to that event + its guests | events, items, attachments |
| `ministry` | Ministério (chip: the ministry's name) | That ministry's members and leaders + admin + people assigned + guests (`events.visibility_ministry_id`) | **events only**, from Step 2.4 |

- Members normally see every event; the organizer makes one private when
  needed (developer, 2026-10-18). "Members of a ministry" = `ministry_members`
  or a position in it (`person_positions`).
- **Assigned vs guests:** assigned people have a job on the event
  (`assignments`); **guests** ("Convidados", `event_guests`, from Step 2.4)
  are people called to one private event only, e.g. a leadership meeting:
  no position, no job, no confirm/decline, just allowed to see it.
- **Seeing is not managing:** being on the team or in the ministry only lets
  you see the event. Creating stays with leaders + admin; editing, moving
  and cancelling with the organizer + admin.
- Each category has a **default visibility**; it can be changed per event.
- **Program items** can be more restricted than their event: preparation items
  (gates, sound check, team prayer) are `team`, so the public program starts at
  the celebration itself.
- **"Reservado":** a location is always shown as busy. Members see the
  events they can't see as **"Reservado"** in `/calendario` (time and
  location; no title, category or people), from the `event_slots` view
  (scheduled events only). The public agenda does the same for every
  non-public event. Cancelled events free the place and are not shown.
- **One exception (developer, 2026-10-18):** on a **public** event, the
  preacher's name ("Mensagem com …"), the theme and the worship group may be
  shown to visitors, to draw people (e.g. a well-known guest preacher). Only
  through functions with exactly those columns (Slice 5: `public_events`,
  `public_event`; the lines once the program is published), plus
  `public_slots` ("Reservado": time and place) and `public_program` (public
  items, songs, keys). The public agenda reads them with no session
  (`createPublicClient`) and caches them 5 minutes.
- **People's names, phones and emails are never public** (LGPD). Phones are
  visible only to leaders, admin and the member themself.
- Comments are always `members`-only. Attachments default to `members`.
- Enforce visibility with **RLS** (SQL helpers `can_view_event(event_id)`,
  `can_view_item(item_id)`), never only in the UI.

## Domain model

- **Event categories** (`event_categories`) — configurable: name, `is_worship`,
  default visibility, default program template. Seed: **Celebração**
  (`is_worship = true`), Ensaio, Reunião, Evento extra, Uso externo.
  The UI always says **"Celebração"** (never "Culto").
- **Events** (`events`) — title, category, location, start/end, organizer,
  notes, visibility (+ `visibility_ministry_id` for `ministry`), status
  `scheduled` | `cancelled` (+ `cancel_reason`), `series_id`.
- **Fixed celebrations** (Slice 3) — `fixed_schedules` ("Celebração de
  sábado": Saturday 09:30–12:25, Salão principal, Público, template
  "Sábado — Celebração"; admin edits). `ensure_fixed_events()` keeps one
  event per Saturday through 31 Dec of next year (`events.fixed_schedule_id`
  + `fixed_date`, unique), a rascunho with the template's program and no
  organizer; nobody creates them by hand. **Any leader** edits a fixed
  celebration (program, publish, cancel, reactivate); **nobody deletes**
  one, it is cancelled instead. `events.program_edited_at` ("touched": items,
  songs or assignments changed, set by triggers) keeps "Aplicar às próximas"
  (`apply_template_to_untouched`, admin) off edited ones. An extra
  celebration on another day is an ordinary event (organizer + admin).
- **"Mensagem com …" and "Louvor com …"** (Step 2.8) — identification lines
  on the event card and the celebration header, never a replacement for
  assignments: "Mensagem com Alexandre — {tema}" and "Louvor com Ministério
  EON · Acústico". The preacher is **read from the assignments** (not
  declined) in the sermon position (`positions.is_sermon`); a guest
  preacher is a person with just a name. The theme is
  `events.message_theme`; the group and format are `events.worship_group_id`
  → `worship_groups` (e.g. Ministério de Louvor Epopeia, Ministério EON, the
  invited Vocal Livre) and `events.worship_format_id` → `worship_formats`
  (Acústico, Banda). Edit: organizer + admin; the theme also by the sermon
  ministry's leaders, group and format also by Louvor leaders (guard
  trigger: each changes only their own columns).
- **Program** (`program_items`) — optional ordered items of any event: title,
  type, start time, optional end time (default: the next item's start),
  description, visibility. **Required for worship events.** Two optional
  expectations, copied from the template and editable per event, feed
  "Falta para sábado": `needed_position_id` (who should do it, e.g. Oração
  da oferta → Dízimos e Ofertas · Oração da oferta) and `needs_song`.
  Approved by the developer (DECISIONS 2026-10-18); no other per-item
  behavior settings without asking.
- **Rascunho / publicada** — `events.program_published_at` (null =
  rascunho). Events created from a template start as rascunho; outside the
  team, leaders and admin, a draft shows only "Programação em preparação"
  (`can_view_program`). Changes after publishing show right away.
- **Program item types** (`program_item_types`) — configurable labels used to
  tag and filter items. Seed: Preparação, Ambientação, Abertura, Louvor,
  Ofertório, Oração, Mensagem, Momento CASA, Vem pra Poltrona, Encerramento.
- **Songs in the program** (`program_item_songs`) — item + song (nullable) +
  `free_title` (for ad hoc entries) + order + **key for that day** + notes for
  that day. An item can have **several songs** (medleys, e.g. "Tu és + Águas
  Purificadoras"). Any item type can have songs (Louvor, Ofertório, Apelo…).
  The day's **setlist** is derived: all songs of the program, in program order.
  No separate setlist table.
  - **References come from the song, by link, never copied.** Selecting a
    library song immediately shows its links, attachments, notes and default
    key (label "Do repertório"). Fixing a song's cifra in the library fixes it
    in every program that uses the song. Do not copy song attachments into the
    program.
  - **Day-specific extras:** a use of a song can have its own attachments and
    notes (label "Só deste dia"), e.g. a new arrangement or a guide audio with
    the key change. They are listed **before** the song's own references and
    never change the library.
  - **Ad hoc entries:** `song_id = null` + `free_title` (e.g. "(Instrumental)",
    a guest's song). They take day-specific attachments and notes only, and
    offer "Salvar no repertório", which creates the song and moves the
    attachments to it.
  - Editing the song itself ("Editar no repertório") from the picker is allowed
    for the Louvor leader and admin, with the warning "Altera esta música em
    todas as programações".
- **Program templates** (`program_templates`, `program_template_items`) —
  configurable. A category points to its template
  (`event_categories.default_template_id`); template items store minutes
  from the event start. Creating an event from a category copies its
  template into `program_items`; after that each event's program is edited
  freely. Moving an event moves its items by the same amount.
  Seed template "Sábado — Celebração" (from the reference app; confirm with the developer):

  | Time  | Item                                 | Type             | Visibility |
  | ----- | ------------------------------------ | ---------------- | ---------- |
  | 09:30 | Abertura dos portões e passagem de som | Preparação     | team       |
  | 09:40 | Preparação da celebração (revisão e oração da equipe às 09:45) | Preparação | team |
  | 09:50 | Ambientação instrumental             | Ambientação      | public     |
  | 10:00 | Abertura com oração                  | Abertura         | public     |
  | 10:03 | Louvor 1                             | Louvor           | public     |
  | 10:09 | Louvor 2                             | Louvor           | public     |
  | 10:15 | Louvor 3                             | Louvor           | public     |
  | 10:16 | Ofertório                            | Ofertório        | public     |
  | 10:20 | Música do ofertório                  | Ofertório        | public     |
  | 10:23 | Oração da oferta                     | Oração           | public     |
  | 10:25 | Mensagem                             | Mensagem         | public     |
  | 11:10 | Louvor de apelo                      | Louvor           | public     |
  | 11:15 | Oração final                         | Oração           | public     |
  | 11:17–11:35 | Momento CASA                   | Momento CASA     | public     |
  | 11:36–12:20 | Vem pra Poltrona (= Escola Sabatina) | Vem pra Poltrona | public |
  | 12:25 | Fim da celebração                    | Encerramento     | public     |

- **Recurrence** — on create: none | weekly | every 2 weeks | monthly on the
  same weekday (e.g. 1st Saturday), until an end date (max 12 months).
  Generates **one row per date** with a shared `series_id` (no RRULE engine).
  Edit/cancel/delete scope: **this event** | **this and following**.
- **Cancellation** — keeps the row, shows "Cancelado" (strikethrough + reason),
  frees the location, keeps assignments for history. **Reativar** undoes
  it (same rights as cancelling).
- **Delete ("Excluir", Slice 3)** — for an event created by mistake: the
  organizer, before it starts and while nobody answered an escala; past
  events or events with answers, admin only; never a fixed celebration
  (RLS). Its program, songs used, assignments and guests go with it
  (cascade); a series scope goes in one `delete_events(ids)` call.
- **Locations** (`locations`) — configurable. Overlap in the same location →
  **warn, do not block**. Cancelled events never conflict.
- **People** (`people`) — **everyone**, registered or not: name (required),
  optional phone, optional email, notes, active flag, optional `user_id`
  (link to Supabase Auth). A person without login can be assigned, belong to
  ministries and appear in schedules and WhatsApp texts; they just don't get
  "Minhas escalas" or emails until they have a login. Contacts can be added
  later (Secretaria and admin, in Pessoas); an email enables "Convidar para
  o app" (`invited_at`). Optional photo (`photo_path`, private bucket
  `fotos`, members only, served by `/fotos/…`). Global `role`
  (`admin` | `secretary` | `member`) applies only to people with a login;
  `active = false` (Desativar) hides them and removes their access. Assignments,
  leadership, comments and `announcements_seen_at` all reference `people.id`.
  Never require a phone or email to create a person. Duplicate check by
  accent-insensitive name: warn "Já existe 'Ana Lúcia'", never block.
- **Ministries and groups** (`ministries`) — a **group** is a ministry with no
  positions (e.g. "Liderança geral", "Pequeno grupo Norte"): it organizes
  people and can be an announcement target, but never appears in escalas. No
  extra flag needed. Membership: `ministry_members` (person × ministry ×
  `is_leader`), positions a person can fill: `person_positions`.
- **Ministries / positions** (`ministries`, `positions`) — configurable. Each
  ministry has **guidelines** (`guidelines`, short markdown: "Orientações"),
  shown to assigned members in Programação and "Minhas escalas". General
  reminders for everyone live in Settings. Seed (from the reference app):
  Recepção, Epokids, Vem pra Poltrona, Dízimos e Ofertas, Louvor (Vocal, Banda;
  `area = worship`), Áudio, Mensagem, **Mídia e Comunicação**
  (`area = media`; positions: Fotografia, Filmagem, Transmissão, Edição de
  vídeo, Postagem nas redes; confirm list with the developer).
- **Assignments** (`assignments`) — event + optional program item + position +
  member, status `pending` | `confirmed` | `declined`. Item-linked examples:
  Oração da oferta, Mensagem, Oração final. Event-wide examples: Recepção, Epokids.
  Media positions (Edição, Postagem) are ordinary assignments on the event:
  **no deadlines, deliveries or task tracking** (decided: too complex).
- **Unavailability** — member + date range; warn when assigning.
- **Overload warning (never block)** — when assigning someone who already has
  another assignment on the **same day** (any ministry), show a warning in the
  picker and in the grids, with what and where: "Kadu já está escalado em
  Mídia · Filmagem neste dia". Two levels:
  - **Same day, different times** → amber "Já escalado neste dia" (soft: it
    may be fine, but alternating is better).
  - **Overlapping times** (e.g. Vocal in Louvor 2 and Filmagem at 10:09) →
    amber + "Horários coincidem" (stronger: one person can't do both).
  - **Only warn.** Never suggest a substitute and never reorder or hide people
    in the picker because of it: the leader decides. (Unavailability works the
    same way.)
  - Leaders must **see** other ministries' assignments to get this warning, even
    where they can't edit them: RLS gives leaders read access to all
    assignments (names + position + time only).
- **Songs / repertoire** (`songs`) — title, artist/source, hymnal number
  (Hinário Adventista), default key, tags (configurable), links (cifra, YouTube,
  Spotify, Drive), attachments, notes. Derived: **last sung** and **times sung**.
- **Attachments** (`attachments`) — on exactly one of: event, program item,
  song (library reference) or program item song (day-specific): file
  (Supabase Storage) or external link (cifra, YouTube, Spotify, Drive); a short
  label; visibility. A CHECK constraint enforces exactly one parent.
  Built in Slice 7: files live in the private bucket `anexos` (10 MB; pdf,
  jpg/png/webp, mp3/m4a, limits on the bucket), go from the browser straight
  to Storage with the person's session after `createFileAttachment` wrote
  the row, and open only through `/anexos/[id]` (RLS, then a 60-second
  signed link). A song's files are always Membros; a day's or an item's
  can't be more open than the item. The daily job sweeps orphan files and
  rows (`src/lib/storage/sweep.ts`).
- **Comments** (`comments`) — flat list per event. No realtime, no replies.
  On `/celebracoes/[id]` and the program editor; the author edits for 15
  minutes (`comments_guard`), deletes any time; the admin deletes any;
  deleting clears the text ("Comentário removido"). No emails.
- **Announcements** (`announcements`) — title, body (short markdown), author,
  optional linked event, `publish_at`, optional `expires_at` (default: the
  linked event's end), optional `pinned`.
  - **Audience** (fixed enum `audience`): `public` (everyone, no login) |
    `members` (all logged-in) | `targeted`. Targeted announcements list their
    targets in `announcement_targets`: a **ministry** (e.g. all of Louvor), an
    **event team** (everyone assigned to that event, resolved when read, so
    later assignments see it too), or a **member**. A member sees a targeted
    announcement if they match any target.
  - **Who can post (custom announcements):** only **Mídia e Comunicação
    leaders + admin**, to any audience. Other leaders cannot post; they ask
    the communication team (out of the app, for now).
  - **`source`**: `manual` | `system`. **Automatic avisos** (Slice 5,
    DECISIONS 2026-10-19) are written by triggers on `events` (security
    definer; nobody inserts `system` through the API), one per event and
    `system_kind` (`cancelled | reactivated | rescheduled | moved |
    deleted`), updated in place, only for changes that could send someone
    to the wrong place or time. Audience: the event's team (escalas and
    guests) always; plus everyone who sees the event when it starts within
    7 days and its program is published or it has none; nothing for an
    untouched draft with no team (so "Aplicar às próximas" is silent) or an
    event that already ended. Deleted with escalas: "Desmarcado" by person.
    The trigger keeps old and new values in `change`; the app writes the
    text (`systemAnnouncementText`). Program edits, songs and escalas never
    make avisos. Posters can only hide or pin a system aviso.
  - **Reading:** posters see every aviso in the editor; `/avisos`, Início
    and the dot apply the reading rule (`announcementVisibleTo`). Body is
    "markdown lite" (`renderMarkdownLite`: bold, italic, links, lists;
    everything else escaped).
  - **Unread:** one column `people.announcements_seen_at` (only the person
    changes it, `people_guard`); badge = count newer than it, not mine.
    Opening `/avisos` sets it.
  - Enforce with RLS helper `can_view_announcement(id)` (`announcement_visible`
    for the row's own columns).

### Search

Song and member pickers search **accent-insensitively** ("acao" finds "Ação").
Songs: Postgres `unaccent` + `ILIKE` (`search_songs`), also by hymnal number
and tags. People: the list is small (tens), so the picker loads it once and
filters in the browser (`matchesSearch` in `src/lib/domain/people.ts`).
Pickers use shadcn **Command** (`cmdk`), filtering off, so our search decides.

## Pages

**Navigation (developer, 2026-10-18):** one **navbar on the left of every
app page**, filtered by access (`navGroups` in `src/lib/domain/navigation.ts`):
everyone gets Início, Celebração, Calendário, Minhas escalas, Avisos (with
the unread dot); leaders and
admin also **Gestão** (Programação, Escalas gerais, Pessoas) and **Áreas**
(Louvor, Mídia e Comunicação); Secretaria only Gestão · Pessoas; admin also
**Admin** (Configurações). My photo and first name in the header open
**Meu perfil** (`/perfil`: my photo and phone, email read-only, my
ministries, Sair). Gestão
is not a separate menu or hub: no `/gestao` home page, no Gestão link in
the header. ☰ in the header: on desktop it switches the navbar between
icons + names and icons only (cookie `nav`); on phones it opens the navbar
as a drawer. Phones keep the **bottom nav** (the 4 members' pages): Avisos
has no tab there; Início lists the latest avisos and its tab carries the
unread dot (Slice 5).

**Everyone (members):**
- `/` — **Início**, the first tab: "Olá, Nome" (+ Administrador), my
  ministries and positions (+ Líder), escalas waiting for my answer, the next
  event (any category), then the latest Avisos (an empty state until Slice 4).
- `/calendario` — **one calendar for everyone** (developer, 2026-10-18):
  **Lista** (next 8 weeks) | **Semana** (`?vista=semana&semana=…`, Sunday to
  Saturday, wide) | **Ano** (`?vista=ano&ano=2027`, Slice 3: 12 months, a
  row of Saturday marks + the other events by day; leaders filter by
  category, ministry and "Ocultar celebrações", see each celebration's
  state and add an event on a day; "Imprimir ano" = A4 landscape, 2 pages).
  Events I can't see show as **"Reservado"** (time + place). Leaders and
  admin also create events here (**+ Novo evento** → `/calendario/novo`,
  `?data=` from the year view; never a Celebração); the organizer and admin
  (any leader on a fixed celebration) get **Editar · Cancelar** on the card
  (`/calendario/[id]/editar`, `/calendario/[id]/cancelar`; "Só este
  evento" / "Este e os seguintes"), **Reativar** on a cancelled one
  (`/calendario/[id]/reativar`) and, where `canDeleteEvent` allows,
  **Excluir** (`/calendario/[id]/excluir`). Reativar and Excluir go back to
  `?voltar=` with "Evento reativado / excluído" (`?ok=`). There is no `/gestao/calendario`. No
  "só os meus" filter: my own assignments live in `/minhas-escalas`;
  calendar cards show my part ("Você: Louvor · Vocal", "Você:
  Convidado(a)")
- `/avisos` — announcements I can see: **"Para você"** (targeted ones that
  reach me) then "Comunidade", pinned first, new ones with the brass dot;
  expired hidden; opening it marks them seen. Latest 3 also on Início.
- `/celebracoes` — the **Celebração** tab, a list (Slice 3): today's (all
  day) or the next celebration on top, the next 8 ("Ver mais", `?proximas=`),
  then the past ones by year (`?ano=2026`, month headings). Leaders see each
  one's state (Publicada, Rascunho, Falta gente, Falta música) and "Editar
  programação"; members see a draft as "Programação em preparação". Admin:
  **+ Celebração extra** (`/celebracoes/nova`). `/celebracoes/[id]` (opened
  from the list, the calendar or Minhas escalas, "‹ Voltar") shows one: the
  program (minute by minute), team grouped by ministry, songs with keys. On
  the day, highlights **"Agora"** and **"A seguir"** (computed from the
  clock, no realtime). Has a **print view** ("Baixar cronograma" = browser print / save as PDF).
- `/minhas-escalas` — my upcoming assignments + my ministry's guidelines, confirm/decline
- `/perfil` — **Meu perfil** (Slice 4): my photo and phone (the only things
  a person changes about themself), email read-only (the login), my
  ministries, Sair
- `/agenda` — **public**, no login (Slice 5, own header with Entrar,
  `noindex` until launch): 8 whole weeks, public events with the
  Mensagem / Louvor lines, "Reservado" for the others, public avisos, a
  filter by place; `/agenda/[id]` the public program once published

**Management (`/gestao/…`, leaders and admin; items of the same navbar):**
- Events (create, edit, move, cancel; recurrence; conflict warnings;
  external use) are managed on `/calendario` itself, see above. Clicking an
  event opens its Programação.
- `/gestao/programacao/[eventId]` — **one event in detail**: what happens, in
  order (program items with times, descriptions, visibility), the team assigned
  to each item, songs with keys, attachments and comments.
  `/gestao/programacao` lists upcoming events, flagging worship events with
  an incomplete program, missing songs or open positions.
- `/gestao/louvor` — **Louvor area** (edit: Louvor leaders + admin; read-only
  for other leaders). Tabs (`?aba=escalas|musicas|repertorio|equipe`,
  built in Slice 4; Escalas: `?periodo=dia|mes|ano`, `?mes=2026-10`):
  - **Escalas** — day view (one celebration: who sings/plays which item, songs
    and keys) and **month / year** view (Saturdays × worship positions + a
    "Músicas" status row), with unavailability/overload warnings and "copiar
    mês p/ WhatsApp". Rehearsals are NOT a row here: they are calendar events.
  - **Músicas** — songs per Saturday (setlists), with the picker
  - **Repertório** — the songs library ("Arquivar música", "Mostrar
    arquivadas"; "Salvar no repertório" for an avulsa in the picker)
  - **Equipe** — worship members and their positions/instruments
- `/gestao/midia` — **Mídia e Comunicação area** (Slice 5; edit: its
  leaders + admin; read-only for other leaders). Tabs (`?aba=`):
  **Escalas** (Dia · Mês · Ano, one row per position — Fotografia,
  Filmagem, Transmissão, Edição de vídeo, Postagem nas redes; "Incluir
  outros eventos" = public events + those that use Mídia), **Avisos** (the
  editor: every aviso and its state; `/gestao/midia/avisos/novo` and
  `/[id]`), **Equipe** (the team editor). Nothing else: no tasks, deadlines
  or deliveries.
- `/gestao/escalas` — general ministries only (Recepção, Epokids, Dízimos e
  Ofertas, Áudio, Mensagem…): grid of dates × positions (`?mes=`,
  `?ministerio=` default mine, `?outros=1` other events). Louvor and Mídia
  rows appear read-only with a link to their area. Same `assignments` table
  everywhere: several views of one source of truth. One `ScheduleGrid` for
  Louvor and Escalas gerais; a cell opens Escalar.
- `/gestao/avisos` → lives inside `/gestao/midia` (Avisos tab): create/edit announcements: audience picker (Público /
  Membros / Direcionado → ministries, event teams, members), schedule, expiry, pin
- `/gestao/pessoas` — **everyone the community works with**, with or without
  login. Tabs:
  - **Pessoas** — list (search, filter by ministry/group and access state),
    "+ Adicionar pessoa" (name only is enough), detail panel: photo,
    optional phone and email (can be added later), notes, ministries/groups,
    "Convidar para o app" / "Reenviar convite" when there is an email.
  - **Ministérios e grupos** (`?aba=ministerios`) — pick a ministry or
    group, see its leaders and members, add (pick a registered person) /
    remove, set **Líder** and positions (Vocal, Teclado…), each click saves.
  - Edit (developer, 2026-10-19): **Secretaria and admin** register people
    and edit name, contacts, notes and photo (only here); **a team's
    leaders and admin** manage that team and invite its people; the
    **admin** sets the role (Membro · Secretaria · Administrador) and
    Desativar / Reativar. Every leader reads everyone (contacts too).
- `/gestao/configuracoes` — admin only. **Comunidade:** Modelo da
  Celebração (`/celebracao`: the fixed schedule, its template's program,
  "Aplicar às próximas celebrações"), Ministérios (opens Pessoas ›
  Ministérios e grupos), Lembretes gerais (`/lembretes`, shown in Minhas
  escalas), E-mails (`/emails`), Armazenamento (`/armazenamento`).
  **Listas** (Slice 7, `SettingsList`: add, rename, ↑ ↓, Arquivar /
  Restaurar, one name per list): Locais (+ "Aparece na agenda pública"),
  Categorias de evento (default visibility and template), Modelos de
  programação (`/modelos/[id]`: the template editor, from 19:00), Tipos de
  item, Grupos e formatos do louvor. Archived items leave forms and pickers
  and stay where they are used; nothing is deleted. Song tags stay out
  (no need yet). Each ministry's **Orientações** are edited by its leaders
  and the admin in its team panel (Ministérios e grupos, Louvor and Mídia ›
  Equipe).

## Scope, in build order

### Current milestone — the roadmap is built; review, deploy, launch

Slices 1 to 4 are done and merged into `main` (`canto-epopeia.vercel.app`,
Supabase `canto-prod`, login by email code). The developer asked for the
remaining slices to be built to the end and reviewed as a whole
(2026-10-19), on stacked branches: `slice-5` from `main`, `slice-6` from
`slice-5`, `slice-7` from `slice-6`; each has its STATUS section and
deploy guide (`docs/deploy/SPEC-N-DEPLOY.md`). **Slice 5**
("Communication": Mídia area, Avisos with automatic ones, public agenda),
**Slice 6** ("Notifications": morning digest, urgent changes, avisos by
email, leaders' summary, preferences) and **Slice 7** ("Comfort and
launch": files and links, comments, Claro · Escuro · Sistema, the
Configurações lists, `docs/LAUNCH.md`) are built on dev (Steps 5.0–5.8,
6.0–6.7, 7.0–7.8). Next: the developer's review and refinements, the three
deploy guides in order (5, 6, 7), then `docs/LAUNCH.md`, which ends the
"no real data in prod" rule. What exists and what differs from the SPECs:
`docs/STATUS.md`.

**Dev for testing, prod once per slice** (developer, 2026-10-18):
- All testing happens in **dev**. Prod gets **no real data** (people,
  invites, events) until the whole roadmap is done and the app is empty but
  working.
- Prod is deployed **only at the end of each slice**, by the developer,
  following `docs/deploy/SPEC-N-DEPLOY.md`. Whenever a step needs anything
  in prod (a migration, an env var, a dashboard setting, a template to
  paste), add it to that slice's guide in the same commit.
- **One branch per slice** (developer, 2026-10-18): a slice starts with
  `git checkout -b slice-N` from `main`, and every commit of the slice goes
  there. When the slice is complete, its deploy guide merges it into `main`
  (`git merge --no-ff slice-N`) and pushes. So `main` is always what runs in
  prod. Never commit to `main` directly.
- A push to `main` is a prod deploy, and a pushed branch gets a Vercel
  preview build, so nothing is pushed during a slice unless the developer
  asks. Never push `main` before the guide's migrations have run on prod.

### Phase 1 — MVP (one item at a time)

1. Auth (email code, invite only) + roles
2. People (with/without login), ministries and groups (with guidelines), positions, leaders: `/gestao/pessoas`
3. Settings: locations, event categories, item types, program templates (seeded)
4. Calendário: events create/edit, recurrence, this/this-and-following, cancel, visibility, conflict warning
5. Calendar view (one `/calendario`, management actions for leaders) + public agenda
6. Programação: event program (required for worship), item visibility, team per item + `/celebracoes` with "Agora / A seguir" and print view
7. Repertoire: songs library with search and quick-create
8. Songs in program items (with key, medleys), attachments, comments
9. Assignments, unavailability, "Minhas escalas" with guidelines; ministry-area permissions (`can_edit_ministry`)
10. Louvor area `/gestao/louvor` (day + month/year schedules, setlists, repertoire, team)
11. Mídia e Comunicação area `/gestao/midia` (schedules per position, team)
12. Announcements: `/avisos`, editor in `/gestao/midia`, audiences and targets, unread badge (`source = manual` only)
13. Share: "copy as WhatsApp text" + per-person `wa.me` links

### Phase 2 — email notifications (Slice 6, built)
Email only, through the community Gmail (`nodemailer`, `EMAIL_MODE=smtp`
in prod; `log` in dev prints them; `fail` tests retries). Every email goes
into `email_outbox` first (dedupe key, 3 tries, at most 400 a day because
login codes share Gmail's ~500), written only by server code with the
secret key. **One daily cron** (`/api/health`, 11:00 UTC = 08:00): fixed
celebrations, the **morning digest** (new and removed escalas since the
last one, from `assignment_log`, and "Amanhã você serve"; one email a day),
the **leaders' summary** two days before a celebration ("Falta para
sábado · Louvor"), scheduled avisos by email, then sending. **At once**
(inside `after()`): an event someone serves in (not declined) is
cancelled, moved, rescheduled, reactivated or deleted within 72 hours;
avisos with "Também enviar por e-mail" (never Público), once
(`emailed_at`). Only **Ativo** people (signed in once) and active get
emails; each kind is turned off in Meu perfil › Notificações
(`people.email_prefs`, only the person changes it). The admin sees the
outbox in Configurações → E-mails (Reenviar, a test email).

### Phase 3 — web push (only if needed)
Standard Web Push (service worker + VAPID). iPhone needs the PWA on the home
screen (iOS 16.4+): show an install hint.

### Out of scope (do not build unless asked)
WhatsApp Business API, Google Drive API, chat/realtime, finances, attendance,
multi-church, automatic schedule generation, native apps, offline mode,
outsider booking requests, custom fields/form builder, announcement
replies/reactions/read receipts per person. (Rehearsals stay calendar events;
an announcement can link to one.)

## Costs (target: R$ 0/month)

| Service                      | Plan  | Notes                                                   |
| ---------------------------- | ----- | ------------------------------------------------------- |
| Vercel                       | Hobby | Free, non-commercial. Free `*.vercel.app` URL           |
| Supabase (DB, Auth, Storage) | Free  | 500 MB DB, 1 GB files. Pauses after 7 idle days → daily cron |
| Email (SMTP)                 | Gmail app password (Resend + own domain later) | Free for ~10 users |

- Uploads: max 10 MB; `pdf`, `jpg/png/webp`, `mp3/m4a`. Prefer links for long audio/video.
- Never add a paid service without asking the developer.

## Tech stack

Next.js (App Router) + TypeScript strict · Tailwind CSS + shadcn/ui (Command
component for searchable pickers) · Supabase (Postgres, Auth, Storage, RLS) ·
Zod · date-fns + `ptBR` · Vitest (domain only) · Vercel · PWA manifest.

Version notes (check the installed versions' docs before relying on memory):
- **Next.js 16:** the old `middleware.ts` is now **`proxy.ts`** exporting
  `proxy()`. Use it only to refresh the Supabase session cookie; check
  authorization again inside every Server Component / Server Action.
- **Dates without a session:** a page that reads no cookies and formats
  dates (`/agenda`) must `await connection()` first: `TZDate` is built on
  `new Date()`, which a prerender refuses (`searchParams` alone doesn't
  stop the prerender).
- **Browser page cache:** `experimental.staleTimes.dynamic = 300` in
  `next.config.ts` keeps visited pages in memory for 5 minutes. So **every
  Server Action that writes ends with `refresh()`** (it clears that cache);
  other people's changes show within 5 minutes. Realtime and offline mode
  stay out of scope (DECISIONS 2026-10-18).
- **Supabase keys:** env vars `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the publishable key, not the old
  "anon" name). Client libs: `@supabase/supabase-js` + `@supabase/ssr`.
  **Never** put the secret/service key in client code or `NEXT_PUBLIC_*`.
  Since Slice 4 the secret key exists only as the server env var
  `SUPABASE_SECRET_KEY`, read by one file (`src/lib/supabase/admin.ts`,
  `server-only`) for "Convidar para o app", after `can_invite()` checked
  the caller with their own session, and since Slice 6 for the email
  outbox and its jobs (`src/lib/email/`), after the action's own checks or
  the cron secret. Email env vars (server only): `EMAIL_MODE`,
  `GMAIL_USER`, `GMAIL_APP_PASSWORD`.
- **Database:** cloud dev project, linked with the Supabase CLI
  (`npx supabase login`, `npx supabase link`). Apply schema with
  `npx supabase db push`, schema + seed with `npx supabase db push --include-seed`.
  No Docker required. **Production** (`canto-prod`) is never linked: a
  migration reaches it only with `--db-url`, at the end of the slice, run by
  the developer (`docs/deploy/SPEC-N-DEPLOY.md`, `docs/PRODUCTION.md`).
  Never `--include-seed` or `config push` there.
- **Login in development:** Supabase's built-in email only sends to the
  project's team members, about 2 emails per hour. So the login page offers
  the **email code** (the only login in production: no links, see DECISIONS
  2026-10-18) **and**, only when `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN=true`, email +
  password for test users created in the Supabase dashboard (Auth → Users →
  Add user, "Auto confirm"). Never in a production build, whatever the flag
  says (`passwordLoginAllowed` also checks `NODE_ENV`). So the password form
  shows only under `npm run dev`: `npm start` serves the production build
  and hides it (seen 2026-10-18). A database trigger links a new auth user to the
  `people` row with the same email. Test logins, passwords and what each
  user is good for: `.claude/test-users.local.md` (gitignored, never commit).
- **Auth in pages:** every app page (in `src/app/(app)/`) calls
  `requirePerson()` from `src/lib/auth.ts`; session reads go inside
  `<Suspense>` (`cacheComponents`). Each page renders its static title
  outside and its request-dependent part (session, `searchParams`/`params`,
  queries) inside **its own** `<Suspense>`: `(app)/loading.tsx` does not
  cover navigations inside one route (Next 16 "instant" check). Client
  components that read the URL (`usePathname`, `useSearchParams`) also sit
  behind `<Suspense>` with a fallback, or dynamic routes fail the build. In RLS, "member" means `is_member()`
  (login linked to a person), never just "logged in".
- **Access in pages:** `getAccess()` (next to `requirePerson()`, cached
  per request) says what I may manage: `isAdmin`, `leads`, `canManage`
  (sees the Gestão items), `editsWorship`, `editsMedia`; the rules are in
  `src/lib/domain/access.ts`. Gestão pages (`src/app/(app)/gestao/`) check
  it themselves and show "Área restrita às lideranças", never a redirect.
  Navbar items not built yet fall to the catch-all `gestao/[...slug]` ("Em
  breve"); a real page takes over its URL as soon as its folder exists.
  Every app page may use up to **1440 px** on desktop (`<main>` in
  `(app)/layout.tsx`); each page lays its parts out in columns (DESIGN rule
  8). The app header comes from `(app)/layout.tsx` (with ☰) or from the
  page itself (`/entrar`, `/sem-acesso`, 404: plain), not from the root
  layout.

## Language rules

- **Code, identifiers, commits, comments, dev docs: English.**
- **Everything the user sees: pt-BR**, strings in `src/i18n/pt-BR.ts`.
- Use the community's own words in the UI: **Celebração** (never "Culto"),
  **Cronograma**, **Equipe escalada**, **Mensagem**, **Vem pra Poltrona**
  (the community's Escola Sabatina), **Avisos**, **Áudio** (never
  "Sonoplastia").
- **Ministry naming pattern:** a ministry has a short name, used everywhere
  in lists, grids, badges and menus ("Áudio", "Louvor", "Recepção"), and a full
  name for headings and formal texts ("Ministério de Áudio", "Ministério de
  Louvor"). Store both: `ministries.name` (short) and `ministries.full_name`
  (optional; default "Ministério de " + name). Prefer plain, current words
  over traditional jargon; when in doubt, ask the developer for the
  community's own term. Code identifiers stay English (`audio`).
- Dates: `sábado, 17 de outubro`. Times `10:03` (24h). Saturday is highlighted.
- Timezone `America/Sao_Paulo`; store UTC, display local.

## Domain glossary (pt-BR ↔ code)

| pt-BR (UI)                 | Code                  |
| -------------------------- | --------------------- |
| Evento                     | `event`               |
| Categoria                  | `event_category`      |
| Celebração                 | category with `is_worship` |
| Vem pra Poltrona           | program item type (the community's Escola Sabatina) |
| Aviso                      | `announcement`        |
| Público / Membros / Direcionado (aviso) | `audience`: `public` / `members` / `targeted` |
| Para você                  | targeted announcement that matches me |
| Programação / Cronograma   | `program_items`       |
| Tipo de item               | `program_item_type`   |
| Modelo de programação      | `program_template`    |
| Músicas do dia / Setlist   | `program_item_songs` (derived setlist) |
| Equipe escalada / Escala   | `assignments`         |
| Orientações                | `ministries.guidelines` |
| Agora / A seguir           | current / next program item (computed) |
| Recorrência / Série        | `series_id`           |
| Cancelado                  | `status = cancelled`  |
| Local                      | `location`            |
| Agenda pública             | `/agenda`             |
| Público / Membros / Liderança (events) or Equipe (items) / Ministério | `public` / `members` / `team` / `ministry` |
| Convidado(a)               | `event_guests` (sees one private event, no job) |
| Mensagem com … — {tema}    | sermon assignment (`positions.is_sermon`) + `events.message_theme` |
| Grupo de louvor / Formato  | `worship_groups` / `worship_formats` (Louvor com …) |
| Reservado                  | non-public event on the public agenda |
| Minhas escalas             | `/minhas-escalas`     |
| Ministério / Função        | `ministry` / `position` |
| Líder de ministério        | `ministry_members.is_leader` |
| Repertório                 | `songs` (library)     |
| Tom                        | `key`                 |
| Anexo                      | `attachment`          |
| Comentário                 | `comment`             |
| Indisponibilidade          | `unavailability`      |
| Área do ministério         | `ministries.area` (`worship` / `media`) |
| Mídia e Comunicação        | ministry with `area = media` |
| Pessoa                     | `person` (may have no login) |
| Sem acesso / Convidado / Ativo | access state: no `user_id` / invite sent / logged in |
| Grupo                      | ministry with no positions (not in escalas) |
| Somente leitura            | read-only view for leaders of other ministries |

## Design system (summary — full spec in `docs/DESIGN.md`)

Source of truth: the **Canto** design system (tokens, README, components)
https://claude.ai/artifact/4K7zgbK7HqwNrRJPHPVZBj — and the screen mockups
https://claude.ai/artifact/J8V8YwigwGtYiRH4gvTELc (Celebração, Minhas escalas,
Avisos, song picker, public Agenda, Gestão: Calendário, Programação, Escalas).
Mockups show layout and content, not final code.

Reverent, warm, traditional, clear — a well-printed church bulletin.
Extra tokens beyond the table: `paper-sunk`, `hairline`, `primary`/`on-primary`,
`brass-text` and `brass-tint` (brass is never small text: use `brass-text`),
and `-tint` grounds for olive/amber/wine badges. Light and dark values in the
design system's `tokens.json`.

| Token       | Hex       | Use                                         |
| ----------- | --------- | ------------------------------------------- |
| `ink`       | `#1E2A3F` | Primary, headings, primary buttons          |
| `brass`     | `#B8873A` | Single accent: Sábado highlight, "Agora", focus |
| `parchment` | `#F6F1E7` | App background                              |
| `paper`     | `#FFFFFF` | Cards                                       |
| `olive`     | `#5E7354` | Confirmed                                   |
| `amber`     | `#B7791F` | Pending / location conflict                 |
| `wine`      | `#8C3B3B` | Declined / cancelled                        |
| `stone`     | `#6B6A66` | Secondary text                              |

**Dark mode:** built in Slice 7 as a `data-theme="dark"` switch (Claro /
Escuro / Sistema, Claro by default): `people.theme` plus the cookie `tema`,
and an inline script in the root `<head>` (`THEME_SCRIPT`) that sets the
theme and `theme-color` before the first paint; print is always light.
Every color is a token with light and dark values, so a new screen needs
nothing for dark mode as long as it uses tokens only. App headers use `chrome` / `on-chrome`
(navy in both themes), not `primary`, which turns light beige in dark mode.
Dark: bg `#141A26`, cards `#1C2433`, text `#ECE6DA`. Fonts: Fraunces
(headings) + Inter (UI, tabular numbers for times). Radius 12px cards / 8px
controls. Mobile first (360px), touch targets ≥ 44px. WCAG AA; status = icon +
text, never color alone. Visibility shown with icon + label (globe "Público",
users "Membros", lock "Equipe"). Wherever names are listed, the logged-in
person's own name is highlighted (`PersonName`, DESIGN.md rule 11), and
people in lists are rounded labels with their photo (`PersonChip`). Tokens
defined once; never hardcode hex in components.

**Layout and motion (developer, 2026-10-18):** on desktop, pages use the
width with columns (lists as 2–3 column grids, detail pages main + side
column, forms two columns), never stretched elements. **Always animate,
quietly**, also in new screens: page fade-in, `stagger` lists, presses,
icon nudges, sliding tabs, `Disclosure` accordions for secondary parts and
options, sheets sliding up on phones; "reduce motion" turns it off. Rules
and helpers: `docs/DESIGN.md` → "Motion".

## Project structure (target)

```
src/
  app/                 # routes listed in "Pages"
  components/ui/       # shadcn/ui primitives
  components/          # EventCard, ProgramEditor, ProgramTimeline, SongPicker, AssignmentGrid…
  lib/supabase/        # client/server helpers (public.ts: no session, for /agenda and the cron)
  lib/queries/         # server-only data loaders (map rows → domain types)
  lib/actions/         # Server Actions shared by pages
  lib/domain/          # pure business logic — the only place with unit tests
  lib/email/           # server-only: transport, outbox, the jobs, after() notifications
  lib/storage/         # server-only: the daily sweep of orphan files (Slice 7)
  i18n/pt-BR.ts
supabase/migrations/   # schema source of truth (+ seed.sql)
supabase/prod/         # *.example.sql only; filled copies are git-ignored (real people)
supabase/templates/    # auth emails with the login/invite code, pasted by hand in the dashboards
docs/  SPEC.md  DESIGN.md  DECISIONS.md  SEED.md  GUIDE.md  PRODUCTION.md  LAUNCH.md
docs/deploy/           # SPEC-N-DEPLOY.md: what prod needs from slice N, run at its end
design/tokens.css      # the token CSS to copy into src/app/globals.css
scripts/make-icons.mjs # writes the app icons (public/icons/, src/app/apple-icon.png, favicon.ico)
.claude/skills/        # feature, migration, domain-test, canto-ui
.claude/hooks/gh-guard.mjs  # Claude Code may use gh only on rreisluiz/canto (DECISIONS)
```

## Commands

```
npm run dev          # http://localhost:3000
npm run build
npm run lint
npm run typecheck    # next typegen && tsc --noEmit
npm test             # vitest run (domain only)
npm run db:types     # regenerate src/lib/supabase/database.types.ts (after each migration)
npx supabase db push                 # apply new migrations to the cloud dev DB
npx supabase db push --include-seed  # same + seed.sql (first time only; a changed seed is not re-run)
npx supabase db query --linked -f supabase/seed.sql  # re-run a changed seed on dev (idempotent)
npx supabase db push --db-url $env:PROD_DB_URL --dry-run  # production, at the end of the slice; the developer runs it (docs/deploy/)
node scripts/make-icons.mjs  # regenerate the app icons (needs internet: downloads the Fraunces "C")
node --env-file=.env.local scripts/check-rls.mts  # RLS check on dev, run after any policy change (RLS_TEST_* in .env.local)
```

Dev helper: `?agora=10:05` on `/celebracoes` or `/celebracoes/[id]` overrides
the clock for "Agora / A seguir" (only when `NODE_ENV !== 'production'`).

Testing on a phone (dev): open `http://<PC's IP>:3000` on the same Wi-Fi.
`allowedDevOrigins: ["192.168.*.*"]` in `next.config.ts` lets the phone load
Next's dev files (without it the page never becomes interactive); restart
`npm run dev` after changing it. Installing the app (PWA) needs HTTPS or
`localhost`, so over the IP Chrome offers only "Create shortcut": test
installing on prod, or connect the phone by USB and run
`adb reverse tcp:3000 tcp:3000`, then open `http://localhost:3000` on it.

## Testing (minimal)

Vitest **only** for pure functions in `src/lib/domain/`: series generation
(weekly / biweekly / monthly nth weekday), "this and following" selection
and edits (only the changed fields), location overlap (ignoring cancelled;
"Reservado" slots too), calendar entries and the week grid layout,
unavailability check, overload check
(same day vs overlapping times, across ministries, ignoring declined and
cancelled), visibility rules,
template → program copy, item end time (next item's start), current/next item,
derived setlist order, song references merge (day-specific first, then
library; ad hoc entries), song form and "última vez · ×N" line, ministry
edit permission (`can_edit_ministry`: own ministry or admin), assignment
warning texts, unavailability form, "Mensagem com …" / "Louvor com …"
lines, person access state (sem acesso / convidado / ativo), announcement
audience matching (who sees it, expiry), WhatsApp text builder, fixed dates
and the template update split, celebration state and list, the delete rule
and its summary, the year agenda, template times; Slice 4: names, phones
and initials, the Pessoas filters, the team rules (last leader, last admin,
who invites), the schedule grid (cells, warnings, Vaga aberta, targets),
the Músicas row, the Louvor year marks, the month WhatsApp text, the photo
crop; Slice 5: who reads an aviso (audience, targets, event teams, expiry),
their order and the unread count, the automatic avisos' audience (the
7-day rule) and texts, the reach estimate, the editor's checks, the public
agenda by week, markdown lite (escaping), the media year mark; Slice 6:
who receives each kind (Ativo, opt-out), the digest's net changes, the
72-hour rule, the leaders' summary, the daily cap, the emails' text and
escaping; Slice 7: upload limits and types, links (`javascript:` refused),
file names and labels, sizes, the storage level, the song references with
files, the 15-minute comment rule, the theme resolution and the first-paint
script. No component or E2E tests.
`lint` + `typecheck` must always pass.
One exception: `scripts/check-rls.mts` signs in as the dev test users and
checks the policies (✓/✗). It runs by hand on dev, never in `npm test`.

## How to work in this repo (instructions for Claude)

1. **Plan before coding** anything bigger than a small fix; list files and wait
   for approval. For a SPEC step, follow the `feature` skill.
2. **One feature at a time**, in phase order. Small Conventional Commits, on
   the slice's branch (`slice-N`), never on `main`.
3. **Schema only via new files in `supabase/migrations/`**; every table gets RLS
   in the same migration. Public agenda reads from a view with safe columns only.
4. **Business rules in `src/lib/domain/`** as pure, tested functions.
5. Before saying "done", run `lint`, `typecheck`, `test` and report results.
6. Keep it simple: no new dependency, config option or paid service without explaining why.
7. Record decisions in `docs/DECISIONS.md` and update this file.
8. **The developer is a native Portuguese speaker learning English.** Explain the
   *why* in clear, simple English and point out English mistakes in their
   messages with a short explanation.
9. **At the end of each slice, write `docs/STATUS.md`**: what was built,
   differences from the SPEC, current tables and routes, open problems. Then
   check that `docs/deploy/SPEC-N-DEPLOY.md` is complete; the developer runs
   it on prod.
