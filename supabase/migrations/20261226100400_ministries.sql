-- Ministries that make their own rows in the escala (Slice 11).

create type public.ministry_serves as enum ('every_celebration', 'categories', 'one_event', 'none');

alter table public.ministries
  -- Where it serves: every celebration, some kinds of event, one event only,
  -- or nowhere by itself (a group, or only when somebody is assigned).
  add column serves public.ministry_serves not null default 'none',
  add column serves_event_id uuid references public.events (id) on delete set null,
  add column archived_at timestamptz;

create table public.ministry_categories (
  ministry_id uuid not null references public.ministries (id) on delete cascade,
  category_id uuid not null references public.event_categories (id) on delete cascade,
  primary key (ministry_id, category_id)
);
alter table public.ministry_categories enable row level security;
create policy "read as member" on public.ministry_categories
  for select to authenticated using (public.is_member());
create policy "configurers write" on public.ministry_categories
  for all to authenticated using (public.can_configure('ministries')) with check (public.can_configure('ministries'));
grant select, insert, update, delete on public.ministry_categories to authenticated;

alter table public.positions
  -- How many people it needs each time; 0 = only when somebody is assigned.
  add column slots integer not null default 1
    constraint positions_slots_check check (slots between 0 and 20),
  add column archived_at timestamptz;

-- Today's data: a ministry with positions already appears in every
-- celebration's escala; a group (no positions) in none.
update public.ministries m set serves = 'every_celebration'
where exists (select 1 from public.positions p where p.ministry_id = m.id);

-- Which program item came from a ministry ("Lugar na programação").
alter table public.program_template_items
  add column ministry_id uuid references public.ministries (id) on delete set null;

-- Archiving a ministry never deletes escalas; its members keep their history.
-- One transaction for the whole form. Returns the ministry's id.
create function public.save_ministry(form jsonb)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  mid uuid := (form ->> 'id')::uuid;
  leader uuid := (form ->> 'leader_id')::uuid;
  moment jsonb := form -> 'moment';
  after_item public.program_template_items;
  next_item public.program_template_items;
  start_at int;
  minutes int;
  stop_at int;
  first_position uuid;
  sched uuid;
begin
  if not public.can_configure('ministries') then
    raise exception 'Only the technical admin configures ministries' using errcode = '42501';
  end if;
  if mid is null then
    insert into public.ministries (name, full_name, serves, serves_event_id, sort_order)
    values (btrim(form ->> 'name'), nullif(btrim(form ->> 'full_name'), ''),
            (form ->> 'serves')::public.ministry_serves, (form ->> 'event_id')::uuid,
            (select coalesce(max(sort_order), 0) + 1 from public.ministries))
    returning id into mid;
  else
    update public.ministries
    set name = btrim(form ->> 'name'), full_name = nullif(btrim(form ->> 'full_name'), ''),
        serves = (form ->> 'serves')::public.ministry_serves,
        serves_event_id = (form ->> 'event_id')::uuid
    where id = mid;
  end if;

  delete from public.ministry_categories where ministry_id = mid;
  insert into public.ministry_categories (ministry_id, category_id)
  select mid, value::uuid from jsonb_array_elements_text(coalesce(form -> 'category_ids', '[]'));

  -- Positions: the ones that left the form are archived if somebody ever
  -- served in them, deleted otherwise.
  update public.positions p set archived_at = now()
  where p.ministry_id = mid and p.archived_at is null
    and p.id not in (select (x ->> 'id')::uuid from jsonb_array_elements(form -> 'positions') x
                     where x ->> 'id' is not null)
    and (p.is_sermon or exists (select 1 from public.assignments a where a.position_id = p.id));
  delete from public.positions p
  where p.ministry_id = mid and p.archived_at is null
    and p.id not in (select (x ->> 'id')::uuid from jsonb_array_elements(form -> 'positions') x
                     where x ->> 'id' is not null);
  update public.positions p
  set name = btrim(x.value ->> 'name'), slots = (x.value ->> 'slots')::int, sort_order = x.ordinality
  from jsonb_array_elements(form -> 'positions') with ordinality x
  where p.id = (x.value ->> 'id')::uuid and p.ministry_id = mid;
  insert into public.positions (ministry_id, name, slots, sort_order)
  select mid, btrim(x.value ->> 'name'), (x.value ->> 'slots')::int, x.ordinality
  from jsonb_array_elements(form -> 'positions') with ordinality x
  where x.value ->> 'id' is null;

  if leader is not null then
    insert into public.ministry_members (person_id, ministry_id, is_leader)
    values (leader, mid, true)
    on conflict (person_id, ministry_id) do update set is_leader = true;
  end if;

  -- "Reservar um momento no programa": a new item of the celebration's
  -- model, after the chosen one. The next items move, up to the first one
  -- with a fixed time.
  if moment is not null and jsonb_typeof(moment) = 'object' then
    minutes := (moment ->> 'minutes')::int;
    select * into after_item from public.program_template_items where id = (moment ->> 'after_id')::uuid;
    if not found then
      raise exception 'The item it comes after is gone' using errcode = 'P0002';
    end if;
    select * into next_item from public.program_template_items
    where template_id = after_item.template_id and position > after_item.position
    order by position limit 1;
    start_at := coalesce(after_item.offset_minutes + after_item.duration_minutes, next_item.offset_minutes,
                         after_item.offset_minutes + 5);
    select min(position) into stop_at from public.program_template_items
    where template_id = after_item.template_id and position > after_item.position and fixed_time;
    select id into first_position from public.positions
    where ministry_id = mid and archived_at is null order by sort_order limit 1;
    -- From the last to the first, so no two items share a position halfway.
    update public.program_template_items
    set position = position + 1000
    where template_id = after_item.template_id and position > after_item.position;
    update public.program_template_items
    set position = position - 999,
        offset_minutes = offset_minutes
          + case when stop_at is null or position - 1000 < stop_at then minutes else 0 end
    where template_id = after_item.template_id and position > 1000;
    insert into public.program_template_items
      (template_id, position, offset_minutes, duration_minutes, title, visibility,
       needed_position_id, ministry_id)
    values (after_item.template_id, after_item.position + 1, start_at, minutes,
            btrim(moment ->> 'title'), 'public', first_position, mid);
    for sched in select id from public.fixed_schedules where template_id = after_item.template_id loop
      perform public.apply_template_to_untouched(sched);
    end loop;
  end if;
  return mid;
end
$$;
revoke execute on function public.save_ministry(jsonb) from public, anon;
grant execute on function public.save_ministry(jsonb) to authenticated;
