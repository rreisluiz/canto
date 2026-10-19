# Deploy guide — Slice 3 ("Celebrações and the year")

Everything production needs from Slice 3, in the order to do it. Run it
**once, at the end of the slice**, after every check in `docs/SPEC-3.md`
passes on dev. Claude Code adds a line here whenever a step needs something
in prod (a migration, an env var, a dashboard setting), so nothing is left to
memory.

You (the developer) run it: the prod database password never goes to Claude
Code or into a chat. Rules that apply to every deploy: `docs/PRODUCTION.md`,
Part B. Prod stays **without real data** until the whole roadmap is done:
the smoke test at the end leaves nothing behind. The Saturday celebrations
the migration creates are **structural data** (dates and the template's
program, no people), so they stay.

If anything fails or looks different from what is written here, **stop**
and ask Claude Code before going on. In particular, never push the code
(item 3) if the migrations (item 2) failed.

## 1. Before you start
Checked by Claude Code on 2026-10-19, after your review of the slice:
- [x] Every "Done when" check of `docs/SPEC-3.md` passes on dev.
- [x] `npm run lint`, `npm run typecheck`, `npm test` (452) and
      `npm run build` pass.
- [x] `node --env-file=.env.local scripts/check-rls.mts` prints only ✓
      (66/66, dev).
- [x] `git status` is clean on `slice-3`.
- [x] `git log --oneline main..slice-3` lists the slice's commits, and
      `main` matched GitHub (`origin/main` = `4ae46d2`) before the merge.

## 2. Database migrations (prod)

Apply them in this order. The table grows as steps add migrations.

| Migration | Added in | What it does on prod |
| --- | --- | --- |
| `20261019035638_fixed_celebrations.sql` | Step 3.0 | `fixed_schedules` + the row "Celebração de sábado" (Celebração, Saturday 09:30–12:25, Salão principal, Público, template "Sábado — Celebração"), with RLS; `events.fixed_schedule_id`, `fixed_date` (unique together), `program_edited_at` + the touch triggers on `program_items`, `program_item_songs` and `assignments`; the guard `events_guard_fixed`, a new `events_guard_lines` and `can_edit_event` (any leader edits a fixed celebration); helper `has_answered_assignments`; delete policies (organizer before the start and without answers; nobody on a fixed celebration); functions `ensure_fixed_events`, `apply_template_to_untouched`, `delete_events`. Then it **links** any celebration already on a Saturday and **creates every Saturday** from the deploy day through 31 Dec 2027, each a rascunho with the template's 16 items |
| `20261019105857_template_order.sql` | Step 3.6 | Function `set_template_order` (the Modelo da Celebração's ↑ ↓ and "Adicionar item": the template's items renumbered in one statement, with the caller's rights, so only the admin). Changes no rows |

In PowerShell, in the repo folder:
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the Session pooler string; not saved in history
npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # must list exactly the migrations in the table
npx supabase db push --db-url $env:PROD_DB_URL
```
Never `--include-seed` on prod (the seed has fake people).

- **Check** (Step 3.0, SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from public.fixed_schedules
      where location_id is not null and template_id is not null) as schedule,      -- 1
    (select count(*) from public.events
      where fixed_schedule_id is not null)                       as celebrations,  -- = saturdays
    (select count(*)                -- from today through 31 Dec of next year
      from (select (now() at time zone 'America/Sao_Paulo')::date as today) t,
           generate_series(0, make_date(extract(year from t.today)::int + 1, 12, 31) - t.today) n
      where extract(dow from t.today + n) = 6)                   as saturdays,
    (select count(*) from public.events e
      where e.fixed_schedule_id is not null
        and (select count(*) from public.program_items pi where pi.event_id = e.id) <> 16)
                                                                 as wrong_program, -- 0
    public.ensure_fixed_events()                                 as second_run;    -- 0
  ```
  `schedule` 0 means the location "Salão principal" or the template has
  another name in prod; `wrong_program` above 0 means the template is
  missing or changed: ask Claude Code. If prod had a celebration of its own
  on a Saturday, `celebrations` is one more than `saturdays` for each one
  linked in the past.
- **Check** (Step 3.6, same SQL editor):
  ```sql
  select count(*) as template_order  -- 1
  from pg_proc where proname = 'set_template_order';
  ```

## 3. Code
Only after item 2: the new code reads the new columns, so it must never
reach prod before the migrations.

Claude Code already made the merge commit on your local `main` (not
pushed) and now works on `slice-4`, which starts from it. So **don't
check out any branch**: pushing `main` by name works from any branch and
leaves the working folder alone.
```powershell
git log -1 --oneline main   # "Merge Slice 3: celebrações and the year"
git push origin main
git branch -d slice-3       # the merge commit keeps the slice's history
```
- [ ] Vercel builds `main`; the deployment must turn green (Vercel →
      Deployments).

## 4. Dashboards and environment variables
- Nothing new in Slice 3: the daily cron and `CRON_SECRET` are the ones of
  Slice 1.5 (the route does more, the schedule is the same).
- Never add the `RLS_TEST_*` variables to Vercel: they are dev passwords for
  the RLS check script, used only on your computer.

## 5. Smoke test on prod (empty app)
Log in with the email code as yourself (admin). Everything you create is
named "Teste" and deleted in the test itself; the Saturday you cancel is
reactivated. The generated celebrations stay.
- [ ] Início opens and shows "Administrador".
- [ ] Vercel → the project → Settings → Cron Jobs → `/api/health` → **Run**:
      the log shows 200. The route now also runs `ensure_fixed_events()`
      (Step 3.3) and answers `{ "ok": true, "created": 0 }` (0: the
      migration already made every Saturday; on 1 January it makes the
      new year's).
- [ ] **Celebração** tab (`/celebracoes`): next Saturday on top with the
      chip "Falta gente", then 8 more and "Ver mais"; Anteriores says
      "Nenhuma celebração anterior ainda.". You see **+ Celebração extra**.
- [ ] Open next Saturday's **Editar programação**: the line "Celebração
      fixa · criada a partir do modelo…", the 16 items as Rascunho, and the
      buttons "Sem celebração neste sábado" and no "Excluir".
- [ ] `/calendario` → **Ano**: 12 months with the Saturdays as marks (all 52
      in 2027 with ›); "Imprimir ano" shows two landscape pages in the
      print preview (cancel it).
- [ ] `/gestao/configuracoes` → **Modelo da Celebração**: the 16 items
      from 09:30, "Todo sábado", and "Aplicar às próximas celebrações"
      counting every future Saturday (none altered yet). Don't apply.
- [ ] **+ Novo evento**: the category list has no Celebração. Create
      "Teste" (Reunião, tomorrow, no place). On its card, **Excluir** →
      "Só o evento é excluído…" → **Excluir definitivamente**: back on the
      calendar with "Evento excluído", and the card is gone.
- [ ] The last Saturday of 2027 (Ano → dezembro → its mark → Editar
      programação → **Sem celebração neste sábado**): reason "Teste".
      The mark shows Cancelada. Then **Reativar** on its page → back with
      "Evento reativado"; the mark is a Rascunho again.
- [ ] Check in the SQL editor that nothing was left behind:
      ```sql
      select
        (select count(*) from public.events where title = 'Teste')      as test_events,   -- 0
        (select count(*) from public.events
          where fixed_schedule_id is not null and status = 'cancelled') as cancelled_sat;  -- 0
      ```

## 6. After the deploy
- [ ] Tell Claude Code it is done, so `docs/STATUS.md` records the date and
      this guide is marked as run.
