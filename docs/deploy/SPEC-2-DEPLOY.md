# Deploy guide — Slice 2 ("Planning a celebration")

**Run on 2026-10-19** by the developer: migrations on prod, merge `4ae46d2`
pushed, Vercel green, smoke test passed. Kept as the record of what prod got
from Slice 2; the next slice gets its own guide.

Everything production needs from Slice 2, in the order to do it. Run it
**once, at the end of the slice**, after every check in `docs/SPEC-2.md`
passes on dev. Claude Code adds a line here whenever a step needs something
in prod (a migration, an env var, a dashboard setting), so nothing is left to
memory.

You (the developer) run it: the prod database password never goes to Claude
Code or into a chat. Rules that apply to every deploy: `docs/PRODUCTION.md`,
Part B. Prod stays **without real data** until the whole roadmap is done:
the smoke test at the end leaves nothing behind.

If anything fails or looks different from what is written here, **stop**
and ask Claude Code before going on. In particular, never push the code
(item 3) if the migrations (item 2) failed.

## 1. Before you start
- [x] Every "Done when" check of `docs/SPEC-2.md` passes on dev.
- [x] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- [x] `node --env-file=.env.local scripts/check-rls.mts` prints only ✓ (dev).
- [x] You are on the branch `slice-2` and `git status` is clean.
- [x] `git log --oneline main..slice-2` lists the slice's commits, and
      `main` matches GitHub (`git status` on `main` says "up to date with
      'origin/main'").

## 2. Database migrations (prod)

Apply them in this order. The table grows as steps add migrations.

| Migration | Added in | What it does on prod |
| --- | --- | --- |
| `20261018174708_slice2_planning.sql` | Step 2.0 | Program templates + the "Sábado — Celebração" template (linked to Celebração); `events.organizer_id`, `created_by`, `program_published_at` (existing events stay published); `program_items.needed_position_id`, `needs_song`; `unavailability` + `unavailability_dates`; `unaccent` + `search_songs`; the new RLS helpers and policies |
| `20261018214723_visibility_ministry.sql` | Step 2.4 | Adds the value `ministry` to `visibility_level` (alone: Postgres can't use a new enum value in the transaction that adds it) |
| `20261018214727_private_events.sql` | Step 2.4 | `events.visibility_ministry_id` (+ CHECKs: `ministry` on events only); `event_guests` + RLS; helpers `belongs_to_ministry`, `is_guest_of`, `event_visible` (new `visibility_allows`, `can_view_event` and events read policy); view `event_slots` ("Reservado"); functions `create_events` and `update_events`. Changes no rows |
| `20261018231100_program_order.sql` | Step 2.5 | Function `set_program_order` (the program editor's ↑ ↓ and "Adicionar item": an event's items renumbered in one statement, with the caller's rights). Changes no rows |
| `20261018235000_song_picker.sql` | Step 2.6 | `search_songs` dropped and created again, now also returning `notes` and `links`; function `set_song_order` (a medley's ↑ ↓). Changes no rows |
| `20261019000000_assignments_on_day.sql` | Step 2.7 | Function `assignments_on_day(day)`: everyone's assignments of one day with times, ministry and position (leaders and admin only; no titles, no contacts), for the overload warning. Changes no rows |
| `20261019010000_event_highlights.sql` | Step 2.8 | `positions.is_sermon` (Mensagem · Mensagem marked, found by name); `worship_groups` (empty: Louvor leaders add them in the editor) and `worship_formats` (Acústico, Banda) with RLS; `events.message_theme`, `worship_group_id`, `worship_format_id`; helper `can_edit_sermon`; the policy "leaders set their lines" and the trigger `events_guard_lines` (each leader changes only their own columns) |

In PowerShell, in the repo folder:
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the Session pooler string; not saved in history
npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # must list exactly the migrations in the table
npx supabase db push --db-url $env:PROD_DB_URL
```
Never `--include-seed` on prod (the seed has fake people).

- **Check** (SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from public.program_template_items) as template_items,  -- 16
    (select count(*) from public.program_template_items
      where needed_position_id is not null)               as with_position,   -- 7
    (select t.name from public.event_categories c
      join public.program_templates t on t.id = c.default_template_id
      where c.name = 'Celebração')                        as template,        -- Sábado — Celebração
    (select count(*) from public.events
      where program_published_at is null)                 as drafts;          -- 0
  ```
  `with_position` below 7 means a ministry or position name differs from
  `reference_data.sql` in prod: ask Claude Code.
- **Check** (Step 2.4, same SQL editor):
  ```sql
  select
    (select count(*) from pg_enum e join pg_type t on t.oid = e.enumtypid
      where t.typname = 'visibility_level' and e.enumlabel = 'ministry') as ministry_level, -- 1
    (select count(*) from pg_proc
      where proname in ('create_events', 'update_events', 'event_visible')) as functions,  -- 3
    (select count(*) from pg_views where viewname = 'event_slots')         as slots_view,   -- 1
    (select relrowsecurity from pg_class where relname = 'event_guests')   as guests_rls;   -- true
  ```
- **Check** (Step 2.5, same SQL editor):
  ```sql
  select count(*) as program_order  -- 1
  from pg_proc where proname = 'set_program_order';
  ```
- **Check** (Step 2.6, same SQL editor):
  ```sql
  select
    (select count(*) from pg_proc where proname = 'set_song_order') as song_order,  -- 1
    (select count(*) from information_schema.parameters p
      join information_schema.routines r on r.specific_name = p.specific_name
      where r.routine_name = 'search_songs'
        and p.parameter_name in ('notes', 'links'))                  as search_columns; -- 2
  ```
- **Check** (Step 2.7, same SQL editor):
  ```sql
  select count(*) as assignments_on_day  -- 1
  from pg_proc where proname = 'assignments_on_day' and prosecdef;
  ```
- **Check** (Step 2.8, same SQL editor):
  ```sql
  select
    (select count(*) from public.positions where is_sermon)  as sermon_positions, -- 1
    (select count(*) from public.worship_formats)            as formats,          -- 2
    (select count(*) from pg_trigger
      where tgname = 'events_guard_lines')                   as guard_trigger;    -- 1
  ```
  `sermon_positions` 0 means the Mensagem ministry or position has another
  name in prod: ask Claude Code.

## 3. Code
Only after item 2: the new code reads the new columns, so it must never
reach prod before the migrations.
```powershell
git checkout main
git merge --no-ff slice-2 -m "Merge Slice 2: planning a celebration"
git push
git branch -d slice-2   # the merge commit keeps the slice's history
```
- [ ] Vercel builds `main`; the deployment must turn green (Vercel →
      Deployments).

## 4. Dashboards and environment variables
- Nothing new so far in Slice 2.
- Never add the `RLS_TEST_*` variables to Vercel: they are dev passwords for
  the RLS check script, used only on your computer.

## 5. Smoke test on prod (empty app)
Log in with the email code as yourself (admin). Everything you create is
named "Teste" and deleted in the last item.
- [x] Início opens and shows "Administrador".
- [x] `/celebracoes` and `/calendario` open (empty states are fine).
- [x] `/calendario` → **+ Novo evento**: "Teste" (Reunião, a place,
      tomorrow, Liderança). The week view opens on its week and shows it;
      in **Lista** its card has the lock chip "Liderança". Its
      **Programação** has no "Mensagem e louvor" (not a celebration).
- [x] **+ Novo evento** again: "Teste celebração" (category Celebração, a
      day next week). In its Programação, the 16 template items are there
      as **Rascunho**. Then:
  - **Equipe do evento → + Pessoa**: assign yourself to any position. It
    shows as Pendente.
  - **Mensagem e louvor**: Grupo de louvor → **Outro grupo…** → "Teste" →
    Adicionar; Formato → **Acústico**; Salvar. Its calendar card now says
    "Louvor com Teste · Acústico".
  - **Copiar p/ WhatsApp**, paste into a chat with yourself: the last line
    is `Confirme no app: https://canto-epopeia.vercel.app/minhas-escalas`
    (the prod host, not localhost).
- [x] `/gestao/louvor` → **Nova música**: "Teste" with key G. It shows in
      the list ("nunca cantada"); search `teste` finds it.
- [x] `/minhas-escalas` → **Marcar indisponibilidade**: tomorrow to the
      day after; it shows in the list; **Remover** takes it away.
- [x] Clean up in the SQL editor (no delete buttons by design; deleting an
      event also removes its items, assignments and guests):
      ```sql
      delete from public.events where title in ('Teste', 'Teste celebração'); -- DELETE 2
      delete from public.songs where title = 'Teste';                         -- DELETE 1
      delete from public.worship_groups where name = 'Teste';                 -- DELETE 1
      ```

## 6. After the deploy
- [ ] Tell Claude Code it is done, so `docs/STATUS.md` records the date and
      this guide is marked as run.
