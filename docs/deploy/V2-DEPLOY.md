# Deploy guide — the new Canto (Slices 8 to 14 together)

You run this: the database passwords and secret keys never go to Claude Code
or into a chat. General rules: `docs/PRODUCTION.md`, Part B.

There are two parts. **Part 1 is safe to do any day** and gives you a working
address to try, with the dev data. **Part 2 changes the community's site.** Do it
after you and the director have tried Part 1.

> **2026-12-26:** the developer chose to go straight to Part 2. So the backup,
> the dry run and the checks after each step are what protects the data: don't
> skip them. The migrations were rehearsed only on a local database with the
> example data.

Why the order matters: the database and the code must change together. The code
online today stops working when the new migrations run (`events` gets a second
relation to `ministries`, and the old query no longer knows which one to use),
and the new code needs the new tables.

If something looks different from what is written, **stop** and ask before
going on.

---

## Part 1 — Try it, on the dev database

1. Get the branch and look at what will run:
   ```powershell
   git fetch origin
   git switch claude/project-thread-5vbrjr
   npm install
   npx supabase db push --dry-run
   ```
   It must list the 9 files `20261226100000` to `20261226100800`. If it also
   lists older ones, they never ran on dev: that is fine, they come first.
2. `npx supabase db push`
3. Add the technical and the director roles, if they aren't there: Supabase dev →
   SQL editor:
   ```sql
   update public.people set role = 'director' where name = 'Alexandre Nascimento';
   ```
   Check it changed exactly 1 row.
4. `npm run dev`, open `http://localhost:3000`.
5. To have it on the internet: Vercel → canto-epopeia → Settings →
   Environment Variables. Today the Preview addresses use the **production**
   database. Edit `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` so that the current values are only
   for **Production**, and add the same two names for **Preview** with dev's
   values (Supabase dev → Project Settings → API Keys). Add dev's
   `SUPABASE_SECRET_KEY` for Preview too, and `EMAIL_MODE` = `log`, so a test
   never sends a real email.
6. Vercel → Deployments → the newest one of the branch → ⋯ → **Redeploy**
   (the `NEXT_PUBLIC_…` values enter at build time).
7. Supabase dev → Authentication → URL Configuration → add the preview address
   to Redirect URLs.

Why change Preview: with production's database behind it, every test would be
real data. This is worth keeping after this deploy.

## Part 2 — Production

### 1. Before
- [ ] A quiet hour, never a Saturday before or during the celebration.
- [ ] **A backup made today**, and its check (`docs/PRODUCTION.md`, Part C).
      Without the two lines of the check, stop.
- [ ] In the SQL editor of `canto-prod`, write down today's numbers:
      `select (select count(*) from public.people) as people, (select count(*) from public.events) as events;`
- [ ] Pull request 3 merged into `v2` on GitHub. The migrations and the code
      both come from `v2`, so they must be the same version.
- [ ] If you can, Part 1 tried in each role, with `scripts/check-rls.mts` and
      `scripts/check-access.mts` on dev (skipped on 2026-12-26, see above).

### 2. Migrations
```powershell
git status          # must be clean: a migration file left from slice-8 would run too
git fetch origin
git switch v2
git pull
npm install
$env:PROD_DB_URL = Read-Host "Prod DB URL"
npx supabase db push --db-url $env:PROD_DB_URL --dry-run
```
**It must list exactly the 9 files `20261226100000` to `20261226100800`.** A
file you don't know: stop.

Older files (`20261019…`) are not expected: the code online is already
Slice 7 (checked on Vercel, 2026-12-26). If they appear, stop: their migrations
never ran, so first read their guides in `docs/v1/deploy/`, because they also ask for environment
variables. Then:
```powershell
npx supabase db push --db-url $env:PROD_DB_URL
Remove-Item Env:PROD_DB_URL
```
If one file fails, the ones before it stay applied and the failed one does not.
Don't go on to the code: copy the error message (never the address) to Claude.

| Migration | What it does |
| --- | --- |
| `100000_new_enum_values` | The role "director" and two kinds of automatic aviso. Alone, because Postgres can't use a new enum value in the transaction that creates it |
| `100100_access` | Two levels of administration, `access_grants`, consent to sign texts |
| `100200_year_agenda` | Proposals, spaces, notes, meetings |
| `100300_saturday` | Theme, passage, series, coordinator, apontamentos, recados, undo |
| `100400_ministries` | How many people per função, where a ministry serves |
| `100500_answer_links` | The personal link |
| `100600_public_texts` | Canto Diário, public texts, readers, the open bucket `publico` |
| `100700_template_times` | Reordering a model |
| `100800_visitor_columns` | Visitors stop reading internal columns of public events |

Check, in the SQL editor of `canto-prod`:
```sql
select
  (select count(*) from public.people)                               as people,   -- the same as before
  (select count(*) from public.events)                               as events,   -- the same as before
  (select count(*) from information_schema.tables where table_schema = 'public'
     and table_name in ('access_grants','space_bookings','meeting_records',
                        'program_item_notes','answer_links','texts','site_texts')) as new_tables, -- 7
  has_column_privilege('anon', 'public.events', 'notes', 'select')   as visitors_read_notes; -- false
```

### 3. Code — right after, in the same sitting
Between the migrations and the end of this deploy (about two minutes), parts of
the site online show an error. Choose a quiet hour, not a Saturday morning.
```powershell
git switch main
git pull
git merge --no-ff v2
git push
```

### 4. The director
Sign in, then Pessoas → Alexandre Nascimento → Direção. Only the technical
administration can do this.

### 5. Supabase dashboard
- [ ] Authentication → Emails → Templates: paste again `magic-link.html` and
      `invite.html` from `supabase/templates/` (new look).
- [ ] **Only if you want comments on Canto Diário:** Authentication → Sign In /
      Providers → turn on "Allow new users to sign up", then open the comments
      in Configurações → Textos da página pública. Why it is safe now: a login
      is linked to a member only after its email is confirmed, and a login
      that is nobody in Pessoas can only comment. Leave it off otherwise.

### 6. Try it
- [ ] `/epopeia` and `/agenda` in a private window, with no login.
- [ ] Sign in: Início, the next Saturday, Escalas, Configurações.
- [ ] Meu perfil → dark theme, on the phone too.
- [ ] Pedir confirmação for yourself, open the link, answer.
- [ ] Configurações → Textos da página pública: address, map, and the texts.

### If it goes wrong
Vercel → Deployments → the previous one → ⋯ → Instant Rollback brings back the
old **code**. The old code needs one thing removed to work with the new
database, so prefer fixing forward; if you must go back, ask Claude Code for
the reverse migration instead of writing it in a hurry.
