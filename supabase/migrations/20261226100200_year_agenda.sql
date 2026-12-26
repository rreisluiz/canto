-- The year's agenda (Slice 9): proposals, use of spaces, notes on the
-- calendar, meetings with pauta, ata and decisões.

-- Who plans: leaders, administrators, and who was given the area Agenda.
create function public.is_planner()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_leader() or public.is_admin() or public.has_grant('agenda', 'edit')
$$;

-- ============================================================================
-- Proposals
-- ============================================================================

-- A column and not a third event_status: many screens and jobs read "not
-- cancelled" as "it happens" (docs/SPEC-9.md).
alter table public.events
  add column proposed_at timestamptz,
  add constraint events_proposed_check
    check (proposed_at is null or (status = 'scheduled' and fixed_schedule_id is null)),
  add constraint events_length_check check (ends_at - starts_at <= interval '31 days');

create index events_proposed_idx on public.events (starts_at) where proposed_at is not null;

-- The one rule every reader goes through (events, items, songs, comments,
-- attachments): a proposal is seen only by who plans, within the event's own
-- visibility. `e` not found (a row being inserted) counts as not proposed.
create or replace function public.event_visible(
  v public.visibility_level, ministry uuid, organizer uuid, e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select case v
    when 'public' then true
    when 'members' then public.is_member()
    else public.is_admin()
      or coalesce(organizer = public.current_person_id(), false)
      or public.is_assigned_to(e)
      or public.is_guest_of(e)
      or case v when 'team' then public.is_leader() else public.belongs_to_ministry(ministry) end
  end
  and (
    not exists (select 1 from public.events x where x.id = e and x.proposed_at is not null)
    or public.is_planner())
$$;

create or replace function public.can_edit_event(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1 from public.events ev
    where ev.id = e
      and (ev.organizer_id = public.current_person_id()
           or (ev.fixed_schedule_id is not null and public.is_leader())
           -- In the planning meeting one person types for everybody.
           or (ev.proposed_at is not null and public.is_planner()
               and public.can_view_event(ev.id))))
$$;

drop policy "leaders create" on public.events;
create policy "planners create" on public.events
  for insert to authenticated
  with check (
    public.is_planner() and created_by = public.current_person_id()
    and (organizer_id = public.current_person_id()
         -- "Responsável" of a proposal: any leader.
         or (proposed_at is not null and exists (
               select 1 from public.ministry_members mm
               where mm.person_id = organizer_id and mm.is_leader))));
create policy "planners edit proposals" on public.events
  for update to authenticated
  using (proposed_at is not null and public.can_edit_event(id))
  with check (public.is_planner());
create policy "planners delete proposals" on public.events
  for delete to authenticated
  using (proposed_at is not null and public.is_planner());

create function public.events_guard_proposal()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and current_user in ('anon', 'authenticated')
     and old.proposed_at is null and new.proposed_at is not null then
    raise exception 'A published event doesn''t go back to a proposal: cancel it'
      using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger events_guard_proposal
  before update of proposed_at on public.events
  for each row execute function public.events_guard_proposal();

-- Nobody is called to something that may not happen.
create function public.assignments_refuse_proposals()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.events e where e.id = new.event_id and e.proposed_at is not null) then
    raise exception 'A proposal has no escalas until it is published'
      using errcode = 'P0001';
  end if;
  return new;
end
$$;
create trigger assignments_refuse_proposals
  before insert on public.assignments
  for each row execute function public.assignments_refuse_proposals();

-- "Publicar agenda": all or nothing; sends no aviso and no email.
create function public.publish_proposals(ids uuid[])
returns integer
language plpgsql security definer
set search_path = public
as $$
declare
  changed int;
begin
  if not public.is_planner() then
    raise exception 'Only leaders publish the agenda' using errcode = '42501';
  end if;
  update public.events e
  set proposed_at = null
  where e.id = any (ids) and e.proposed_at is not null and public.can_view_event(e.id);
  get diagnostics changed = row_count;
  if changed <> (select count(distinct t.id) from unnest(ids) as t (id)) then
    raise exception 'Some of these are not proposals you can publish' using errcode = '42501';
  end if;
  return changed;
end
$$;

-- create_events also takes "proposed" and "organizer_id" (null = me).
create or replace function public.create_events(new_events jsonb, guest_ids uuid[] default '{}')
returns setof uuid
language plpgsql
set search_path = public
as $$
declare
  ev jsonb;
  new_id uuid;
  series uuid := case when jsonb_array_length(new_events) > 1 then gen_random_uuid() end;
begin
  for ev in select value from jsonb_array_elements(new_events) loop
    new_id := gen_random_uuid();
    insert into public.events
      (id, title, category_id, location_id, starts_at, ends_at, visibility,
       visibility_ministry_id, series_id, program_published_at, proposed_at, organizer_id,
       decision_id)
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
      case when (ev ->> 'draft')::boolean then null else now() end,
      case when (ev ->> 'proposed')::boolean then now() end,
      coalesce((ev ->> 'organizer_id')::uuid, public.current_person_id()),
      (ev ->> 'decision_id')::uuid);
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

-- ============================================================================
-- Use of a space and restricted periods
-- ============================================================================

create type public.space_booking_kind as enum ('use', 'restriction');

create table public.space_bookings (
  id uuid primary key default gen_random_uuid(),
  kind public.space_booking_kind not null default 'use',
  reason text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint space_bookings_reason_check check (char_length(btrim(reason)) between 1 and 120),
  constraint space_bookings_times_check check (ends_at > starts_at),
  constraint space_bookings_length_check check (ends_at - starts_at <= interval '31 days')
);
create index space_bookings_starts_idx on public.space_bookings (starts_at);

create table public.space_booking_locations (
  booking_id uuid not null references public.space_bookings (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  primary key (booking_id, location_id)
);

-- Any leader books and frees; a plain member only when given the area Agenda.
create function public.can_book_spaces()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_planner()
$$;

alter table public.space_bookings enable row level security;
alter table public.space_booking_locations enable row level security;
create policy "read as member" on public.space_bookings
  for select to authenticated using (public.is_member());
create policy "bookers insert" on public.space_bookings
  for insert to authenticated
  with check (created_by = public.current_person_id() and public.can_book_spaces()
              and (kind = 'use' or public.is_leader() or public.is_admin()));
create policy "leaders, or who booked, update" on public.space_bookings
  for update to authenticated
  using (public.is_leader() or public.is_admin() or created_by = public.current_person_id())
  with check (public.is_leader() or public.is_admin() or created_by = public.current_person_id());
create policy "leaders, or who booked, free" on public.space_bookings
  for delete to authenticated
  using (public.is_leader() or public.is_admin() or created_by = public.current_person_id());
create policy "read as member" on public.space_booking_locations
  for select to authenticated using (public.is_member());
create policy "with the booking" on public.space_booking_locations
  for all to authenticated
  using (exists (select 1 from public.space_bookings b where b.id = booking_id
                 and (public.is_leader() or public.is_admin() or b.created_by = public.current_person_id())))
  with check (exists (select 1 from public.space_bookings b where b.id = booking_id
                 and (public.is_leader() or public.is_admin() or b.created_by = public.current_person_id())));
grant select, insert, update, delete on public.space_bookings, public.space_booking_locations to authenticated;

-- A booking and its places in one transaction. The caller's own rights (RLS).
create function public.book_space(
  booking_kind public.space_booking_kind, why text, from_at timestamptz, to_at timestamptz,
  places uuid[], decision uuid default null)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  new_id uuid := gen_random_uuid();
begin
  if coalesce(cardinality(places), 0) = 0 then
    raise exception 'A booking needs a place' using errcode = '23514';
  end if;
  insert into public.space_bookings (id, kind, reason, starts_at, ends_at, decision_id)
  values (new_id, booking_kind, why, from_at, to_at, decision);
  insert into public.space_booking_locations (booking_id, location_id)
  select new_id, p from (select distinct unnest(places) as p) x;
  return new_id;
end
$$;

-- Two avisos, each for one person, written here and never by the app's API.
-- Someone freed the space I had booked:
create function public.space_freed_announcement()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  ann uuid;
begin
  if old.created_by is null or old.created_by is not distinct from public.current_person_id()
     or old.ends_at <= now() then
    return old;
  end if;
  insert into public.announcements
    (title, body, audience, source, system_kind, change, publish_at, expires_at, created_by)
  values ('Espaço liberado: ' || old.reason, '', 'targeted', 'system', 'space_freed',
          jsonb_build_object(
            'title', old.reason, 'starts_at', old.starts_at, 'ends_at', old.ends_at,
            'location', (select string_agg(l.name, ', ' order by l.sort_order)
                         from public.space_booking_locations bl
                         join public.locations l on l.id = bl.location_id
                         where bl.booking_id = old.id),
            'by', (select name from public.people where id = public.current_person_id())),
          now(), greatest(old.ends_at, now() + interval '7 days'), null)
  returning id into ann;
  insert into public.announcement_targets (announcement_id, person_id) values (ann, old.created_by);
  return old;
end
$$;
create trigger space_freed_announcement
  before delete on public.space_bookings
  for each row execute function public.space_freed_announcement();

-- Someone put an event over the period I restricted:
create function public.over_restriction_announcement()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  authors uuid[];
  ann uuid;
begin
  if new.status <> 'scheduled' or new.proposed_at is not null or new.location_id is null
     or new.ends_at <= now() or public.current_person_id() is null then
    return null;
  end if;
  select array_agg(distinct b.created_by) into authors
  from public.space_bookings b
  join public.space_booking_locations bl on bl.booking_id = b.id and bl.location_id = new.location_id
  where b.kind = 'restriction' and b.created_by is not null
    and b.created_by <> public.current_person_id()
    and b.starts_at < new.ends_at and b.ends_at > new.starts_at;
  if authors is null then
    return null;
  end if;
  insert into public.announcements as a
    (title, body, audience, source, system_kind, change, event_id, event_title_snapshot,
     publish_at, expires_at, created_by)
  values ('No período restrito: ' || new.title, '', 'targeted', 'system', 'over_restriction',
          public.event_change_info(new, new)
            || jsonb_build_object('by', (select name from public.people where id = public.current_person_id())),
          new.id, new.title, now(), new.ends_at, null)
  on conflict (event_id, system_kind) where source = 'system' do update
  set change = excluded.change, publish_at = excluded.publish_at, expires_at = excluded.expires_at,
      hidden_at = null
  returning a.id into ann;
  delete from public.announcement_targets where announcement_id = ann;
  insert into public.announcement_targets (announcement_id, person_id)
  select ann, unnest(authors);
  return null;
end
$$;
create trigger over_restriction_announcement
  after insert or update of starts_at, ends_at, location_id, proposed_at on public.events
  for each row execute function public.over_restriction_announcement();

-- A proposal changes in silence: nobody was told about it yet.
create or replace function public.events_system_announcements()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  kind public.system_kind;
begin
  if old.proposed_at is not null then
    return case when tg_op = 'DELETE' then old end;
  end if;
  if tg_op = 'DELETE' then
    perform public.write_deleted_announcement(old);
    return old;
  end if;

  if new.status is distinct from old.status then
    kind := case when new.status = 'cancelled' then 'cancelled' else 'reactivated' end;
    update public.announcements
    set hidden_at = now()
    where source = 'system' and event_id = new.id and hidden_at is null
      and (case when kind = 'cancelled' then system_kind <> 'cancelled'
                else system_kind = 'cancelled' end);
  elsif (new.starts_at, new.ends_at) is distinct from (old.starts_at, old.ends_at) then
    kind := 'rescheduled';
  elsif new.location_id is distinct from old.location_id then
    kind := 'moved';
  else
    return null;
  end if;
  perform public.write_event_announcement(new, old, kind);
  return null;
end
$$;

-- ============================================================================
-- Notes on the calendar (apontamentos): leaders only
-- ============================================================================

create table public.calendar_notes (
  id uuid primary key default gen_random_uuid(),
  body text not null,
  starts_on date not null,
  ends_on date not null,
  created_by uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint calendar_notes_body_check check (char_length(btrim(body)) between 1 and 500),
  constraint calendar_notes_days_check check (ends_on >= starts_on and ends_on - starts_on <= 31)
);
create index calendar_notes_starts_idx on public.calendar_notes (starts_on);
alter table public.calendar_notes enable row level security;
create policy "planners read" on public.calendar_notes
  for select to authenticated using (public.is_planner());
create policy "planners add" on public.calendar_notes
  for insert to authenticated with check (public.is_planner() and created_by = public.current_person_id());
create policy "author or admin update" on public.calendar_notes
  for update to authenticated
  using (created_by = public.current_person_id() or public.is_admin())
  with check (created_by = public.current_person_id() or public.is_admin());
create policy "author or admin delete" on public.calendar_notes
  for delete to authenticated using (created_by = public.current_person_id() or public.is_admin());
grant select, insert, update, delete on public.calendar_notes to authenticated;

-- ============================================================================
-- Meetings: pauta, ata, decisões
-- ============================================================================

create table public.meeting_records (
  event_id uuid primary key references public.events (id) on delete cascade,
  -- "Quem faz a ata"
  secretary_id uuid references public.people (id) on delete set null,
  body text not null default '',
  open_to_leaders boolean not null default false,
  started_at timestamptz,
  closed_at timestamptz,
  closed_by uuid references public.people (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint meeting_records_body_check check (char_length(body) <= 20000)
);

create table public.meeting_topics (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.meeting_records (event_id) on delete cascade,
  position integer not null default 0,
  title text not null,
  done boolean not null default false,
  added_by uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint meeting_topics_title_check check (char_length(btrim(title)) between 1 and 200)
);
create index meeting_topics_event_idx on public.meeting_topics (event_id, position);

create table public.meeting_participants (
  event_id uuid not null references public.meeting_records (event_id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, person_id)
);

create table public.meeting_decisions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.meeting_records (event_id) on delete cascade,
  position integer not null default 0,
  body text not null,
  responsible_id uuid references public.people (id) on delete set null,
  due_on date,
  created_at timestamptz not null default now(),
  constraint meeting_decisions_body_check check (char_length(btrim(body)) between 1 and 500)
);
create index meeting_decisions_event_idx on public.meeting_decisions (event_id, position);

-- What a decision became ("Virou um período restrito").
alter table public.events
  add column decision_id uuid references public.meeting_decisions (id) on delete set null;
alter table public.space_bookings
  add column decision_id uuid references public.meeting_decisions (id) on delete set null;

-- A closed ata never changes: what came later is an adendo.
create table public.meeting_addenda (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.meeting_records (event_id) on delete cascade,
  body text not null,
  author_id uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint meeting_addenda_body_check check (char_length(btrim(body)) between 1 and 2000)
);

create function public.can_view_topics(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.events ev
    where ev.id = e and public.can_view_event(e)
      and (ev.visibility in ('team', 'ministry')
           or public.is_admin()
           or ev.organizer_id = public.current_person_id()
           or public.is_guest_of(e) or public.is_assigned_to(e)
           or exists (select 1 from public.meeting_records r
                      where r.event_id = e and r.secretary_id = public.current_person_id())))
$$;

create function public.can_write_minutes(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin()
    or exists (select 1 from public.events ev
               where ev.id = e and ev.organizer_id = public.current_person_id())
    or exists (select 1 from public.meeting_records r
               where r.event_id = e and r.secretary_id = public.current_person_id())
$$;

create function public.can_view_minutes(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.can_write_minutes(e)
    or public.is_guest_of(e)
    or exists (select 1 from public.meeting_participants p
               where p.event_id = e and p.person_id = public.current_person_id())
    or (public.is_leader() and exists (
          select 1 from public.meeting_records r where r.event_id = e and r.open_to_leaders))
$$;

create function public.minutes_open(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.meeting_records r where r.event_id = e and r.closed_at is null)
$$;

alter table public.meeting_records enable row level security;
alter table public.meeting_topics enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_decisions enable row level security;
alter table public.meeting_addenda enable row level security;

-- The record itself holds the ata's text, so it follows the ata's readers.
-- meeting_status() below tells the others who may read only the pauta.
create policy "readers of the ata" on public.meeting_records
  for select to authenticated using (public.can_view_minutes(event_id));
create policy "event editors create" on public.meeting_records
  for insert to authenticated
  with check (public.can_edit_event(event_id) and closed_at is null
              and not exists (select 1 from public.events e
                              join public.event_categories c on c.id = e.category_id
                              where e.id = event_id and c.is_worship));
create policy "writers update" on public.meeting_records
  for update to authenticated
  using (public.can_write_minutes(event_id)) with check (public.can_write_minutes(event_id));

create policy "readers of the pauta" on public.meeting_topics
  for select to authenticated using (public.can_view_topics(event_id) or public.can_view_minutes(event_id));
create policy "readers of the pauta add" on public.meeting_topics
  for insert to authenticated
  with check (public.can_view_topics(event_id) and public.minutes_open(event_id)
              and added_by = public.current_person_id());
create policy "writers update" on public.meeting_topics
  for update to authenticated
  using ((public.can_write_minutes(event_id) or added_by = public.current_person_id())
         and public.minutes_open(event_id))
  with check (public.minutes_open(event_id));
create policy "writers or author delete" on public.meeting_topics
  for delete to authenticated
  using ((public.can_write_minutes(event_id) or added_by = public.current_person_id())
         and public.minutes_open(event_id));

create policy "readers of the ata" on public.meeting_participants
  for select to authenticated using (public.can_view_minutes(event_id));
create policy "writers add" on public.meeting_participants
  for insert to authenticated
  with check (public.can_write_minutes(event_id) and public.minutes_open(event_id));
create policy "writers remove" on public.meeting_participants
  for delete to authenticated
  using (public.can_write_minutes(event_id) and public.minutes_open(event_id));

create policy "readers of the ata" on public.meeting_decisions
  for select to authenticated using (public.can_view_minutes(event_id));
create policy "writers write" on public.meeting_decisions
  for all to authenticated
  using (public.can_write_minutes(event_id) and public.minutes_open(event_id))
  with check (public.can_write_minutes(event_id) and public.minutes_open(event_id));

create policy "readers of the ata" on public.meeting_addenda
  for select to authenticated using (public.can_view_minutes(event_id));
create policy "readers add to a closed ata" on public.meeting_addenda
  for insert to authenticated
  with check (public.can_view_minutes(event_id) and not public.minutes_open(event_id)
              and author_id = public.current_person_id());

grant select, insert, update on public.meeting_records to authenticated;
grant select, insert, update, delete on public.meeting_topics, public.meeting_decisions to authenticated;
grant select, insert, delete on public.meeting_participants to authenticated;
grant select, insert on public.meeting_addenda to authenticated;

create function public.meeting_records_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  rest public.meeting_records := new;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if old.closed_at is not null then
    rest.open_to_leaders := old.open_to_leaders;
    if to_jsonb(rest) is distinct from to_jsonb(old) then
      raise exception 'A closed ata doesn''t change: add an adendo' using errcode = '42501';
    end if;
    return new;
  end if;
  new.updated_at := clock_timestamp();
  new.updated_by := public.current_person_id();
  if new.closed_at is not null then
    new.closed_at := now();
    new.closed_by := public.current_person_id();
  end if;
  return new;
end
$$;
create trigger meeting_records_guard
  before update on public.meeting_records
  for each row execute function public.meeting_records_guard();

-- Who took part must be able to open the event afterwards.
create function public.participant_becomes_guest()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.event_guests (event_id, person_id)
  select e.id, new.person_id from public.events e
  where e.id = new.event_id and e.visibility in ('team', 'ministry')
  on conflict do nothing;
  return null;
end
$$;
create trigger participant_becomes_guest
  after insert on public.meeting_participants
  for each row execute function public.participant_becomes_guest();

create policy "an event with a closed ata is never deleted" on public.events
  as restrictive for delete to authenticated
  using (not exists (select 1 from public.meeting_records r where r.event_id = id and r.closed_at is not null));

-- What whoever reads the pauta may know about the ata, without its text.
create function public.meeting_status(e uuid)
returns table (secretary_id uuid, secretary_name text, started_at timestamptz, closed_at timestamptz,
               reads_minutes boolean, writes_minutes boolean)
language sql stable security definer
set search_path = public
as $$
  select r.secretary_id, p.name, r.started_at, r.closed_at,
         public.can_view_minutes(e), public.can_write_minutes(e)
  from public.meeting_records r
  left join public.people p on p.id = r.secretary_id
  where r.event_id = e and (public.can_view_topics(e) or public.can_view_minutes(e))
$$;

-- ============================================================================
-- What others see: "Reservado" and the public agenda
-- ============================================================================

-- Proposals reach only who plans (they don't take the place yet).
create or replace view public.event_slots as
  select e.id, e.starts_at, e.ends_at, e.location_id, (e.proposed_at is not null) as proposed
  from public.events e
  where e.status = 'scheduled' and e.location_id is not null and public.is_member()
    and (e.proposed_at is null or public.is_planner());

create or replace function public.assignments_on_day(day date)
returns table (person_id uuid, event_id uuid, position_id uuid, status public.assignment_status,
  event_status public.event_status, starts_at timestamptz, ends_at timestamptz, ministry_name text,
  ministry_sort_order integer, position_name text, position_sort_order integer)
language sql stable security definer
set search_path = public
as $$
  with day_events as (
    select e.id, e.status, e.starts_at, e.ends_at
    from public.events e
    where day between (e.starts_at at time zone 'America/Sao_Paulo')::date
                  and ((e.ends_at - interval '1 second') at time zone 'America/Sao_Paulo')::date
      and e.proposed_at is null
  ),
  timed_items as (
    select pi.id, pi.starts_at,
           coalesce(
             pi.ends_at,
             lead(pi.starts_at) over (partition by pi.event_id order by pi.position),
             de.ends_at
           ) as ends_at
    from public.program_items pi
    join day_events de on de.id = pi.event_id
  )
  select a.person_id, a.event_id, a.position_id, a.status, de.status,
         coalesce(ti.starts_at, de.starts_at),
         -- An item placed out of time order never ends before it starts.
         greatest(coalesce(ti.ends_at, de.ends_at), coalesce(ti.starts_at, de.starts_at)),
         m.name, m.sort_order, p.name, p.sort_order
  from public.assignments a
  join day_events de on de.id = a.event_id
  left join timed_items ti on ti.id = a.program_item_id
  join public.positions p on p.id = a.position_id
  join public.ministries m on m.id = p.ministry_id
  where public.is_leader() or public.is_admin() or public.has_grant('schedules', 'view')
$$;

create or replace function public.public_slots(from_at timestamptz, to_at timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz, location_id uuid, location_name text)
language sql stable security definer
set search_path = public
as $$
  select x.starts_at, x.ends_at, x.location_id, l.name
  from (
    select e.starts_at, e.ends_at, e.location_id
    from public.events e
    where e.status = 'scheduled' and e.visibility <> 'public' and e.proposed_at is null
    union all
    -- Uses and restrictions, without the reason: visitors see "Reservado".
    select b.starts_at, b.ends_at, bl.location_id
    from public.space_bookings b
    join public.space_booking_locations bl on bl.booking_id = b.id
  ) x
  join public.locations l on l.id = x.location_id and l.public
  where x.starts_at < to_at and x.ends_at > from_at
    and to_at - from_at <= interval '400 days'
  order by x.starts_at, l.sort_order
$$;
