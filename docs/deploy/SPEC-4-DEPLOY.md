# Deploy guide — Slice 4 ("People and ministry areas")

Everything production needs from Slice 4, in the order to do it. Run it
**once, at the end of the slice**, after every check in `docs/SPEC-4.md`
passes on dev. Claude Code adds a line here whenever a step needs something
in prod (a migration, an env var, a dashboard setting), so nothing is left to
memory.

You (the developer) run it: the prod database password and the secret key
never go to Claude Code or into a chat. Rules that apply to every deploy:
`docs/PRODUCTION.md`, Part B. Prod stays **without real data** until the
whole roadmap is done: the smoke test at the end leaves nothing behind.

If anything fails or looks different from what is written here, **stop**
and ask Claude Code before going on. In particular, never push the code
(item 3) if the migrations (item 2) failed.

## 1. Before you start
- [ ] Every "Done when" check of `docs/SPEC-4.md` passes on dev.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- [ ] `node --env-file=.env.local scripts/check-rls.mts` prints only ✓ (dev).
- [ ] You are on the branch `slice-4` and `git status` is clean.
- [ ] `git log --oneline main..slice-4` lists the slice's commits, and
      `main` matches GitHub (`git status` on `main` says "up to date with
      'origin/main'").

## 2. Database migrations (prod)

Apply them in this order. The table grows as steps add migrations.

| Migration | Added in | What it does on prod |
| --- | --- | --- |
| `20261019120923_secretary_role.sql` | Step 4.0 | Adds `secretary` to the enum `app_role` (Secretaria). Changes no rows |
| `20261019121000_people_and_teams.sql` | Step 4.0 | A deactivated person counts as a stranger (`current_person_id`, `is_admin` need `active`); `is_secretary`, `can_edit_people`, `can_invite`; `people.invited_at` and `photo_path`, `people_public` gets `photo_path`; people policies (Secretaria inserts and updates, the person updates their own row) and the guard `people_guard` (columns per role, the email stays once it is a login, the last admin stays); `people_access()`; team policies on `ministry_members` and `person_positions` for each ministry's leaders, the guard `ministry_members_guard` (the last leader stays) and `remove_from_ministry`; the private bucket `fotos` and its policies; `songs.archived_at` and a new `search_songs(q, archived)`. Changes no rows |

In PowerShell, in the repo folder:
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the Session pooler string; not saved in history
npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # must list exactly the migrations in the table
npx supabase db push --db-url $env:PROD_DB_URL
```
Never `--include-seed` on prod (the seed has fake people).

- **Check** (Step 4.0, SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from pg_enum e join pg_type t on t.oid = e.enumtypid
      where t.typname = 'app_role' and e.enumlabel = 'secretary')        as secretary_role, -- 1
    (select count(*) from storage.buckets where id = 'fotos' and not public) as photo_bucket,  -- 1
    (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'people'
        and column_name in ('invited_at', 'photo_path'))                   as people_columns, -- 2
    (select count(*) from public.people
      where role = 'admin' and active and user_id is not null)             as admins;         -- 1 or more
  ```
  `admins` 0 would lock everyone out of the admin pages: stop and ask.

## 3. Code
Only after item 2: the new code reads the new columns, so it must never
reach prod before the migrations.
```powershell
git checkout main
git merge --no-ff slice-4 -m "Merge Slice 4: people and ministry areas"
git push
git branch -d slice-4   # the merge commit keeps the slice's history
```
- [ ] Vercel builds `main`; the deployment must turn green (Vercel →
      Deployments).

## 4. Dashboards and environment variables
- [ ] **`SUPABASE_SECRET_KEY`** (Step 4.8, "Convidar para o app"): in the
      `canto-prod` dashboard → Project Settings → API Keys, copy the
      **secret** key (`sb_secret_…`); in Vercel → the project → Settings →
      Environment Variables, add `SUPABASE_SECRET_KEY` with it, for
      **Production** only, marked **Sensitive**. Never with `NEXT_PUBLIC_`,
      never in a chat or a file in the repo. Then redeploy (Vercel →
      Deployments → the latest → Redeploy), or add it before item 3's push.
      Without it the app works, and "Convidar para o app" says the invites
      aren't configured.
- Nothing else: the invite email is the one pasted in Slice 1.5
  (`supabase/templates/`, with the code), and "Reenviar convite" sends the
  login code email, also with the code.
- Never add the `RLS_TEST_*` variables to Vercel: they are dev passwords for
  the RLS check script, used only on your computer.

## 5. Smoke test on prod (empty app)
Log in with the email code as yourself (admin). Everything you create is
named "Teste" and removed in the test itself; any photo you add is removed
too (prod stays without real data).
- [ ] Início opens with your initials in a circle and "Administrador".
- [ ] Your name in the header → **Meu perfil**: "Adicionar foto" with any
      picture → it shows in the header and on Início; then "Remover foto".
      Type a phone and "Salvar telefone" → "Salvo"; then clear it and save.
- [ ] **Pessoas**: the people of `people.sql` with their access chips and
      the counts (Todas, Com acesso…). **+ Adicionar pessoa**: "Teste",
      nothing else → its detail opens ("Sem acesso", "Sem e-mail…"). Again
      **+ Adicionar pessoa**: "teste" → "Já existe 'Teste'" → Cancelar.
- [ ] **Ministérios e grupos** → Louvor: "Adicionar pessoa a Louvor" →
      "Teste"; tick Vocal → "Salvo". Then × on Teste → Remover.
- [ ] **Louvor** → Escalas: this month's Saturdays as columns, the
      Músicas row; **Ano**: every Saturday with a mark; **Músicas por
      sábado** opens; **Repertório** → "Mostrar arquivadas" opens (empty).
- [ ] **Escalas gerais**: the general ministries' blocks and the Louvor
      and Mídia rows with "a definir".
- [ ] Optional, only if item 4's key is set: give "Teste" a second email
      of yours and **Convidar para o app** → "Convite enviado para …"; the
      email arrives with a code. Then Supabase → Authentication → Users →
      delete that user.
- [ ] Clean up in the SQL editor:
      ```sql
      delete from public.people where name = 'Teste';  -- its teams go with it
      select
        (select count(*) from public.people where name = 'Teste')       as test_people, -- 0
        (select count(*) from storage.objects where bucket_id = 'fotos') as photos;      -- 0
      ```

## 6. After the deploy
- [ ] Tell Claude Code it is done, so `docs/STATUS.md` records the date and
      this guide is marked as run.
