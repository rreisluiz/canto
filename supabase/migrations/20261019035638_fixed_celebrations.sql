-- Slice 3, Step 3.0: the Saturday celebration is always there.
-- - fixed_schedules: "Celebração, todo sábado, 09:30–12:25, Salão principal,
--   Público, modelo 'Sábado — Celebração'" is configuration (admin writes).
-- - events.fixed_schedule_id / fixed_date: the celebrations made from a
--   schedule, one per date (unique key).
-- - events.program_edited_at ("touched"): set by triggers when an event's
--   program items, songs or assignments change. "Aplicar às próximas" never
--   overwrites a touched celebration.
-- - ensure_fixed_events(): creates the missing celebrations through 31 Dec
--   of next year, idempotent. Runs at the end of this file, and daily from
--   the cron (Step 3.3).
-- - apply_template_to_untouched(): the template's current items, times and
--   location on the future untouched celebrations (admin).
-- - Fixed celebrations: any leader edits them (structure and publishing);
--   nobody deletes them, not even admin (the generator would bring them
--   back): they are cancelled instead.
-- - Deleting events: organizer or admin; once started or with an answered
--   escala, admin only. delete_events() deletes a series scope at once.
-- Every new table has RLS enabled, with its policies in this same file.

-- ============================================================================
-- Fixed schedules
-- ============================================================================

-- One row per fixed recurring event. The table supports several; the
-- screen (Step 3.6) edits only the Saturday one, and its weekday stays fixed.
create table public.fixed_schedules (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  category_id uuid not null references public.event_categories (id) on delete restrict,
  weekday int not null check (weekday between 0 and 6), -- 0 = Sunday … 6 = Saturday
  start_time time not null, -- local time, America/Sao_Paulo
  end_time time not null,
  location_id uuid references public.locations (id) on delete restrict,
  -- 'ministry' is never a default: it would need a ministry too.
  visibility public.visibility_level not null default 'public' check (visibility <> 'ministry'),
  template_id uuid references public.program_templates (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
create unique index fixed_schedules_name_idx on public.fixed_schedules (lower(name));

alter table public.fixed_schedules enable row level security;

-- Members read the schedule; only the admin changes it.
create policy "read as member" on public.fixed_schedules
  for select to authenticated using (public.is_member());
create policy "admin writes" on public.fixed_schedules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Reference data, found by name (like reference_data.sql). Confirm the times
-- and the template items with the community (ROADMAP open questions).
insert into public.fixed_schedules
  (name, category_id, weekday, start_time, end_time, location_id, visibility, template_id)
select 'Celebração de sábado', c.id, 6, '09:30', '12:25', l.id, 'public', t.id
from public.event_categories c
left join public.locations l on l.name = 'Salão principal'
left join public.program_templates t on t.name = 'Sábado — Celebração'
where c.name = 'Celebração'
  and not exists (
    select 1 from public.fixed_schedules s where lower(s.name) = lower('Celebração de sábado'));

-- ============================================================================
-- Events: which schedule and date, and whether the program was touched
-- ============================================================================

-- Restrict: a schedule with celebrations is deactivated, never deleted.
-- The unique key is what makes the generator safe to run again (and keeps
-- one celebration per Saturday); its index also serves the foreign key.
alter table public.events
  add column fixed_schedule_id uuid references public.fixed_schedules (id) on delete restrict,
  add column fixed_date date,
  add column program_edited_at timestamptz,
  add constraint events_fixed_date_check check ((fixed_schedule_id is null) = (fixed_date is null)),
  add constraint events_fixed_key unique (fixed_schedule_id, fixed_date);

-- ============================================================================
-- "Touched": the program, its songs or its escalas changed
-- ============================================================================

-- Security definer: whoever may change an item, a song or an escala (a
-- Louvor leader, a person answering) marks the event, even without the
-- right to update events. "is distinct from now()" makes the next rows of
-- the same transaction (16 items, a series) cost nothing. When the event
-- itself is being deleted, its row is gone and nothing is updated.
create function public.touch_event_program()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.events set program_edited_at = now()
    where id = old.event_id and program_edited_at is distinct from now();
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    update public.events set program_edited_at = now()
    where id = new.event_id and program_edited_at is distinct from now();
  end if;
  return null;
end
$$;

-- The same, for a song: its event is its item's event.
create function public.touch_event_program_by_item()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.events e set program_edited_at = now()
    from public.program_items pi
    where pi.id = old.program_item_id and e.id = pi.event_id
      and e.program_edited_at is distinct from now();
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    update public.events e set program_edited_at = now()
    from public.program_items pi
    where pi.id = new.program_item_id and e.id = pi.event_id
      and e.program_edited_at is distinct from now();
  end if;
  return null;
end
$$;

create trigger program_items_touch_event
  after insert or update or delete on public.program_items
  for each row execute function public.touch_event_program();
create trigger assignments_touch_event
  after insert or update or delete on public.assignments
  for each row execute function public.touch_event_program();
create trigger program_item_songs_touch_event
  after insert or update or delete on public.program_item_songs
  for each row execute function public.touch_event_program_by_item();

-- ============================================================================
-- Guards on events
-- ============================================================================

-- fixed_schedule_id, fixed_date and program_edited_at are set only by
-- privileged code: this migration, the functions below and the touch
-- triggers (security definer, so current_user is their owner), or the SQL
-- editor. Through the API (roles anon and authenticated) nobody sets or
-- changes them: a leader can't turn a meeting into a "fixed" event (which
-- every leader edits and nobody deletes) or mark a program as touched.
create function public.events_guard_fixed()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if num_nonnulls(new.fixed_schedule_id, new.fixed_date, new.program_edited_at) > 0 then
      raise exception 'Fixed celebrations are created only from their schedule'
        using errcode = '42501'; -- insufficient_privilege
    end if;
  elsif (new.fixed_schedule_id, new.fixed_date, new.program_edited_at)
        is distinct from (old.fixed_schedule_id, old.fixed_date, old.program_edited_at) then
    raise exception 'The schedule columns of an event can''t be changed'
      using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger events_guard_fixed
  before insert or update on public.events
  for each row execute function public.events_guard_fixed();

-- As in event_highlights.sql, with two changes: on a fixed celebration any
-- leader is a full editor (like the organizer), and program_edited_at is
-- left to the touch triggers (events_guard_fixed protects it).
create or replace function public.events_guard_lines()
returns trigger language plpgsql set search_path = public as $$
declare
  rest public.events := new;
begin
  if auth.uid() is null or public.is_admin() or old.organizer_id = public.current_person_id()
     or (old.fixed_schedule_id is not null and public.is_leader()) then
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
  rest.program_edited_at := old.program_edited_at;
  if to_jsonb(rest) is distinct from to_jsonb(old) then
    raise exception 'Only the organizer or admin can change this event'
      using errcode = '42501';
  end if;
  return new;
end
$$;

-- ============================================================================
-- Helper functions for policies
-- ============================================================================

-- Edit an event and its program structure: its organizer or admin, and on
-- a fixed celebration any leader (developer, 2026-10-19). Extra
-- celebrations (not from the schedule) stay with the organizer and admin.
create or replace function public.can_edit_event(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.events ev
    where ev.id = e
      and (ev.organizer_id = public.current_person_id()
           or (ev.fixed_schedule_id is not null and public.is_leader())))
$$;

-- Someone already confirmed or declined an escala of the event: deleting it
-- would lose an answer, so only the admin may.
create function public.has_answered_assignments(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.assignments a
    where a.event_id = e and a.status in ('confirmed', 'declined'))
$$;
revoke execute on function public.has_answered_assignments(uuid) from public, anon;
grant execute on function public.has_answered_assignments(uuid) to authenticated;

-- ============================================================================
-- Row Level Security on events
-- ============================================================================

-- Any leader edits a fixed celebration: its program (through
-- can_edit_event), publishing it, cancelling and reactivating it. The
-- schedule columns stay out of reach (events_guard_fixed).
create policy "leaders edit fixed celebrations" on public.events
  for update to authenticated
  using (fixed_schedule_id is not null and public.is_leader())
  with check (fixed_schedule_id is not null and public.is_leader());

-- The organizer deletes their own event while it hasn't started and nobody
-- answered its escalas; otherwise only the admin can ("admin writes").
create policy "organizer deletes" on public.events
  for delete to authenticated
  using (
    organizer_id = public.current_person_id()
    and starts_at > now()
    and not public.has_answered_assignments(id));

-- Restrictive: on top of every delete policy above, also "admin writes".
-- A fixed celebration is cancelled, never deleted.
create policy "fixed celebrations are never deleted" on public.events
  as restrictive for delete to authenticated
  using (fixed_schedule_id is null);

-- ============================================================================
-- Functions
-- ============================================================================

-- Copy each event's schedule template into its program, timed from the
-- event's start (the same rule as instantiateTemplate in
-- src/lib/domain/program.ts: offset from the start, optional duration,
-- positions 1…n in template order). The copy leaves the event untouched.
-- Internal: called only by the two functions below.
create function public.copy_schedule_template(event_ids uuid[])
returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.program_items
    (event_id, position, title, type_id, starts_at, ends_at, visibility, description,
     needed_position_id, needs_song)
  select e.id,
         row_number() over (partition by e.id order by ti.position),
         ti.title, ti.type_id,
         e.starts_at + make_interval(mins => ti.offset_minutes),
         case when ti.duration_minutes is not null
           then e.starts_at + make_interval(mins => ti.offset_minutes + ti.duration_minutes)
         end,
         ti.visibility, ti.description, ti.needed_position_id, ti.needs_song
  from public.events e
  join public.fixed_schedules s on s.id = e.fixed_schedule_id
  join public.program_template_items ti on ti.template_id = s.template_id
  where e.id = any (event_ids);

  -- The inserts above went through the touch triggers.
  update public.events set program_edited_at = null where id = any (event_ids);
end
$$;
revoke execute on function public.copy_schedule_template(uuid[]) from public, anon, authenticated;

-- Create the missing events of every active fixed schedule, from today (São
-- Paulo) through `until`, capped at 31 Dec of next year so no call can ask
-- for more. Each one is scheduled, a rascunho, with no organizer, and has
-- the template's program. Returns how many were created; a second run
-- creates nothing. Security definer and callable without a login: the daily
-- cron (Step 3.3) calls it with only the publishable key, behind its
-- CRON_SECRET check. Anyone else calling it only creates what the schedule
-- would create anyway.
create function public.ensure_fixed_events(
  until date default make_date(extract(year from now() at time zone 'America/Sao_Paulo')::int + 1, 12, 31))
returns int
language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  last_day date := least(until, make_date(extract(year from today)::int + 1, 12, 31));
  created uuid[];
begin
  with inserted as (
    insert into public.events
      (title, category_id, location_id, starts_at, ends_at, visibility, status,
       organizer_id, created_by, program_published_at, fixed_schedule_id, fixed_date)
    select c.name, s.category_id, s.location_id,
           (d.day + s.start_time) at time zone 'America/Sao_Paulo',
           (d.day + s.end_time) at time zone 'America/Sao_Paulo',
           s.visibility, 'scheduled',
           null, null, null, s.id, d.day
    from public.fixed_schedules s
    join public.event_categories c on c.id = s.category_id
    cross join lateral (
      select today + n as day from generate_series(0, last_day - today) as n
    ) d
    where s.active and extract(dow from d.day) = s.weekday
    on conflict (fixed_schedule_id, fixed_date) do nothing
    returning id
  )
  select coalesce(array_agg(id), '{}') into created from inserted;

  perform public.copy_schedule_template(created);
  return cardinality(created);
end
$$;
revoke execute on function public.ensure_fixed_events(date) from public;
grant execute on function public.ensure_fixed_events(date) to anon, authenticated;

-- "Aplicar às próximas celebrações" (admin): every future event of the
-- schedule that nobody touched gets the template's program again, and the
-- schedule's times and location. Touched ones are counted and left as they
-- are (the app lists their dates). Saving the template alone never runs
-- this. Security definer, so its own admin check is what guards it.
create function public.apply_template_to_untouched(schedule uuid)
returns table (updated int, skipped int)
language plpgsql security definer set search_path = public as $$
declare
  sched public.fixed_schedules;
  targets uuid[];
begin
  if not public.is_admin() then
    raise exception 'Only admin can apply the template'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  select * into sched from public.fixed_schedules where id = schedule;
  if not found then
    raise exception 'Fixed schedule % not found', schedule using errcode = 'P0002'; -- no_data_found
  end if;

  select coalesce(array_agg(e.id), '{}') into targets
  from public.events e
  where e.fixed_schedule_id = sched.id and e.starts_at > now() and e.program_edited_at is null;

  select count(*)::int into skipped
  from public.events e
  where e.fixed_schedule_id = sched.id and e.starts_at > now() and e.program_edited_at is not null;

  -- Untouched means no songs and no escalas, so only items go.
  delete from public.program_items where event_id = any (targets);
  update public.events e
  set starts_at = (e.fixed_date + sched.start_time) at time zone 'America/Sao_Paulo',
      ends_at = (e.fixed_date + sched.end_time) at time zone 'America/Sao_Paulo',
      location_id = sched.location_id
  where e.id = any (targets);
  perform public.copy_schedule_template(targets);

  updated := cardinality(targets);
  return next;
end
$$;
revoke execute on function public.apply_template_to_untouched(uuid) from public, anon;
grant execute on function public.apply_template_to_untouched(uuid) to authenticated;

-- Excluir: several events in one transaction ("Este e os seguintes"). Runs
-- with the caller's rights, so RLS decides (organizer or admin, never a
-- fixed celebration): if it keeps even one event from going, none goes.
-- Program items, songs used, escalas and guests go with their event
-- (on delete cascade).
create function public.delete_events(ids uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
declare
  deleted int;
begin
  delete from public.events where id = any (ids);
  get diagnostics deleted = row_count;
  if deleted <> (select count(distinct t.id) from unnest(ids) as t (id)) then
    raise exception 'Only the organizer or admin can delete these events'
      using errcode = '42501'; -- insufficient_privilege
  end if;
end
$$;
revoke execute on function public.delete_events(uuid[]) from public, anon;
grant execute on function public.delete_events(uuid[]) to authenticated;

-- ============================================================================
-- Link the celebrations that already exist, then fill the calendar
-- ============================================================================

-- A scheduled event of the schedule's category on its weekday becomes that
-- date's fixed celebration, so the generator doesn't create a second one.
-- One per date: the one at the schedule's start time first, then the
-- earliest. They were made by hand and may have been edited, so they count
-- as touched: "Aplicar às próximas" never overwrites them.
with candidates as (
  select e.id, s.id as schedule_id,
         (e.starts_at at time zone 'America/Sao_Paulo')::date as day,
         row_number() over (
           partition by s.id, (e.starts_at at time zone 'America/Sao_Paulo')::date
           order by ((e.starts_at at time zone 'America/Sao_Paulo')::time = s.start_time) desc,
                    e.starts_at, e.created_at, e.id) as n
  from public.events e
  join public.fixed_schedules s on s.category_id = e.category_id
  where s.active
    and e.status = 'scheduled'
    and e.fixed_schedule_id is null
    and extract(dow from e.starts_at at time zone 'America/Sao_Paulo') = s.weekday
)
update public.events e
set fixed_schedule_id = c.schedule_id, fixed_date = c.day, program_edited_at = now()
from candidates c
where e.id = c.id and c.n = 1
  and not exists (
    select 1 from public.events f
    where f.fixed_schedule_id = c.schedule_id and f.fixed_date = c.day);

do $$
declare
  created int := public.ensure_fixed_events();
  others text;
begin
  raise notice 'Fixed celebrations created: %', created;

  -- Events of the same category left as normal events on a date that has
  -- its fixed celebration: check them by hand (cancel or delete).
  select string_agg(
           format('%s — %s (%s)', e.title,
                  to_char(e.starts_at at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'), e.id),
           '; ' order by e.starts_at)
  into others
  from public.events e
  join public.fixed_schedules s on s.category_id = e.category_id
  where e.fixed_schedule_id is null
    and e.status = 'scheduled'
    and exists (
      select 1 from public.events f
      where f.fixed_schedule_id = s.id
        and f.fixed_date = (e.starts_at at time zone 'America/Sao_Paulo')::date);
  if others is not null then
    raise notice 'Not linked, the date already has its fixed celebration: %', others;
  end if;
end
$$;
