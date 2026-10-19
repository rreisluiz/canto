-- Slice 2, Step 2.7: assignments in the program editor.
-- The overload warning ("Já escalado neste dia", "Horários coincidem") needs
-- every assignment of the day, also on events the leader can't see (another
-- ministry's private meeting): the assignments table is readable, but the
-- event's and item's times are hidden by RLS. This function gives exactly
-- what the warning needs (person, position, ministry and times; never the
-- event's title or people's contacts), to leaders and admin only.

-- Everyone's assignments on one São Paulo day: when each person is busy (the
-- item's time, or the whole event for an event-wide assignment) and in which
-- ministry and position. An item without an end lasts until the next item
-- starts, the last one until the event ends (like itemEndTimes). Security
-- definer, so private events count too; empty for anyone not a leader or
-- admin.
create function public.assignments_on_day(day date)
returns table (
  person_id uuid,
  event_id uuid,
  position_id uuid,
  status public.assignment_status,
  event_status public.event_status,
  starts_at timestamptz,
  ends_at timestamptz,
  ministry_name text,
  ministry_sort_order int,
  position_name text,
  position_sort_order int
)
language sql stable security definer set search_path = public as $$
  with day_events as (
    select e.id, e.status, e.starts_at, e.ends_at
    from public.events e
    where (e.starts_at at time zone 'America/Sao_Paulo')::date = day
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
  where public.is_leader() or public.is_admin()
$$;
revoke execute on function public.assignments_on_day(date) from public, anon;
grant execute on function public.assignments_on_day(date) to authenticated;
