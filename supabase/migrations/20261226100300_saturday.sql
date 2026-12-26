-- The whole Saturday (Slice 10): message, coordinator, two texts per program
-- item, notes from one team to another, undo.

-- ============================================================================
-- The message of the day
-- ============================================================================

create table public.sermon_series (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint sermon_series_name_check check (char_length(btrim(name)) between 1 and 80),
  constraint sermon_series_description_check check (char_length(description) <= 400)
);
alter table public.sermon_series enable row level security;
create policy "read as member" on public.sermon_series
  for select to authenticated using (public.is_member());
create policy "sermon editors write" on public.sermon_series
  for all to authenticated using (public.can_edit_sermon()) with check (public.can_edit_sermon());
grant select, insert, update, delete on public.sermon_series to authenticated;

alter table public.events
  add column passage text constraint events_passage_check check (char_length(passage) <= 80),
  add column sermon_summary text constraint events_sermon_summary_check check (char_length(sermon_summary) <= 400),
  add column sermon_series_id uuid references public.sermon_series (id) on delete set null,
  -- "Coordenação deste sábado": edits the structure of this celebration.
  -- Null = any leader does, as before.
  add column coordinator_id uuid references public.people (id) on delete set null;

create or replace function public.can_edit_event(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1 from public.events ev
    where ev.id = e
      and (ev.organizer_id = public.current_person_id()
           or ev.coordinator_id = public.current_person_id()
           or (ev.fixed_schedule_id is not null
               and (public.has_grant('celebrations', 'edit')
                    or (ev.coordinator_id is null and public.is_leader())))
           -- In the planning meeting one person types for everybody.
           or (ev.proposed_at is not null and public.is_planner()
               and public.can_view_event(ev.id))))
$$;

drop policy "leaders edit fixed celebrations" on public.events;
create policy "event editors edit" on public.events
  for update to authenticated
  using (public.can_edit_event(id)) with check (public.can_edit_event(id));

create or replace function public.events_guard_lines()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  rest public.events := new;
begin
  if auth.uid() is null or public.can_edit_event(old.id) then
    return new;
  end if;
  if (new.message_theme, new.passage, new.sermon_summary, new.sermon_series_id)
       is distinct from (old.message_theme, old.passage, old.sermon_summary, old.sermon_series_id)
     and not public.can_edit_sermon() then
    raise exception 'Only the sermon ministry leaders can change the message'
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
  rest.passage := old.passage;
  rest.sermon_summary := old.sermon_summary;
  rest.sermon_series_id := old.sermon_series_id;
  rest.worship_group_id := old.worship_group_id;
  rest.worship_format_id := old.worship_format_id;
  rest.program_edited_at := old.program_edited_at;
  -- publish_proposals checked its own rule before it came here.
  if old.proposed_at is not null and new.proposed_at is null and current_user not in ('anon', 'authenticated') then
    rest.proposed_at := old.proposed_at;
  end if;
  if to_jsonb(rest) is distinct from to_jsonb(old) then
    raise exception 'Only the organizer or admin can change this event'
      using errcode = '42501';
  end if;
  return new;
end
$$;

-- ============================================================================
-- Program items: fixed time, and notes that visitors never see
-- ============================================================================

-- `description` is the text for everyone. The team's texts can't be a column
-- of the same row: RLS hides rows, not columns.
alter table public.program_items add column fixed_time boolean not null default false;
alter table public.program_template_items add column fixed_time boolean not null default false;

create table public.program_item_notes (
  id uuid primary key default gen_random_uuid(),
  program_item_id uuid not null references public.program_items (id) on delete cascade,
  -- Null = the note for the whole team; else one area's own note.
  ministry_id uuid references public.ministries (id) on delete cascade,
  body text not null,
  author_id uuid default public.current_person_id() references public.people (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint program_item_notes_body_check check (char_length(btrim(body)) between 1 and 500),
  constraint program_item_notes_once unique nulls not distinct (program_item_id, ministry_id)
);

-- Leaders, administrators and who serves on that event.
create function public.on_event_team(e uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.is_leader() or public.is_assigned_to(e)
$$;

create function public.event_of_item(i uuid)
returns uuid
language sql stable security definer
set search_path = public
as $$
  select pi.event_id from public.program_items pi where pi.id = i
$$;

alter table public.program_item_notes enable row level security;
create policy "the team reads" on public.program_item_notes
  for select to authenticated using (public.on_event_team(public.event_of_item(program_item_id)));
create policy "coordination, or the area, writes" on public.program_item_notes
  for all to authenticated
  using (case when ministry_id is null then public.can_edit_event(public.event_of_item(program_item_id))
              else public.can_edit_ministry(ministry_id) end)
  with check (case when ministry_id is null then public.can_edit_event(public.event_of_item(program_item_id))
              else public.can_edit_ministry(ministry_id) end);
grant select, insert, update, delete on public.program_item_notes to authenticated;

create or replace function public.copy_schedule_template(event_ids uuid[])
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.program_items
    (event_id, position, title, type_id, starts_at, ends_at, visibility, description,
     needed_position_id, needs_song, fixed_time)
  select e.id,
         row_number() over (partition by e.id order by ti.position),
         ti.title, ti.type_id,
         e.starts_at + make_interval(mins => ti.offset_minutes),
         case when ti.duration_minutes is not null
           then e.starts_at + make_interval(mins => ti.offset_minutes + ti.duration_minutes)
         end,
         ti.visibility, ti.description, ti.needed_position_id, ti.needs_song, ti.fixed_time
  from public.events e
  join public.fixed_schedules s on s.id = e.fixed_schedule_id
  join public.program_template_items ti on ti.template_id = s.template_id
  where e.id = any (event_ids);
  -- The inserts above went through the touch triggers.
  update public.events set program_edited_at = null where id = any (event_ids);
end
$$;

-- Several items' times at once ("Mudar os horários"): all or nothing.
create function public.set_program_times(e uuid, times jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  changed int;
begin
  update public.program_items pi
  set starts_at = t.starts_at, ends_at = t.ends_at
  from jsonb_to_recordset(times) as t (id uuid, starts_at timestamptz, ends_at timestamptz)
  where pi.id = t.id and pi.event_id = e;
  get diagnostics changed = row_count;
  if changed <> jsonb_array_length(times) then
    raise exception 'Only who coordinates this day changes its times' using errcode = '42501';
  end if;
end
$$;

-- ============================================================================
-- Undo: the program as it was before each change, kept by the server
-- ============================================================================

create table public.program_history (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  label text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index program_history_event_idx on public.program_history (event_id, id desc);
alter table public.program_history enable row level security;
create policy "mine, on programs I edit" on public.program_history
  for select to authenticated
  using (person_id = public.current_person_id() and public.can_edit_event(event_id));
grant select on public.program_history to authenticated;

-- Called by the app right before a change of the structure.
create function public.remember_program(e uuid, what text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.can_edit_event(e) then
    raise exception 'Only who coordinates this day edits the program' using errcode = '42501';
  end if;
  insert into public.program_history (event_id, person_id, label, snapshot)
  select e, public.current_person_id(), left(what, 120), jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(i)) from public.program_items i where i.event_id = e), '[]'),
    'songs', coalesce((select jsonb_agg(to_jsonb(s)) from public.program_item_songs s
                       join public.program_items i on i.id = s.program_item_id where i.event_id = e), '[]'),
    'notes', coalesce((select jsonb_agg(to_jsonb(n)) from public.program_item_notes n
                       join public.program_items i on i.id = n.program_item_id where i.event_id = e), '[]'),
    'assignments', coalesce((select jsonb_agg(to_jsonb(a)) from public.assignments a
                       where a.event_id = e and a.program_item_id is not null), '[]'));
  delete from public.program_history h
  where h.event_id = e and h.person_id = public.current_person_id()
    and h.id not in (select id from public.program_history
                     where event_id = e and person_id = public.current_person_id()
                     order by id desc limit 20);
end
$$;

-- "Desfazer": puts the items back as they were before my last change. An
-- item that had been removed comes back with its songs, notes and escalas;
-- songs and escalas of the items still there are other people's work and
-- stay as they are now.
create function public.undo_program(e uuid)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  h public.program_history;
  gone uuid[];
begin
  if not public.can_edit_event(e) then
    raise exception 'Only who coordinates this day edits the program' using errcode = '42501';
  end if;
  select * into h from public.program_history
  where event_id = e and person_id = public.current_person_id()
  order by id desc limit 1;
  if not found then
    return null;
  end if;

  select coalesce(array_agg(s.id), '{}') into gone
  from jsonb_populate_recordset(null::public.program_items, h.snapshot -> 'items') s
  where not exists (select 1 from public.program_items i where i.id = s.id);

  delete from public.program_items i
  where i.event_id = e
    and i.id not in (select s.id from jsonb_populate_recordset(null::public.program_items, h.snapshot -> 'items') s);
  insert into public.program_items
  select s.* from jsonb_populate_recordset(null::public.program_items, h.snapshot -> 'items') s
  where s.id = any (gone);
  update public.program_items i
  set position = s.position, title = s.title, type_id = s.type_id, starts_at = s.starts_at,
      ends_at = s.ends_at, description = s.description, visibility = s.visibility,
      needed_position_id = s.needed_position_id, needs_song = s.needs_song, fixed_time = s.fixed_time
  from jsonb_populate_recordset(null::public.program_items, h.snapshot -> 'items') s
  where i.id = s.id and i.event_id = e;

  insert into public.program_item_songs
  select s.* from jsonb_populate_recordset(null::public.program_item_songs, h.snapshot -> 'songs') s
  where s.program_item_id = any (gone)
    and (s.song_id is null or exists (select 1 from public.songs x where x.id = s.song_id));
  insert into public.program_item_notes
  select s.* from jsonb_populate_recordset(null::public.program_item_notes, h.snapshot -> 'notes') s
  where s.program_item_id = any (gone);
  insert into public.assignments
  select s.* from jsonb_populate_recordset(null::public.assignments, h.snapshot -> 'assignments') s
  where s.program_item_id = any (gone)
  on conflict do nothing;

  delete from public.program_history where id = h.id;
  return h.label;
end
$$;

-- ============================================================================
-- Recados entre equipes
-- ============================================================================

create table public.team_messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  from_ministry_id uuid references public.ministries (id) on delete cascade,
  to_ministry_id uuid references public.ministries (id) on delete cascade,
  body text not null,
  author_id uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint team_messages_body_check check (char_length(btrim(body)) between 1 and 280)
);
create index team_messages_event_idx on public.team_messages (event_id, created_at);
alter table public.team_messages enable row level security;
create policy "the team reads" on public.team_messages
  for select to authenticated using (public.on_event_team(event_id));
create policy "the team writes for its ministry" on public.team_messages
  for insert to authenticated
  with check (author_id = public.current_person_id() and public.on_event_team(event_id)
              and (public.is_admin() or public.can_edit_ministry(from_ministry_id)
                   or public.belongs_to_ministry(from_ministry_id)));
create policy "author or admin deletes" on public.team_messages
  for delete to authenticated using (author_id = public.current_person_id() or public.is_admin());
grant select, insert, delete on public.team_messages to authenticated;
