-- The celebration while it happens: when each program item really started.
-- The planned times stay as they are; the difference between the two is the
-- delay the live screens show. Who runs the program taps "Começar o próximo".

create table public.program_item_starts (
  program_item_id uuid primary key references public.program_items (id) on delete cascade,
  started_at timestamptz not null default now(),
  started_by uuid references public.people (id) on delete set null
);
create index program_item_starts_started_by_idx on public.program_item_starts (started_by);

-- Who edits the program (administration, the Saturday's coordinator or, without
-- one, any leader), Mídia's leaders, and who serves in Mídia on that day: they
-- are the ones at the notebook.
create function public.can_run_program(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.can_edit_event(e)
    or exists (
      select 1 from public.ministry_members mm
      join public.ministries m on m.id = mm.ministry_id
      where m.area = 'media' and mm.is_leader and mm.person_id = public.current_person_id())
    or exists (
      select 1 from public.assignments a
      join public.positions p on p.id = a.position_id
      join public.ministries m on m.id = p.ministry_id
      where a.event_id = e and m.area = 'media' and a.status <> 'declined'
        and a.person_id = public.current_person_id())
$$;

alter table public.program_item_starts enable row level security;
create policy "the team reads" on public.program_item_starts
  for select to authenticated
  using (public.on_event_team(public.event_of_item(program_item_id)));
-- Written only by the two functions below: the time is always the database's.
revoke all on public.program_item_starts from anon, authenticated;
grant select on public.program_item_starts to authenticated;

-- "Começar o próximo": this item is what is happening now.
create function public.start_program_item(item uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not coalesce(public.can_run_program(public.event_of_item(item)), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.program_item_starts (program_item_id, started_by)
  values (item, public.current_person_id())
  on conflict (program_item_id) do update
    set started_at = now(), started_by = excluded.started_by;
end
$$;

-- "Voltar": forgets the last start, so the item before it is on again.
create function public.undo_program_start(e uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not coalesce(public.can_run_program(e), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.program_item_starts where program_item_id = (
    select s.program_item_id
    from public.program_item_starts s
    join public.program_items i on i.id = s.program_item_id
    where i.event_id = e
    order by s.started_at desc
    limit 1);
end
$$;

revoke execute on function public.can_run_program(uuid) from public, anon;
revoke execute on function public.start_program_item(uuid) from public, anon;
revoke execute on function public.undo_program_start(uuid) from public, anon;
grant execute on function public.can_run_program(uuid) to authenticated;
grant execute on function public.start_program_item(uuid) to authenticated;
grant execute on function public.undo_program_start(uuid) to authenticated;

-- Quick changes while it happens: another length, or an item left out today.
-- The program itself stays as it was planned; taking the row away goes back.
create table public.program_item_adjustments (
  program_item_id uuid primary key references public.program_items (id) on delete cascade,
  minutes integer check (minutes between 1 and 300),
  skipped boolean not null default false,
  adjusted_at timestamptz not null default now(),
  adjusted_by uuid references public.people (id) on delete set null
);
create index program_item_adjustments_adjusted_by_idx on public.program_item_adjustments (adjusted_by);

alter table public.program_item_adjustments enable row level security;
create policy "the team reads" on public.program_item_adjustments
  for select to authenticated
  using (public.on_event_team(public.event_of_item(program_item_id)));
revoke all on public.program_item_adjustments from anon, authenticated;
grant select on public.program_item_adjustments to authenticated;

-- The new length, not "one more": two people tapping at once don't add up.
-- No minutes and not skipped = as planned.
create function public.adjust_program_item(item uuid, skip boolean, new_minutes integer default null)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not coalesce(public.can_run_program(public.event_of_item(item)), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if new_minutes is null and not coalesce(skip, false) then
    delete from public.program_item_adjustments where program_item_id = item;
    return;
  end if;
  insert into public.program_item_adjustments (program_item_id, minutes, skipped, adjusted_by)
  values (item, new_minutes, coalesce(skip, false), public.current_person_id())
  on conflict (program_item_id) do update
    set minutes = excluded.minutes, skipped = excluded.skipped,
        adjusted_at = now(), adjusted_by = excluded.adjusted_by;
end
$$;
revoke execute on function public.adjust_program_item(uuid, boolean, integer) from public, anon;
grant execute on function public.adjust_program_item(uuid, boolean, integer) to authenticated;
