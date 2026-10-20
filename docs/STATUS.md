# Status — end of Slice 7 ("Comfort and launch"): the roadmap is built

Date: 2026-10-19. Specs: `docs/SPEC.md` (Slice 1), `docs/SPEC-1.5.md`,
`docs/SPEC-2.md` (Steps 2.0–2.10), `docs/SPEC-3.md` (Steps 3.0–3.9),
`docs/SPEC-4.md` (Steps 4.0–4.9), `docs/SPEC-5.md` (Steps 5.0–5.8),
`docs/SPEC-6.md` (Steps 6.0–6.7) and `docs/SPEC-7.md` (Steps 7.0–7.8).
Decisions and their reasons: `docs/DECISIONS.md`. Production setup and
everyday rules: `docs/PRODUCTION.md`. Going live with the community:
`docs/LAUNCH.md`. After the roadmap, new work starts from this file and the
developer's review (see `docs/ROADMAP.md`, "After the roadmap").

**Slice 7 is built on dev, not deployed yet,** on `slice-7` (from
`slice-6`), Steps 7.0–7.8, the same day and the same way. With it every
slice of `docs/ROADMAP.md` is built. Prod gets Slices 5, 6 and 7 with their
guides, in that order (`docs/deploy/SPEC-5-DEPLOY.md`, `SPEC-6-DEPLOY.md`,
`SPEC-7-DEPLOY.md`), after the developer's review; then `docs/LAUNCH.md`.

**Slice 6 is built on dev, not deployed yet,** on `slice-6` (from
`slice-5`), Steps 6.0–6.7, the same day and the same way. Prod gets it
with `docs/deploy/SPEC-6-DEPLOY.md`, after Slice 5's guide.

**Slice 5 is built on dev, not deployed yet.** Steps 5.0–5.8 were built on
2026-10-19 on `slice-5`, without plan reviews: the developer asked for
Slices 5, 6 and 7 to be built to the end and reviewed as a whole. Slices 6
and 7 branch from it (`slice-6` from `slice-5`, `slice-7` from `slice-6`;
DECISIONS 2026-10-19). Prod gets it with `docs/deploy/SPEC-5-DEPLOY.md`.

**Slice 4 is merged into `main`** (merge `04bbad2`) and pushed.

**Slice 3 was reviewed and is merged into the local `main`** (merge
`9fce3c9`, not pushed): its prod migrations wait for the developer
(`docs/deploy/SPEC-3-DEPLOY.md`, items 2–5), then `git push origin main`.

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
- **Daily cron:** Vercel calls `/api/health` at 11:00 UTC (08:00 in São
  Paulo; since Slice 6), which keeps the free Supabase project from pausing,
  keeps a celebration on every Saturday, sends the morning emails and
  (Slice 7) removes orphan files.
- **Who uses prod:** the app is **not announced to the community yet**. Only
  the developer and two leaders follow the development (one invited, the
  other when their details arrive). The rest of the community comes later, by
  the developer's decision.

## What was built

### Slice 7 — Comfort and launch

Files and links where people need them (a song's cifra in the library, a
guide audio for one Saturday, a map on an event), comments on a
celebration, Claro · Escuro · Sistema, and Configurações for everything
that still changed by SQL. Then the launch checklist and the production
routines (backups, logins, the Gmail password).

| Step | What exists |
| --- | --- |
| 7.0 Schema | `20261019230000_comfort.sql`: `attachments` (+ enum `attachment_kind`; exactly one parent: event, item, song or one day's song; file or link; Público · Membros · Equipe, a song's always Membros) with `attachment_event`, `attachment_item`, `attachment_visible`, `can_view_attachment`, `can_attach_to` and `attachments_guard`; the private bucket `anexos` (10 MB; pdf, jpg, png, webp, mp3, m4a) with storage policies tied to the rows; `public_attachments(e)`; `comments` + `comments_guard` (15 minutes; deleting clears the text); `people.theme` (`claro` by default); `archived_at` on locations, categories, item types and templates, `sort_order` on categories and templates, `locations.public`; `general_reminders`; each ministry's leaders edit its Orientações (`ministries_guard`); `public_events` / `public_slots` leave out places that aren't public; `storage_usage()`, `biggest_attachments(n)` |
| 7.1 Domain | `attachments.ts` (validateUpload, normalizeUrl, safeFileName, defaultLabel, visibilityOptions, attachmentIcon, formatBytes, songReferences, storageLevel), `comments.ts` (canEditComment, canDeleteComment, commentBody), `theme.ts` (parseTheme, resolveTheme, nextTheme, the first-paint `THEME_SCRIPT`, run in the tests with fakes). 626 tests in 28 files |
| 7.2 RLS | `check-rls.mts`, Slice 7 lines (files by visibility, uploads by role, comments and the 15 minutes, lists only by the admin, Orientações by Louvor's leader, reminders): 122/122 ✓ |
| 7.3 Files | `/anexos/[id]` (reads the row with the viewer's session: a link's address or a 60-second signed link; 404 otherwise); `AttachmentsPanel` (choose → progress → label → visibility, straight to Storage with the person's session; "Adicionar link"; Remover asks first) and `AttachmentChips` (audio plays inline; print shows labels only) in the Repertório form, the song picker ("Do repertório" and "Só deste dia", listed first), the program editor (each item and the event) and the celebration; "Salvar no repertório" moves an avulsa's files to the new song; Público files on `/agenda/[id]`; the daily job removes files without a row and file rows whose upload never arrived |
| 7.4 Comments | `CommentsSection` on `/celebracoes/[id]` and the program editor: `PersonChip`, my name highlighted, Editar (15 minutes) and Excluir on mine, Excluir on any for the admin ("Comentário removido"); left out of print |
| 7.5 Theme | Claro · Escuro · Sistema: the header button cycles them, Meu perfil has the three; saved on `people.theme` and in the cookie `tema`; an inline script in the root `<head>` sets `data-theme` and `theme-color` before the first paint; another device follows the saved choice (`ThemeSync`); `/entrar`, `/agenda` and `/sem-acesso` follow the phone when there is no cookie; print is always light |
| 7.6 Configurações | Locais, Categorias de evento, Tipos de item, Modelos de programação (+ `/modelos/[id]`: the Slice 3 editor, from 19:00), Grupos e formatos do louvor, Lembretes gerais, Armazenamento (usage bar, the 10 biggest files with a link to where they are used); `SettingsList` (↑ ↓, Editar in place, Arquivar / Restaurar, Mostrar arquivados), one name per list; archived items leave the forms and pickers but stay where they are used; the Orientações editor in each ministry's team panel (Pessoas › Ministérios e grupos, Louvor and Mídia › Equipe); Lembretes gerais in Minhas escalas |
| 7.7 Launch | `docs/LAUNCH.md` (8 steps, from the meeting with the community to removing test data); `docs/PRODUCTION.md` Part C: the weekly backup with `pg_dump`, a login with the wrong email, rotating the Gmail app password |
| 7.8 Polish | Every role over the main pages on the prod build; `/agenda` renders at request time (a prerender error found there); the sweep also removes file rows without a file; the RLS fixture also seeds the test logins' roles; docs and the deploy guide |

### Slice 6 — Notifications

People learn about their escalas without opening the app: a morning email
when they have new or removed escalas or serve tomorrow, an email at once
when something they serve in within 72 hours is cancelled, moved,
rescheduled, reactivated or deleted, and avisos by email when the
communication team ticks the box. Leaders get "Falta para sábado" two days
before. Everyone turns each kind off in Meu perfil. Cost stays R$ 0 (the
community Gmail).

| Step | What exists |
| --- | --- |
| 6.0 Schema | `20261019210000_notifications.sql`: `email_outbox` (+ enums `email_kind`, `email_status`; the admin reads, the secret key writes), `people.email_prefs` (all on) and `last_digest_at`, `people_guard` (prefs only by the person, the digest time only by the job), `email_recipients()` (secret key only), `announcements.send_email` / `emailed_at` (never on Público; `emailed_at` out of the API), `assignment_log` with its triggers, `position_label()` |
| 6.1 Domain | `notifications.ts` (parseEmailPrefs, canReceive, netChanges, digestFor, digestKind, urgentFor, leaderSummaryFor, dailyBudget, dedupeKey), `emails.ts` (renderEmail, whenFromNow), `emailColors`. 606 tests in 27 files |
| 6.2 Transport and outbox | `src/lib/email/transport.ts` (`EMAIL_MODE` log · smtp · fail; nodemailer to smtp.gmail.com:465), `outbox.ts` (enqueue with dedupe, sendPending: claimed, 3 tries 15 minutes apart, 400 a day), `.env.example` |
| 6.3 Daily job | `/api/health` at `0 11 * * *`: fixed celebrations, digests, leaders' summaries, scheduled avisos, sending; each in its own try/catch; answers `{ ok, created, emails, sent, outbox, errors }` |
| 6.4 Immediate emails | `notify.ts` (inside `after()`): `updateEvents` (new times or place), `cancelEvents`, `reactivateEvent`, `deleteEvents` (team read before the delete); "Também enviar por e-mail" in the avisos editor (Membros and Direcionado) |
| 6.5 Preferences | Meu perfil › **Notificações** (`#notificacoes`): five switches that save on change ("Resumo para líderes" for leaders), "Os e-mails vão para …" |
| 6.6 E-mails | `/gestao/configuracoes/emails` (a card on the hub, `SettingsCard`): the last 100 by status, one opened (sandboxed HTML and text), Reenviar, "Enviar e-mail de teste para mim", today's count of 400, the mode, a warning without the secret key |
| 6.7 Polish | Docs, PRODUCTION.md (Gmail now also sends app emails; rotating the app password), deploy guide |

### Slice 5 — Communication

The Mídia e Comunicação team has its area (escalas per position, the avisos
editor, its team); members read **Avisos** meant for them, with a dot when
something is new, including **automatic avisos** when an event they serve
in is cancelled, moved or rescheduled; and anyone, without logging in,
opens the **public agenda** to see what happens and when the spaces are
taken.

| Step | What exists |
| --- | --- |
| 5.0 Schema | `20261019200000_announcements.sql`: enums `audience`, `announcement_source`, `system_kind`; `announcements` (+ `change` with the event's old and new values, `event_title_snapshot`) and `announcement_targets` (a ministry or group, an event's team, a person) with RLS; `people.announcements_seen_at`; `can_post_announcement`, `announcement_targets_me`, `announcement_visible`, `can_view_announcement`; the guard `announcements_guard` (manual avisos keep their author; on a system one only hidden/pinned change; nobody inserts a system one); triggers on `events` that write one automatic aviso per event and kind (`write_event_announcement`, `write_deleted_announcement`); `apply_template_to_untouched` moves events before replacing items; `people_guard` keeps `announcements_seen_at` to its person; `public_events`, `public_event`, `public_slots`, `public_program` for visitors. Seed: one aviso of each audience |
| 5.1 Domain | `announcements.ts` (isLive, isForMe, announcementVisibleTo, sortAnnouncements, unreadCount, isUnread, publishedAgo, defaultExpiry, parseSystemChange, systemAnnouncementText, systemAudience, estimateReach, announcementState, announcementProblem), `agenda.ts` (publicAgenda), `markdown.ts` (renderMarkdownLite, markdownToText, escapeHtml), `mediaMark`, Avisos in `navGroups`. 579 tests in 26 files |
| 5.2 RLS script | 13 new lines (posting, reading by audience and target, scheduled, no system inserts, seen_at, a real automatic aviso hidden but not rewritten, the public functions): 103/103 ✓ on dev. The script now sets the seed's teams for its test logins and restores the developer's |
| 5.3 Avisos | `/avisos`: Para você and Comunidade, pinned first, the brass dot on new ones, audience chips with the targets' names, the linked event, the author (`PersonChip`) or "Aviso automático"; opening it marks everything seen. Início: the latest 3 and "Ver todos". The navbar's Avisos item and the bottom nav's Início tab carry the dot ("N avisos novos" for screen readers) |
| 5.4 Mídia | `/gestao/midia` (`?aba=escalas` · `avisos` · `equipe`): the media positions by Dia · Mês · Ano (Cancelada, Falta gente, Completa), "Incluir outros eventos", "Copiar mês p/ WhatsApp", Escalar from a cell, the overlap warnings; Equipe is the team editor; read-only with the lock for other leaders. `AreaTabs`, `MonthNav`, `YearNav` shared with Louvor |
| 5.5 Editor | Mídia › Avisos: every aviso with its state (Publicado, Agendado para…, Expirado, Oculto), Editar · Ocultar · Fixar · Excluir; `/gestao/midia/avisos/novo` and `/[id]`: title, text with a live preview, Público · Membros · Direcionado (ministries and groups, event teams and people from one search), "Quem vai ver: cerca de N pessoas", linked event, Publicar agora / Agendar para, expiry (default: the event's end), Fixar |
| 5.6 Automatic | Checked through every path as a leader (rolled back): a series "Este e os seguintes", a program edit (nothing), cancel → reactivate, delete, "Sem celebração neste sábado", "Aplicar às próximas" (nothing). The cancel, reactivate and delete pages say the team gets an aviso |
| 5.7 Agenda | `/agenda` (own header with Entrar, no navbar, `noindex`): 8 whole weeks by day, public events with the Mensagem / Louvor lines, "Reservado" for the others, cancelled struck through, public avisos, a filter by place; `/agenda/[id]`: the public program once published. Read with no session (`createPublicClient`) and cached 5 minutes. `/entrar` links to it |
| 5.8 Polish | Docs, deploy guide, a last check run |

### Slice 4 — People and ministry areas

People and teams are managed in the app, with no SQL: the secretary
registers people (name only is enough) and their contacts and photo; each
ministry's leaders put registered people in their team, mark positions and
Líder, and invite them to the app; each person keeps their own phone and
photo in Meu perfil. Louvor plans a whole month in a grid (and sees the
year), the other ministries in Escalas gerais, with the same warnings as
the program editor. People show as rounded labels with their photo.

| Step | What exists |
| --- | --- |
| 4.0 Schema | Two migrations: `app_role` gets `secretary`; a deactivated person is a stranger to RLS (`current_person_id`, `is_admin` need `active`); `is_secretary`, `can_edit_people`, `can_invite`; `people.invited_at`, `people.photo_path`, `people_public` with `photo_path`; Secretaria inserts and updates people, a person updates their own row, `people_guard` decides the columns (role/active/login/invite: admin; the email stays once it is a login; the last admin stays); `people_access()` (last sign-in, never an email); team policies for each ministry's leaders on `ministry_members` and `person_positions`, `ministry_members_guard` (the last leader stays), `remove_from_ministry`; the private bucket `fotos` with its policies; `songs.archived_at` and `search_songs(q, archived)` |
| 4.1 Domain | `people.ts` (normalizeName, findSimilarNames, initials, photoUrl, formatPhone, maskPhone, personAccessState, filterPeople, accessCounts, squareCrop), `team.ts` (canEditPerson, canEditPhoto, canChangeLeader, canRemoveFromTeam, canChangeAdmin, canInvitePerson, inviteOffer, teamRows, teamsLine, parsePersonForm), `schedule.ts` (buildScheduleGrid, songsStatus, worshipMark, yearOverview, buildMonthWhatsAppText), `ministryFullName`, month helpers, Secretaria in `access.ts` and the navbar. 526 tests in 23 files |
| 4.2 RLS script | 24 new lines (people, teams on a test group, Secretaria on Nicolas, a deactivated login, photos, archived songs): 90/90 ✓ on dev; the last-admin guard checked in a rolled-back transaction |
| 4.3 Pessoas | `/gestao/pessoas`: search, ministry and Acesso filters with counts, the list with photos, masked phones and access chips, the detail (photo, contacts form for Secretaria and admin or read-only with WhatsApp, ministries, "+ Adicionar a um ministério ou grupo", Papel and Desativar for the admin), "+ Adicionar pessoa" with "Já existe '…'"; `/perfil` (Meu perfil); Escalar points to Pessoas when the search finds nobody |
| 4.4 Ministérios e grupos | `?aba=ministerios`: ministries and groups with counts, a people × positions grid with Líder that saves on each click ("Salvo"), × with a question, a picker of registered people, "+ Novo grupo", Funções (add, rename) for the admin; read-only with the lock for other leaders |
| Photos | `PersonAvatar` and `PersonChip` (rounded label); `PhotoInput` crops and shrinks in the browser; `/fotos/[person]/[photo]` for members only; in the header (→ Meu perfil), Início, Equipe escalada, the program editor, Escalar, the guests picker, Pessoas, the teams and the grids |
| 4.5 Grid + Louvor Escalas | `ScheduleGrid`; Louvor's Escalas with Dia · Mês · Ano, ‹ ›, the Músicas row, "Copiar mês p/ WhatsApp"; a cell opens Escalar ("Em" for the item) |
| 4.6 Louvor | Ano (a mark per Saturday), Músicas por sábado (the song picker), Equipe (the team editor), Repertório: Arquivar / Mostrar arquivadas / Desarquivar, "Salvar no repertório" for an avulsa |
| 4.7 Escalas gerais | `/gestao/escalas`: the general ministries by month, editable blocks for their leaders, Louvor and Mídia as read-only rows, the Ministérios filter, "Incluir outros eventos", "Copiar … p/ WhatsApp" per ministry |
| 4.8 Convidar | "Convidar para o app" / "Reenviar convite" (admin and the person's ministry leaders): `can_invite`, then the secret key in `src/lib/supabase/admin.ts` only; `SUPABASE_SECRET_KEY` in `.env.example` and the deploy guide |
| 4.9 Polish | Docs, the deploy guide's smoke test, a last check run |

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

### Slice 7
- **Worship groups and formats keep their Slice 2 `active`** (no
  `archived_at`): "Arquivar" turns it off; the other lists use
  `archived_at`.
- **`storage_usage()`** gives bytes and files per bucket; the 10 biggest
  files come from a second function, `biggest_attachments(n)`.
- **`locations.public` only changes the public functions** (`public_events`
  shows such an event without its place, `public_slots` leaves it out);
  members' "Reservado" (`event_slots`) still shows every place, so they
  know a room is busy.
- **Orientações stay one per line** ("- " bullets), as Minhas escalas has
  shown them since Slice 2; the editor's preview draws that list, not
  markdown lite. Lembretes gerais use markdown lite.
- **Other templates count from 19:00** in the editor (a template without a
  fixed schedule has no start of its own; only minutes are stored).
- **Not archivable:** the Celebração category and the fixed schedule's
  template (the Saturdays are made from them).
- **Uploads go from the browser straight to Storage** with the person's
  session, after an action creates the row (the storage policy needs it),
  so the progress shows and Vercel's 4.5 MB body limit doesn't apply.
- **Backups use `pg_dump`** (data only: the app's tables and the logins),
  not `supabase db dump`, which needs Docker; files are not in the backup.
- **Done-when people on dev:** Beatriz is admin on dev (the developer's
  tests), so Andréa, Louvor's leader there, did the uploads (7.3) and the
  Orientações (7.6). 31 Oct is a draft, so Victor sees "Programação em
  preparação" there (Slice 3 rule); he saw the library cifra on the
  published 24 Oct, and the guide audio only on 31 Oct as Andréa.
- **"Ministérios, funções e orientações"** on the hub opens Pessoas ›
  Ministérios e grupos: no separate page.

### Slice 6
- **`email_recipients()`** (not in the SPEC) gives the job and the actions
  who may receive emails; **`position_label()`** writes "Louvor · Vocal" in
  the log; the log's deleted-event rows come from a trigger on `events`.
- **`EMAIL_MODE=fail`** (dev) besides log and smtp; failed emails wait 15
  minutes between tries.
- **The domain signatures** are `digestFor(added, removed, tomorrow, prefs,
  now)` with `netChanges(log, current)` before it, `urgentFor(change,
  statuses, now)` → boolean (the email is `renderEmail`), and
  `leaderSummaryFor(positionIds, event, items, assignments)`.
- **"Desmarcado" (deleted) is urgent too**, and the 72 hours count from the
  earlier start (old or new).
- **No `APP_URL`:** links come from the request's host.
- **The admin's page is a list + a side panel** (filter by status, `?email=`
  opens one), not a table.
- **Checked on dev in log mode, not on a phone's mail app** (the SPEC's
  "dark and light mode of the mail app"): the deploy guide's smoke test
  does it with the one real test email.

### Slice 5
- **Automatic avisos** (DECISIONS 2026-10-19): the 7-day rule also covers
  moved and reactivated; times + place in one edit is one aviso; cancelling
  hides the event's other automatic avisos; deleting also tells the guests;
  nothing for an event that already ended. `apply_template_to_untouched`
  was reordered (a new `create or replace`), which the SPEC didn't foresee.
- **Public agenda:** drafts are listed (their page: "Programação em
  preparação"); the Mensagem / Louvor lines show once published. Visitors'
  "Reservado" comes from `public_slots` (new; `event_slots` is
  members-only), and `public_event` (new) feeds the event page. The window
  is 8 whole weeks (Sunday to Saturday). The header is navy with "Entrar"
  (the mockup's was paper), like `/entrar`.
- **Posters read every aviso only in the editor:** `/avisos`, Início and
  the dot apply the reading rule, so Débora isn't told about avisos for
  others. The admin may delete an automatic aviso (cleanup); screens offer
  Excluir only on manual ones.
- **Mídia "Incluir outros eventos"** = public events + events that need or
  use Mídia (SPEC: "as in Escalas gerais", which would never show a new
  public event). The Mídia Escalas tab has no side "Equipe" card (the
  mockup's): the Equipe tab is one click away.
- **System aviso texts** use a prefix ("Cancelado: Ensaio do louvor"), and
  "quarta-feira" (the app's `formatDateLong`) where the SPEC wrote
  "quarta".
- **More than the SPEC:** `isUnread`, `publishedAgo`, `announcementState`,
  `announcementProblem`; the RLS script's seed teams; the seed matches
  people by email too.
- **Not checked by Claude Code in a browser** (none on this computer): the
  editor's target picker and preview, the dot clearing after opening
  Avisos (checked by calling the action), 360 px layouts. Pages were
  fetched as the test users and as a visitor against a production build.

### Slice 4
- **Who does what changed at the start** (developer, DECISIONS
  2026-10-19): Secretaria (a new role) and admin register people and edit
  their data, only in Pessoas; leaders don't create people, they pick
  registered ones into their teams; so **Escalar has no "+ Nova pessoa"**
  (it links to Pessoas, or says to ask the secretary). Invites: the
  person's ministry leaders and admin (SPEC: admin only). **Meu perfil**
  (`/perfil`) instead of "Meus dados" in Minhas escalas. Desativar also
  removes access.
- **Photos of people** were not in the SPEC (developer's request).
- **No `search_people` / `similar_people` SQL functions:** the lists are
  small and filtered in the app (DECISIONS). No new email index: `email`
  was already unique and lower case.
- **"Reenviar convite" sends a login code** (Supabase can't invite the
  same email twice).
- **The Louvor year marks are Louvor's** (`worshipMark`: nobody of Louvor =
  Falta gente), not Slice 3's whole-program state.
- **The month WhatsApp text has one line per position** (the SPEC's
  example joined the instruments on one line).
- **Louvor's tabs are links** (`?aba=`), the Repertório's old `?q=` and
  `?editar=` links still open it.
- **Not checked by Claude Code in a browser** (none on this computer): the
  photo crop and upload from a real file, the dialogs (Escalar from a grid
  cell, the song picker from Músicas por sábado), the 360 px layouts, the
  invite email (no `SUPABASE_SECRET_KEY` in `.env.local` yet).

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

Migrations (Slice 7, dev only until its deploy):
`20261019230000_comfort.sql`. Slice 6:
`20261019210000_notifications.sql`. Slice 5:
`20261019200000_announcements.sql`. Slice 4:
`20261019120923_secretary_role.sql`, `20261019121000_people_and_teams.sql`.
Before them:
`20261016180255_slice1_core.sql`, `20261016183206_require_linked_person.sql`,
`20261017020111_reference_data.sql`, then Slice 2:
`20261018174708_slice2_planning.sql`, `20261018214723_visibility_ministry.sql`,
`20261018214727_private_events.sql`, `20261018231100_program_order.sql`,
`20261018235000_song_picker.sql`, `20261019000000_assignments_on_day.sql`,
`20261019010000_event_highlights.sql`. Slice 3 (dev only until its deploy):
`20261019035638_fixed_celebrations.sql`, `20261019105857_template_order.sql`.

- **Enums:** `app_role` (admin | secretary | member; `secretary` since Slice 4), `ministry_area` (worship | media),
  `audience` (public | members | targeted), `announcement_source` (manual | system),
  `system_kind` (cancelled | reactivated | rescheduled | moved | deleted) (Slice 5),
  `email_kind` (digest | reminder | urgent | announcement | leader_summary | test),
  `email_status` (pending | sent | failed | skipped) (Slice 6),
  `attachment_kind` (file | link) (Slice 7),
  `visibility_level` (public | members | team | ministry; `ministry` on
  events only), `event_status` (scheduled | cancelled), `assignment_status`
  (pending | confirmed | declined).
- **Tables:**
  - People and ministries: `people` (+ `invited_at`, `photo_path` in Slice 4), `ministries`, `positions` (+ `is_sermon`), `ministry_members`, `person_positions`, `unavailability`.
  - Songs: `songs` (+ `archived_at` in Slice 4).
  - Storage: the private bucket `fotos` (people's photos, members read; Secretaria, admin and each person write their own).
  - Settings: `locations`, `event_categories` (+ `default_template_id`), `program_item_types`, `program_templates`, `program_template_items`, `worship_groups`, `worship_formats`, `fixed_schedules` (Slice 3: "Celebração de sábado").
  - Events and program: `events` (+ organizer, draft, private levels, theme, group, format; Slice 3: `fixed_schedule_id` + `fixed_date`, unique, and `program_edited_at`), `event_guests`, `program_items` (+ needed position, needs song), `songs`, `program_item_songs`, `assignments`.
  - Avisos (Slice 5): `announcements` (one automatic per event and kind: unique `(event_id, system_kind)` where system), `announcement_targets`; `people.announcements_seen_at`.
  - Emails (Slice 6): `email_outbox`, `assignment_log`; `people.email_prefs`, `people.last_digest_at`; `announcements.send_email`, `emailed_at`.
  - Comfort (Slice 7): `attachments` (+ the private bucket `anexos`), `comments`, `general_reminders`; `people.theme`; `archived_at` on `locations`, `event_categories`, `program_item_types`, `program_templates`; `sort_order` on categories and templates; `locations.public`.
- **Views:** `people_public(id, name, photo_path)` (names and photos for members), `unavailability_dates` (dates without the note, leaders and admin), `event_slots` ("Reservado": time and place of scheduled events with a location).
- **SQL helpers:** `current_person_id`, `is_member`, `is_admin`,
  `is_leader`, `is_leader_of`, `can_edit_ministry`, `can_edit_worship`,
  `can_edit_sermon`, `can_edit_event`, `is_assigned_to`, `is_guest_of`,
  `belongs_to_ministry`, `event_visible`, `visibility_allows`,
  `can_view_event`, `can_view_item`, `can_view_program`,
  `has_answered_assignments` (Slice 3). `can_edit_event` also lets any
  leader edit a fixed celebration. Slice 4: `is_secretary`,
  `can_edit_people`, `can_invite`; `current_person_id` and `is_admin`
  need `active`.
- **Slice 5 helpers:** `can_post_announcement`, `announcement_targets_me`,
  `announcement_visible`, `can_view_announcement`.
- **Slice 7 helpers:** `attachment_event`, `attachment_item`,
  `attachment_visible`, `can_view_attachment`, `can_attach_to`; functions
  `public_attachments(e)` (anon, a public event's public files),
  `storage_usage()` and `biggest_attachments(n)` (admin).
- **Functions (caller's rights unless noted):** `create_events`,
  `update_events` (a series in one transaction), `set_program_order`,
  `set_song_order`, `search_songs`, `assignments_on_day` (security definer,
  leaders and admin). Slice 3: `ensure_fixed_events` (security definer,
  anyone, idempotent, capped at 31 Dec of next year), `apply_template_to_untouched`
  (security definer, admin), `delete_events`, `set_template_order`, and the
  internal `copy_schedule_template` (no one may call it). Slice 4:
  `people_access` (security definer, leaders, Secretaria and admin),
  `remove_from_ministry`, `search_songs(q, archived)`. Slice 5 (security
  definer, anon may call them): `public_events(from, to)`,
  `public_event(e)`, `public_slots(from, to)`, `public_program(e)`; and,
  callable by no one, `event_change_info`, `write_event_announcement`,
  `write_deleted_announcement`. Slice 6: `email_recipients()` (secret key
  only), `position_label(pos)`.
- **Policies on events (Slice 3):** "leaders edit fixed celebrations";
  "organizer deletes" (before the start, without answers); the restrictive
  "fixed celebrations are never deleted" (also admin).
- **Triggers:**
  - `assignments_guard_update`: a person answering may change only `status` and `responded_at`.
  - `events_guard_lines`: a leader who is not the organizer may change only the theme (sermon leaders) or the worship group and format (Louvor leaders); on a fixed celebration any leader is a full editor (Slice 3).
  - `events_guard_fixed` (Slice 3): only privileged code sets `fixed_schedule_id`, `fixed_date` and `program_edited_at` (it checks `current_user`, not `auth.uid()`).
  - `program_items_touch_event`, `program_item_songs_touch_event`, `assignments_touch_event` (Slice 3): mark the event touched (`program_edited_at`).
  - `on_auth_user_created`: links a new login to the `people` row with the same email.
  - `people_guard` (Slice 4): the columns each one may change (admin: role, active, login, invite; Secretaria: name, contacts, notes, photo; the person: phone and photo); the email stays once it is a login; the last active admin stays.
  - `ministry_members_guard` (Slice 4): a leader never takes away a ministry's last leader; memberships don't move.
  - `announcements_guard` (Slice 5): API inserts are manual (author = the poster); a manual aviso keeps its kind and author; a system one changes only `hidden_at` and `pinned`.
  - `events_system_announcements` (after update of status, times, place) and `events_deleted_announcement` (before delete): the automatic avisos (Slice 5).
  - `people_guard` (Slice 5 change): `announcements_seen_at` only by the person; Slice 6: `email_prefs` only by the person, `last_digest_at` only by the job.
  - `assignments_log` (after insert or delete on assignments) and `events_deleted_log` (before delete on events): the escalas log (Slice 6).
  - `attachments_guard` (Slice 7): a file's kind, address, file and author never change (its label, visibility and parent may: "Salvar no repertório" moves it); a check keeps a song's files Membros. `comments_guard`: the author edits for 15 minutes, a delete clears the text. `ministries_guard`: a leader changes only the Orientações. `people_guard`: `theme` only by the person.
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
| `/` | Início: "Olá, Nome", my ministries (+ Líder / Administrador), escalas waiting for my answer, next event (with "Mensagem com …"), the latest 3 avisos ("Ver todos") |
| `/avisos` | Avisos (Slice 5): Para você, Comunidade; opening it marks them seen |
| `/celebracoes` | The list (Slice 3): today's or the next celebration, the next 8 (`?proximas=`), the past ones by year (`?ano=`); state chips and "Editar programação" for leaders; "+ Celebração extra" for the admin |
| `/celebracoes/nova` | "+ Celebração extra" (admin): title, date, times; place, visibility and program from the Modelo |
| `/celebracoes/[id]` | One celebration, "‹ Voltar" (`?agora=HH:MM` in dev); "Programação em preparação" on a draft for people outside the team; for leaders "Copiar p/ WhatsApp" and the team's `wa.me` links; "Reativar" on a cancelled one |
| `/calendario` | Lista (8 weeks), Semana (`?vista=semana&semana=…`) or Ano (`?vista=ano&ano=…`, filters `categoria`, `ministerio`, `semCelebracoes`); "Reservado" for events I can't see; "+ Novo evento", Programação, Editar · Cancelar · Reativar · Excluir by access; `?ok=` messages |
| `/calendario/novo` (`?data=`), `/calendario/[id]/editar`, `/calendario/[id]/cancelar` | Event forms (leaders create, never a Celebração; organizer and admin, any leader on a fixed celebration, edit and cancel) |
| `/calendario/[id]/reativar`, `/calendario/[id]/excluir` | Reativar a cancelled event; Excluir one created by mistake (`?voltar=`) |
| `/minhas-escalas` | My escalas (`?anteriores=1`: last 3 months), Lembretes gerais (Slice 7) and Indisponibilidade |
| `/gestao/programacao` | Next 8 weeks with Rascunho / Falta música / Vaga aberta, and Excluir where allowed |
| `/gestao/programacao/[eventId]` | The program editor: items, songs, Escalar, "Mensagem e louvor", "Falta para…", Publicar, Copiar p/ WhatsApp |
| `/gestao/louvor` | Louvor area (Slice 4): `?aba=escalas` (default; `periodo=dia\|mes\|ano`, `mes=`, `evento=`, `ano=`), `musicas` (`mes=`), `repertorio` (`q=`, `editar=`, `arquivadas=1`), `equipe` |
| `/gestao/escalas` | Escalas gerais (Slice 4): `mes=`, `ministerio=` (several), `outros=1` |
| `/gestao/pessoas` | Pessoas (Slice 4): `q=`, `ministerio=`, `acesso=`, `pessoa=`, `novo=1&nome=`; `aba=ministerios&ministerio=` |
| `/perfil` | Meu perfil (Slice 4): photo, phone; Notificações (`#notificacoes`, Slice 6) |
| `/fotos/[personId]/[photoId]` | A person's photo, members only (404 otherwise), cached by the browser |
| `/gestao/configuracoes` | Admin: Comunidade (Modelo da Celebração, Ministérios, Lembretes gerais, E-mails, Armazenamento) and Listas (Locais, Categorias, Modelos, Tipos de item, Grupos e formatos do louvor) |
| `/gestao/configuracoes/locais`, `/categorias`, `/tipos`, `/modelos`, `/louvor`, `/lembretes` | Admin (Slice 7): add, rename, ↑ ↓, Arquivar / Restaurar |
| `/gestao/configuracoes/modelos/[id]` | Admin (Slice 7): a template's program (the Slice 3 editor, from 19:00) |
| `/gestao/configuracoes/armazenamento` | Admin (Slice 7): storage used of 1 GB, the 10 biggest files |
| `/anexos/[id]` | A file or link (Slice 7): with the viewer's session, a link's address or a 60-second signed link; 404 when not allowed |
| `/gestao/configuracoes/emails` | Admin: the outbox (`?status=`, `?email=`), Reenviar, test email (Slice 6) |
| `/gestao/configuracoes/celebracao` | Admin: Horário fixo, the template's program, "Aplicar às próximas celebrações" |
| `/gestao/midia` | Mídia e Comunicação (Slice 5): `?aba=escalas` (default; `periodo=dia\|mes\|ano`, `mes=`, `evento=`, `ano=`, `outros=1`), `avisos`, `equipe`; `?ok=` messages |
| `/gestao/midia/avisos/novo`, `/gestao/midia/avisos/[id]` | Novo aviso / Editar aviso (Mídia leaders and admin) |
| `/agenda`, `/agenda/[id]` | Public agenda (Slice 5, no login, `noindex`, cached 5 min): `?local=` |
| `/entrar` | Login by email code; password form in dev only |
| `/sem-acesso` | Logged in, but not linked to a person |
| `/api/health` | Daily cron at 11:00 UTC: 401 without `Bearer ${CRON_SECRET}`, else fixed celebrations, digests, leaders' summaries, scheduled avisos and sending; answers `{ ok, created, emails, sent, outbox, errors }` (Slice 6) |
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
`saveFreeSongToLibrary`, `setSongArchived` (songs.ts, Slice 4);
`savePerson`, `saveMyPhone`, `setPersonPhoto`, `removePersonPhoto`,
`setPersonAccess` (people.ts); `addToTeam`, `setTeamLeader`,
`setPersonPosition`, `removeFromTeam`, `createGroup`, `addPosition`,
`renamePosition` (teams.ts); `invitePerson` (invites.ts);
`markAnnouncementsSeen`, `saveAnnouncement`, `setAnnouncementHidden`,
`setAnnouncementPinned`, `deleteAnnouncement` (announcements.ts, Slice 5);
`saveEmailPrefs` (notifications.ts), `resendEmail`, `sendTestEmail`
(emails.ts, Slice 6); `createFileAttachment`, `finishFileAttachment`,
`createLinkAttachment`, `removeAttachment` (attachments.ts), `addComment`,
`editComment`, `deleteComment` (comments.ts), `saveTheme` (theme.ts),
`saveListItem`, `moveListItem`, `setListItemArchived` (settings.ts),
`saveGuidelines` (teams.ts) (Slice 7);
plus the login actions in `src/app/entrar/`. Data loaders
(`src/lib/queries/`): events, celebration, my-schedule, my-ministries,
event-form, programacao (editor, list, `loadAssignOptions`), repertoire,
highlights (`HIGHLIGHT_COLUMNS`), share (WhatsApp text and `wa.me` links);
Slice 3: celebrations (list, `loadFixedSchedule`), template, deletion,
year, and `event-writes` (location conflicts and the row mappers shared by
the event actions, server-only); Slice 4: people (`loadPeople`), schedule
(`loadSchedule`, `loadCelebrationSongs`, `monthRange`). Slice 5:
announcements (`loadAnnouncementFeed`, `loadUnreadCount`),
announcement-editor (`loadEditorAnnouncements`, `loadAnnouncementForm`),
agenda (`loadPublicAgenda`, `loadPublicEvent`, cached, through
`createPublicClient`, `src/lib/supabase/public.ts`). Slice 6, server-only
in `src/lib/email/`: `transport.ts`, `outbox.ts`, `jobs.ts` (digests,
summaries, avisos by email, urgent), `notify.ts` (inside `after()`).
Slice 7: attachments (`toAttachmentViews`), comments (`loadComments`),
settings (the lists, `loadGeneralReminders`, `loadStorage`), template
(`loadOtherTemplate`); `src/lib/storage/sweep.ts` (`removeOrphanFiles`,
the daily job, secret key).

## Checks

### Slice 7 (2026-10-19)
- `npm run lint`, `npm run typecheck`, `npm test` (626 tests in 28 files)
  and `npm run build` pass. `scripts/check-rls.mts` prints 122/122 ✓ on
  dev. One run first failed (21 ✗) because Beatriz is admin on dev now:
  refused writes went through (Louvor renamed "Louvor 2", Victor made
  admin). Both were undone, and the run now sets the test logins to Membro
  for its duration and puts the developer's roles and teams back after
  (teams compared by a hash before and after: identical).
- **Schema:** the bucket itself refuses a 12 MB file and an `.exe`.
- **Files, through the real actions and Storage, on the prod build:**
  Andréa (Louvor's leader on dev) uploads a cifra PDF to "Sede" (library)
  and a guide audio to "Águas" on 31 Oct only; Victor opens the cifra on
  24 Oct and not the guide; `/anexos/[id]` answers 302 to a signed link for
  Andréa and 404 for Victor (the guide) and a visitor; Juliana can't remove
  them, Andréa can. The daily job removed a 2-hour-old file row without a
  file and kept a fresh one.
- **Comments:** Victor adds and edits his; the admin removes another
  ("Comentário removido", the text cleared).
- **Configurações:** every page opens for the admin; Victor gets "Área
  restrita às lideranças"; the admin adds a place (a second "Sala 2" is
  refused once the name check was added), adds a reminder that shows in
  Victor's Minhas escalas, archives Ensaio (gone from Novo evento, still on
  its rehearsal's edit form), makes a template and adds an item from
  19:00 (18:30 refused); Andréa saves Louvor's Orientações, Juliana is
  refused. All restored or removed afterwards.
- **Every role, on the prod build:** 27 pages (Início, Celebração and one
  celebration, Calendário in its three views, Minhas escalas, Avisos, Meu
  perfil, Programação and its editor, Escalas gerais, Pessoas and
  Ministérios, the four Louvor tabs, the three Mídia tabs, Configurações,
  Agenda) answer 200 for the admin, Andréa, Juliana, Débora and Victor, and
  the public pages for a visitor; after the `/agenda` fix the server log has
  no errors. Secretaria has no test login on dev (Alice has no login), so
  its pages were checked through the RLS lines only.
- **Not seen in a browser** (none on this machine): the dark-mode walk
  against the mockups, 360 px, a real upload with progress, the audio
  player, print. For the developer's review.

### Slice 6 (2026-10-19)
- `npm run lint`, `npm run typecheck`, `npm test` (606 tests in 27 files)
  and `npm run build` pass. `scripts/check-rls.mts` prints 111/111 ✓ on dev
  (8 new lines: preferences, the digest time, Secretaria, the outbox and
  the log, `email_recipients`, `emailed_at`, no Público by email).
- **On dev, log mode, with the dev secret key** (added by the developer,
  2026-10-19), through the real Server Actions and the cron route:
  - the test email shows in the server log and becomes "sent"; with
    `EMAIL_MODE=fail` it is tried again and ends "failed" after 3 tries;
    "Reenviar" (admin; Juliana refused) sends it;
  - the cron twice in a row: the digest is queued once and sent in the
    same run (after a fix), the second run queues none;
  - Victor with Lembretes off: his digest lists 3 new escalas and no
    "Amanhã você serve"; with it on, "Amanhã você serve" is there;
  - cancelling tomorrow's rehearsal emails Victor at once ("Cancelado: …
    (amanhã, 19:30)"); one 10 days ahead sends nothing;
  - an aviso for Louvor with the box ticked goes once to its 5 people with
    the app; saving an edit sends nothing more;
  - a temporary celebration two days ahead: Andréa (Louvor's leader on dev)
    gets "Falta para quarta-feira · Louvor" with the open item and
    Victor's pending answer.
  The test events, escalas and avisos were removed; the outbox rows stay
  as examples on the E-mails page.
- **For the developer:** the deploy guide's real test email, opened on a
  phone in light and dark mode; the switches in Meu perfil in a browser.

### Slice 5 (2026-10-19)
- `npm run lint`, `npm run typecheck`, `npm test` (579 tests in 26 files)
  and `npm run build` pass. `scripts/check-rls.mts` prints 103/103 ✓ on dev,
  leaves no test aviso or event behind, and the developer's teams are the
  same after a run (checked with a hash of the five logins' rows).
- **Triggers, on dev in rolled-back transactions:** cancel, reactivate and
  cancel again update one row; far ahead → the team only; no team, far →
  nothing; delete → one "Desmarcado" by person; "Aplicar às próximas" (59
  untouched Saturdays moved) → nothing. As Andréa (a leader) through
  `create_events` / `update_events` / `delete_events`: a series "Este e os
  seguintes", a program edit (nothing), "Sem celebração neste sábado".
- **Pages fetched as the test users** (production build on :3001): Victor's
  Avisos and Início (Para você, the dot, then none after the seen action),
  Juliana's (no Louvor aviso), Débora's Mídia tabs (Kadu's "Horários
  coincidem · Louvor · Vocal" in Filmagem), the editor, Beatriz's
  read-only area and "Área restrita" on the editor, Victor's "Área
  restrita" on Mídia.
- **Server Actions called like the browser does:** Débora publishes a
  Direcionado aviso for Louvor + the 31 Oct team and schedules one;
  Beatriz is refused; no targets → "Escolha para quem é o aviso."; Débora
  deletes the scheduled test aviso (removed).
- **As a visitor:** `/agenda` with the public avisos, events and lines, a
  temporary private meeting as "Reservado" (its title nowhere in the HTML)
  and a cancelled public one struck through, the place filter;
  `/agenda/[id]` with public items only; no names but the preacher, no
  emails, phones or photos in any of the HTML. The temporary events were
  removed.
- **For the developer, in a browser:** the editor (target search, preview,
  scheduling, "Quem vai ver"), the dot going away after opening Avisos,
  Ocultar on an automatic aviso, the Mídia grid's Escalar, `/agenda` on a
  phone and at 360 px.

### Slice 4 (2026-10-19)
- `npm run lint`, `npm run typecheck`, `npm test` (526 tests in 23 files)
  and `npm run build` pass. `scripts/check-rls.mts` prints 90/90 ✓ on dev
  and leaves nothing behind (checked in SQL).
- **The last-admin guard**, in a rolled-back transaction as the dev admin:
  stopping being admin and deactivating are refused; other own changes
  are allowed.
- **Pages fetched as the test users** (production build on :3001):
  Pessoas as the admin (everything), Juliana (contacts read-only, no
  "Adicionar pessoa", search), Beatriz ("Para convidar, a secretaria
  precisa cadastrar o e-mail"), Victor ("Área restrita"); Ministérios e
  grupos (Beatriz edits Louvor, Juliana reads it with the lock, the admin
  gets "Novo grupo" and Funções); Meu perfil (Victor); the Louvor tabs
  (Escalas with Dia, Mês and Ano, Músicas por sábado, Repertório with
  "Mostrar arquivadas", Equipe) as Beatriz and, read-only, Juliana; the
  October grid shows statuses, my name highlighted, Kadu's "Horários
  coincidem" and the Músicas row; Escalas gerais as Juliana (Recepção
  only, editable), the admin (every general ministry, "Vaga aberta"),
  Alexandre with "outros" and Victor (restricted).
- **Server Actions called like the browser does:** "Andrea" comes back as
  "duplicate" of Andréa; Juliana can't add a person, change Louvor's
  leaders or someone's role; Beatriz can't drop her own last Líder; an
  invite without email is refused; Beatriz marked and unmarked Kadu for
  Violão (both saved).
- **A photo round-trip** (Victor uploads, `photo_path` set): Juliana gets
  it from `/fotos/…` with `private, max-age=31536000, immutable`, a visitor
  gets 404, Pessoas shows it; removed after.
- **For the developer, in a browser:** choose a real photo in Meu perfil
  (crop and upload) and see it in the header; Escalar from a grid cell
  (with "Em" on a cell with two Orações); the song picker from Músicas por
  sábado and "Salvar no repertório" on an avulsa; Arquivar a song; the
  team checkboxes ("Salvo"); the 360 px layouts; "Copiar mês p/ WhatsApp"
  pasted in a chat. Invites need `SUPABASE_SECRET_KEY` in `.env.local`
  (the dev project's secret key) and your second email in the Supabase
  team.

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

- **Ministração + Vocal on the same celebration says "Horários
  coincidem"** (the Slice 2 overload rule: two positions at the same
  time). In Louvor that pair is normal; decide whether some positions
  should never warn together (it would be a new setting).
- **An email typed wrong and already invited** can't be fixed in the app
  (the email of a login never changes): delete that user in Supabase →
  Authentication → Users, fix the email in Pessoas, invite again.
- **A grid loads a whole month** (or year, for Ano) with every item and
  assignment, plus one `assignments_on_day` call per day shown. Fine for
  one community; narrow it if it gets slow.
- **Funções on a group** (which would make it a ministry) stay a SQL
  change.
- **Nothing is deleted from the lists in the app** (Slice 7 archives);
  deleting a song, a group or a list item is SQL. Positions are added and
  renamed in Ministérios e grupos, never removed there.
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
- **The unread dot is drawn by the layout:** it updates on a reload, when
  opening Avisos, or after any save (Server Actions `refresh()`), not by
  itself while a page stays open; a scheduled aviso turns up the same way.
- **A targeted aviso whose only target is deleted** (a ministry, an event)
  reaches nobody but the posters; its card says "destinatário removido" in
  the editor.
- **Gmail's ~500 a day are shared with the login codes:** the app stops
  at 400; what is left waits for the next morning's run (or the next
  action). Fine for one community.
- **The morning job runs once a day** (Hobby cron): a scheduled aviso
  marked to email waits for the next morning (or the next action that
  sends emails) to go out.
- **The public agenda is cached 5 minutes:** a change shows to visitors
  within 5 minutes (the app's own pages refresh on save).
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
- **Dark mode, 360 px, uploads and print were not seen in a browser** in
  Slice 7 (see Checks): walk them before the deploy.
- **Files are not in the weekly backup** (only their rows), and the backup
  routine (`pg_dump`) was written without running it here (no PostgreSQL
  tools on this machine); its check is part of `docs/LAUNCH.md` step 7.
- **A file whose upload was closed half-way** shows as a chip that opens
  nothing until the next morning's sweep (rows younger than an hour are
  kept, since an upload may still be under way).
- **Comments notify nobody** (by design) and appear for others on a reload
  (no realtime), like every other change.
- **`check-rls.mts` changes the test logins' roles and teams** while it
  runs (the developer's are put back at the end; a crash restores them on
  the next run). Don't use those logins in the app during a run.
