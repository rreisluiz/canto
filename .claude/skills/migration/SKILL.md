---
name: migration
description: Write a Supabase Postgres migration for Canto with Row Level Security in the same file. Use for any new table, column, enum, view, function, trigger or policy.
---

# Writing a migration

## Rules
- New file only: `supabase/migrations/<YYYYMMDDHHMMSS>_<short_name>.sql`
  (`npx supabase migration new <short_name>` creates it). Never edit a
  migration that was already pushed; write a new one.
- **Every new table: `alter table … enable row level security;` and its
  policies in the same file.** A table without policies is unreadable, which
  is safe; a table with RLS off is public, which is never OK.
- Identifiers in English, snake_case. Fixed sets are Postgres enums
  (`visibility_level`, `event_status`, `assignment_status`, `app_role`,
  `ministry_area`, `audience`). Configurable sets are tables.
- `uuid primary key default gen_random_uuid()`, `created_at timestamptz not
  null default now()`, foreign keys with `on delete` chosen on purpose
  (`cascade` for children like program_items; `restrict` for people and songs
  referenced by history).
- Times are `timestamptz` (stored UTC). Display conversion happens in the app.
- Add indexes for foreign keys used in filters (`event_id`, `person_id`,
  `starts_at`).
- Accent-insensitive search: `create extension if not exists unaccent;`
  plus an immutable wrapper function if used in an index.

## Helper functions (create once, reuse in policies)
```sql
create or replace function public.current_person_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.people where user_id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.people where user_id = auth.uid() and role = 'admin')
$$;

create or replace function public.is_leader_of(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.ministry_members mm
    where mm.ministry_id = m and mm.is_leader and mm.person_id = public.current_person_id())
$$;

create or replace function public.can_edit_ministry(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_leader_of(m)
$$;
```
`security definer` lets policies call these without recursion problems;
always set `search_path`.

## Policy patterns
```sql
-- read for members (a login linked to a person; never `using (true)`)
create policy "read as member" on public.locations
  for select to authenticated using (public.is_member());

-- admin-only writes
create policy "admin writes" on public.locations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- a person updates only their own assignment status
create policy "respond to own assignment" on public.assignments
  for update to authenticated
  using (person_id = public.current_person_id())
  with check (person_id = public.current_person_id());
```
Column limits (e.g. "only `status` and `responded_at`") are enforced in the
Server Action and, if needed, with `revoke update … ; grant update (status,
responded_at) on public.assignments to authenticated;`.

## Visibility
`can_view_event(e)`: public → everyone (also `anon`); members → `is_member()`
(logged in AND linked to a person);
team → assigned to the event, or leader, or admin. Cancelled events stay
readable. Program items additionally check their own visibility. People's
contacts are never readable by `anon`.

## After writing
- `npx supabase db push`. If `seed.sql` changed, `--include-seed` only
  saves its new hash (it does not run it again): run it with
  `npx supabase db query --linked -f supabase/seed.sql`.
- Once it works on dev, add it to the current slice's deploy guide
  (`docs/deploy/SPEC-N-DEPLOY.md`, "Database migrations": file, step, what
  it does on prod, a check query), in the same commit. The developer runs
  it on **production** at the end of the slice (`--db-url`, `--dry-run`
  first), before the code is pushed to `main`. Never run it yourself: the
  connection string holds the prod password.
- Reference rows (ministries, positions, categories…) go in a migration and
  are found by name (`where not exists`), never by fixed ids; demo rows go
  in `seed.sql` (DECISIONS, Step 1.5.0).
- Explain each policy to the developer in one line of simple English.
