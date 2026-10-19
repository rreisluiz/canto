-- Step 2.4: private events (Liderança and Ministério), guests ("Convidados"),
-- "Reservado" slots, and creating or editing several events in one
-- transaction. Every new table has RLS enabled, with its policies in this
-- same file.

-- ============================================================================
-- Events: the ministry of a "Ministério" event
-- ============================================================================

-- Set exactly when the level is 'ministry'. Restrict: a ministry with
-- private events can't be deleted from under them.
alter table public.events
  add column visibility_ministry_id uuid references public.ministries (id) on delete restrict,
  add constraint events_visibility_ministry_check
    check ((visibility = 'ministry') = (visibility_ministry_id is not null));
create index events_visibility_ministry_id_idx on public.events (visibility_ministry_id);

-- 'ministry' is for events only: an item can't name a ministry, and is
-- already capped by its event's own level.
alter table public.program_items
  add constraint program_items_visibility_check check (visibility <> 'ministry');
alter table public.program_template_items
  add constraint program_template_items_visibility_check check (visibility <> 'ministry');
alter table public.event_categories
  add constraint event_categories_default_visibility_check check (default_visibility <> 'ministry');

-- ============================================================================
-- Guests: people called to one private event only (no position, no job)
-- ============================================================================

create table public.event_guests (
  event_id uuid not null references public.events (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  added_by uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (event_id, person_id)
);
create index event_guests_person_id_idx on public.event_guests (person_id);

-- ============================================================================
-- Helper functions for policies
-- ============================================================================

-- A member of a ministry: a ministry_members row or a position in it (the
-- same rule as "Seus ministérios" on Início).
create function public.belongs_to_ministry(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from public.ministry_members mm
      where mm.ministry_id = m and mm.person_id = public.current_person_id())
    or exists (
      select 1 from public.person_positions pp
      join public.positions p on p.id = pp.position_id
      where p.ministry_id = m and pp.person_id = public.current_person_id())
$$;

create function public.is_guest_of(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.event_guests g
    where g.event_id = e and g.person_id = public.current_person_id())
$$;

-- The whole rule, from an event's own columns (so the events policy can check
-- a row that is being inserted). Admin, the organizer, the people assigned
-- and the guests see both private levels; 'team' (Liderança) adds every
-- leader, 'ministry' that ministry's members and leaders. The same function
-- caps program items (their 'team' is "Equipe").
create function public.event_visible(
  v public.visibility_level, ministry uuid, organizer uuid, e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case v
    when 'public' then true
    when 'members' then public.is_member()
    else public.is_admin()
      or coalesce(organizer = public.current_person_id(), false)
      or public.is_assigned_to(e)
      or public.is_guest_of(e)
      or case v when 'team' then public.is_leader() else public.belongs_to_ministry(ministry) end
  end
$$;

-- For program items (and attachments later): a level on one event.
create or replace function public.visibility_allows(v public.visibility_level, e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    (select public.event_visible(v, ev.visibility_ministry_id, ev.organizer_id, ev.id)
     from public.events ev where ev.id = e),
    false)
$$;

-- Cancelled events stay readable (they show "Cancelado").
create or replace function public.can_view_event(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events ev
    where ev.id = e
      and public.event_visible(ev.visibility, ev.visibility_ministry_id, ev.organizer_id, ev.id))
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================

-- events: read by the row's own columns (also inside INSERT … RETURNING).
drop policy "read by visibility" on public.events;
create policy "read by visibility" on public.events
  for select to anon, authenticated
  using (public.event_visible(visibility, visibility_ministry_id, organizer_id, id));

-- event_guests: whoever sees the event sees its guests; the organizer and
-- admin add and remove them.
alter table public.event_guests enable row level security;
create policy "read with the event" on public.event_guests
  for select to authenticated using (public.can_view_event(event_id));
create policy "organizer adds" on public.event_guests
  for insert to authenticated with check (public.can_edit_event(event_id));
create policy "organizer removes" on public.event_guests
  for delete to authenticated using (public.can_edit_event(event_id));

-- ============================================================================
-- "Reservado": when and where every scheduled event happens
-- ============================================================================

-- Members see that a place is taken even when they can't see the event (no
-- title, category or people); conflict warnings see private events too. Like
-- people_public, the view runs with its owner's rights, so it shows these
-- columns while the table stays protected. Cancelled events free the place;
-- events without a location reserve nothing.
create view public.event_slots as
  select id, starts_at, ends_at, location_id from public.events
  where status = 'scheduled' and location_id is not null and public.is_member();
revoke all on public.event_slots from anon, authenticated;
grant select on public.event_slots to authenticated;

-- ============================================================================
-- Create and edit several events in one transaction
-- ============================================================================

-- A new event or series: events, their program items (already timed by the
-- app, from the template) and their guests, all or nothing. Runs with the
-- caller's rights, so RLS decides (leaders and admin create; the creator
-- becomes the organizer through the column defaults). Several events share a
-- new series_id. "draft": true leaves the program as rascunho. Ids are made
-- here and nothing is RETURNING'd, so no policy has to see a row inside its
-- own INSERT.
create function public.create_events(new_events jsonb, guest_ids uuid[] default '{}')
returns setof uuid
language plpgsql security invoker set search_path = public as $$
declare
  ev jsonb;
  new_id uuid;
  series uuid := case when jsonb_array_length(new_events) > 1 then gen_random_uuid() end;
begin
  for ev in select value from jsonb_array_elements(new_events) loop
    new_id := gen_random_uuid();

    insert into public.events
      (id, title, category_id, location_id, starts_at, ends_at, visibility,
       visibility_ministry_id, series_id, program_published_at)
    values (
      new_id,
      ev ->> 'title',
      (ev ->> 'category_id')::uuid,
      (ev ->> 'location_id')::uuid,
      (ev ->> 'starts_at')::timestamptz,
      (ev ->> 'ends_at')::timestamptz,
      (ev ->> 'visibility')::public.visibility_level,
      (ev ->> 'visibility_ministry_id')::uuid,
      series,
      case when (ev ->> 'draft')::boolean then null else now() end);

    insert into public.program_items
      (event_id, position, title, type_id, starts_at, ends_at, visibility, description,
       needed_position_id, needs_song)
    select new_id, i.position, i.title, i.type_id, i.starts_at, i.ends_at, i.visibility,
           i.description, i.needed_position_id, i.needs_song
    from jsonb_to_recordset(coalesce(ev -> 'items', '[]')) as i (
      position int, title text, type_id uuid, starts_at timestamptz, ends_at timestamptz,
      visibility public.visibility_level, description text, needed_position_id uuid,
      needs_song boolean);

    insert into public.event_guests (event_id, person_id)
    select new_id, g.person_id
    from (select distinct unnest(guest_ids) as person_id) g;

    return next new_id;
  end loop;
end
$$;
revoke execute on function public.create_events(jsonb, uuid[]) from public, anon;
grant execute on function public.create_events(jsonb, uuid[]) to authenticated;

-- Edit or cancel events, all or nothing: `changes` holds each event's new row
-- (computed by the app; "Este e os seguintes" sends one per date). Each
-- event's program items move by the same amount as its start. When
-- `guest_ids` is given, it becomes the guest list of every event in
-- `guest_event_ids`. Runs with the caller's rights: if RLS keeps even one
-- event from changing, nothing changes.
create function public.update_events(
  changes jsonb,
  guest_event_ids uuid[] default null,
  guest_ids uuid[] default null)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  changed int;
begin
  -- Items first, while their events still have the old start.
  update public.program_items pi
  set starts_at = pi.starts_at + (c.starts_at - ev.starts_at),
      ends_at = pi.ends_at + (c.starts_at - ev.starts_at)
  from jsonb_to_recordset(changes) as c (id uuid, starts_at timestamptz)
  join public.events ev on ev.id = c.id
  where pi.event_id = c.id and c.starts_at <> ev.starts_at;

  update public.events e
  set title = c.title,
      category_id = c.category_id,
      location_id = c.location_id,
      starts_at = c.starts_at,
      ends_at = c.ends_at,
      visibility = c.visibility,
      visibility_ministry_id = c.visibility_ministry_id,
      status = c.status,
      cancel_reason = c.cancel_reason
  from jsonb_to_recordset(changes) as c (
    id uuid, title text, category_id uuid, location_id uuid, starts_at timestamptz,
    ends_at timestamptz, visibility public.visibility_level, visibility_ministry_id uuid,
    status public.event_status, cancel_reason text)
  where e.id = c.id;
  get diagnostics changed = row_count;
  if changed <> jsonb_array_length(changes) then
    raise exception 'Only the organizer or admin can change these events'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  if guest_ids is not null then
    if exists (select 1 from unnest(guest_event_ids) as g(e) where not public.can_edit_event(g.e)) then
      raise exception 'Only the organizer or admin can change these guests'
        using errcode = '42501';
    end if;
    delete from public.event_guests g
    where g.event_id = any (guest_event_ids) and g.person_id <> all (guest_ids);
    insert into public.event_guests (event_id, person_id)
    select e.event_id, p.person_id
    from unnest(guest_event_ids) as e(event_id)
    cross join (select distinct unnest(guest_ids) as person_id) p
    on conflict do nothing;
  end if;
end
$$;
revoke execute on function public.update_events(jsonb, uuid[], uuid[]) from public, anon;
grant execute on function public.update_events(jsonb, uuid[], uuid[]) to authenticated;
