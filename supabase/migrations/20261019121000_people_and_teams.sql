-- Slice 4, Step 4.0 (2 of 2): people and teams managed in the app.
-- - Desativar: a deactivated person is hidden from pickers and grids and,
--   with a login, has no access (developer, 2026-10-19).
-- - Pessoas: Secretaria and admin register people and edit their name,
--   contacts, notes and photo; each person edits their own phone and photo
--   (Meu perfil); role, active and the login stay with the admin.
-- - Teams: a ministry's or group's leaders and admin add people to it,
--   set positions and Líder, remove them; the last leader stays.
-- - Invites: admin, or a leader of a ministry the person belongs to.
-- - Photos: a private bucket, seen by members only.
-- - Songs: "Arquivar música".

-- ============================================================================
-- Who is logged in: only active people count
-- ============================================================================

-- A deactivated person's login is a stranger to every policy (is_member,
-- is_leader… all start here), so the app sends them to "Sem acesso".
create or replace function public.current_person_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.people where user_id = auth.uid() and active
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.people where user_id = auth.uid() and active and role = 'admin')
$$;

-- Compared as text: the value was added by the previous migration.
create function public.is_secretary()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.people
    where user_id = auth.uid() and active and role::text = 'secretary')
$$;

-- Registers people and edits their name, contacts, notes and photo.
create function public.can_edit_people()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_secretary()
$$;

-- "Convidar para o app": admin, or a leader of a ministry or group the
-- person belongs to (a membership or a position in it, like
-- belongs_to_ministry).
create function public.can_invite(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (
      select 1 from public.ministry_members mm
      where mm.person_id = p and public.is_leader_of(mm.ministry_id))
    or exists (
      select 1 from public.person_positions pp
      join public.positions pos on pos.id = pp.position_id
      where pp.person_id = p and public.is_leader_of(pos.ministry_id))
$$;
revoke execute on function public.can_invite(uuid) from public, anon;
grant execute on function public.can_invite(uuid) to authenticated;

-- ============================================================================
-- People: invites and photos
-- ============================================================================

-- invited_at: the last "Convidar para o app" (set by the invite action).
-- photo_path: the photo in the "fotos" bucket, "<person id>/<random id>";
-- a new photo gets a new path, so browsers can keep each one forever.
-- people.email is already unique and lower case (slice1_core).
alter table public.people
  add column invited_at timestamptz,
  add column photo_path text;

-- Names and photos for members (team lists, pickers). CREATE OR REPLACE
-- keeps the view's grants; a new column goes at the end.
create or replace view public.people_public as
  select id, name, photo_path from public.people
  where public.is_member();

-- ============================================================================
-- People: who writes what
-- ============================================================================

-- Contacts are read by the person, leaders (any, also of a group), Secretaria
-- and admin; members read names through people_public.
drop policy "read own row, or all as leader/admin" on public.people;
create policy "read own row, or all as leader, secretary or admin" on public.people
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.is_leader() or public.is_secretary());

-- "admin writes" (slice1_core) stays. Secretaria registers and edits people;
-- the person edits their own row. The guard below decides the columns.
create policy "secretary inserts" on public.people
  for insert to authenticated with check (public.is_secretary());
create policy "secretary updates" on public.people
  for update to authenticated
  using (public.is_secretary()) with check (public.is_secretary());
create policy "person updates own row" on public.people
  for update to authenticated
  using (id = public.current_person_id()) with check (id = public.current_person_id());

-- Columns each one may change. Skipped without a logged-in user (SQL
-- editor, seed, the invite action's secret key).
-- - Everyone: the email can't change once it is someone's login.
-- - Admin: everything else; the last active admin stays admin and active.
-- - Secretaria: registers plain members without a login; edits name,
--   phone, email, notes and photo.
-- - The person: their own phone and photo.
create function public.people_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.user_id is not null and new.email is distinct from old.email then
    raise exception 'The email is this person''s login and can''t change'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  if public.is_admin() then
    if tg_op = 'UPDATE' and old.role = 'admin' and old.active
       and (new.role <> 'admin' or not new.active)
       and not exists (
         select 1 from public.people p
         where p.role = 'admin' and p.active and p.user_id is not null and p.id <> old.id)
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
  if public.is_secretary() then
    return new;
  end if;
  if (new.name, new.email, new.notes) is distinct from (old.name, old.email, old.notes) then
    raise exception 'You can only change your own phone and photo'
      using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger people_guard
  before insert or update on public.people
  for each row execute function public.people_guard();

-- Pessoas' access chip (Sem acesso · Convidado · Ativo): when each login
-- last signed in, read from auth.users. Never an email. Security definer,
-- for leaders, Secretaria and admin only (empty for anyone else).
create function public.people_access()
returns table (person_id uuid, last_sign_in_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, u.last_sign_in_at
  from public.people p
  join auth.users u on u.id = p.user_id
  where public.is_leader() or public.can_edit_people()
$$;
revoke execute on function public.people_access() from public, anon;
grant execute on function public.people_access() to authenticated;

-- ============================================================================
-- Teams: ministry_members and person_positions
-- ============================================================================

-- "admin writes" (slice1_core) stays; each ministry's or group's leaders
-- manage its people and their positions (can_edit_ministry = leader or admin).
create policy "ministry editors insert" on public.ministry_members
  for insert to authenticated with check (public.can_edit_ministry(ministry_id));
create policy "ministry editors update" on public.ministry_members
  for update to authenticated
  using (public.can_edit_ministry(ministry_id)) with check (public.can_edit_ministry(ministry_id));
create policy "ministry editors delete" on public.ministry_members
  for delete to authenticated using (public.can_edit_ministry(ministry_id));

create policy "ministry editors insert" on public.person_positions
  for insert to authenticated
  with check (public.can_edit_ministry(
    (select p.ministry_id from public.positions p where p.id = position_id)));
create policy "ministry editors delete" on public.person_positions
  for delete to authenticated
  using (public.can_edit_ministry(
    (select p.ministry_id from public.positions p where p.id = position_id)));

-- A ministry never loses its last leader by a leader's hand (the admin
-- can). Moving a membership to another ministry or person isn't a thing:
-- remove and add instead.
create function public.ministry_members_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE'
     and (new.person_id, new.ministry_id) is distinct from (old.person_id, old.ministry_id) then
    raise exception 'Remove the person and add them again instead'
      using errcode = '42501';
  end if;
  if auth.uid() is not null and not public.is_admin()
     and old.is_leader and (tg_op = 'DELETE' or not new.is_leader)
     and not exists (
       select 1 from public.ministry_members mm
       where mm.ministry_id = old.ministry_id and mm.is_leader and mm.id <> old.id)
  then
    raise exception 'A ministry keeps at least one leader'
      using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

create trigger ministry_members_guard
  before update or delete on public.ministry_members
  for each row execute function public.ministry_members_guard();

-- "Remover do ministério": the membership and the positions in it, in one
-- transaction. Caller's rights: RLS lets only its leaders and admin, and
-- the guard keeps the last leader.
create function public.remove_from_ministry(person uuid, ministry uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  delete from public.person_positions pp
  using public.positions pos
  where pp.position_id = pos.id and pos.ministry_id = ministry and pp.person_id = person;
  delete from public.ministry_members mm
  where mm.ministry_id = ministry and mm.person_id = person;
end
$$;
revoke execute on function public.remove_from_ministry(uuid, uuid) from public, anon;
grant execute on function public.remove_from_ministry(uuid, uuid) to authenticated;

-- ============================================================================
-- Photos: a private bucket, members only
-- ============================================================================

-- Small square images made in the browser (256 px, about 20 KB); 512 KB is
-- a generous ceiling. One folder per person.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "members see photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and public.is_member());
create policy "photo editors upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (public.can_edit_people()
         or (storage.foldername(name))[1] = public.current_person_id()::text));
create policy "photo editors remove" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'fotos'
    and (public.can_edit_people()
         or (storage.foldername(name))[1] = public.current_person_id()::text));

-- ============================================================================
-- Songs: "Arquivar música"
-- ============================================================================

-- Archived songs leave the picker and the search but stay in old programs.
-- Louvor leaders and admin archive (the "louvor updates" policy).
alter table public.songs add column archived_at timestamptz;

-- A function's arguments and result columns can't change with "create or
-- replace". Same search as before; `archived` picks the archived songs
-- ("Mostrar arquivadas") instead of the others.
drop function public.search_songs(text);

create function public.search_songs(q text default null, archived boolean default false)
returns table (
  id uuid,
  title text,
  artist text,
  hymnal_number int,
  default_key text,
  notes text,
  links jsonb,
  archived_at timestamptz,
  last_sung_at timestamptz,
  times_sung bigint
)
language sql stable security invoker set search_path = public, extensions as $$
  with term as (
    select nullif(btrim(coalesce(q, '')), '') as t
  ),
  pattern as (
    -- % and _ typed by the user are plain characters, not wildcards.
    select t,
           '%' || unaccent(lower(replace(replace(replace(t, '\', '\\'), '%', '\%'), '_', '\_'))) || '%' as p
    from term
  )
  select s.id, s.title, s.artist, s.hymnal_number, s.default_key, s.notes, s.links,
         s.archived_at,
         max(e.starts_at) as last_sung_at,
         count(distinct e.id) as times_sung
  from public.songs s
  cross join pattern
  left join public.program_item_songs ps on ps.song_id = s.id
  left join public.program_items pi on pi.id = ps.program_item_id
  left join public.events e
    on e.id = pi.event_id and e.status = 'scheduled' and e.starts_at < now()
  where (s.archived_at is not null) = archived
    and (pattern.t is null
         or unaccent(lower(s.title)) like pattern.p
         or unaccent(lower(coalesce(s.artist, ''))) like pattern.p
         or s.hymnal_number::text = pattern.t)
  group by s.id
  order by unaccent(lower(s.title))
$$;
revoke execute on function public.search_songs(text, boolean) from public, anon;
grant execute on function public.search_songs(text, boolean) to authenticated;
