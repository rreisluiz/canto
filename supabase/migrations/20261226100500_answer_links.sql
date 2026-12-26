-- "Pedir confirmação" (Slice 12): a personal link, sent by WhatsApp by the
-- leader, that opens one person's escala of one event without a login.

-- What the person wrote with "Não posso". Not a column of assignments: every
-- member reads those, and a reason can be private.
create table public.assignment_notes (
  assignment_id uuid primary key references public.assignments (id) on delete cascade,
  body text not null,
  updated_at timestamptz not null default now(),
  constraint assignment_notes_body_check check (char_length(btrim(body)) between 1 and 280)
);
create function public.assignment_is_mine(a uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.assignments x where x.id = a and x.person_id = public.current_person_id())
$$;
create function public.can_edit_assignment(a uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.assignments x join public.positions p on p.id = x.position_id
    where x.id = a and public.can_edit_ministry(p.ministry_id))
$$;
alter table public.assignment_notes enable row level security;
create policy "the person and the leaders read" on public.assignment_notes
  for select to authenticated
  using (public.assignment_is_mine(assignment_id) or public.can_edit_assignment(assignment_id));
create policy "the person writes" on public.assignment_notes
  for all to authenticated
  using (public.assignment_is_mine(assignment_id)) with check (public.assignment_is_mine(assignment_id));
grant select, insert, update, delete on public.assignment_notes to authenticated;

create table public.answer_links (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  ministry_id uuid not null references public.ministries (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  created_by uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  -- When the leader last opened WhatsApp with it.
  sent_at timestamptz,
  constraint answer_links_once unique (person_id, event_id, ministry_id)
);
alter table public.answer_links enable row level security;
-- Who has the token answers for the person: nobody reads it from the table,
-- only through answer_link() below. Everything else, the leaders.
create policy "ministry editors read" on public.answer_links
  for select to authenticated using (public.can_edit_ministry(ministry_id));
revoke all on public.answer_links from anon, authenticated;
grant select (id, person_id, event_id, ministry_id, sent_at) on public.answer_links to authenticated;

-- The person's link for this event and ministry (made once, then the same),
-- and the mark that it was sent.
create function public.answer_link(person uuid, event uuid, ministry uuid, sent boolean default false)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  t text;
begin
  if not public.can_edit_ministry(ministry) then
    raise exception 'Only this ministry''s leaders ask for confirmation' using errcode = '42501';
  end if;
  if not exists (select 1 from public.assignments a join public.positions p on p.id = a.position_id
                 where a.person_id = person and a.event_id = event and p.ministry_id = ministry) then
    raise exception 'This person isn''t in this escala' using errcode = 'P0002';
  end if;
  insert into public.answer_links as l (person_id, event_id, ministry_id, created_by, sent_at)
  values (person, event, ministry, public.current_person_id(), case when sent then now() end)
  on conflict on constraint answer_links_once do update
  set sent_at = coalesce(excluded.sent_at, l.sent_at),
      created_by = coalesce(excluded.created_by, l.created_by)
  returning token into t;
  return t;
end
$$;

-- What the link shows: first name, this escala, nothing else. Expires at the
-- end of the event's day.
create function public.answer_link_open(t text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'first_name', split_part(btrim(p.name), ' ', 1),
    'leader', (select split_part(btrim(x.name), ' ', 1) from public.people x where x.id = l.created_by),
    'ministry', m.name,
    'event_id', e.id,
    'title', e.title,
    'starts_at', e.starts_at,
    'ends_at', e.ends_at,
    'location', loc.name,
    'cancelled', e.status = 'cancelled',
    'public', e.visibility = 'public' and e.program_published_at is not null,
    'expired', now() >= (((e.ends_at at time zone 'America/Sao_Paulo')::date + 1)::timestamp
                          at time zone 'America/Sao_Paulo'),
    'note', (select n.body from public.assignment_notes n
             join public.assignments a on a.id = n.assignment_id
             join public.positions pos on pos.id = a.position_id
             where a.person_id = l.person_id and a.event_id = l.event_id
               and pos.ministry_id = l.ministry_id limit 1),
    'jobs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'position', pos.name, 'item', i.title,
               'starts_at', coalesce(i.starts_at, e.starts_at), 'status', a.status)
             order by coalesce(i.starts_at, e.starts_at), pos.sort_order)
      from public.assignments a
      join public.positions pos on pos.id = a.position_id and pos.ministry_id = l.ministry_id
      left join public.program_items i on i.id = a.program_item_id
      where a.person_id = l.person_id and a.event_id = l.event_id), '[]'))
  from public.answer_links l
  join public.people p on p.id = l.person_id and p.active
  join public.ministries m on m.id = l.ministry_id
  join public.events e on e.id = l.event_id and e.proposed_at is null
  left join public.locations loc on loc.id = e.location_id
  where l.token = t
$$;

create function public.answer_link_reply(t text, answer public.assignment_status, reason text default null)
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  l public.answer_links;
  changed int;
begin
  if answer = 'pending' then
    return false;
  end if;
  select x.* into l from public.answer_links x
  join public.events e on e.id = x.event_id and e.status = 'scheduled'
  join public.people p on p.id = x.person_id and p.active
  where x.token = t
    and now() < (((e.ends_at at time zone 'America/Sao_Paulo')::date + 1)::timestamp
                 at time zone 'America/Sao_Paulo');
  if not found then
    return false;
  end if;
  update public.assignments a
  set status = answer, responded_at = now()
  from public.positions p
  where p.id = a.position_id and p.ministry_id = l.ministry_id
    and a.person_id = l.person_id and a.event_id = l.event_id;
  get diagnostics changed = row_count;

  if answer = 'confirmed' or nullif(btrim(reason), '') is not null then
    delete from public.assignment_notes n
    using public.assignments a, public.positions p
    where n.assignment_id = a.id and p.id = a.position_id and p.ministry_id = l.ministry_id
      and a.person_id = l.person_id and a.event_id = l.event_id;
  end if;
  if answer = 'declined' and nullif(btrim(reason), '') is not null then
    insert into public.assignment_notes (assignment_id, body)
    select a.id, left(btrim(reason), 280)
    from public.assignments a join public.positions p on p.id = a.position_id
    where p.ministry_id = l.ministry_id and a.person_id = l.person_id and a.event_id = l.event_id;
  end if;
  return changed > 0;
end
$$;

revoke execute on function public.answer_link(uuid, uuid, uuid, boolean) from public, anon;
grant execute on function public.answer_link(uuid, uuid, uuid, boolean) to authenticated;
grant execute on function public.answer_link_open(text) to anon, authenticated;
grant execute on function public.answer_link_reply(text, public.assignment_status, text) to anon, authenticated;
