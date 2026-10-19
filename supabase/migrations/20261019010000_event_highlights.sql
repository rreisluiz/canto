-- Slice 2, Step 2.8: "Mensagem com …" and "Louvor com …" on the event card.
-- Identification only: assignments by position stay as they are.
-- - positions.is_sermon: the position whose assignee is "Mensagem com …"
--   (at most one; Mensagem · Mensagem). Approved by the developer.
-- - events.message_theme, worship_group_id, worship_format_id.
-- - worship_groups ("Grupos de louvor") and worship_formats ("Formato"):
--   configurable lists; members read, Louvor leaders and admin write.
-- - Who edits these columns: the organizer and admin (as any column), the
--   sermon ministry's leaders the theme, Louvor leaders the group and the
--   format. A policy lets those leaders update events; a guard trigger lets
--   them change only their own columns.

-- ============================================================================
-- Sermon position
-- ============================================================================

alter table public.positions add column is_sermon boolean not null default false;
create unique index positions_one_sermon_idx on public.positions (is_sermon) where is_sermon;

update public.positions p
set is_sermon = true
from public.ministries m
where m.id = p.ministry_id and m.name = 'Mensagem' and p.name = 'Mensagem'
  and not exists (select 1 from public.positions s where s.is_sermon);

-- Leaders of the ministry with the sermon position, and admin.
create function public.can_edit_sermon()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.positions p
    where p.is_sermon and public.is_leader_of(p.ministry_id))
$$;

-- ============================================================================
-- Worship groups and formats
-- ============================================================================

create table public.worship_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index worship_groups_name_idx on public.worship_groups (lower(name));

create table public.worship_formats (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index worship_formats_name_idx on public.worship_formats (lower(name));

alter table public.worship_groups enable row level security;
alter table public.worship_formats enable row level security;

-- Members read the lists; Louvor leaders and admin add and rename; only the
-- admin deletes (events keep working: their column becomes null).
create policy "read as member" on public.worship_groups
  for select to authenticated using (public.is_member());
create policy "louvor inserts" on public.worship_groups
  for insert to authenticated with check (public.can_edit_worship());
create policy "louvor updates" on public.worship_groups
  for update to authenticated
  using (public.can_edit_worship()) with check (public.can_edit_worship());
create policy "admin deletes" on public.worship_groups
  for delete to authenticated using (public.is_admin());

create policy "read as member" on public.worship_formats
  for select to authenticated using (public.is_member());
create policy "louvor inserts" on public.worship_formats
  for insert to authenticated with check (public.can_edit_worship());
create policy "louvor updates" on public.worship_formats
  for update to authenticated
  using (public.can_edit_worship()) with check (public.can_edit_worship());
create policy "admin deletes" on public.worship_formats
  for delete to authenticated using (public.is_admin());

-- Reference data, found by name (like reference_data.sql).
insert into public.worship_formats (name, sort_order)
select v.name, v.sort_order
from (values ('Acústico', 1), ('Banda', 2)) as v (name, sort_order)
where not exists (select 1 from public.worship_formats f where lower(f.name) = lower(v.name));

-- ============================================================================
-- Event columns
-- ============================================================================

alter table public.events
  add column message_theme text check (char_length(message_theme) <= 120),
  add column worship_group_id uuid references public.worship_groups (id) on delete set null,
  add column worship_format_id uuid references public.worship_formats (id) on delete set null;
create index events_worship_group_id_idx on public.events (worship_group_id);
create index events_worship_format_id_idx on public.events (worship_format_id);

-- Louvor leaders (group, format) and the sermon ministry's leaders (theme)
-- may update any event they see; the trigger below keeps them to their
-- columns. The organizer's and the admin's policies stay as they were.
create policy "leaders set their lines" on public.events
  for update to authenticated
  using (public.can_edit_worship() or public.can_edit_sermon())
  with check (public.can_edit_worship() or public.can_edit_sermon());

-- Someone who is neither the organizer nor admin may change only the lines
-- of their part: the theme (sermon leaders), the group and format (Louvor
-- leaders). Skipped when there is no logged-in user (SQL editor, seed).
create function public.events_guard_lines()
returns trigger language plpgsql set search_path = public as $$
declare
  rest public.events := new;
begin
  if auth.uid() is null or public.is_admin() or old.organizer_id = public.current_person_id() then
    return new;
  end if;
  if new.message_theme is distinct from old.message_theme and not public.can_edit_sermon() then
    raise exception 'Only the sermon ministry leaders can change the theme'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  if (new.worship_group_id, new.worship_format_id)
       is distinct from (old.worship_group_id, old.worship_format_id)
     and not public.can_edit_worship() then
    raise exception 'Only Louvor leaders can change the worship group and format'
      using errcode = '42501';
  end if;
  -- Everything else must stay as it was.
  rest.message_theme := old.message_theme;
  rest.worship_group_id := old.worship_group_id;
  rest.worship_format_id := old.worship_format_id;
  if to_jsonb(rest) is distinct from to_jsonb(old) then
    raise exception 'Only the organizer or admin can change this event'
      using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger events_guard_lines
  before update on public.events
  for each row execute function public.events_guard_lines();
