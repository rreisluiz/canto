# SPEC — Slice 5: "Communication"

Goal: the **Mídia e Comunicação** team has its own area (escalas per
position, team, avisos); members get **Avisos** that are for them,
including automatic ones when an event they care about is cancelled or
changes; and anyone, without logging in, can open a **public agenda** to see
what happens in the community and when the spaces are taken.

Starting point: `docs/STATUS.md` (end of Slice 4). Read `CLAUDE.md` first.
Build on the branch `slice-5` with `/feature 5.N`.

Written on 2026-10-19, after Slices 3 and 4 were built (from STATUS.md of
that date), together with SPEC-6 and SPEC-7: the developer asked for all
remaining specs at once, to build to the end and refine the app after using
it. Routine step 6 (check the SPEC against the code) still comes first.

## What already exists (from Slices 2–4)

- `/gestao/midia` is "Em breve" (the catch-all `gestao/[...slug]`).
- `ScheduleGrid` and Louvor's Escalas (Dia · Mês · Ano, `?aba=` tabs as
  links, "Copiar mês p/ WhatsApp" with `buildMonthWhatsAppText`), Louvor's
  Equipe tab (the team editor of Ministérios e grupos), Escalas gerais with
  Louvor and Mídia as read-only rows.
- The five media positions are seeded; Débora leads Mídia in the seed.
- `event_slots` ("Reservado": time and place of scheduled events with a
  location), `event_guests`, the Mensagem / Louvor lines (`HIGHLIGHT_COLUMNS`).
- Início has an empty Avisos section (Slice 1).
- Visibility of events: `public | members | team | ministry` (Público ·
  Membros · Liderança · Ministério).

## Decisions taken for this slice (change them here if you disagree)

| Question (ROADMAP) | Decision |
| --- | --- |
| Mídia e Comunicação: one ministry or two? | **One ministry** (`area = media`), one leadership, as seeded. If the community splits it later, it becomes two ministries sharing the area; nothing here depends on it being one. |
| Who posts avisos | **Leaders of a ministry with `area = media` and the admin** (CLAUDE.md). Team members and Secretaria don't post; other leaders ask the team. The editor lives in the Mídia area. |
| Media positions | The seeded five: Fotografia, Filmagem, Transmissão, Edição de vídeo, Postagem nas redes. The admin adds more in Ministérios e grupos › Funções (Slice 4). |
| Which changes create an automatic aviso, and for whom | Only changes that can make someone **go to the wrong place or time**: an event **cancelled**, **reactivated**, its **date/time** or **location** changed, or **deleted** while it had escalas. Audience: the event's **team** (people with an escala there, plus guests) always; plus **everyone who can see the event** when it is cancelled or rescheduled less than **7 days** ahead and its program is published (or it has no program). Program edits, songs and new escalas never create avisos (Minhas escalas and Slice 6's emails cover them). |
| Untouched celebrations | A change to a celebration with **no team** and a **draft** program (e.g. "Aplicar às próximas celebrações" changing the place of 60 untouched Saturdays) creates **nothing**: nobody is going there yet. This follows from the rule above; the tests check it. |
| Many changes in a row | One automatic aviso **per event and kind**, updated in place (newest text and time), never a pile of avisos for the same event. A reactivation hides the event's "cancelled" aviso. |
| Where avisos live for members | **`/avisos`** (navbar item for everyone) and the **Avisos section on Início** (latest 3, "Para você" first). The bottom nav keeps its 4 items; the **Início** tab and the navbar's Avisos item get the unread dot (brass: the view's one accent). |
| Unread | One column, `people.announcements_seen_at` (CLAUDE.md): opening `/avisos` marks everything as seen. No per-aviso read receipts. |
| Public agenda: which locations | **All locations**: public events with details, the others as **"Reservado"** (time and place only). Hiding a location from visitors is Slice 7 (`locations.public`). |
| Public event page | Public, published events open `/agenda/[id]` with the **public** program items (times, titles, songs and keys) and the "Mensagem com … / Louvor com …" lines (public on public events, Slice 2 decision). **No team names, no photos, no contacts.** |
| Search engines | The public pages are `noindex` until launch (the app isn't announced yet). The launch checklist (Slice 7) decides whether to open them. |

## Out of this slice
Emails about avisos (Slice 6 adds "Também enviar por e-mail"), push
notifications, attachments on avisos, replies, reactions, read receipts per
person, images in avisos, a media task tracker (decided in the design
phase: no deadlines or deliveries).

---

## Step 5.0 — Schema (one or more migrations)
- Enums: `audience` (`public | members | targeted`),
  `announcement_source` (`manual | system`), `system_kind` (`cancelled |
  reactivated | rescheduled | moved | deleted`).
- `announcements`: title, body (short markdown, ≤ 2 000 chars), audience,
  source, system_kind (system only, CHECK), event_id (nullable, `on delete
  set null`), event_title_snapshot (for avisos about deleted events),
  publish_at (default now), expires_at (nullable; default for event-linked
  avisos: the event's end), pinned, hidden_at (a poster can hide a system
  aviso), created_by (person, null for system), created_at, updated_at.
  Unique `(event_id, system_kind)` where `source = 'system'`.
- `announcement_targets`: announcement_id + exactly one of ministry_id
  (ministry or group), event_id (the event's team, resolved when read),
  person_id (CHECK).
- `people.announcements_seen_at timestamptz`; `people_guard` lets a person
  change it on their own row (like the phone and photo in Slice 4).
- Helpers: `can_post_announcement()` (admin, or leader of a ministry with
  `area = media`); `can_view_announcement(id)` (published, not hidden, not
  expired; public → everyone incl. `anon`; members → `is_member()`;
  targeted → a target matches: a ministry or group I belong to, an event
  where I have an escala or am a guest (`is_assigned_to`, `is_guest_of`),
  or me; posters see everything).
- RLS: read through `can_view_announcement`; insert / update / delete of
  manual rows by `can_post_announcement`; update of `hidden_at` and `pinned`
  on system rows by posters; system rows are written only by the triggers
  (security definer); nobody inserts `source = 'system'` through the API.
- **Triggers on `events`** (security definer) create or update the system
  aviso per the decisions table: after update of `status`, `starts_at`,
  `ends_at`, `location_id`; before delete when the event has escalas
  (targets = each person with an escala, by person, because the event is
  about to go). A series edited "Este e os seguintes" makes one aviso per
  event that has an audience (the trigger works per row; untouched events
  make none).
- `public_events(from, to)` (security definer, `anon` may call it):
  public, scheduled or cancelled, published (or without program) events with
  title, times, location, status, cancel reason and the Mensagem / Louvor
  lines. Never people's names except the Mensagem line's preacher (already
  public on public events).
- `public_program(event_id)` (security definer, `anon`): the public items of
  a public, published event with their songs and keys.

**Done when:** `db push` on dev; cancelling a test event with escalas
creates one system aviso for its team; reactivating it and cancelling it
again updates the same row; "Aplicar às próximas celebrações" creates none.

## Step 5.1 — Domain functions + tests
- `announcementVisibleTo(viewer, announcement, targets, viewerContext)`
  (mirror of the SQL rule, for the UI's "Para você").
- `sortAnnouncements(list, viewer)` → pinned, then "Para você", then newest.
- `unreadCount(list, seenAt)`.
- `defaultExpiry(announcement, event)`.
- `systemAnnouncementText(kind, event, change)` → pt-BR title and body, e.g.
  "Ensaio do louvor cancelado — sábado, 31 de outubro, 14:30. Motivo: chuva
  forte." / "Reunião de líderes mudou para quarta, 28 de outubro, 19:30 ·
  Sala 2" / "Celebração de 7 de novembro: sem celebração neste sábado".
  The trigger writes a short text; the app renders this richer one from the
  row's kind and event (the trigger keeps the old and new values in a
  `change jsonb` column so the text can say "de 10:00 para 10:30").
- `systemAudience(event, kind, now)` (the 7-day rule, draft and no-team
  cases).
- `estimateReach(audience, targets, counts)` → "Cerca de 12 pessoas".
- `publicAgenda(slots, publicEvents, from, to, location?)` → days with
  public events and "Reservado" slots.
- `renderMarkdownLite(body)` → safe HTML for bold, italic, links and lists
  only (no raw HTML; links get `rel="noopener noreferrer"`).

**Done when:** tests cover each kind, the 7-day boundary, a draft with and
without a team, a targeted aviso seen through the event team after a new
escala, expiry, pinned order, and markdown with `<script>` escaped.

## Step 5.2 — RLS check script
Add to `scripts/check-rls.mts`: Débora (Mídia leader) posts to members ✓;
Beatriz (Louvor leader) posts ✗; the Secretaria posts ✗; Victor reads a
targeted aviso for Louvor ✓ and one for Recepção ✗; Nicolas reads one
targeted to him ✓; anonymous reads a public aviso ✓ and a members one ✗;
nobody inserts `source = system` directly ✗; Victor updates his own
`announcements_seen_at` ✓ and someone else's ✗; `public_events` returns no
private event and no team names to `anon`.

**Done when:** all lines print ✓ on dev.

## Step 5.3 — Avisos for members
- `/avisos`: sections **Para você** (targeted to me, newest first) and
  **Comunidade**; pinned on top with a pin icon; each card: title, body,
  audience chip (Público / Membros / Direcionado + target names), linked
  event (link), author (`PersonChip`) or "Aviso automático", relative date;
  expired ones hidden; empty state "Nenhum aviso por enquanto."
- Opening the page sets `announcements_seen_at` (Server Action, quietly).
- Início: the Avisos section shows the latest 3 with "Ver todos"; the Início
  tab and the navbar's Avisos item show the unread dot (icon + "N novos"
  for screen readers).

**Done when:** as Victor, a new Louvor aviso shows "Para você" and the dot;
opening `/avisos` clears it.

## Step 5.4 — The Mídia e Comunicação area (`/gestao/midia`)
Mockup "Gestão · Mídia e Comunicação". Tabs as links, like Louvor:
`?aba=escalas` (default) · `avisos` · `equipe`.
- **Escalas:** `ScheduleGrid` with the media positions, Dia / Mês / Ano and
  ‹ ›, **"Incluir outros eventos"** (as in Escalas gerais: media often covers
  events other than celebrations), "Copiar mês p/ WhatsApp". Warnings in
  cells as everywhere. A cell opens Escalar. The Ano view uses a media mark
  like `worshipMark` (Cancelada; Falta gente = nobody of Mídia; Completa).
- **Equipe:** the team editor opened on Mídia e Comunicação (same component
  as Louvor's Equipe).
- Read-only (lock + "Somente leitura · gerenciado por Mídia e Comunicação")
  for other leaders; the Mídia row of Escalas gerais links here; the navbar's
  Áreas gets "Mídia e Comunicação" (no longer "Em breve").

**Done when:** Débora fills a month of media positions; Kadu's overlap with
Louvor shows in the cell; Beatriz sees the area read-only.

## Step 5.5 — Avisos editor (Mídia area › Avisos)
- List: published, scheduled ("Agendado para…"), expired and hidden (system
  ones included, marked "Automático"), with Editar / Ocultar / Excluir
  (Excluir for manual ones only).
- **Novo aviso** (a page, like the event forms: `/gestao/midia/avisos/novo`
  and `/gestao/midia/avisos/[id]`): title, body (markdown with a small
  preview), audience (**Público · Membros · Direcionado**); Direcionado opens
  a picker that mixes ministries and groups, an event's team (search upcoming
  events) and people (`PersonChip`); "Quem vai ver: cerca de N pessoas";
  link to an event (optional; sets the default expiry); publish now or at a
  date/time; expiry; pin.
- The primary button is "Publicar" (or "Agendar"); everything else secondary.

**Done when:** Débora publishes a targeted aviso for "Louvor + equipe de 31
out" that Victor (Louvor) sees and Juliana (not in either) doesn't; a
scheduled aviso appears only at its time.

## Step 5.6 — Automatic avisos in the app
- System avisos show the "Aviso automático" chip and their event link; the
  editor can **Ocultar** one (e.g. a cancel that was a mistake and was
  undone).
- Check every path that changes events produces the right single aviso,
  because the triggers sit in the database: `updateEvents` (one event and
  "Este e os seguintes"), `cancelEvents` (also "Sem celebração neste
  sábado"), `reactivateEvent`, `deleteEvents`, `applyTemplate`
  (`apply_template_to_untouched`), `ensure_fixed_events` (inserts: none).
- Program edits create nothing.

**Done when:** each kind of change in the decisions table creates or updates
exactly one aviso with the right audience; editing an item's time creates
none; applying the Modelo creates none.

## Step 5.7 — Public agenda (`/agenda`, no login)
Mockup "Agenda pública (sem login)".
- Its own simple layout (no navbar): "Canto" and **Entrar**; title
  "Agenda"; intro line; location filter chips; public avisos on top (pinned
  first).
- Next 8 weeks by day: public events with time, title, location and the
  Mensagem / Louvor lines; private ones as **"Reservado"** (lock + time +
  location, from `event_slots`); cancelled public ones struck through with
  the reason; empty days omitted, "Nada marcado" when a week is empty.
- `/agenda/[id]` for a public event: header, the public program items
  (time, title, songs with keys), no names except the Mensagem line;
  "Programação em preparação" for drafts; 404 for anything not public.
- `/entrar` links to "Ver agenda pública". `noindex` metadata on these pages
  (until launch). `proxy.ts` and the layouts let `/agenda` through without a
  session.
- Cache: these pages don't read the session, so they may be cached for 5
  minutes (`cacheLife`, the project uses `cacheComponents`).

**Done when:** in a private window `/agenda` shows the seeded public events
and "Reservado" for private ones, with no people's names (except the
Mensagem line), photos or contacts anywhere in the HTML.

## Step 5.8 — Polish, check, status, deploy guide
360 px and desktop widths, motion, empty states, `lint` / `typecheck` /
`test` / `build`, `check-rls.mts` all ✓. Update `CLAUDE.md` (announcements
model, automatic avisos rules, public agenda), `docs/DECISIONS.md`,
`docs/ROADMAP.md` (Slice 5 ✔), the Slice 5 section of `docs/STATUS.md`, and
`docs/deploy/SPEC-5-DEPLOY.md` (migrations; smoke test: a public aviso seen
in a private window at `/agenda`, then deleted).

**Done when:** every check passes on dev and the deploy guide is complete.
