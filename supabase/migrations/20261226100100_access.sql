-- Who can do what (Slices 8 and 11): two levels of administration, and the
-- areas the admin gives to one person besides their role.
--
--   admin     the app's technician: everything, settings and access too
--   director  the community's director: everything the community does
--             (agenda, celebrations, escalas, people, communication, texts),
--             but not the app's structure
--
-- Every existing policy asks is_admin(). So is_admin() now answers yes to
-- both, and the few things kept for the technician ask can_configure().

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.people
    where user_id = auth.uid() and active and role::text in ('admin', 'director'))
$$;

create function public.is_system_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.people where user_id = auth.uid() and active and role::text = 'admin')
$$;

-- THE place to change what the director may configure: the list below.
-- Parts: 'access' (roles and areas), 'ministries' (ministries and positions),
-- 'lists' (places, categories, item types), 'templates' (the celebration's
-- model and fixed schedule), 'reminders', 'texts' (public texts), 'system'
-- (emails, storage). src/lib/domain/access.ts has the same list for the UI.
create function public.can_configure(part text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_system_admin()
    or (public.is_admin() and part in ('templates', 'reminders', 'texts'))
$$;

drop policy "admin writes" on public.event_categories;
create policy "configurers write" on public.event_categories
  for all to authenticated using (public.can_configure('lists')) with check (public.can_configure('lists'));
drop policy "admin writes" on public.locations;
create policy "configurers write" on public.locations
  for all to authenticated using (public.can_configure('lists')) with check (public.can_configure('lists'));
drop policy "admin writes" on public.program_item_types;
create policy "configurers write" on public.program_item_types
  for all to authenticated using (public.can_configure('lists')) with check (public.can_configure('lists'));
drop policy "admin writes" on public.program_templates;
create policy "configurers write" on public.program_templates
  for all to authenticated using (public.can_configure('templates')) with check (public.can_configure('templates'));
drop policy "admin writes" on public.program_template_items;
create policy "configurers write" on public.program_template_items
  for all to authenticated using (public.can_configure('templates')) with check (public.can_configure('templates'));
drop policy "admin writes" on public.fixed_schedules;
create policy "configurers write" on public.fixed_schedules
  for all to authenticated using (public.can_configure('templates')) with check (public.can_configure('templates'));
drop policy "admin writes" on public.general_reminders;
create policy "configurers write" on public.general_reminders
  for all to authenticated using (public.can_configure('reminders')) with check (public.can_configure('reminders'));
drop policy "admin writes" on public.ministries;
create policy "configurers write" on public.ministries
  for all to authenticated using (public.can_configure('ministries')) with check (public.can_configure('ministries'));
drop policy "admin writes" on public.positions;
create policy "configurers write" on public.positions
  for all to authenticated using (public.can_configure('ministries')) with check (public.can_configure('ministries'));
drop policy "admin reads" on public.email_outbox;
create policy "system admin reads" on public.email_outbox
  for select to authenticated using (public.can_configure('system'));

-- ============================================================================
-- Areas given to a person
-- ============================================================================

create type public.access_area as enum (
  'agenda', 'celebrations', 'sermon', 'schedules', 'repertoire', 'communication', 'texts', 'people');
-- Declared from less to more: the order is what "at least edit" compares.
create type public.access_level as enum ('view', 'edit', 'publish');

create table public.access_grants (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  area public.access_area not null,
  level public.access_level not null,
  -- Whose escalas; only for the area 'schedules'.
  ministry_id uuid references public.ministries (id) on delete cascade,
  granted_by uuid default public.current_person_id() references public.people (id) on delete set null,
  granted_at timestamptz not null default now(),
  constraint access_grants_ministry_check check ((area = 'schedules') = (ministry_id is not null)),
  constraint access_grants_once unique nulls not distinct (person_id, area, ministry_id)
);
create index access_grants_person_idx on public.access_grants (person_id);

create function public.has_grant(a public.access_area, l public.access_level, m uuid default null)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.access_grants g
    where g.person_id = public.current_person_id()
      and g.area = a and g.level >= l
      and (m is null or g.ministry_id = m))
$$;

alter table public.access_grants enable row level security;
-- "Quem pode o quê" is open to every leader: a rule nobody sees is a rumor.
create policy "leaders and the person read" on public.access_grants
  for select to authenticated
  using (public.is_admin() or public.is_leader() or person_id = public.current_person_id());
create policy "configurers write" on public.access_grants
  for all to authenticated using (public.can_configure('access')) with check (public.can_configure('access'));
grant select, insert, update, delete on public.access_grants to authenticated;

-- The rules of today, now also satisfied by a grant.
create or replace function public.can_edit_ministry(m uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.is_leader_of(m) or public.has_grant('schedules', 'edit', m)
$$;

create or replace function public.can_edit_worship()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin()
    or public.is_leader_of((select m.id from public.ministries m where m.area = 'worship'))
    or public.has_grant('repertoire', 'edit')
$$;

create or replace function public.can_edit_sermon()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.has_grant('sermon', 'edit') or exists (
    select 1 from public.positions p
    where p.is_sermon and public.is_leader_of(p.ministry_id))
$$;

create or replace function public.can_edit_people()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.is_secretary() or public.has_grant('people', 'edit')
$$;

create or replace function public.can_post_announcement()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.has_grant('communication', 'edit') or exists (
    select 1 from public.ministry_members mm
    join public.ministries m on m.id = mm.ministry_id
    where m.area = 'media' and mm.is_leader and mm.person_id = public.current_person_id())
$$;

drop policy "secretary inserts" on public.people;
create policy "registrars insert" on public.people
  for insert to authenticated with check (public.can_edit_people());
drop policy "secretary updates" on public.people;
create policy "registrars update" on public.people
  for update to authenticated using (public.can_edit_people()) with check (public.can_edit_people());
drop policy "read own row, or all as leader, secretary or admin" on public.people;
create policy "read own row, or all as leader or registrar" on public.people
  for select to authenticated
  using (user_id = auth.uid() or public.is_leader() or public.can_edit_people()
         or public.has_grant('people', 'view'));

-- ============================================================================
-- People: name shown in public texts, and the guard with two administrators
-- ============================================================================

-- Set when the person agreed to sign public texts with name and photo (LGPD).
alter table public.people add column public_author_at timestamptz;
-- "Pastor", "Educadora": the line under their name in the Canto Diário.
alter table public.people add column public_caption text
  constraint people_public_caption_check check (char_length(public_caption) <= 60);

create or replace function public.people_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.user_id is not null and new.email is distinct from old.email then
    raise exception 'The email is this person''s login and can''t change'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  if tg_op = 'UPDATE' and old.id is distinct from public.current_person_id()
     and (new.announcements_seen_at, new.email_prefs, new.theme)
         is distinct from (old.announcements_seen_at, old.email_prefs, old.theme) then
    raise exception 'Only the person changes their own settings'
      using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.last_digest_at is distinct from old.last_digest_at then
    raise exception 'The last digest is set only by the daily job'
      using errcode = '42501';
  end if;

  -- Roles belong to the technician; the director can't touch them, nor
  -- switch off the technician's access.
  if not public.can_configure('access') then
    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'Only the technical admin sets roles' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and old.role::text = 'admin' and new.active is distinct from old.active then
      raise exception 'Only the technical admin changes another one' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and new.role::text <> 'member' then
      raise exception 'Only the technical admin sets roles' using errcode = '42501';
    end if;
  end if;

  if public.is_admin() then
    if tg_op = 'UPDATE' and old.role::text = 'admin' and old.active
       and (new.role::text <> 'admin' or not new.active)
       and not exists (
         select 1 from public.people p
         where p.role::text = 'admin' and p.active and p.user_id is not null and p.id <> old.id)
    then
      raise exception 'The last admin can''t stop being admin'
        using errcode = '42501';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role <> 'member' or not new.active or new.user_id is not null
       or new.invited_at is not null then
      raise exception 'Only the admin sets roles, access and invites'
        using errcode = '42501';
    end if;
    return new;
  end if;
  if (new.id, new.role, new.active, new.user_id, new.invited_at, new.created_at)
     is distinct from
     (old.id, old.role, old.active, old.user_id, old.invited_at, old.created_at) then
    raise exception 'Only the admin sets roles, access and invites'
      using errcode = '42501';
  end if;
  if public.can_edit_people() then
    return new;
  end if;
  -- Myself: phone, photo, and whether I sign public texts.
  if (new.name, new.email, new.notes, new.public_caption)
     is distinct from (old.name, old.email, old.notes, old.public_caption) then
    raise exception 'You can only change your own phone, photo and authorization'
      using errcode = '42501';
  end if;
  return new;
end
$$;

-- A login is linked to a person only once its email is confirmed. Until now
-- every login came from an invite; reader accounts (Slice 14) let anyone sign
-- up, and typing a leader's email must not open the leader's side.
create or replace function public.link_person_to_auth_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is null and new.invited_at is null then
    return new;
  end if;
  update public.people
  set user_id = new.id
  where email = lower(new.email) and user_id is null;
  return new;
end
$$;
drop trigger on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.link_person_to_auth_user();
create trigger on_auth_user_confirmed
  after update of email_confirmed_at, invited_at on auth.users
  for each row execute function public.link_person_to_auth_user();
