# SPEC — Slice 7: "Comfort and launch"

Goal: the last pieces people need day to day — **files** (cifras,
partituras, guide audios), **comments** on events, **dark mode**, and
**settings screens** so the admin changes lists without SQL — and then the
**launch**: real data in production and the community invited.

Starting point: `docs/STATUS.md` (end of Slice 6). Read `CLAUDE.md` first.
Build on the branch `slice-7` with `/feature 7.N`.

Written on 2026-10-19, after Slices 3 and 4 were built and **before Slices
5 and 6**, together with SPEC-5 and SPEC-6 (the developer asked for all
remaining specs at once). Routine step 6 matters: check the names those
slices create against the code first.

## What already exists (from Slices 1–6)

- Tokens with light and dark values since Slice 1 (`data-theme`), no switch.
- The private bucket `fotos` (Slice 4) served by the app at `/fotos/…` with
  the viewer's session: the pattern for files.
- `/gestao/configuracoes` (hub) with Modelo da Celebração (Slice 3) and
  E-mails (Slice 6); the other lists say "Em breve".
- Meu perfil (`/perfil`): phone, photo, Notificações (Slice 6).
- `songs.archived_at` (Slice 4): the archive pattern.
- Positions ("Funções") are already edited in Ministérios e grupos (admin).
- Visibility labels: `team` is "Liderança" on events and "Equipe" on
  program items (DECISIONS).

## Decisions taken for this slice (change them here if you disagree)

| Question (ROADMAP) | Decision |
| --- | --- |
| Default theme | **Claro** for everyone at launch (the app was designed and tested light first). Each person can choose **Claro · Escuro · Sistema** (follow the phone). Revisit the default after a few weeks of use. |
| Storage (1 GB free) | Enough with limits: **10 MB per file**, only `pdf`, `jpg/png/webp`, `mp3/m4a`; long audio and video stay as **links** (YouTube, Drive, Spotify). The admin sees the usage (attachments + photos) and the biggest files; a warning at 80 %. |
| Where files live | One **private** bucket, `anexos`, with the size and type limits set on the bucket itself. Files open through the app at **`/anexos/[id]`**, which checks the attachment row with the viewer's session (RLS) and redirects to a **signed link valid for 60 seconds**. Never a public URL, and no long-lived signed URLs in the HTML. Same idea as `/fotos/…` (Slice 4). |
| Attachment visibility | **Público · Membros · Equipe**, default **Membros** (CLAUDE.md). A song's library files follow the song (members). "Só deste dia" files and program item files can't be more open than their item. Público files appear on `/agenda/[id]` (Slice 5) only on public items. |
| Who uploads | Songs and their day-specific files: Louvor leaders + admin (`can_edit_worship`). Event and program item files: whoever edits that event (`can_edit_event`). Removing: the uploader or the same editors. |
| Comments | Flat list per event for **members** who can see the event (CLAUDE.md), newest last, no replies, no realtime (the page refreshes after posting). Authors edit for 15 minutes and delete any time; the admin can delete any comment. No emails for comments. |
| Settings screens | The admin edits **locations, event categories (default visibility and template), program item types, other program templates, worship groups and formats, general reminders**, and sees **storage**. Items in use are **archived**, never deleted (history keeps them). |
| Orientações | Each ministry's **Orientações** are edited by its leaders and the admin in **Ministérios e grupos** (the team belongs to its leaders, Slice 4); **Lembretes gerais** (for everyone serving) are the admin's, in Configurações. |
| Launch | A checklist (`docs/LAUNCH.md`) run by the developer after this slice: confirm the real template and lists with the community, set the Secretaria, enter real people through Pessoas, invite them in waves, and open the public agenda to search engines only if the leadership wants it. |
| Backups | Supabase backs up only paid projects and recommends that Free projects export their data regularly with `supabase db dump`. So the developer runs a **weekly dump** (schema + data) to a private folder, never to git. Instructions in `docs/PRODUCTION.md`. |

## Out of this slice
Video uploads, image editing, file versioning, comment replies or reactions,
mentions, realtime refresh and offline reading (after the roadmap, only if
real use asks for them), song tags (still no need), the "Ministração + Vocal"
overlap rule (STATUS open problem: decide in refinement).

---

## Step 7.0 — Schema (one or more migrations)
- `attachments` (CLAUDE.md): exactly one parent among event_id,
  program_item_id, song_id, program_item_song_id (CHECK); kind `file |
  link`; label; url (link) or storage_path, size_bytes, mime_type (file);
  visibility (`visibility_level`, `public | members | team`); created_by;
  created_at. Helpers `can_view_attachment(id)` and `can_attach_to(...)`.
- Storage: bucket `anexos`, private, `file_size_limit` 10 MB, allowed MIME
  types as decided (created by the migration, like `fotos`). Policies on
  `storage.objects`: read when the matching `attachments` row is visible;
  write when the user may attach to that parent; delete by the uploader or
  editors.
- `comments`: event_id, person_id, body (≤ 1 000 chars), created_at,
  edited_at, deleted_at (soft delete shows "Comentário removido"). The
  15-minute rule in a guard trigger, not only in the UI.
- `people.theme text check in ('claro','escuro','sistema') default 'claro'`;
  `people_guard` lets a person change it on their own row.
- `archived_at` on `locations`, `event_categories`, `program_item_types`,
  `worship_groups`, `worship_formats`, `program_templates` (same pattern as
  `songs.archived_at`). `locations.public boolean default true`
  (`event_slots` and `public_events` skip non-public locations).
- `general_reminders` (title, body markdown, sort_order, archived_at): shown
  to everyone serving (Minhas escalas, next to the ministry's Orientações).
- RLS: lists editable by `is_admin()` only; `ministries.guidelines` by
  `can_edit_ministry`.
- Function `storage_usage()` (admin): total bytes per bucket and the 10
  biggest files with their parent.

**Done when:** `db push` on dev; uploading a 12 MB file or an `.exe` is
refused by the bucket itself.

## Step 7.1 — Domain functions + tests
- `validateUpload(file)` → ok or a pt-BR reason ("Arquivo maior que 10 MB.
  Para áudios longos, use um link.").
- The song references merge (Slice 2: day-specific first, then the
  library's) extended with files.
- `canEditComment(viewer, comment, now)` (15 minutes) and
  `canDeleteComment`.
- `storageLevel(usedBytes, limit)` → `ok | warn (80 %) | full`.
- `resolveTheme(pref, systemPrefersDark)`.
- `normalizeUrl(input)` ("https://" added when missing; only http/https).

**Done when:** tests cover the size and type limits, the 15-minute boundary,
80 % and 100 %, each theme case, a `javascript:` link refused.

## Step 7.2 — RLS check script
Add: Victor opens a Membros cifra ✓ and an Equipe file of an event he isn't
on ✗; Beatriz uploads to a song ✓; Juliana uploads to a song ✗; Victor
comments ✓, edits his comment after 15 min ✗, deletes it ✓, deletes
another's ✗; the admin deletes any ✓; anonymous reads nothing in `anexos`
✗; a leader edits `locations` ✗, the admin ✓; Beatriz edits Louvor's
Orientações ✓ and Recepção's ✗.

**Done when:** all lines print ✓ on dev.

## Step 7.3 — Attachments in the UI
- Repertório (song form) and the song picker's "Do repertório": files and
  links of the song. A program song use ("Só deste dia"): its own files and
  links, listed first. "Salvar no repertório" on an avulsa moves its files
  to the new song (CLAUDE.md). Program items and events: an "Anexos" section
  in the editor; on the celebration page each song's chips open its files;
  audio plays inline (`<audio controls>`).
- Upload: choose file → progress → label (defaults to the file name) →
  visibility; or "Adicionar link" (label + URL). Remove with a question.
- Print view: link labels only, no players.

**Done when:** Beatriz uploads a cifra PDF to "Sede" and a guide audio to
"Águas" on 31 Oct only; Victor sees both on the 31 Oct celebration page;
the guide audio isn't on any other Saturday.

## Step 7.4 — Comments
On the celebration page and the program editor (members who can see the
event): the list with `PersonChip`, a text box ("Escrever um comentário" →
"Comentar"), Editar (15 min) and Excluir on my own, Excluir for the admin.
My name highlighted (DESIGN rule 11). Print leaves comments out.

**Done when:** Victor comments on 31 Oct, edits it, and the admin removes
another comment; a private event's team can comment there, others can't see
it.

## Step 7.5 — Dark mode switch
- In Meu perfil and the header menu: **Tema: Claro · Escuro · Sistema**,
  saved in `people.theme` and in a cookie, read by the root layout so the
  first paint is already right (no light flash). "Sistema" uses
  `prefers-color-scheme`. `/entrar` and `/agenda` (no login) follow the
  cookie or Sistema.
- `theme-color` for each theme (the phone's status bar); the header keeps
  `chrome` / `on-chrome`.
- Walk every screen in dark mode against the "Modo escuro" mockups; fix any
  hardcoded color (there should be none: tokens only, DESIGN rule 10).
  Photos and avatars keep their ring in dark.
- Print is always light.

**Done when:** Escuro shows every page with the dark tokens, Sistema follows
the phone, and a reload never flashes the wrong theme.

## Step 7.6 — Configurações (admin)
The hub's "Em breve" cards become real pages:
- **Locais** (name, order, "Aparece na agenda pública"), **Categorias de
  evento** (name, default visibility, default template), **Tipos de item**,
  **Modelos de programação** (other templates, the Slice 3 template editor
  reused), **Grupos e formatos do louvor**, **Lembretes gerais**,
  **Armazenamento** (usage bar, the 10 biggest files with links to where
  they are used).
- Create, rename, reorder (↑ ↓), **Arquivar** / **Restaurar** (archived
  items leave pickers and forms but stay on old events).
- Ministérios e grupos: an "Orientações" field per ministry for its leaders
  and the admin (markdown, the Slice 5 preview).

**Done when:** the admin adds a location, archives a category used by old
events (they still show it), and adds a general reminder that appears in
Minhas escalas; Beatriz edits Louvor's Orientações.

## Step 7.7 — Launch preparation
- `docs/LAUNCH.md`, a checklist for the developer:
  1. Confirm with the community: Saturday times and template items,
     locations, categories, ministries and positions, leaders, groups.
  2. Apply them in prod through Configurações, the Modelo and Ministérios e
     grupos (no SQL); "Aplicar às próximas celebrações".
  3. Choose the Secretaria (Pessoas › Papel). Enter people in Pessoas (name
     first; contacts and photos when available), put them in ministries and
     positions.
  4. Invite in small waves (leaders first, then each ministry) with
     "Convidar para o app"; watch the E-mails page for failures and the
     400-a-day cap.
  5. Publish the first celebrations; send the first month's escalas on
     WhatsApp with the app link.
  6. Decide whether `/agenda` may be indexed by search engines; remove
     `noindex` if yes.
  7. Weekly backup routine (`supabase db dump` to a private folder).
  8. Remove the developer's test events, avisos and people from prod.
- `docs/PRODUCTION.md`: backups, how to fix a login (wrong email: STATUS
  open problem), how to rotate the Gmail app password (Supabase SMTP and
  Vercel together).

**Done when:** the checklist and the PRODUCTION.md sections exist and have
been read through by the developer.

## Step 7.8 — Polish, final check, status, deploy guide
Full pass at 360 px and desktop, light and dark, every role (admin,
Secretaria, Louvor leader, another ministry's leader, Mídia leader, member,
visitor); `lint` / `typecheck` / `test` / `build`; `check-rls.mts` all ✓.
Update `CLAUDE.md` (attachments, comments, theme, settings; the roadmap is
done), `docs/DECISIONS.md`, `docs/ROADMAP.md` (Slice 7 ✔, "After the
roadmap" stays), the final `docs/STATUS.md`, and
`docs/deploy/SPEC-7-DEPLOY.md` (migrations, bucket created by migration,
smoke test with one small file uploaded and deleted).

**Done when:** every check passes on dev, the deploy guide is complete, and
`docs/LAUNCH.md` is ready to run.
