# SPEC — Slice 4: "People and ministry areas"

Goal: leaders and the admin manage **people and teams inside the app**, with
no SQL: add a person with just a name, add contacts later, put people in
ministries and groups with their positions, mark leaders, and invite people
to the app. Each ministry plans its schedule **for a whole month at once**
(Louvor in its own area, the other ministries in Escalas gerais), with the
same warnings as the program editor.

Starting point: `docs/STATUS.md` (end of Slice 3). Read `CLAUDE.md` first.
Build on the branch `slice-4` with `/feature 4.N`. Before starting, check
this SPEC against the code (ROADMAP, "Between slices", step 6).

## Decisions taken for this slice (change them here if you disagree)

| Question | Decision |
| --- | --- |
| Louvor positions (ROADMAP) | Keep today's (Ministração, Vocal, Teclado, Violão, Bateria). The admin can **add a position** to any ministry in Ministérios e grupos (e.g. Baixo), so the final list is data, decided with the community before launch. |
| Who leads each ministry, which groups exist (ROADMAP) | Entered **in the app** at launch (prod gets real data only after the roadmap). The seed keeps the test leaders; "Liderança geral" stays the only group in the reference data. |
| Year view of the Louvor schedule (ROADMAP) | **Ano is an overview, not a grid**, built on the year view of Slice 3 (`/calendario?vista=ano`) filtered to Louvor: each Saturday as a small mark (completa / falta gente / falta música / rascunho / cancelada), click → that month's grid. A 52-column grid would be unreadable. |
| Who adds people | **Secretaria and admin** (developer, 2026-10-19), in Pessoas only. Leaders **pick** registered people into their teams; Escalar has no "+ Nova pessoa". Duplicates are a warning ("Já existe 'Ana Lúcia'"), never a block. |
| Who edits a person's contacts (phone, email, notes, photo) | **Secretaria and admin**, in Pessoas (developer, 2026-10-19). Every leader *sees* everyone's contacts. The person edits their own phone and photo on **Meu perfil** (`/perfil`); the email can't change once it is a login. |
| Secretaria | A **third global role** (`app_role` `secretary`; Administrador · Secretaria · Membro), set by the admin (developer, 2026-10-19). |
| Photos | A round photo or initials in a **rounded label** with the name, wherever people are listed (developer, 2026-10-19). Resized in the browser to 256 px; private bucket `fotos`, members only. |
| Removing people | **Never deleted** (assignments are history). "Desativar" (admin): hidden from pickers and grids, kept in old programs, and **no access to the app** (developer, 2026-10-19). "Reativar" brings them back. |
| Leader and admin roles | **Líder** of a ministry or group: its leaders and admin; the last leader stays (only the admin removes it). **Papel** (Membro · Secretaria · Administrador): admin only; the last admin stays admin. |
| Invites from the app | **"Convidar para o app"**: admin, or a **leader of a ministry or group the person belongs to** (developer, 2026-10-19), when the person has an email. Runs in a Server Action with the Supabase **secret key** (server-only env var `SUPABASE_SECRET_KEY`, never `NEXT_PUBLIC_*`), after checking `can_invite()` again. The invite email carries a **code**, like today's dashboard invites. |
| Access state | Shown on every person: **Sem acesso** (no login), **Convidado** (invited, never signed in), **Ativo** (signed in at least once). Read from `auth.users` by a security-definer function, for leaders, Secretaria and admin only. |
| Month grid: which columns | **Louvor:** the month's celebrations (since Slice 3 every Saturday already has one). **Escalas gerais:** the month's celebrations, plus "Incluir outros eventos" for events with a needed position or assignments of the chosen ministries. |
| Filling a grid cell | Click → the same **Escalar** dialog as the program editor, opened for that event and position. Warnings appear **in the cell** too (amber + icon + word). Never blocks, never suggests (CLAUDE.md). |
| Rehearsals in the Louvor grid | No row (CLAUDE.md): they are calendar events. |
| Slice 2 leftovers | Built here, in the Louvor area: **"Salvar no repertório"** for an avulsa, and **"Arquivar música"** (admin and Louvor leaders; archived songs leave the picker and the search but stay in old programs). Song tags stay out (no real need yet). |
| Phones in the seed | Still none: a test person gets the developer's own phone in Pessoas, by hand, to test `wa.me`. |

## Out of this slice
Mídia e Comunicação area (Slice 5), announcements, public agenda, emails
and notifications, settings screens (templates, locations, categories,
renaming or removing ministries: Slice 7; the Celebração template and schedule are already editable since Slice 3), song tags, file uploads,
comments, drag and drop in grids, importing people from a spreadsheet.

---

## Step 4.0 — Schema additions (one new migration)
- `people`: unique index on `lower(email)` where not null; `invited_at
  timestamptz`. "Desativar" uses the existing `active` flag (one source of
  truth; no second column).
- `songs.archived_at timestamptz`; `search_songs` leaves archived songs
  out (new version of the function).
- Functions:
  - `search_people(q)` — accent-insensitive name match (`unaccent`),
    active people first; caller's rights.
  - `people_access()` — security definer, leaders and admin only: person
    id → `sem_acesso | convidado | ativo` from `user_id`, `invited_at`
    and `auth.users.last_sign_in_at`. Never returns emails.
  - `similar_people(name)` — names equal after `unaccent` + lower + trim,
    for the duplicate warning.
- RLS (reuse `is_admin`, `is_leader`, `is_leader_of`, `can_edit_ministry`):
  - `people` insert: leaders and admin. Update name/phone/email/notes:
    admin, or leader of a ministry the person belongs to (new helper
    `can_edit_person(person_id)`), or the person (phone only, through a
    trigger guard like `assignments_guard_update`). `role`,
    `active`, `user_id`: admin only (guard trigger).
  - `ministry_members` and `person_positions` insert/update/delete:
    `can_edit_ministry(ministry)`; `is_leader` changes: same; a leader
    can't remove the last leader of a ministry (guard), the admin can.
  - `positions` insert/update: admin. `ministries` insert (new group, no
    positions): admin.
  - Contacts stay as today: `people` rows readable only by self, leaders
    and admin; members read names through `people_public`.

**Done when:** `db push` applies on dev; the dev app looks unchanged; a
deactivated person disappears from Escalar's lists.

## Step 4.1 — Domain functions + tests
In `src/lib/domain/` (`domain-test` skill):
- `normalizeName(name)` and `findSimilarNames(name, people)` (accents,
  case, extra spaces).
- `personAccessState(person, lastSignInAt)`.
- `canEditPerson(viewer, person)`, `canChangeLeader(viewer, ministry,
  leaders)` (last-leader rule), `canChangeAdmin(viewer, admins)`
  (last-admin rule).
- `buildScheduleGrid(events, positions, assignments, unavailability,
  dayAssignments)` → rows (positions) × columns (events) of cells: people
  with status, plus warnings per cell (reuse `checkOverload` and
  `checkUnavailable` from Slice 2); "vaga aberta" when the template needs
  that position and nobody fills it.
- `yearOverview(events, readiness)` → per month, per Saturday:
  `completa | falta_gente | falta_musica | rascunho | cancelada | sem_evento`.
- `buildMonthWhatsAppText(month, grid)` — format in Step 4.5.

**Done when:** tests cover normal, empty and boundary cases plus: two
people with the same name after accents ("Andrea" / "Andréa"), the last
leader, a declined assignment ignored in a cell, a cancelled Saturday in
the year view.

## Step 4.2 — RLS check script
Add to `scripts/check-rls.mts` (about 15 statements), e.g.:
- Juliana (Recepção leader) adds a person and puts them in Recepção ✓;
  cannot put them in Louvor ✗; cannot edit a Louvor-only person's phone ✗.
- Beatriz (Louvor leader) marks Andréa as Líder of Louvor ✓; cannot
  remove herself if she is the last leader ✗.
- Victor (member) cannot insert a person ✗; can update his own phone ✓;
  cannot change his own email or role ✗.
- A leader cannot set `role = admin` or `active = false` ✗; the admin can ✓.
- `people_access()` returns nothing for a member ✗ and never an email.
- Anonymous reads no `people`, no `ministry_members` ✗.

**Done when:** all lines (old and new) print ✓ on dev.

## Step 4.3 — Pessoas (`/gestao/pessoas`)
Mockup "Gestão · Pessoas" (desktop: list + detail side by side, DESIGN rule
8; phone: list, then the detail as its own page).
- Tabs (`SegmentedLinks`): **Pessoas** · **Ministérios e grupos** (Step 4.4).
- List: search (`search_people`), filters "Ministério ou grupo" and
  Acesso (Todas · Com acesso · Convidadas · Sem acesso · Desativadas, with
  counts); rows: name (`PersonName`), contact summary (masked phone,
  "e-mail" when set; contacts only for those allowed), access chip,
  ministries with "(líder)".
- **+ Adicionar pessoa**: name only is enough; phone and email optional
  (email validated, lowercased). Shows "Já existe 'Ana Lúcia'" with a
  link to that person, and still saves on "Adicionar mesmo assim".
  A leader adding someone can put them straight in their ministry.
- Detail: name, phone (WhatsApp), email, notes, access chip with the right
  line ("Pode ser escalada normalmente. Sem e-mail, não recebe convite…"),
  ministries and groups with positions and "Líder", "+ Adicionar a um
  ministério ou grupo". Admin only: Administrador on/off, Desativar /
  Reativar.
- **Escalar shortcut:** in the Escalar dialog (Slice 2), "+ Nova pessoa"
  under the people list adds a person with just a name and puts them in
  the dialog's position, without leaving the editor (the visiting
  preacher case).
- Minhas escalas → **"Meus dados"** (`Disclosure`): my phone, editable.

**Done when:** as Juliana you add "Seu Antônio" with no contact to
Recepção and assign him from the grid in Step 4.7; adding "Andrea" shows the
warning for "Andréa"; Victor edits only his phone; the admin deactivates a
test person and they leave the pickers.

## Step 4.4 — Ministérios e grupos (`/gestao/pessoas?aba=ministerios`)
Mockup "Gestão · Ministérios e grupos".
- Left: Ministérios (with member counts) and Grupos. Admin: "+ Novo grupo".
- Right, for the chosen one: full name, "área do ministério" line, who can
  edit; a grid of people × positions with checkboxes, a "Líder" checkbox,
  remove from the ministry (question first), "Adicionar pessoa ao …"
  (search). Groups show people + Líder only (no positions).
- Admin: "+ Função" (name) on a ministry; rename a position.
- Read-only (lock + "Somente leitura · gerenciado por …") for leaders of
  other ministries; members don't reach this page.
- Saving: each checkbox saves on change, with a quiet "Salvo" (`animate-pop`),
  like Escalar. No "Salvar" button to forget.

**Done when:** Beatriz marks Kadu for Violão and makes Andréa Líder; Escalar
now offers Kadu for Violão; Juliana sees Louvor read-only.

## Step 4.5 — The schedule grid + Louvor "Escalas" tab
Mockup "Gestão · Louvor". `/gestao/louvor` gets its full tabs: **Escalas**
· **Músicas por sábado** · **Repertório** (built) · **Equipe**.
- One `ScheduleGrid` component (reused in Step 4.7): rows = positions,
  columns = events, first column and header sticky, the grid scrolls inside
  its own box on narrow screens (DESIGN rule 8). Cells: names (mine
  highlighted, rule 11) with status icons, "+ Escalar" on empty cells,
  amber warnings in the cell. Today's/next Saturday column uses
  `bg-brass-tint` (the view's one accent).
- Period (`SegmentedLinks`): **Dia** (one celebration: who serves on which
  item, songs and keys; links to the program editor) · **Mês** (default)
  · **Ano** (Step 4.6). ‹ › to move months.
- A **"Músicas"** status row under the positions: "✓ 6 músicas", "◷ falta
  Louvor 3", "— sem programação".
- **Copiar mês p/ WhatsApp** (Louvor leaders):
  ```
  *Escala do Louvor · outubro de 2026*

  *sábado, 17 de outubro*
  Ministração: Beatriz
  Vocal: Andréa, Kadu, Rennan
  Teclado: Victor · Violão: Abimael · Bateria: Manu
  …
  Confirme no app: https://canto-epopeia.vercel.app/minhas-escalas
  ```
  (declined people left out; an empty position shows "a definir").

**Done when:** Beatriz fills a whole month from the grid without opening the
program editor; Kadu's cell on a day he also films shows "Horários
coincidem"; the WhatsApp text pastes correctly.

## Step 4.6 — Louvor: Ano, Músicas por sábado, Equipe, repertoire leftovers
- **Ano:** the Slice 3 year view's month blocks, showing only the
  celebrations, one mark per Saturday from `yearOverview` (icon + word on
  hover/focus and for screen readers, never color alone); click → Mês.
- **Músicas por sábado:** the month's celebrations, each with its Louvor
  items and songs (keys), "Escolher música" opening the Slice 2 picker.
- **Equipe:** the Louvor ministry from Ministérios e grupos (same
  component, opened on Louvor).
- **Repertório:** "Arquivar música" / "Mostrar arquivadas" / "Desarquivar";
  in the picker, an avulsa offers **"Salvar no repertório"** (creates the
  song with that title and links the use to it).

**Done when:** the year shows October's Saturdays correctly; Beatriz saves
an avulsa to the repertoire and archives a test song, which leaves the
picker but stays in old programs.

## Step 4.7 — Escalas gerais (`/gestao/escalas`)
Mockup "Gestão · Escalas gerais". The same `ScheduleGrid`, for the general
ministries (no `area`): rows grouped by ministry, one block per ministry
the leader edits; others read-only with the lock.
- Louvor (and, later, Mídia) appear as **one read-only summary row** each
  ("7 pessoas", "a definir") with a link to their area.
- Filter "Ministérios" (default: mine) and "Incluir outros eventos".
- **Copiar mês p/ WhatsApp** per ministry (same format as 4.5).

**Done when:** Juliana fills Recepção for the month; the Louvor row is a
read-only link; the admin sees and edits every general ministry.

## Step 4.8 — Convidar para o app (admin)
- On a person with an email and access "Sem acesso": **"Convidar para o
  app"**. The Server Action re-checks `is_admin()`, calls the Supabase admin
  invite with the server-only `SUPABASE_SECRET_KEY`, sets `invited_at`, and
  shows "Convite enviado para …". On "Convidado": **"Reenviar convite"**.
- The secret key lives in one file (`src/lib/supabase/admin.ts`, `import
  'server-only'`), used only by this action. Never logged, never sent to the
  browser.
- In dev, Supabase's built-in email only reaches team members: test with
  your own email, or check `invited_at` and the access chip.
- Add `SUPABASE_SECRET_KEY=` to `.env.example` with a warning comment, and
  a line to `docs/deploy/SPEC-4-DEPLOY.md` (Vercel env var, prod value).

**Done when:** the admin invites a second email of the developer's in dev
(added to the Supabase team), it arrives with a code, logging in turns the
chip to "Ativo"; a leader never sees the button.

## Step 4.9 — Polish, check, status, deploy guide
360 px and desktop widths (DESIGN rule 8), motion on the new screens (rule
12: tabs slide, list `stagger`, saved checks pop), pt-BR empty states
("Ninguém neste ministério ainda. Adicione a primeira pessoa."), `lint` /
`typecheck` / `test` / `build`, `check-rls.mts` all ✓. Update `CLAUDE.md`,
`docs/DECISIONS.md`, `docs/ROADMAP.md` (Slice 4 ✔) and write the Slice 4
section of `docs/STATUS.md`. `docs/deploy/SPEC-4-DEPLOY.md` lists the
migrations, the `SUPABASE_SECRET_KEY` env var and a smoke test that leaves
no data behind (prod stays empty of real people until the roadmap ends).

**Done when:** every check above passes on dev and the deploy guide is
complete, ready to run.
