# Deploy guide — Slice 7 ("Comfort and launch")

Everything production needs from Slice 7, in the order to do it. Run it
**once, at the end of the slice**, after every check in `docs/SPEC-7.md`
passes on dev, and **after the guides of Slices 5 and 6** (`slice-7`
starts from `slice-6`: its migrations need their tables). Claude Code adds
a line here whenever a step needs something in prod, so nothing is left to
memory. After this guide, the launch itself is `docs/LAUNCH.md`.

You (the developer) run it: the prod database password and the secret key
never go to Claude Code or into a chat. Rules that apply to every deploy:
`docs/PRODUCTION.md`, Part B. Prod stays **without real data** until
`docs/LAUNCH.md`: the smoke test at the end leaves nothing behind.

If anything fails or looks different from what is written here, **stop**
and ask Claude Code before going on. In particular, never push the code
(item 3) if the migrations (item 2) failed.

## 1. Before you start
- [ ] Slices 5 and 6 are deployed (their guides are done).
- [ ] Every "Done when" check of `docs/SPEC-7.md` passes on dev.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- [ ] `node --env-file=.env.local scripts/check-rls.mts` prints only ✓ (dev).
- [ ] You are on the branch `slice-7` and `git status` is clean.

## 2. Database migrations (prod)

Apply them in this order. The table grows as steps add migrations.

| Migration | Added in | What it does on prod |
| --- | --- | --- |
| `20261019230000_comfort.sql` | Step 7.0 | Enum `attachment_kind`; table `attachments` (one parent: event, item, song or one day's song; file or link; Público · Membros · Equipe) with RLS, the guard `attachments_guard` and the helpers `attachment_event`, `attachment_item`, `attachment_visible`, `can_view_attachment`, `can_attach_to`; the **private bucket `anexos`** (10 MB, pdf / jpg / png / webp / mp3 / m4a) with its storage policies; `public_attachments(e)`; table `comments` with RLS and the guard `comments_guard` (15 minutes to edit); `people.theme` and `people_guard`; `archived_at` on locations, categories, item types and templates, `sort_order` on categories and templates, `locations.public`; table `general_reminders`; each ministry's leaders update its Orientações (policy + `ministries_guard`); `public_events` / `public_slots` leave out places that aren't public; `storage_usage()` and `biggest_attachments()` for the admin. Changes no rows except numbering the categories and templates in the order they were made |

In PowerShell, in the repo folder:
```powershell
$env:PROD_DB_URL = Read-Host "Prod DB URL"   # paste the Session pooler string; not saved in history
npx supabase db push --db-url $env:PROD_DB_URL --dry-run   # must list exactly the migrations in the table
npx supabase db push --db-url $env:PROD_DB_URL
```
Never `--include-seed` on prod.

- **Check** (Step 7.0, SQL editor of `canto-prod`):
  ```sql
  select
    (select count(*) from storage.buckets
      where id = 'anexos' and not public and file_size_limit = 10485760)   as files_bucket, -- 1
    (select count(*) from information_schema.tables
      where table_schema = 'public'
        and table_name in ('attachments', 'comments', 'general_reminders')) as tables,       -- 3
    (select count(*) from public.people where theme = 'claro')              as light,        -- = people
    (select count(*) from public.people)                                    as people;
  ```

## 3. Environment variables (Vercel)
- [ ] Nothing new. `SUPABASE_SECRET_KEY` (Slice 4) is what the daily job
      uses to remove orphan files; it is already there.

## 4. Code
Only after item 2.
```powershell
git checkout main
git merge --no-ff slice-7 -m "Merge Slice 7: comfort and launch"
git push
```
After this, `slice-5`, `slice-6` and `slice-7` are all in `main`; the
branches can be deleted (`git branch -d slice-5 slice-6 slice-7`).
- [ ] Vercel builds `main`; the deployment must turn green.

## 5. Smoke test on prod (leaves nothing behind)
As yourself (admin), on the phone and on the computer:
- [ ] **Tema:** the header button goes Claro → Escuro → Sistema. On
      Escuro, reload: the page opens dark at once (no white flash). Open
      the app on the other device: it follows. Go back to Claro.
- [ ] **Configurações:** the hub shows Comunidade and Listas; open
      **Locais**, **Categorias de evento**, **Tipos de item**, **Modelos de
      programação**, **Grupos e formatos do louvor**, **Lembretes gerais**
      and **Armazenamento** ("… de 1 GB usados", no files yet). Change
      nothing: the real lists are entered at launch (`docs/LAUNCH.md` step 2).
- [ ] **A file:** Louvor → Repertório → any song → Editar → Anexos →
      Adicionar arquivo → a small PDF (under 1 MB) → the progress bar, then
      the chip. Open the chip: the PDF opens. Then **Remover** it (it asks
      first) and check Armazenamento is back to zero.
- [ ] **A comment:** Celebração → the next Saturday → Comentários → write
      "teste" → Comentar → it shows with your name highlighted → Excluir.
- [ ] `/agenda` opens without login (on the phone, in a private tab).
- If the upload stops with "O envio do arquivo não terminou": the migration's
  storage policies may be missing (item 2); stop and ask Claude Code.

## 6. After the deploy
- [ ] Tell Claude Code it is done, so `docs/STATUS.md` records the date and
      this guide is marked as run.
- [ ] Then the launch: `docs/LAUNCH.md`, from step 1.
