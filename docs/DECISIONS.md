# Decisions log

One short entry per decision: what, why, date. Newest first.

## 2026-12-26 — New direction for the features (developer)
The developer approved the features proposal with adjustments. It changes how
the app is organized, in six stages: the year's agenda (`docs/SPEC-9.md`),
the Saturday page with Mensagem and programs, ministries and access, entry
from WhatsApp, the public side, reader accounts. Until a stage is built, the
older entries describe the app.
- **Menu by function, not by ministry**, and no own menu for Louvor and Mídia
  (their exclusive tools become Repertório and Comunicação). Why: the lack of
  visibility between leaders is the problem Canto exists to solve. On `main`,
  whoever picks the songs in the Louvor area doesn't see who preaches or the
  theme. Replaces the "Áreas" group of 2026-10-18.
- **One page per Saturday, and a "Contexto do dia" band** (preacher, theme,
  passage, worship group and format) on every escala screen. Everyone sees the
  whole day, each edits their part.
- **A coordinator per celebration** edits its structure, with the admin.
  Replaces "any leader edits a fixed celebration" (2026-10-19), because one
  team must not interfere in another's part.
- **Two texts per program item**, one for the public and one for the team:
  today's single description shows only in the editor.
- **Spaces:** any leader books and frees them, the app warns and never blocks
  a leader, and everybody sees when a space is in use, also for cleaning or
  preparing. A plain member books only with access given to them.
- **Access by area** (Ver · Editar · Publicar), and an area can be given to a
  person who isn't a leader. No free permission grid: with about 10 active
  users it has more boxes than people, and one wrong tick exposes phones or
  stops a leader on a Saturday.
- **Canto Diário** (the developer's name) for the public texts; "Mensagem"
  stays the Saturday sermon. Reading and sharing need no login. Reader
  accounts (Google or email code) come last, only to comment, and never reach
  the members' side. Before sign-ups open, `link_person_to_auth_user` must
  wait for a confirmed email: today it links on insert.
- **Drag to reorder and swipe on phones**, wherever they fit. A swipe only
  reveals actions; the same ones are always in a visible button, because
  nothing crucial may depend on a gesture.

## 2026-10-19 — Slice 7 choices while building (Steps 7.0–7.8)
- **Files go from the browser straight to Storage** with the person's own
  session: an action first writes the attachment row (checked like the
  bucket: 10 MB, the types), the storage policy accepts the file only
  under that row's folder, then a second action shows it (or takes the row
  back when the upload failed). No file passes through a Server Action, so
  Vercel's 4.5 MB request limit doesn't apply and the progress bar is real.
- **Files open only through `/anexos/[id]`:** the row is read with the
  viewer's session (RLS decides), then a 60-second signed link; a link
  attachment redirects to its address. No public URL, no long-lived signed
  URL in the HTML (as `/fotos/…`, Slice 4).
- **Visibility of files:** a song's library files are always Membros (the
  song is for members); a day's song file and an item's file can't be more
  open than their item; event files choose freely; Público files show on
  the public program only on public items.
- **The daily job sweeps both ways:** files whose row is gone (a cascade
  can't delete Storage objects) and file rows older than an hour whose file
  never arrived (a page closed while sending).
- **Deleting a comment clears its text** and keeps the row ("Comentário
  removido"), so the list doesn't jump and the admin's removal is visible;
  the 15 minutes to edit are in `comments_guard`.
- **Theme:** `people.theme` (Claro by default) plus the cookie `tema`; an
  inline script in the root `<head>` draws the right theme before the first
  paint; when the cookie and the saved choice differ (another device, a new
  login), the saved one wins. Pages without a session follow the phone
  (Sistema) when there is no cookie. Print is always light.
- **Lists archive, never delete:** `archived_at` (groups and formats keep
  their Slice 2 `active`); archived items leave forms and pickers but stay
  listed where an event, item or template still uses them. One name per
  list, ignoring accents and case, archived ones included (restoring is the
  way back). The Celebração category and the fixed schedule's template
  can't be archived.
- **A template without a fixed schedule counts from 19:00 in the editor:**
  only minutes from the start are stored, so any reference works; 19:00
  reads naturally for meetings and rehearsals.
- **`locations.public` changes only the public functions:** members still
  see every place as busy ("Reservado"), visitors don't see the private
  ones at all.
- **Orientações stay one per line** (the Slice 2 format Minhas escalas
  shows); the editor previews that list. Lembretes gerais use markdown lite.
- **Backups with `pg_dump`, data only** (the app's tables and the logins):
  `supabase db dump` needs Docker, which the developer's computer doesn't
  have (seen 2026-10-19), and the schema is already in the migrations.
  Restoring runs with `session_replication_role = replica`, so triggers
  don't write automatic avisos or escala logs again.
- **The RLS check owns its test logins during a run:** it sets their seed
  teams and roles (Membro) and restores the developer's after, because a
  test login made admin on dev let refused writes through (2026-10-19).
- **A page with no session that formats dates calls `connection()`:**
  `TZDate` is built on `new Date()`, which a prerender refuses; on
  `/agenda` only `?local=` was read, which doesn't stop the prerender.

## 2026-10-19 — Slice 6 choices while building (Steps 6.0–6.7)
- **Who may receive emails comes from `email_recipients()`**, a function
  only the secret key can call (active people with a login and an email,
  their preferences, last digest and last sign-in): one query instead of
  paging through Supabase's users API.
- **The escalas log has no foreign key** to the event or position (it must
  outlive them) and keeps what the email says (title, times, "Louvor ·
  Vocal"). A deleted event's escalas are logged by a before-delete trigger
  on `events`: inside the cascade the event can't be read anymore.
- **One morning email per person:** new and removed escalas plus "Amanhã
  você serve" together (`digest`), or `reminder` when only tomorrow's.
  Net changes only (`netChanges`: added and removed again says nothing).
  After the run, everyone considered gets `last_digest_at = now`.
- **Urgent emails:** the 72 hours count from the earlier of the old and
  new start (moving tomorrow's rehearsal to next month is urgent), also
  "Desmarcado" when an event is deleted; one per person, event, kind and
  minute.
- **The outbox claims an email before sending it** (its try count goes up
  only if nobody else did), so the cron and an action running at once never
  send it twice; a failure waits 15 minutes before the next try; "due"
  means due at this instant, so what a run just queued goes in the same run
  (a bug found on dev: the first version waited for the next run).
- **`EMAIL_MODE=fail`** (dev only) besides `log` and `smtp`: it shows the
  retries and "failed" after 3 tries without touching Gmail.
- **Links in emails use the request's host** (the cron's and the action's),
  like `confirmUrl` since Slice 2: no `APP_URL` variable to forget.
- **Not even the admin changes someone's preferences** (`people_guard`):
  they are the person's choice (LGPD); the admin sees only the outbox.
- **Avisos by email reach the same people as the reading rule** (a
  ministry's members and positions, an event's team and guests, the people
  named), each once, only Ativo people with Avisos on; `emailed_at` keeps
  an edit from sending it again.
- **The leaders' summary** looks at each ministry with positions: items
  that need one of its positions and have nobody, its pending answers, its
  declines; only celebrations, two days ahead, never a draft nobody
  touched; to each of its leaders with "Resumo para líderes" on.

## 2026-10-19 — Slice 5 choices while building (Steps 5.0–5.8)
- **Stacked branches for Slices 5–7:** `slice-5` starts from `main`;
  `slice-6` will start from `slice-5` and `slice-7` from `slice-6`, because
  the developer reviews and deploys only after all three are built. Each
  deploy guide still merges its own branch into `main` (merging `slice-6`
  brings `slice-5` along if it wasn't merged yet).
- **Automatic avisos, the details the SPEC left open:**
  - The 7-day "everyone who sees it" rule also covers **moved** and
    **reactivated** (the SPEC named cancelled and rescheduled): a new place
    or a "it is on again" sends people to the right place just the same.
  - A change of **times and place in one edit** is one "Horário alterado"
    that says the new place (one aviso per event and kind).
  - **Cancelling hides** the event's other automatic avisos (an old
    "Horário alterado" is out of date); reactivating hides "Cancelado".
    **Deleting removes** them and writes one "Desmarcado" by person to the
    people with escalas **and its guests** (the SPEC: escalas only; a guest
    could go to a deleted meeting too).
  - **Nothing for an event that already ended**: nobody can go to it.
  - The trigger keeps the old and new values (with the places' names) in
    `change`; the app writes the text. Titles use a prefix ("Cancelado:
    Ensaio do louvor", "Horário alterado: …", "Desmarcado: …") so the
    words never depend on the event's grammatical gender.
  - `apply_template_to_untouched` now **moves the events before replacing
    their items**: halfway through, a draft would look like an event with no
    program and tell everyone.
- **Who reads what:** posters (Mídia leaders, admin) may read every aviso
  (the editor needs scheduled, hidden and expired ones), but `/avisos`,
  Início and the dot use the reading rule (`announcementVisibleTo`), so a
  poster isn't told about avisos meant for others. One's own avisos never
  count as new.
- **The admin may delete an automatic aviso** (RLS); the screens offer
  Excluir only on manual ones (an automatic one is hidden). The RLS check
  cleans its test avisos this way.
- **Avisos in the navbar** (after Minhas escalas), not in the bottom nav
  (4 tabs, as decided); the dot is on the navbar's Avisos and on the
  bottom nav's Início, whose page lists the latest 3. Opening `/avisos`
  marks everything as seen from the browser, once; the page keeps showing
  which ones were new when it opened.
- **Mídia's "Incluir outros eventos"** = the **public events** plus any
  event that needs or already uses a media position. A new public event
  (Noite jovem) has no media escalas yet, and "uses Mídia" alone would
  never show it; meetings and rehearsals stay out.
- **Public agenda:** a draft public event is listed (the Saturday happens
  anyway) and its page says "Programação em preparação"; the Mensagem /
  Louvor lines show **once its program is published** (or it has none),
  so a preacher not yet confirmed isn't announced. "Reservado" for
  visitors comes from a new `public_slots` (time and place, no id),
  because `event_slots` is members-only. The places in the filter come
  from the weeks shown (the locations table is members-only). Eight whole
  weeks, Sunday to Saturday, the first from today. Public avisos show no
  author (names are never public). Header: navy with "Entrar", like
  `/entrar`.
- **`scripts/check-rls.mts` sets the seed's teams** for its five test
  logins and puts the developer's own back at the end (a git-ignored backup
  on disk survives a crash). The developer reshaped the dev teams while
  testing Slice 4 (Andréa leads Louvor, Nicolas is in Louvor and leads
  Mídia), which made 12 old checks fail for data reasons.
- **The seed matches people by name or email**, so a renamed test person
  ("Beatriz Lopes") doesn't stop it.

## 2026-10-19 — Specs for Slices 5–7 written at once; their defaults
- **What (developer):** write every remaining SPEC now (5, 6 and 7), build
  to the end, and refine the app after testing it working ("I can think
  better about it when I see it working"). Each slice still has its branch,
  STATUS, deploy guide and the check of its SPEC against the code (ROADMAP
  routine, step 6), which matters more for 6 and 7: they name tables that
  Slice 5 and 6 will create.
- **Written from the real code:** the SPECs start from STATUS.md at the end
  of Slice 4, so they reuse what exists: `ScheduleGrid` and the team editor
  for the Mídia area, `/api/health` as the one cron, `admin.ts` for the
  secret key, Meu perfil (`/perfil`) for preferences and the theme, the
  `fotos` pattern for attachments, `archived_at` for settings lists.
- **Slice 5 defaults:** Mídia e Comunicação is one ministry; only leaders of
  a media-area ministry and the admin post avisos (not Secretaria). Automatic
  avisos only for changes that could send someone to the wrong place or time
  (cancelled, reactivated, rescheduled, moved, deleted with escalas), made by
  triggers on `events`, one per event and kind, for the team, plus everyone
  who can see the event when it is within 7 days and published. An untouched
  draft with no team makes none, so "Aplicar às próximas" stays silent.
  Public agenda: all locations, "Reservado" for the rest, no names except the
  Mensagem line, `noindex` until launch.
- **Slice 6 defaults:** email only, through the community Gmail with
  `nodemailer`; an outbox written only by server code with the secret key
  (the cron has no session); one morning job at 08:00 (the existing
  `/api/health` cron moves from 10:00 to 11:00 UTC) with the digest,
  "Amanhã você serve", the leaders' summary two days before and scheduled
  avisos; immediate emails only within 72 h, sent in `after()`; a cap of 400
  a day because login codes share Gmail's ~500; only Ativo people receive
  emails; opt-out per kind in Meu perfil; `EMAIL_MODE=log` in dev. Removed
  escalas need a trace, so an `assignment_log` table.
- **Slice 7 defaults:** default theme Claro (Escuro and Sistema available,
  cookie so there is no flash); files up to 10 MB (pdf, images, mp3/m4a) in
  a private bucket `anexos`, opened through `/anexos/[id]`, which redirects
  to a 60-second signed link; comments for members, editable for 15 minutes;
  settings items archived, never deleted; Orientações edited by each
  ministry's leaders in Ministérios e grupos; a launch checklist
  (`docs/LAUNCH.md`) and a weekly `supabase db dump`, because Supabase backs
  up only paid projects.
- **Why:** the developer wants a complete app to test before refining;
  writing the specs with defaults keeps the work moving, and every default
  is written in each SPEC's decisions table, where it is easy to find and
  change.

## 2026-10-19 — Slice 4 choices while building (Steps 4.0–4.9)
- **No `search_people` / `similar_people` in SQL:** Pessoas loads everyone
  once (tens of people) and filters in the app (`filterPeople`,
  `findSimilarNames`), like the people pickers since Slice 2. One rule for
  "Andrea" = "Andréa", tested. `people.email` was already unique and lower
  case, so no new index.
- **Group leaders stay leaders** (`is_leader()` unchanged, the developer:
  "all leaders can see everyone's contacts"); a group's leaders manage its
  members like any ministry's.
- **Desativar in SQL:** `current_person_id()` and `is_admin()` require
  `active`, so every policy treats a deactivated login as a stranger at
  once; the app sends it to "Sem acesso".
- **"Reenviar convite" sends the login code** (`signInWithOtp`, no new
  login): Supabase can't invite the same email twice. A first invite uses
  `inviteUserByEmail` (the invite template with its code). `invited_at` is
  written with the secret key, so leaders can invite without update rights
  on `people`. The email can't change once it is a login (`people_guard`).
- **A grid cell opens Escalar with "Em"** when items need that position
  (two Orações): the first open item is chosen, the whole event is last.
  The Louvor grid's columns are the month's celebrations; Escalas gerais
  adds, with "Incluir outros eventos", events that need or already use the
  chosen ministries. Rehearsals never get a row.
- **The Louvor year is Louvor's view:** a mark per Saturday from
  `worshipMark` (Cancelada; Falta gente = nobody of Louvor; Falta música;
  Rascunho; Completa), not the whole program's state of Slice 3, because
  the Louvor leader plans their part.
- **"Copiar mês p/ WhatsApp": one line per position** ("Vocal: Andréa,
  Rennan", "Teclado: a definir"), declined left out, the title with the
  full name ("Escala do Ministério de Louvor · outubro de 2026", the
  article never depends on the ministry's gender). The SPEC's example
  joined some positions on one line; one per line is predictable.
- **Dia** is the one-column grid of a celebration next to its songs, with
  the month's celebrations as chips; the program editor stays the place
  for items and times.
- **Photos:** `/fotos/<person>/<photo>` reads the private bucket with the
  viewer's session; 404 for visitors. The browser crops the centre square
  (`squareCrop`) and writes WebP (JPEG where it can't). The photo labels
  are `PersonChip` (rounded, photo + name, mine semibold on the quiet
  ground with a darker outline); prose names stay `PersonName`.
- **"Funções" (admin) only on ministries:** a position on a group would
  turn it into a ministry; that stays a SQL change for now.

## 2026-10-19 — Slice 4: who edits people and teams, photos, Meu perfil (developer)
Answers given at the start of Slice 4; they replace the SPEC's first
defaults (`docs/SPEC-4.md`, decisions table).
- **Secretaria, a third global role** (`app_role`: admin | secretary |
  member; Administrador · Secretaria · Membro), set by the admin in
  Pessoas. Secretaria and admin are the only ones who **register people**
  and edit their name, phone, email, notes and photo, and only in Pessoas.
  Why: one place and few hands for people's data (LGPD); leaders plan,
  the secretary keeps the register.
- **Teams belong to their leaders:** only a ministry's or group's leaders
  (and admin) add people to it, mark positions and Líder, remove them,
  and send **"Convidar para o app"** to its people. Adding someone means
  **picking a person already registered** (a picker), never creating one;
  so Escalar has no "+ Nova pessoa": when the search finds nobody it
  points to Pessoas. Other leaders see Pessoas and every team read-only.
- **Every leader sees everyone's contacts**, as before, group leaders
  included (`is_leader()` unchanged): leaders need to call people.
- **Each person edits their own phone and photo** on a profile page,
  `/perfil` ("Meu perfil", from the name in the header), not in Minhas
  escalas. The email stays with Secretaria and admin, and can't change
  once it is someone's login (it is the login).
- **Desativar removes access:** a deactivated person's login counts as a
  stranger everywhere (`current_person_id()` needs `active`) and lands on
  "Sem acesso"; Reativar gives it back. They stay in old programs.
- **Photos of people** (developer: "to make it easier to identify them"):
  a round photo, or initials, inside a **rounded label** with the name
  (`PersonChip`) wherever people are listed; names inside sentences
  ("Mensagem com Alexandre") stay text. The browser crops and shrinks the
  photo to a 256 px square (about 20 KB) before uploading, so storage stays
  free (100 people ≈ 2 MB of the 1 GB). A **private** bucket (`fotos`):
  members only, never on public pages, served by the app (`/fotos/…`) with
  a long browser cache (a new photo gets a new address). Set by the person
  (Meu perfil), Secretaria and admin.

## 2026-10-19 — Slice 3 choices while building (Steps 3.1–3.8)
- **One state per celebration, in the order a leader works:** Cancelada,
  else Falta gente (a needed position nobody fills), else Falta música,
  else Rascunho (ready but not published), else Publicada. Pending answers
  don't count: someone is there. Why: a single chip must say what to do
  next; staffing comes before songs, publishing last.
- **The top of Celebrações:** today's (all day) or the next one, but a
  scheduled celebration wins over a cancelled one of the same day (dev had
  a cancelled 08:00 "Celebração das Crianças" before the 09:30 one). A
  cancelled Saturday alone stays on top, struck through.
- **"Sábado" badge → "Celebração" on other days:** an extra celebration on
  a Monday is not a Saturday. Same brass mark.
- **A fixed celebration keeps its date and category:** moving it would leave
  its Saturday empty (the generator sees the date as filled). A Saturday
  without celebration is cancelled ("Sem celebração neste sábado"). The edit
  form locks both and says why; the action refuses them too.
- **Celebração leaves "+ Novo evento"** (form and server): the Saturdays come
  from the schedule, extra ones from "+ Celebração extra" (admin, an
  ordinary event with the admin as organizer; the title can change, e.g.
  "Celebração de batismo").
- **Reativar is a page, like Cancelar** (`/calendario/[id]/reativar`), for
  one event at a time, and **warns about the place** ("Reativar mesmo
  assim"): a cancelled event freed it, and something may have taken it.
- **Excluir is a page too** (`/calendario/[id]/excluir`): the question, the
  loss and "Excluir definitivamente" (the second click). It goes back to
  `?voltar=` only when that is a path of this app and not one of the
  deleted events' own pages; else `/calendario`. `internalPath` refuses
  other sites (`//…`, `https://…`), so the link can't send anyone away.
- **`?ok=` messages** ("Evento excluído", "Evento reativado") on the page
  the action goes back to, from a fixed list in pt-BR (`StatusMessage`).
- **Year view:** the marks row is for fixed celebrations only; an extra one
  is a line of its day. A category or ministry filter hides "Reservado"
  (it has neither), and says so. "+" on each day row and month (leaders) opens
  "+ Novo evento" with that date. Print: A4 landscape through a `@page` rule
  that exists only while the year view is on the page, 6 months per page.
- **Modelo da Celebração reuses the program's item form** with a `target`
  (event or template). Times show as clock times from the schedule's start
  and are stored as minutes from it, so moving the start moves every item.
  ↑ ↓ use a new `set_template_order` (one statement, like the program's).
- **Configurações is a page now** (the Modelo da Celebração and the lists
  still "Em breve"), instead of the catch-all.
- **The daily cron calls `ensure_fixed_events`** instead of reading
  `locations`: one request does both jobs (keep-alive and new Saturdays).

## 2026-10-19 — Fixed celebrations in the database (Step 3.0)
- **What:** `fixed_schedules` ("Celebração de sábado", 09:30–12:25) and
  `ensure_fixed_events()` keep a real event for every Saturday through 31
  Dec of next year; `apply_template_to_untouched()` (admin) brings the
  template to the future celebrations nobody touched; `delete_events()`;
  migration `20261019035638_fixed_celebrations.sql`.
- **Extra celebrations stay with their organizer (developer):** only the
  fixed Saturdays are edited by every leader. A "+ Celebração extra" (a
  baptism on a holiday) is an ordinary event: organizer + admin edit it,
  and it can be deleted.
- **Linking the old celebrations, any time of the Saturday:** the SPEC
  linked only events at 09:30, but dev had 31 Oct at 10:00, and the
  generator would have made a second 31 Oct. Now any scheduled Celebração
  on a Saturday is linked: the one at 09:30 first, then the earliest; the
  rest stay normal events (listed in the migration notice). Linked events
  count as **touched**: they were made by hand, so "Aplicar às próximas"
  never overwrites them.
- **"Touched" (`program_edited_at`):** set by row triggers on
  `program_items`, `program_item_songs` and `assignments` (security
  definer, so a Louvor leader adding a song or a member answering marks it
  too). Moving an event moves its items, so it counts as touched; publishing
  or cancelling doesn't. The generator and "Aplicar" reset it to null after
  copying the template.
- **The schedule columns are out of reach of the API:** the trigger
  `events_guard_fixed` lets only privileged code (migrations, the SQL
  editor, security definer functions) set `fixed_schedule_id`, `fixed_date`
  and `program_edited_at`. Why: a leader who could mark a meeting as
  "fixed" would make it editable by every leader and impossible to delete.
  It checks `current_user` (not `auth.uid()`), because inside a security
  definer function the role is the owner while `auth.uid()` is still the
  caller.
- **Nobody deletes a fixed celebration, not even admin:** a restrictive RLS
  policy on delete, so the generator never has to bring one back. They are
  cancelled instead.
- **`ensure_fixed_events()` runs without a login:** the daily cron (Step
  3.3) has only the publishable key. Safe because it is idempotent and
  capped at 31 Dec of next year: any `until` beyond that is cut, so nobody
  can fill the calendar with years of events.

## 2026-10-18 — Desktop uses the width; quiet motion everywhere
- **What (developer):** on desktop the screens were "too centralized, too
  much blank space"; and the app felt rigid. Now every app page uses up to
  1440 px, and the app animates, simply and elegantly, also in future
  screens.
- **Width by columns, not stretching:** day lists are an agenda (the date
  on the left, staying in view; cards in 2 columns, 3 on very wide
  screens); Início puts the next event beside my ministries and Avisos;
  the celebration page puts the Cronograma beside my card, the team and
  the songs; Minhas escalas keeps Indisponibilidade in a right column; the
  event form has two columns; Repertório rows become columns (song,
  links, key). Notices and small forms keep a readable width. Phones are
  unchanged: one column, in the same order (the side column uses
  `display: contents` and `order` on phones, so nothing is duplicated).
- **Motion in one place:** `globals.css` holds the easing, the keyframes
  and the global rules (presses, icon nudges by lucide class, messages
  sliding in, `stagger`), so new code gets them without remembering.
  `Disclosure` (Radix Collapsible, already in `radix-ui`; the height
  animation comes from `tw-animate-css`, already installed) replaces the
  plain `<details>`. No new dependency.
- **Accordions** for secondary parts and options only: Orientações,
  Responder por função, Indisponibilidade (open when something is
  marked), Repetição in the event form (open when the event repeats),
  Mensagem e louvor in the editor (open while nothing is set). Never for
  the Cronograma, Equipe or Músicas, which must print.
- **Accessibility:** "reduce motion" turns every animation off; print has
  none; animations only start from a hidden state (`backwards`), so no
  transform stays on the page.

## 2026-10-18 — End of Slice 2 (Step 2.10)
- **Editor layout:** the program and the "Falta para… / Equipe" panel sit
  side by side only from 1280 px (`xl`). From 1024 px the navbar takes
  about 220 px, and the table's desktop columns need about 680 px next to
  the 300 px panel, so at `lg` the table spilled over the panel. Below
  `xl` the panel goes under the program, and the table's own box scrolls
  sideways if it is ever narrower than its columns (never the page).
- **Steps 2.6–2.10 were built without plan reviews**, by the developer's
  choice; the developer reviews the whole slice before the deploy.
- **Pages were checked as each test user** against a production build
  (`next start`), not the running `next dev`, which kept an old copy of a
  changed module ("songMeta is not a function"; restarting `npm run dev`
  fixes it).

## 2026-10-18 — Share on WhatsApp (Step 2.9)
Built without a plan review (developer: review the whole slice at the end).
- **The text is built on the server** (`buildWhatsAppText`, now with the
  "Mensagem com …" and "Louvor com …" lines) and handed to the button, so
  the editor and the celebration page share one builder. The confirm link
  uses the request's host (`x-forwarded-host`/`host`), as the SPEC asks: no
  new env var.
- **"Copiar p/ WhatsApp"** on the editor and, for leaders and admin, on
  the celebration page (not on cancelled events). It copies and says
  "Copiado"; where the browser can't copy (the dev server opened by IP on a
  phone is not HTTPS, so there is no clipboard), it shows the text
  selected to copy by hand, with "Abrir no WhatsApp" (`wa.me/?text=…`, to
  choose the chat).
- **Personal links** in the team list (editor and celebration page, leaders
  only): a WhatsApp icon after each person with a usable phone and
  something left to confirm, opening `wa.me/<number>` with "Oi, {nome}!…".
  Phones are read only by leaders and admin (RLS), so nobody else gets
  them.
- **No fake phones in the seed:** a made-up number may belong to a real
  stranger. To check a link on dev, give a test person your own phone in
  the SQL editor until the Pessoas screens exist (Slice 3).

## 2026-10-18 — "Mensagem com …" and "Louvor com …" built (Step 2.8)
Built without a plan review (developer: review the whole slice at the end).
- **One select fragment for every card** (`HIGHLIGHT_COLUMNS` +
  `highlightsOf`): theme, group, format and the event's assignments,
  filtered to the sermon position in TypeScript. Calendário, Início, Minhas
  escalas, Programação and the celebration header all use it, so the lines
  can't disagree. Preachers are in the order they were assigned.
- **`editsSermon`** joins `getAccess()` (leaders of the sermon position's
  ministry + admin), mirroring the SQL `can_edit_sermon()`.
- **Guard trigger `events_guard_lines`:** a leader who is not the organizer
  may change only their columns; anything else (even the title in the same
  update) is refused. It compares the whole row as JSON, so a column added
  later is protected without touching the trigger.
- **"Mensagem e louvor" in the editor** of celebrations (and of any event
  that already has a line): the preacher read from the escala, with
  "Escalar" opening the Mensagem item's Escalar for those who staff it; the
  theme; group and format as selects. The group list is short, so a select
  with "Outro grupo…" (name + "Adicionar '…'") replaces a search picker:
  still never a dead end. Only Louvor leaders and admin add groups.
- **Drafts:** the lines show on the card like the title (identification),
  also while the program is a rascunho.
- **Seed (dev):** the SPEC asked for a theme and group on 31 Oct, but the
  seed has no 31 Oct event, so 24 Oct gets "A graça que sustenta" with
  Ministério EON · Acústico, and 17 Oct Ministério de Louvor Epopeia ·
  Banda (its preacher, Alexandre, comes from the escala).

## 2026-10-18 — Assignments in the editor and unavailability (Step 2.7)
Built without a plan review (developer: review the whole slice at the end).
- **"+ Pessoa" on each item and on "Equipe do evento"** opens "Escalar":
  who is assigned there (status, warnings, Remover with a question), then
  a position and a person. Choosing a person saves at once, as Pendente,
  and the dialog stays open for the next one (a Saturday has several
  vocals). Each ministry staffs its own positions on any event, whoever
  organizes it; the read-only line says "Você escala as funções do seu
  ministério".
- **Only my ministries' positions are listed** (all for the admin), with a
  line saying the others belong to their leaders: DESIGN rule 3 hides what
  isn't available instead of disabling it. So Juliana sees only Recepção.
- **People:** who fills the position (`person_positions`), alphabetical,
  or everyone with "Mostrar todas as pessoas"; people without login are
  listed with "sem acesso ao app". Only people already in that very
  position there are left out. Warnings never hide or reorder anyone.
- **`assignments_on_day(day)`** (SQL, security definer, leaders and
  admin): the overload warning must also see assignments on events the
  leader can't see (another ministry's private meeting), whose times RLS
  hides. It returns only person, position, ministry and times (an item's
  end as in `itemEndTimes`), never titles or contacts, like "Reservado"
  already shows a time and place.
- **Warning text:** "Horários coincidem · Mídia · Filmagem" (times
  overlap), "Já escalado neste dia · Louvor · Vocal" (same day),
  "Indisponível de 20 a 27 out" / "Indisponível em 31 out", amber with an
  icon, next to each person in the list and on each assigned person.
- **Indisponibilidade in Minhas escalas**, at the end of both tabs: dates
  from today on (one day is fine, at most 366 days), an optional note only
  the person and the admin see, Remover without a question (cheap to
  redo).

## 2026-10-18 — Songs: Repertório and the song picker (Step 2.6)
Built without a plan review (developer: review the whole slice at the end).
- **Picker in the program editor.** Each item offers "Escolher música"
  (straight to the picker) or, once it has songs, "Músicas": the item's
  songs under its row, with ↑ ↓ for a medley and Editar (the day's key and
  note, or "Remover desta programação"). Louvor leaders and admin get it on
  any program, even one they don't organize: the structure stays read-only
  for them ("… · Você escolhe as músicas (Louvor)").
- **Search on the server** (`search_songs`, through a Server Action, 250 ms
  after the last key press; an older answer is ignored), as CLAUDE.md says
  for songs: only the server knows "última vez" and "×N". The empty search
  lists the whole repertoire, so a leader can also browse.
- **`search_songs` also returns notes and links** (new migration: a SQL
  function's columns can't change with `create or replace`, so it is
  dropped and created again). "Do repertório" and the edit form need them,
  and one query is simpler than a second lookup.
- **Nothing is created until "Adicionar música".** "Adicionar '…' ao
  repertório" and "Usar '…' só neste dia" only choose; closing the dialog
  leaves no song behind. Quick-create is hidden when a song with the same
  title exists, accents and case ignored (`hasSongTitled`).
- **The day's key is free text**, filled with the song's key: the mockups
  use keys like "G→A" and "Em". It is saved as typed (empty = the song's
  key).
- **`set_song_order(item, ids)`**: a medley's ↑ ↓ in one statement, like
  `set_program_order`.
- **One accent:** the mockup's brass on "Adicionar … ao repertório" and on
  the "Só deste dia" box became ink and a dashed neutral box (DESIGN rule 2:
  brass is the focus ring there).
- **Repertório:** the search is a plain GET form (`?q=`), so the server
  searches and back/refresh keep it. "Nova música" and Editar open the form
  in the list; links get "https://" when typed without it. `?editar=<id>`
  opens one song's form (the picker's "Editar no repertório").
- **Not built (later):** song tags (no table yet), "Salvar no repertório"
  for an avulsa, attachments (Slice 6), highlighting the matched letters,
  deleting songs (admin, SQL for now).

## 2026-10-18 — Program editor (Step 2.5)
Approved with the Step 2.5 plan.
- **↑ ↓ change the order, never the times.** Swapping times would go wrong
  for items with a fixed end (Momento CASA 11:17–11:35). When the order and
  the times disagree, the row says "Horário antes do item anterior" in
  amber (`timesOutOfOrder`), and the leader fixes the time.
- **A new item goes in at its time** (`insertionIndex`: after the last item
  starting at or before it). Editing an item's time keeps it in its place:
  positions change only when someone asks (↑ ↓ or add), so nothing jumps
  while you edit.
- **`set_program_order(e, ids)`** (SQL, caller's rights): renumbers an
  event's items in one statement. Supabase's client can't write `position =
  position + 1`, and one update per item could stop halfway. It fails if RLS
  keeps even one row from changing.
- **Each row saves on its own** (Editar opens the item's form in the row;
  one open at a time), so there is no page-wide "Salvar". "Publicar
  programação" is the page's one primary button; the form's buttons are
  secondary. Remover asks first: the item's songs and linked assignments
  go with it (the database cascades).
- **Read-only for other leaders:** the same page with a lock, "Somente
  leitura · organizado por Beatriz". A cancelled event's program stays as
  it was (no editing, no "Falta para…").
- **Draft on the celebration page:** people who may see a rascunho
  (`canViewProgram`: admin, leaders, assigned) get a "Rascunho" banner; the
  others get "Programação em preparação" instead of Cronograma, Equipe and
  Músicas (assignments stay readable by RLS for overload warnings, so the
  page hides Equipe itself).
- **"Programação" on calendar cards** for leaders and admin; in the week
  grid an event that is not a celebration opens its Programação.

## 2026-10-18 — Events on `/calendario` (Step 2.4)
Approved with the Step 2.4 plan.
- **Forms are pages:** `/calendario/novo`, `/calendario/[id]/editar`,
  `/calendario/[id]/cancelar`. They work well on phones, the back button
  works, and there is room for the scope choice. The organizer and admin
  get **Editar · Cancelar** on the calendar card; a celebration card still
  opens `/celebracoes/[id]` for everyone (members are most users).
- **Location conflicts are checked on save:** the form shows the amber list
  ("… · Reservado (15:00–17:00)") and "Salvar mesmo assim"; any change hides
  it again. The check uses exactly what will be saved, a series may cover 12
  months, and it costs one server call, not one per key press.
- **"Este e os seguintes" changes only the fields you changed**
  (`applyEventEdit`), so a date moved by hand or another place on one date
  stays. A new time goes onto each event's own day; the date changes only
  with "Só este evento". An event ends on the day it starts.
- **All or nothing:** `create_events` and `update_events` (SQL, caller's
  rights, so RLS decides) write a whole series in one transaction;
  `update_events` also moves each event's program items by the same amount
  and fails if RLS blocks even one row. Cancel uses it too.
- **`event_visible(level, ministry, organizer, event)`** holds the whole
  visibility rule and reads the row's own columns, so the events policy
  works inside `INSERT … RETURNING`; `visibility_allows` and
  `can_view_event` call it.
- **`event_slots` only for events with a location:** "Reservado" means a
  place is taken; an event without a place reserves nothing.
- **People search in the browser:** the picker loads the active people once
  (tens of rows) and filters with `matchesSearch` (accents and case
  ignored), instead of a Postgres search per key press. It uses shadcn
  **Command** (`cmdk`, new dependency, named in the stack): keyboard and
  screen-reader support, reused by the song picker (Step 2.6). It notes
  "já vê o evento" (`canSeeEvent`) without hiding anyone.
- **Week view:** Sunday to Saturday, the page widens (`data-wide`) and the
  grid scrolls inside its own box on phones. Overlapping events sit side by
  side (`layoutDay`).
- **Test people corrected:** the SPEC had Victor as "not in Louvor" and
  Débora as a plain member; in the seed Victor is in Louvor and Débora leads
  Mídia. Nicolas (no ministry) and Juliana (a leader of another ministry)
  check "Reservado" instead.
- **Not built (later, if asked):** month view, location and category
  filters, conflict borders in the week grid, "Reativar" a cancelled event,
  an Observações field.

## 2026-10-18 — "Mensagem com …" and "Louvor com …" on the event card
- **What (developer):** cards and the celebration header show who brings
  the sermon and its theme, "Mensagem com Alexandre — {tema}", and who leads
  the worship and how, "Louvor com Ministério EON · Acústico" (Slice 2, Step
  2.8). Identification only: assignments by position stay as they are.
- **Preacher read from the assignment (developer):** never typed twice, so
  the card, Equipe, Minhas escalas and the WhatsApp text can't disagree. To
  know which assignment is the sermon, one setting: `positions.is_sermon`
  (seed: Mensagem · Mensagem); code never depends on a position's name. A
  guest preacher is a person with just a name. A new behavior setting,
  approved by the developer.
- **Groups and formats** are configurable lists (`worship_groups`,
  `worship_formats`), not ministries: an invited group like Vocal Livre has
  no members in the app and must not appear in escalas or as an avisos
  target.
- **Public (developer):** on public events the preacher's name, the theme
  and the group may be shown to visitors, to draw people to a well-known
  guest: the one exception to "names are never public", through a view with
  only those columns (Slice 4).

## 2026-10-18 — Dev server open to phones on the home network
`allowedDevOrigins: ["192.168.*.*"]` in `next.config.ts`. Next 16 refuses
its dev files (403) to any origin but `localhost`, so a phone opening
`http://<PC's IP>:3000` saw the page but nothing interactive worked (☰,
buttons). The wildcard covers only home-network addresses and only
`next dev`; production is not affected. Installing the PWA still needs
HTTPS (prod) or `localhost` (USB + `adb reverse`), see CLAUDE.md.

## 2026-10-18 — One calendar for everyone; private events show as "Reservado"
- **What (developer):** no separate `/gestao/calendario`: `/calendario` is
  the only calendar, and leaders and admin create, edit, move and cancel
  events there (Step 2.4). Members may normally see every event; the
  organizer can make one private, and members outside it see only that the
  time and place are taken ("Reservado", no details).
- **Levels:** "private to the leadership" turned out to be exactly today's
  `team` (all leaders + admin + people assigned), so it stays one code,
  shown as **"Liderança"** on events and still "Equipe" on program items
  (there the assigned team is what matters: gates, sound check). One new
  level, **`ministry`** (events only): that ministry's members and
  leaders + admin. Admin and the event's organizer always see it.
- **Guests (developer):** at both private levels, besides the people
  assigned (who have a job), the organizer can add **guests**
  ("Convidados", table `event_guests`): someone called to one ministry or
  leadership meeting as an exception. Kept small: guests only gain sight of
  the event; no confirm/decline, no notification, not in Minhas escalas.
- **Seeing is not managing:** being on the team or in the ministry only
  lets you see the event; management stays with leaders (create) and the
  organizer + admin (edit, cancel).
- **Why:** management is not a separate world: everyone looks at the same
  calendar, and what each person can do or see depends on their access.
  Knowing that a room is taken matters even when the event is private, so
  the `event_slots` view gives members time and place, never details. Two
  levels with the same people would only confuse whoever picks one.

## 2026-10-18 — One navbar for every page, filtered by access
- **What (developer):** no separate Gestão menu, hub or header link. Every
  app page has the same **navbar on the left**: the members' pages for
  everyone, plus "Gestão" (Programação, Escalas gerais, Pessoas), "Áreas"
  (Louvor, Mídia e Comunicação) for leaders and admin, and "Admin"
  (Configurações) for admins (`navGroups`, tested). ☰ in the header:
  desktop = icons + names ↔ icons only, remembered in the `nav` cookie
  (read by the layout); phones = a drawer from the left (native `<dialog>`,
  slides in with CSS `@starting-style`). Phones keep the bottom nav: most
  people are members who only read, and one tap is easier with one hand.
  Navbar items not built yet open one catch-all page, `gestao/[...slug]`
  ("Em breve"); a member who opens a Gestão URL sees "Área restrita às
  lideranças".
- **Why:** one place to find everything, and each person sees only what
  their access allows (RLS still guards the data). The header moved from
  the root layout into `(app)/layout.tsx`, so only app pages get ☰.
  Gestão pages widen to 1200 px with CSS only (`data-wide` + the `wide:`
  variant, `:has()`). The catch-all means no link is ever broken (also
  "Editar programação" before Step 2.5), and a real page replaces it on its
  own, because Next.js prefers the more specific route.

## 2026-10-18 — RLS is checked by a script, by hand, on dev
- **What:** `scripts/check-rls.mts` (Step 2.2) signs in as the admin and
  the dev test users (Beatriz, Victor, Juliana, Débora) and prints ✓/✗ for
  about 20 statements: who can create and edit events, assign each
  ministry, change songs, see a draft program, read unavailability notes,
  and what anonymous visitors cannot read. Run it after any policy change:
  `node --env-file=.env.local scripts/check-rls.mts`.
- **Why:** Slice 2 adds the first writes by leaders, and RLS is the real
  guard, so a policy mistake would let a leader edit another ministry. It
  is an exception to "Vitest only for domain functions": it needs a real
  database and real logins, so it is not part of `npm test`.
- **How:** Node 22 runs TypeScript itself (no `tsx`, no new dependency).
  Passwords come from `RLS_TEST_*` in `.env.local`, never committed. A
  "cannot" line passes only on the RLS error (42501) or 0 rows, so a typo
  shows ✗, not a false ✓. Everything it writes is marked `[check-rls]`,
  dated 2099 and deleted at the end. Prod has no test users, so it stops at
  sign-in there.

## 2026-10-18 — WhatsApp text: everyone serving is in the team
"Equipe escalada" in the WhatsApp text lists **every** assignment not
declined, item-linked ones too (Mensagem: Alexandre), like the team list in
the app. Otherwise a person on a team-only item (Alice, gates and sound
check) would appear nowhere, since the Cronograma shows public items only.
Phones for `wa.me`: digits only; DDD + number gets 55; a number with "+",
or 55 + DDD + number, is kept; a number without DDD gets no link.

## 2026-10-18 — Overload: the same position on the same event is one job
`checkOverload` never warns about another assignment in the **same
position on the same event**: Victor as Teclado for the whole event and
also on "Ambientação", or Alexandre's Oração at the opening and at the end.
That is one job, so "Horários coincidem" would be a false alarm on almost
every celebration. Other positions (Kadu: Vocal and Filmagem) and other
events the same day (the afternoon Ensaio) still warn. Declined
assignments and cancelled events never count. Approved with the Step 2.1 plan.

## 2026-10-18 — A series is cut at 12 months, never refused
`generateSeries` stops 12 months after the first date, also when the "até"
date is later or missing; the first date is always created. The new-event
form (Step 2.4) still checks the date and explains the limit: the cut in
the domain is only a safety net, so a wrong date never creates years of
events. Dates are computed in São Paulo time, so every date keeps 09:30.

## 2026-10-18 — Visited pages stay in the browser for 5 minutes
- **What:** `experimental.staleTimes.dynamic = 300` in `next.config.ts`.
  Every page reads the session, so Next.js treats it as dynamic, and by
  default (0 s) each tap on a tab asked the server again, even for a page
  seen a second before. Now a page visited in the last 5 minutes opens
  instantly from the browser's memory.
- **Trade-off (accepted by the developer):** a save clears that memory at
  once (every Server Action that writes ends with `refresh()`), so you
  always see your own change. A change made by **someone else** shows up
  within 5 minutes, or on a reload. The memory is lost when the app closes.
- **Not now: realtime and offline mode.** Both are **add-ons** on top of
  this design, not rewrites, so they cost about the same after the roadmap
  as now. Realtime = a small client component that listens to Supabase
  Realtime (RLS applies) and calls `router.refresh()` (about 1–2 days for
  the main screens). Read-only offline = a service worker that keeps the
  last pages seen (about 2–4 days, with care for logout and old schedules).
  Offline **editing** is much more work and not planned. What keeps them
  cheap later: server-rendered pages, writes only through Server Actions,
  no app data in `localStorage`.

## 2026-10-18 — One git branch per slice, merged when the slice is complete
Each slice is built on `slice-N`, created from `main` when the slice starts.
Its deploy guide merges it into `main` (`git merge --no-ff`, one merge commit
per slice) after the prod migrations, then pushes. So `main` always equals
what runs in prod, and a half-built slice can never be deployed by accident.
Developer's rule. Slice 2's first three commits were moved from local `main`
to `slice-2` the same day (nothing had been pushed).

## 2026-10-18 — Dev for testing; prod deployed once per slice, real data after the roadmap
- **What:** all testing happens in dev. Prod is deployed only at the **end of
  each slice**, by the developer, following `docs/deploy/SPEC-N-DEPLOY.md`
  (one guide per slice; Claude Code adds each prod task to it as the steps
  are built). Prod gets **no real data** (people, invites, events) until the
  whole roadmap is done and the app is empty but working. The Slice 1.5 rows
  (developer + leaders) stay as they are.
- **Why:** the developer wants to test freely in dev, deploy in a few
  planned moments, and open the app to the community only when it is
  complete. One guide per slice means no prod task is lost between steps.
- **How:** a push to `main` is a prod deploy (Vercel), so commits stay local
  during a slice and are pushed by the guide, after its migrations ran on
  prod. Replaces "migration to prod after each step" (SPEC-2, Step 2.0
  note) and ROADMAP's "use it on a real Saturday" between slices.

## 2026-10-18 — Program items say what they need (`needed_position_id`, `needs_song`)
- **What:** template items and program items get an optional needed
  position and a "needs a song" flag, copied from the template and editable
  per event. "Falta para sábado" and the "Vaga aberta" / "Falta música"
  badges read them. A needed position is filled by someone not declined in
  that position, on the item or event-wide (Louvor items are usually covered
  by the event-wide team).
- **Why:** the SPEC asked for "item with an empty position", but nothing in
  the schema said an item needs a person. Rules in code (e.g. "type Louvor
  needs a song", found by name) would break when a type is renamed in
  Settings, and could not see "Oração da oferta sem responsável" when nobody
  was ever assigned. A new per-item setting, so the developer chose it
  (CLAUDE.md asks before new behavior settings).

## 2026-10-18 — WhatsApp team text grouped by position
One line per position, in ministry then position order (`Louvor · Vocal:
Andréa, Kadu, Rennan`; just `Recepção: Juliana` when the position has the
ministry's name). The SPEC's "Banda" line matched no ministry or position;
the developer chose positions so people see their exact role.

## 2026-10-18 — RLS check script, outside `npm test`
Slice 2 brings the first writes by leaders, so `scripts/check-rls.mts`
signs in as test users on the **dev** project and prints ✓/✗ per rule. An
exception to "Vitest only for domain functions": RLS lives in Postgres and
can only be checked against a real database. Run by hand after any policy
change, never in `npm test` or CI (it needs `.env.local` passwords).

## 2026-10-18 — TypeScript scripts run on Node itself, not `tsx`
Node 22.18+ strips TypeScript types on its own, so `node
--env-file=.env.local scripts/check-rls.mts` needs no new dependency (the
SPEC said `npx tsx`). Rules: `.mts` (an ES module, no "type" warning),
`import type` for types, no enums or other syntax that needs compiling.

## 2026-10-18 — Login by email code only (no links)
- **Why:** on the iPhone the home-screen app keeps its own cookies, apart
  from Safari. A login link always opens in Safari, so Safari logged in and
  the installed app never did (found in the Step 1.5.5 phone test). A code is
  typed **inside** whatever opened `/entrar`, so that browser or app gets the
  session. The developer chose **code only**, not link + code: one way to log
  in, no "which browser did it open in?".
- **How:** `/entrar` → email → "Enviar código" (`signInWithOtp`, still
  `shouldCreateUser: false`) → code field → `verifyOtp({ email, token })`.
  One Server Action, `loginWithCode`; the pressed button (`intent`) says the
  step. The code field accepts 6–10 digits and drops spaces. A wrong or
  expired code says so in pt-BR; an unknown email still gets "if this email
  is registered…" (LGPD).
- **Considered and rejected the same day:** a red "Este email não está
  cadastrado" for unknown emails. It would let anyone test whether a person
  uses the app, and membership in a religious community is **sensitive
  personal data** under LGPD (art. 5, II). The developer chose to comply, even
  for a small app: every email gets the same neutral answer. Don't offer this
  again; a hint shown to everyone (one that reveals nothing) is fine.
- **Invites carry a code too.** The invite email says: open the site, "Já
  tenho um código", type email + code. The action tries `type: "email"` and
  then `"invite"`, because a code from an invite may be checked as either
  (the docs list both; we couldn't confirm which one the server uses).
- **"Já tenho um código"** (a closed section) is always on `/entrar`, for
  invites and for when iOS reloads the app while the person reads the email.
  Enter in the code field always checks the code (it never sends a new one).
- **Removed:** `/auth/callback` (the `?code=` and `?token_hash=` links), the
  "link expirou" notice and `emailRedirectTo`. The Step 1.5.1 and 1.5.4
  entries below about links are history.
- **Dev and prod use the same two templates** (`supabase/templates/`), pasted
  by hand in both dashboards, so dev also logs in by code. The dev-only
  password form stays for test users.
- **Not by phone (yet):** SMS needs a paid provider (Twilio, about US$ 0.06
  per SMS to Brazil). Email only for now; noted in ROADMAP (Slice 5).

## 2026-10-17 — Claude Code may use `gh` only on this repo
- **A PreToolUse hook** (`.claude/hooks/gh-guard.mjs`, registered in
  `.claude/settings.json`) reads every shell command before it runs and
  denies a `gh` call that names another repo (`-R`, `--repo`, a github.com
  URL, a `gh api repos/…` path, a `gh repo <verb> owner/repo` argument), runs
  outside this folder without naming a repo (gh would use that folder's
  remote), sets `GH_REPO`/`GH_HOST`/`GIT_DIR`, or uses a command that isn't
  about one repo (gist, org, search, extension, `auth token`…). Developer's
  request after installing `gh`.
- **A hook, not permission rules:** a rule like `Bash(gh pr *)` can't tell
  which repo gh will use, since that comes from the folder's git remote or a
  flag anywhere in the command.
- It is a guard against mistakes, not a sandbox: gh started from inside a
  script file or another program isn't seen. Actions on this repo (even
  `gh repo delete`) still go through the normal permission prompts.
- The developer can run any `gh` command in their own terminal; the hook
  only applies to Claude Code.

## 2026-10-17 — Creating production (Step 1.5.4)
- **The checklist lives in `docs/PRODUCTION.md`**: Part A is the one-time
  setup, Part B the everyday rules (a push to `main` deploys; migrations go
  to dev, then prod).
- **Prod is never linked to the CLI.** Migrations reach it only with
  `npx supabase db push --db-url`, `--dry-run` first, run by the developer:
  the connection string holds the database password. The CLI stays linked to
  dev, so `--include-seed` and `npm run db:types` can't reach prod by mistake.
  The string goes into `$env:PROD_DB_URL` with `Read-Host`, so it is not
  saved in the PowerShell history.
- **The prod project keeps Supabase's default grants** (new tables exposed
  to the Data API): our migrations have no `GRANT`s, like dev. The checklist
  checks it with `has_table_privilege`.
- **Vercel before any invite, and the developer invites themself first.** An
  invite link goes to the site and expires; with sign-ups off, a magic link
  to an email with no login sends nothing, so the developer needs an invite
  too. It tests SMTP, the template, `token_hash` and the trigger before a
  leader sees them. The leaders are invited in Step 1.5.5, after a WhatsApp
  message. An expired invite is sent again (it works until accepted).
- **Email templates** (`supabase/templates/`): table layout and inline
  styles with hex copies of the tokens (email clients can't read CSS
  variables), light only, no images or web fonts (Georgia stands in for
  Fraunces). Navy header with a brass line, like the app header; one navy
  button; a copy-this-address fallback. Pasted by hand, never `config push`.
- **Invite subject "Seu convite para o Canto"** (developer's choice):
  neutral, while "Você foi convidado" is masculine and several leaders are
  women. The magic-link email says "vale por 1 hora", so the OTP expiration
  stays at 3600 s; the invite email promises no duration.
- **The GitHub repo is created with `gh`** (installed on the developer's
  computer, not a project dependency).

## 2026-10-16 — PWA manifest and icons (Step 1.5.3)
- **Icons are static files made by a one-off script**
  (`node scripts/make-icons.mjs`), not `src/app/icon.tsx`. Nothing runs in
  production for icons (Vercel serves plain files, the proxy skips `.png`),
  the manifest gets simple URLs (`/icons/icon-192.png`), and a maskable icon
  never becomes a `<link rel="icon">`. Cost: five small binaries in git; run
  the script again if the design changes.
- **No font file in git.** The script downloads only the letter "C" of
  Fraunces (opsz 144, weight 600) from Google Fonts each time it runs
  (`ImageResponse` needs ttf/otf/woff; `next/font` only has woff2). It uses
  `next/og`, so no new dependency.
- **Files:** `public/icons/icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png` (smaller letter, inside the 80% safe circle) for the
  manifest; `src/app/apple-icon.png` (180) and `src/app/favicon.ico` (32, a PNG
  inside an ICO header), which Next links by file convention. The favicon
  replaces the scaffold's Next.js logo.
- **Manifest colors and `viewport.themeColor` come from
  `src/lib/brand-colors.ts`**: hex copies of the tokens for places that can't
  read CSS variables. One theme color (`chrome`, navy): dark mode isn't built,
  and `chrome` is navy in both themes.
- **Manifest `id: "/"`** so the installed app's identity doesn't depend on
  `start_url`. **The proxy skips `.webmanifest`**: it needs no session refresh.

## 2026-10-16 — Production people script (Step 1.5.2)
- **Real people go in by a git-ignored script.** `supabase/prod/*.sql` is
  ignored and only `*.example.sql` is committed: real names and emails are
  personal data (LGPD). The admin copies `people.example.sql` to
  `people.sql`, fills it in and runs it in the prod SQL editor **before** the
  invites, so the `on_auth_user_created` trigger links each login. It stays
  this way until the Pessoas screens exist (Slice 3).
- **Names must be unique inside the script.** Ministry memberships and
  positions find people by name, like `seed.sql`; a name already in the
  table is skipped. A final check query lists everyone with their
  ministries, because a misspelled name makes a join skip a row silently.
- **The script also fills `person_positions`** (beyond the SPEC text):
  Início shows "Louvor · Vocal", not only "Louvor".
- **`celebration.example.sql` uses the category's `default_visibility`**
  instead of a hard-coded value, and inserts nothing if a Celebração already
  exists that day. It holds no personal data, so it is run as is (change the
  date in the SQL editor).
- Both scripts were checked on dev by running them twice in one transaction
  that was rolled back: no errors, no duplicates, nothing left behind.

## 2026-10-16 — Production safety in code (Step 1.5.1)
- **Password login needs two conditions:** `NODE_ENV !== "production"` and
  `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN === "true"`, in one constant
  (`src/app/entrar/password-login.ts`) used by the page and by
  `signInWithPassword`. `next build` sets `NODE_ENV` to `"production"`, so no
  production build (local `npm start` or Vercel) can show or accept it,
  whatever the flag says.
- **`/auth/callback` also accepts `?token_hash=…&type=email|invite`**
  (`verifyOtp`). The production email templates (Step 1.5.4) use it, so an
  invite works (a dashboard invite is not PKCE: the default template puts
  the tokens after `#`, which the server never sees) and a link works in
  any browser. `?code=` stays for dev, which keeps the default templates.
- **`GET /api/health`** answers 401 unless `Authorization: Bearer
  ${CRON_SECRET}` matches, and also when `CRON_SECRET` is not set (otherwise
  `Bearer undefined` would pass). It reads the request before anything
  else: with `cacheComponents`, a GET handler that never touches the request
  is prerendered at build time, and a saved 401 would be served forever.
  Its query is a 1-row select on `locations` with a cookie-less client
  (anon gets 0 rows; only an error fails the check).
- **One Vercel cron a day** (`vercel.json`, 10:00 UTC = 07:00 in São Paulo)
  keeps the free Supabase project from pausing. Slice 5's email job extends
  it.

## 2026-10-16 — Reference data in a migration (Step 1.5.0)
- **Ministries (with the "Liderança geral" group), positions, locations,
  event categories and program item types** live in the migration
  `20261017020111_reference_data.sql`, so production gets them with
  `db push` and never gets the fake people. `seed.sql` keeps only demo data
  (dev only).
- **Found by name, not by fixed UUIDs.** Dev already had these rows with
  random ids. New fixed ids would have failed on `ministries_area_key` (one
  Louvor, one Mídia) and duplicated the other rows, whose names are not
  unique. By name, the migration changed nothing on dev (same counts before
  and after) and inserts every row on a new database. Code and SQL scripts
  (e.g. `supabase/prod/people.sql`) find these rows by name, never by id.
- **Changing them later** (the real locations, categories…) means a new
  migration, until the Settings screens exist (Slice 6).
- `db push --include-seed` does **not** re-run a seed file that changed. It
  only saves the new hash. To test a changed seed on dev, run
  `npx supabase db query --linked -f supabase/seed.sql`.

## 2026-10-16 — Início instead of the Avisos tab (Step 8)
- **`/` is Início, the first tab** (developer's choice). It replaces the "Em
  construção" placeholder, and the **Avisos tab is hidden** until Slice 4: it
  led to Next's English 404. Nav: Início, Celebração, Calendário, Minhas
  escalas. Login still lands on `/`.
- **Início shows:** "Olá, Nome" (+ "Administrador"); a card with my
  ministries and positions ("Louvor · Vocal, Teclado" + "Líder",
  `myMinistries`) and "N escalas aguardam sua resposta" → Minhas escalas; the
  **next event** of any category; then **Avisos**, an empty state until the
  announcements table exists (Slice 4, developer's choice: no table now).
- **Next event** (`nextEvent`): the first one not ended (one happening now
  counts). **Cancelled events are skipped**, since they won't happen; the
  calendar still shows them.
- **"Aguardam sua resposta" counts events, not positions**
  (`eventsAwaitingAnswer`), like the cards in Minhas escalas, where one tap
  answers all my positions in an event.
- Role tags are neutral chips (`paper-sunk`), not brass: the Sábado badge on
  the event card is the view's one accent.
- `src/app/not-found.tsx`: unknown addresses get a pt-BR page instead of
  Next's English 404.
- Step 8 audit: the nav tabs and the "Canto" logo had no brass focus ring,
  and the logo was a 28 px tap target; both fixed. Everything else already
  met the checklist (44 px targets, icon + word status, pt-BR empty states).
- **Open for Slice 4:** does Avisos get its own tab back (5 tabs, or replacing
  one), or stay on Início with a "Ver todos" link to `/avisos`?

## 2026-10-16 — "Celebração" tab instead of the Celebrações list
- **The tab shows one celebration, not a list** (developer's idea): the list
  repeated the calendar, and on Saturday morning people want today's
  program, their part and "Agora / A seguir" in one tap. A "só celebrações"
  view will come with the calendar's category filter.
- **Which one** (`currentOrNextCelebration`): today's celebration stays all
  day, also after it ends (people look up songs and who served), until
  midnight; on any other day, the next one as it stands now. With two today,
  the one still to come wins once the first is over. A cancelled one is
  still shown, with "Cancelado" and the reason. Celebrations only: other
  events have no program yet, and a rehearsal or a leaders' meeting would
  take over the tab for people who are not part of it.
- **"Published"** = what RLS lets me see; there are no draft states yet
  (open question in ROADMAP, Slice 2).
- `/celebracoes` and `/celebracoes/[id]` share `CelebrationView`; the `[id]`
  page's back link became "‹ Voltar" (history back, else `/calendario`; the
  installed app on iPhone has no back button). Not-found links to the
  calendar. `?agora=HH:MM` works on both.

## 2026-10-16 — No "Só os meus" in Calendário
- **Removed the "Todos | Só os meus" toggle** from `/calendario` (developer's
  call after Step 7). It showed the same thing as Minhas escalas ("the events
  where I serve"), with less: no answers, no Orientações, declined events
  hidden, 8 weeks only. One place for my escalas is clearer. Calendar cards
  still show my part ("Você: Louvor · Vocal" + status), so the full calendar
  keeps that context.
- `filterMine`, its tests and strings went with it. The Step 5 entries below
  about "Só os meus" are history.

## 2026-10-16 — Minhas escalas (Step 7)
- **Answer all, or one position** (developer's choice "Both"). The card's
  Confirmar / Recusar answer all my positions in the event (one tap, like the
  celebration page). With 2+ positions, a collapsed "Responder por função"
  gives each position its own pair, both secondary, so the card keeps one
  primary button. **One Server Action** (`answerMyAssignments`) with an
  optional `assignmentId`: both paths run the same checks (`person_id = me`,
  `canAnswer`), and RLS + the trigger still guard the row.
- **An event stays in "Próximas" until it ends** (`splitUpcomingAndPast`),
  the same rule as `canAnswer`: on Saturday at 10:00 the celebration is still
  upcoming and can be answered until 12:25. "Anteriores" is latest first and
  goes back 3 months (`historyStart`).
- **Tab in the URL** (`/minhas-escalas?anteriores=1`), like "Só os meus".
- **Day headings like /calendario**, not a date inside each card as in the
  mockup: it reuses `EventCard` (new `children` slot) and `DaySection`, and
  the Celebração and the Ensaio of one day sit under one heading.
- **Each position has its own status badge**, not one combined status: this
  is the page where you look at and change each answer.
- **Declined events stay in "Próximas"** with "Recusado": this is where an
  answer is changed (unlike "Só os meus").
- **Orientações sit inside the card** (collapsed), not only behind the
  celebration link: rehearsals have no detail page yet. Past and cancelled
  cards show the positions and status only.
- Not built: "Marcar indisponibilidade" (Slice 2; no disabled button) and the
  mockup's "Chegar 09:30 · Músicas…" line (no data for it yet).
- `answerClosed` now says "Este evento…" (it also shows for rehearsals).

## 2026-10-16 — My name is highlighted
- Wherever names are listed, the logged-in person's name is **semibold ink
  on a quiet `paper-sunk` pill** (developer's choice among pill / underline /
  brass). Not brass: brass is the one accent, and on the brass "Agora" row a
  brass pill would disappear. Not an underline: it looks like a link.
  Screen readers hear "Luiz (você)". In print the pill turns white and the
  bold stays.
- One component, `PersonName` / `PeopleNames` (`joinNameParts` splits
  "Pedro e Débora" so each name can be styled). Used now in Equipe escalada
  and the Cronograma rows; every future list or grid of names uses it too.
- `servingNames` became `servingPeople`: it keeps the person id, because
  two people can share a name and only the id says which one is me.
- The header's first name is not highlighted: there it is always me.
- Test logins are in `.claude/test-users.local.md` (ignored by git). Pages
  can be checked logged in without a browser by posting the `/entrar`
  password form like a no-JavaScript browser.

## 2026-10-16 — Celebrações (Step 6)
- **Confirmar / Recusar answers all my assignments in the celebration**
  (developer's choice, as in the mockup): one primary button on the page.
  Only answers that change something are shown (`answerOptions`): pending →
  both; all confirmed → only Recusar; all declined → only Confirmar. None
  when the event is cancelled or over (`canAnswer`, checked again in the
  Server Action). Answering one position only comes in Minhas escalas.
- **"Agora / A seguir" only on the event's own day** (`programMoments`), so a
  celebration next week doesn't show "A seguir" on its first item. Cancelled
  celebrations show no moments.
- **The server sends "now" to `ProgramTimeline`**, then the browser keeps
  its own clock (every 30 s and when the screen wakes up): the first render
  in the browser must match the server's HTML. `?agora=HH:MM` (dev only)
  freezes the clock at that time on the event's day (`atLocalTime`).
- **Program rows: title + one stone detail line** "Tu és (G) + Águas
  Purificadoras (A) · até 11:35 · Pedro e Débora" (DESIGN.md), not the song
  in the title like the mockup. People who declined are left out of the row
  (`servingNames`) but stay in Equipe escalada with ✕.
- **The key shown is the day's key, else the song's default key.**
- **Song links must be http(s)** (`parseSongLinks`, zod `httpUrl`): a
  `javascript:` link can never be rendered.
- **One "Celebração não encontrada"** for a bad id, an event RLS hides and a
  non-celebration: the page never tells that a private event exists.
- **Orientações are `<details>`** (collapsible with no JavaScript). The answer
  form has two submit buttons, so it works before JavaScript loads.
- **Header date "17 de outubro · 09:30–12:25"** (`formatDayMonth`): the
  Sábado badge already says the weekday.
- **Equipe escalada shows a status icon per name** (word for screen readers)
  and one legend line with the words, instead of a badge per name.
- **Print** hides header, nav, buttons, the "Você está escalado" card, song
  links and the Agora/A seguir labels; fills turn white, borders stay.
- **Shared code:** `src/lib/queries/` (server-only loaders) and
  `src/lib/actions/` (Server Actions reused across pages). `/calendario` and
  `/celebracoes` share `loadUpcomingEvents` and `EventDayList`.
- **`BottomNav` reads the path behind `<Suspense>`.** The first dynamic
  route (`[id]`) has no known path at build time, so `usePathname()` failed
  the build. Its fallback is the same nav with no active tab.

## 2026-10-16 — Calendário (Step 5)
- **The window starts at 00:00 today in São Paulo** and lasts 8 weeks
  (`calendarWindow`), so this morning's events still show tonight.
- **"Só os meus" is a URL** (`/calendario?meus=1`), not client state: no
  client JavaScript, refresh and the back button keep the filter, and the
  server filters.
- **Cards show my part** (DESIGN.md's EventCard): "Você: Louvor · Vocal" +
  status, one row per ministry, from `groupTeamByMinistry` on my own
  assignments (so "least settled wins" applies here too).
- **"Só os meus" hides events where I declined everything**, so the list
  means "where I serve". They are not lost: "Todos" still shows them with
  "Recusado", and "Só os meus" says how many are hidden, with a "Ver todos"
  link. An event where I declined one position but serve in another stays.
- **Only worship cards are links** (to `/celebracoes/[id]`); other events
  have no detail page in this slice. The day heading is the card's date line.
- **Generated DB types** (`npm run db:types` → `src/lib/supabase/database.types.ts`):
  the clients are typed, so a wrong column or relation in a `select` fails
  `typecheck`, not at runtime. Re-run after each migration. Domain rules keep
  their own types in `src/lib/domain/types.ts`.
- **`(app)/error.tsx`** catches failed queries on member pages ("Tentar de
  novo" calls Next 16's `retry`).
- **Each page has its own `<Suspense>`** around what reads the request
  (session, `searchParams`, queries); the title stays outside and shows at
  once. Next 16 flagged `/calendario`: `(app)/loading.tsx` covers moving
  between pages, not a navigation inside one page like `?meus=1`. The filter
  is a small client component (`useSearchParams`), so the active option
  switches on the click while the events stream in. We chose this over
  `export const instant = false`, which would hide the warning and leave the
  toggle blocking with no feedback.

## 2026-10-16 — Domain rules for the program and team (Step 4)
- **The last item ends with the event.** It has no next item, so
  `itemEndTimes(items, eventEndsAt)` uses the event's end; without one the
  item is only a moment. "Fim da celebração" (12:25, event ends 12:25) is
  never "Agora", and after 12:25 both "Agora" and "A seguir" are empty, so
  the page doesn't say "Agora: Fim da celebração" all afternoon.
- **"Agora" includes the start and excludes the end**: at exactly 10:03 Louvor 1
  is "Agora" and Abertura is over. When items overlap, the one that started
  last wins. In a gap, "Agora" is empty and "A seguir" is the next item.
- **Equipe escalada is grouped by ministry**, not split into "Vocal" and
  "Banda" like the mockup: the schema has no "Banda". People are ordered by
  their first position, so singers still come before players.
- **One status per person per ministry, "least settled wins"**: any pending →
  Pendente; else any declined → Recusado; else Confirmado. The check mark
  means "everything answered, and yes". `combinedStatus` is reused by the
  "Você está escalado" card.
- **The setlist includes free-title entries** like "(Instrumental)": a guest's
  ad hoc song must be listed, and there is no clean rule to tell a
  placeholder from a song.
- **Domain functions are generic**: they ask only for the fields they use
  (`position`, `startsAt`…) and return the caller's objects, so pages keep
  titles, links and keys without the rules knowing about them.
- `formatDate` from the SPEC is `formatDateLong` (Step 0): a short date for
  cards will likely come later.

## 2026-10-16 — Auth choices (Step 3)
- **Members = logins linked to a person.** RLS helper `is_member()` (login
  has a `people` row) replaces "any logged-in user" for the `members` level,
  the reference tables, assignments and `people_public`. Supabase allows
  sign-ups by default and the publishable key is public, so before this a
  self-made login could read member data. Sign-ups are also turned off in the
  dashboard, but RLS is the real lock.
- **Login check in each page, not in `proxy.ts`:** app pages call
  `requirePerson()` (`src/lib/auth.ts`), which sends signed-out users to
  `/entrar` and unlinked logins to `/sem-acesso`. Layouts don't run again on
  client navigation, so a layout check would be skipped.
- **Session reads sit inside `<Suspense>`** (`cacheComponents`): the header
  name streams in, and `(app)/loading.tsx` is the boundary for pages.
- **`(app)` route group** holds member pages with the bottom nav; `/entrar`
  and `/sem-acesso` have no nav.
- **Magic link is invite only** (`shouldCreateUser: false`) and answers
  "link sent" even for unknown emails, so nobody can test which emails are
  registered (LGPD). The link works only in the browser that asked for it
  (PKCE code exchange in `/auth/callback`).
- **"Sair" signs out this device only** (`scope: "local"`), not the phone too.

## 2026-10-16 — Seed choices (Step 2)
- `supabase/seed.sql` finds rows by natural key (name, title, event +
  position), so it reads like `docs/SEED.md` and can run twice: unique
  constraints → `on conflict do nothing`, other tables → `where not exists`.
- Only the 5 events have fixed ids, `00000000-0000-4000-8008-00000000000N`
  (N = event number in SEED.md), so dev URLs survive a reset, e.g.
  `/celebracoes/00000000-0000-4000-8008-000000000001?agora=10:05`. They are
  valid v4 UUIDs because zod 4's `z.uuid()` checks the version digits.
- The seed ends by linking auth users that already exist to their `people`
  row. The trigger only runs when an auth user is created, so a user made
  before the seed would otherwise stay unlinked.
- Anyone assigned to a position also gets it in `person_positions`, so
  future pickers that filter by position include them.

## 2026-10-16 — Slice 1 schema choices (Step 1)
- Supabase CLI is a dev dependency (`supabase`), so `npx supabase` uses a
  fixed version and does not download it on every run.
- Names for everyone come from the view `people_public(id, name)`. RLS works
  on whole rows, so the `people` table (phone, email) stays limited to self,
  leaders and admin, and the view exposes only safe columns.
- A person answering an assignment may change only `status` and
  `responded_at`: enforced by a trigger, not column grants, because column
  grants would also limit admins and ministry leaders.
- One helper, `visibility_allows(level, event)`, holds the public / members /
  team rule for both events and program items. Items default to `public`,
  which means "no extra restriction beyond the event".
- `is_assigned_to` counts declined assignments too, so a person who declined
  can still open the event and change their answer.

## 2026-10-16 — Scaffold choices (Step 0)
- `@date-fns/tz` (official, tiny) for `America/Sao_Paulo`: date-fns alone has
  no timezones. Only `src/lib/domain/time.ts` uses it.
- shadcn/ui with Radix primitives (the Command picker builds on them).
  Dark variant is `[data-theme="dark"]`, not shadcn's `.dark` class.
- Kept Next 16.4 defaults `cacheComponents` and `partialPrefetching`.
- `typecheck` runs `next typegen` first: route types like `LayoutProps` are
  generated by Next.
- `proxy.ts` refreshes the session with `auth.getClaims()` (validates the
  token; Supabase's current recommendation over `getUser()` here).

## 2026-10-16 — Slice 1 runs against a Supabase cloud dev project
Free plan, no Docker needed. Schema changes still only through
`supabase/migrations/` (`npx supabase db push`). A production project will be
a second, separate Supabase project later.

## 2026-10-16 — Dev login: magic link + optional password
Supabase's built-in email only reaches project team members (about 2 emails
per hour), which is too little for testing several roles. Test users are
created in the dashboard with a password and "Auto confirm"; password login is
shown only when `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN=true`. Production uses magic
link with our own SMTP (Gmail app password).

## 2026-10-16 — People are separate from logins
`people` holds everyone (with or without contact info); `user_id` is
optional. Many members never use apps; leaders still need them in schedules.

## 2026-10-16 — Groups are ministries without positions
No extra flag: no positions means "never in escalas".

## 2026-10-16 — Ministry areas (`ministries.area`)
Louvor (`worship`) and Mídia e Comunicação (`media`) have their own areas;
only their leaders + admin edit them. Second approved behavior setting
after `is_worship`.

## 2026-10-16 — Warnings never block, never suggest
Location conflicts, unavailability and same-day overload only warn. No
automatic substitute suggestions: leaders decide.

## 2026-10-16 — Song references are linked, never copied
A program uses the song's library references; day-specific attachments are
extra and listed first. Fixes in the library reach every program.

## 2026-10-16 — Setlist is derived from the program
No setlist table: songs belong to program items, in program order.

## 2026-10-16 — Recurrence = one row per date
Shared `series_id`; edit scope "this" or "this and following". No RRULE engine.

## 2026-10-16 — Stack and cost
Next.js 16 + TypeScript + Tailwind v4 + shadcn/ui + Supabase + Vercel, target
R$ 0/month. Tests only for pure domain functions.

## 2026-10-16 — Name and look
"Canto" (an epopeia is made of cantos; canto = song). Church-bulletin look:
ink navy, parchment, single brass accent, Fraunces + Inter.
