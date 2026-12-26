-- A celebration starts for the team when the gates open, and for everybody else
-- when the program begins. starts_at stays the team's time (it books the space
-- and counts the program); arrival_minutes says how much earlier that is.
-- Minutes, not a clock time, so moving the event moves both.

alter table public.events
  add column arrival_minutes integer not null default 0 check (arrival_minutes between 0 and 600);
alter table public.fixed_schedules
  add column arrival_minutes integer not null default 0 check (arrival_minutes between 0 and 600);

-- The Saturday's program begins at 10:00 (developer, 2026-12-26). Past
-- Saturdays stay as they were.
update public.fixed_schedules
set arrival_minutes = extract(epoch from time '10:00' - start_time)::int / 60
where start_time < time '10:00' and end_time > time '10:00';
update public.events
set arrival_minutes = extract(epoch from
  time '10:00' - (starts_at at time zone 'America/Sao_Paulo')::time)::int / 60
where fixed_schedule_id is not null
  and fixed_date >= (now() at time zone 'America/Sao_Paulo')::date
  and (starts_at at time zone 'America/Sao_Paulo')::time < time '10:00'
  and (ends_at at time zone 'America/Sao_Paulo')::time > time '10:00';

-- Visitors get the program's start. Only the start in the select changed.
create or replace function public.public_events(from_at timestamptz, to_at timestamptz)
returns table (
  id uuid, title text, starts_at timestamptz, ends_at timestamptz, location_id uuid, location_name text,
  status public.event_status, cancel_reason text, is_worship boolean, published boolean, preachers text[],
  message_theme text, worship_group text, worship_format text, passage text, sermon_summary text,
  sermon_series text)
language sql stable security definer
set search_path = public
as $$
  select e.id, e.title,
         least(e.starts_at + make_interval(mins => e.arrival_minutes), e.ends_at), e.ends_at,
         case when l.public then e.location_id end,
         case when l.public then l.name end,
         e.status, e.cancel_reason,
         c.is_worship, p.published,
         case when p.published then coalesce(s.preachers, '{}') else '{}' end,
         case when p.published then nullif(btrim(e.message_theme), '') end,
         case when p.published then g.name end,
         case when p.published then f.name end,
         case when p.published then nullif(btrim(e.passage), '') end,
         case when p.published then nullif(btrim(e.sermon_summary), '') end,
         case when p.published then ss.name end
  from public.events e
  join public.event_categories c on c.id = e.category_id
  left join public.locations l on l.id = e.location_id
  left join public.worship_groups g on g.id = e.worship_group_id
  left join public.worship_formats f on f.id = e.worship_format_id
  left join public.sermon_series ss on ss.id = e.sermon_series_id
  cross join lateral (
    select e.program_published_at is not null
        or not exists (select 1 from public.program_items pi where pi.event_id = e.id) as published
  ) p
  left join lateral (
    select array_agg(pe.name order by x.first_at) as preachers
    from (
      select a.person_id, min(a.created_at) as first_at
      from public.assignments a
      join public.positions pos on pos.id = a.position_id and pos.is_sermon
      where a.event_id = e.id and a.status <> 'declined'
      group by a.person_id
    ) x
    join public.people pe on pe.id = x.person_id
  ) s on true
  where e.visibility = 'public' and e.proposed_at is null
    and e.starts_at < to_at and e.ends_at > from_at
    and to_at - from_at <= interval '400 days'
  order by e.starts_at
$$;

-- New Saturdays, and the ones the model is applied to, take it from the schedule.
create or replace function public.ensure_fixed_events(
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
       organizer_id, created_by, program_published_at, fixed_schedule_id, fixed_date, arrival_minutes)
    select c.name, s.category_id, s.location_id,
           (d.day + s.start_time) at time zone 'America/Sao_Paulo',
           (d.day + s.end_time) at time zone 'America/Sao_Paulo',
           s.visibility, 'scheduled',
           null, null, null, s.id, d.day, s.arrival_minutes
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

create or replace function public.apply_template_to_untouched(schedule uuid)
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

  update public.events e
  set starts_at = (e.fixed_date + sched.start_time) at time zone 'America/Sao_Paulo',
      ends_at = (e.fixed_date + sched.end_time) at time zone 'America/Sao_Paulo',
      location_id = sched.location_id,
      arrival_minutes = sched.arrival_minutes
  where e.id = any (targets);
  -- Untouched means no songs and no escalas, so only items go.
  delete from public.program_items where event_id = any (targets);
  perform public.copy_schedule_template(targets);

  updated := cardinality(targets);
  return next;
end
$$;
