-- Slice 5, Step 5.0: Avisos and the public agenda.
-- - announcements + announcement_targets: avisos for everyone (Público),
--   for members (Membros) or for some people (Direcionado: a ministry or
--   group, an event's team, a person). Only Mídia e Comunicação leaders and
--   the admin post (can_post_announcement).
-- - Automatic avisos (source = 'system'): triggers on events write one per
--   event and kind when someone could go to the wrong place or time
--   (cancelled, reactivated, rescheduled, moved, deleted with escalas).
--   Nobody inserts them through the API.
-- - people.announcements_seen_at: the unread dot ("N novos").
-- - The public agenda's functions (anon may call them): public events with
--   safe columns, "Reservado" slots, a public event's public program.
-- - apply_template_to_untouched moves the events before it replaces their
--   items, so the automatic avisos see a draft as a draft.
-- Every new table has RLS enabled, with its policies in this same file.

-- ============================================================================
-- Fixed sets
-- ============================================================================

create type public.audience as enum ('public', 'members', 'targeted');
create type public.announcement_source as enum ('manual', 'system');
create type public.system_kind as enum ('cancelled', 'reactivated', 'rescheduled', 'moved', 'deleted');

-- ============================================================================
-- Tables
-- ============================================================================

-- An aviso. Body: short markdown (bold, italic, links, lists; rendered by
-- the app, never as raw HTML). A system aviso keeps the event's old and new
-- values in `change`, so the app writes its text ("de 10:00 para 10:30");
-- `event_title_snapshot` names the event after it was deleted.
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null default '' check (char_length(body) <= 2000),
  audience public.audience not null default 'members',
  source public.announcement_source not null default 'manual',
  system_kind public.system_kind,
  change jsonb,
  event_id uuid references public.events (id) on delete set null,
  event_title_snapshot text,
  publish_at timestamptz not null default now(),
  expires_at timestamptz, -- null = until someone hides or deletes it
  pinned boolean not null default false,
  hidden_at timestamptz, -- "Ocultar" (also a system aviso)
  created_by uuid references public.people (id) on delete set null, -- null = automatic
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint announcements_system_kind_check check ((source = 'system') = (system_kind is not null))
);
-- One automatic aviso per event and kind, updated in place.
create unique index announcements_system_key
  on public.announcements (event_id, system_kind) where source = 'system';
create index announcements_publish_at_idx on public.announcements (publish_at desc);
create index announcements_event_id_idx on public.announcements (event_id);

-- Who a Direcionado aviso is for: exactly one of a ministry or group (its
-- members and positions), an event (its team: escalas and guests, resolved
-- when read, so later escalas see it too) or a person.
create table public.announcement_targets (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  ministry_id uuid references public.ministries (id) on delete cascade,
  event_id uuid references public.events (id) on delete cascade,
  person_id uuid references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint announcement_targets_one_check check (num_nonnulls(ministry_id, event_id, person_id) = 1),
  constraint announcement_targets_key unique nulls not distinct
    (announcement_id, ministry_id, event_id, person_id)
);
create index announcement_targets_ministry_id_idx on public.announcement_targets (ministry_id);
create index announcement_targets_event_id_idx on public.announcement_targets (event_id);
create index announcement_targets_person_id_idx on public.announcement_targets (person_id);

-- When I last opened Avisos: the dot counts what was published after it.
alter table public.people add column announcements_seen_at timestamptz;

-- ============================================================================
-- Helper functions for policies
-- ============================================================================

-- Posts avisos: the admin, or a leader of a ministry with the media area.
create function public.can_post_announcement()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.ministry_members mm
    join public.ministries m on m.id = mm.ministry_id
    where m.area = 'media' and mm.is_leader and mm.person_id = public.current_person_id())
$$;

-- A Direcionado aviso reaches me: it names me, a ministry or group I belong
-- to (a membership or a position, like belongs_to_ministry), or an event
-- where I have an escala or am a guest.
create function public.announcement_targets_me(a uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.announcement_targets t
    where t.announcement_id = a
      and (t.person_id = public.current_person_id()
           or (t.ministry_id is not null and public.belongs_to_ministry(t.ministry_id))
           or (t.event_id is not null
               and (public.is_assigned_to(t.event_id) or public.is_guest_of(t.event_id)))))
$$;

-- The whole rule, from the row's own columns (so the policy can check a row
-- inside its own INSERT … RETURNING). Posters see everything (the editor
-- lists scheduled, expired and hidden ones); everyone else only what is
-- published, not hidden and not expired: Público to anyone (also without
-- login), Membros to members, Direcionado to the members it reaches.
create function public.announcement_visible(
  a uuid, aud public.audience, published timestamptz, expires timestamptz, hidden timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_post_announcement()
    or (hidden is null
        and published <= now()
        and (expires is null or expires > now())
        and case aud
          when 'public' then true
          when 'members' then public.is_member()
          else public.is_member() and public.announcement_targets_me(a)
        end)
$$;

create function public.can_view_announcement(a uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.announcements x
    where x.id = a
      and public.announcement_visible(x.id, x.audience, x.publish_at, x.expires_at, x.hidden_at))
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.announcements enable row level security;
alter table public.announcement_targets enable row level security;

-- Read by the rule above (anon too, for Público).
create policy "read by audience" on public.announcements
  for select to anon, authenticated
  using (public.announcement_visible(id, audience, publish_at, expires_at, hidden_at));
-- Posters write their own avisos; automatic ones come only from the
-- triggers below (security definer). The guard keeps the columns honest:
-- on a system aviso a poster changes only hidden_at and pinned.
create policy "posters insert" on public.announcements
  for insert to authenticated
  with check (public.can_post_announcement() and source = 'manual');
create policy "posters update" on public.announcements
  for update to authenticated
  using (public.can_post_announcement()) with check (public.can_post_announcement());
-- "Excluir" is for manual avisos; the admin may also delete a system one.
create policy "posters delete" on public.announcements
  for delete to authenticated
  using (public.can_post_announcement() and (source = 'manual' or public.is_admin()));

-- Targets are read with their aviso and written by posters, on manual
-- avisos only (the triggers set a system aviso's targets).
create policy "read with the aviso" on public.announcement_targets
  for select to anon, authenticated using (public.can_view_announcement(announcement_id));
create policy "posters insert" on public.announcement_targets
  for insert to authenticated
  with check (
    public.can_post_announcement()
    and exists (
      select 1 from public.announcements a
      where a.id = announcement_id and a.source = 'manual'));
create policy "posters delete" on public.announcement_targets
  for delete to authenticated
  using (
    public.can_post_announcement()
    and exists (
      select 1 from public.announcements a
      where a.id = announcement_id and a.source = 'manual'));

-- Through the API (roles anon and authenticated): a new aviso is manual and
-- its author is the poster; a manual aviso stays manual and keeps its
-- author; on a system aviso only "Ocultar" (hidden_at) and "Fixar" (pinned)
-- change. The triggers below run as the function owner and pass.
create function public.announcements_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  rest public.announcements := new;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.source <> 'manual' or new.system_kind is not null or new.change is not null then
      raise exception 'Automatic avisos are written only by the app''s triggers'
        using errcode = '42501'; -- insufficient_privilege
    end if;
    new.created_by := public.current_person_id();
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if old.source = 'system' then
    rest.hidden_at := old.hidden_at;
    rest.pinned := old.pinned;
    rest.updated_at := old.updated_at;
    if to_jsonb(rest) is distinct from to_jsonb(old) then
      raise exception 'An automatic aviso can only be hidden or pinned'
        using errcode = '42501';
    end if;
  elsif (new.id, new.source, new.system_kind, new.change, new.created_by, new.created_at)
        is distinct from (old.id, old.source, old.system_kind, old.change, old.created_by, old.created_at) then
    raise exception 'An aviso keeps its kind and author'
      using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end
$$;

create trigger announcements_guard
  before insert or update on public.announcements
  for each row execute function public.announcements_guard();

-- ============================================================================
-- Automatic avisos
-- ============================================================================

-- The old and new values the app needs to write the aviso's text.
create function public.event_change_info(ev public.events, old_ev public.events)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'title', ev.title,
    'is_worship', coalesce((select c.is_worship from public.event_categories c where c.id = ev.category_id), false),
    'fixed', ev.fixed_schedule_id is not null,
    'starts_at', ev.starts_at,
    'ends_at', ev.ends_at,
    'location', (select l.name from public.locations l where l.id = ev.location_id),
    'old_starts_at', old_ev.starts_at,
    'old_ends_at', old_ev.ends_at,
    'old_location', (select l.name from public.locations l where l.id = old_ev.location_id),
    'reason', ev.cancel_reason)
$$;
revoke execute on function public.event_change_info(public.events, public.events) from public, anon, authenticated;

-- One change of an event that someone could go to at the wrong place or
-- time (src/lib/domain/announcements.ts, systemAudience, is the same rule):
-- - nothing for an event that already ended;
-- - its team (escalas, any answer, and guests) always hears of it;
-- - everyone who sees the event hears of it too when it starts within 7
--   days and its program is published or it has no program;
-- - nobody to tell (no team, a draft, or far ahead) → no aviso, so
--   untouched celebrations stay silent.
-- Written once per event and kind, then updated in place (newest text and
-- time, shown again if it was hidden).
create function public.write_event_announcement(
  ev public.events, old_ev public.events, kind public.system_kind)
returns void
language plpgsql security definer set search_path = public as $$
declare
  has_team boolean;
  has_program boolean;
  broad boolean;
  aud public.audience;
  ann uuid;
begin
  if greatest(ev.ends_at, old_ev.ends_at) <= now() then
    return;
  end if;
  has_team := exists (select 1 from public.assignments a where a.event_id = ev.id)
    or exists (select 1 from public.event_guests g where g.event_id = ev.id);
  has_program := ev.program_published_at is not null
    or not exists (select 1 from public.program_items pi where pi.event_id = ev.id);
  broad := has_program and least(ev.starts_at, old_ev.starts_at) < now() + interval '7 days';
  if not has_team and not broad then
    return;
  end if;

  aud := case
    when broad and ev.visibility = 'public' then 'public'
    when broad and ev.visibility = 'members' then 'members'
    else 'targeted'
  end;

  insert into public.announcements as a
    (title, body, audience, source, system_kind, change, event_id, event_title_snapshot,
     publish_at, expires_at, created_by)
  values (
    case kind
      when 'cancelled' then 'Cancelado: '
      when 'reactivated' then 'Reativado: '
      when 'rescheduled' then 'Horário alterado: '
      else 'Local alterado: '
    end || ev.title,
    coalesce(ev.cancel_reason, ''),
    aud, 'system', kind, public.event_change_info(ev, old_ev), ev.id, ev.title,
    now(), ev.ends_at, null)
  on conflict (event_id, system_kind) where source = 'system' do update
  set title = excluded.title,
      body = excluded.body,
      audience = excluded.audience,
      change = excluded.change,
      event_title_snapshot = excluded.event_title_snapshot,
      publish_at = excluded.publish_at,
      expires_at = excluded.expires_at,
      hidden_at = null
  returning a.id into ann;

  delete from public.announcement_targets where announcement_id = ann;
  if aud = 'targeted' then
    insert into public.announcement_targets (announcement_id, event_id) values (ann, ev.id);
    if broad and ev.visibility = 'ministry' then
      insert into public.announcement_targets (announcement_id, ministry_id)
      values (ann, ev.visibility_ministry_id);
    end if;
  end if;
end
$$;
revoke execute on function public.write_event_announcement(public.events, public.events, public.system_kind)
  from public, anon, authenticated;

-- An event with escalas is deleted (Excluir): its people are told by
-- person, because the event and its team are about to go. Its other
-- automatic avisos go (they would point to nothing). Nothing for an event
-- that already ended.
create function public.write_deleted_announcement(ev public.events)
returns void
language plpgsql security definer set search_path = public as $$
declare
  ann uuid;
begin
  if ev.ends_at <= now()
     or not exists (select 1 from public.assignments a where a.event_id = ev.id) then
    return;
  end if;
  delete from public.announcements where source = 'system' and event_id = ev.id;

  insert into public.announcements
    (title, body, audience, source, system_kind, change, event_id, event_title_snapshot,
     publish_at, expires_at, created_by)
  values ('Desmarcado: ' || ev.title, '', 'targeted', 'system', 'deleted',
          public.event_change_info(ev, ev), null, ev.title, now(), ev.ends_at, null)
  returning id into ann;

  insert into public.announcement_targets (announcement_id, person_id)
  select ann, a.person_id from public.assignments a where a.event_id = ev.id
  union
  select ann, g.person_id from public.event_guests g where g.event_id = ev.id;
end
$$;
revoke execute on function public.write_deleted_announcement(public.events) from public, anon, authenticated;

-- Which kind of change, if any. A new status wins (cancelling or
-- reactivating also hides the avisos it makes out of date); then times;
-- then the place. A change of times and place in one edit is one
-- "Horário alterado" that mentions the new place too. Program edits,
-- songs and escalas never get here: they don't touch these columns.
create function public.events_system_announcements()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  kind public.system_kind;
begin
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

create trigger events_system_announcements
  after update of status, starts_at, ends_at, location_id on public.events
  for each row execute function public.events_system_announcements();
create trigger events_deleted_announcement
  before delete on public.events
  for each row execute function public.events_system_announcements();

-- ============================================================================
-- "Aplicar às próximas celebrações": move the events, then replace items
-- ============================================================================

-- As in fixed_celebrations.sql, with one change: the events get the
-- schedule's times and place *before* their items are replaced. The
-- automatic avisos look at the program when an event moves, and halfway
-- through (items deleted, the template not copied yet) a draft would look
-- like an event with no program, which tells everyone.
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
      location_id = sched.location_id
  where e.id = any (targets);
  -- Untouched means no songs and no escalas, so only items go.
  delete from public.program_items where event_id = any (targets);
  perform public.copy_schedule_template(targets);

  updated := cardinality(targets);
  return next;
end
$$;

-- ============================================================================
-- People: only the person changes their own settings
-- ============================================================================

-- As in people_and_teams.sql, plus: announcements_seen_at (the unread dot)
-- is changed only by the person themself (Secretaria edits contacts, never
-- someone's settings).
create or replace function public.people_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.user_id is not null and new.email is distinct from old.email then
    raise exception 'The email is this person''s login and can''t change'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  if tg_op = 'UPDATE' and old.id is distinct from public.current_person_id()
     and new.announcements_seen_at is distinct from old.announcements_seen_at then
    raise exception 'Only the person changes their own settings'
      using errcode = '42501';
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

-- ============================================================================
-- The public agenda (no login)
-- ============================================================================

-- Public events between two instants (at most 400 days apart), with only
-- what a visitor may see: title, times, place, status and reason, and the
-- Mensagem / Louvor lines (the developer's one exception to "no names in
-- public", 2026-10-18), shown once the program is published or when the
-- event has none. Security definer: the events table also holds notes,
-- organizers and the people around them.
create function public.public_events(from_at timestamptz, to_at timestamptz)
returns table (
  id uuid,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  location_id uuid,
  location_name text,
  status public.event_status,
  cancel_reason text,
  is_worship boolean,
  published boolean,
  preachers text[],
  message_theme text,
  worship_group text,
  worship_format text
)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.starts_at, e.ends_at, e.location_id, l.name, e.status, e.cancel_reason,
         c.is_worship, p.published,
         case when p.published then coalesce(s.preachers, '{}') else '{}' end,
         case when p.published then nullif(btrim(e.message_theme), '') end,
         case when p.published then g.name end,
         case when p.published then f.name end
  from public.events e
  join public.event_categories c on c.id = e.category_id
  left join public.locations l on l.id = e.location_id
  left join public.worship_groups g on g.id = e.worship_group_id
  left join public.worship_formats f on f.id = e.worship_format_id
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
  where e.visibility = 'public'
    and e.starts_at >= from_at and e.starts_at < to_at
    and to_at - from_at <= interval '400 days'
  order by e.starts_at
$$;
revoke execute on function public.public_events(timestamptz, timestamptz) from public;
grant execute on function public.public_events(timestamptz, timestamptz) to anon, authenticated;

-- One public event (its page, /agenda/[id]), with the same columns; no row
-- for anything else.
create function public.public_event(e uuid)
returns table (
  id uuid,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  location_id uuid,
  location_name text,
  status public.event_status,
  cancel_reason text,
  is_worship boolean,
  published boolean,
  preachers text[],
  message_theme text,
  worship_group text,
  worship_format text
)
language sql stable security definer set search_path = public as $$
  select pe.*
  from public.events x
  cross join lateral public.public_events(x.starts_at, x.starts_at + interval '1 minute') pe
  where x.id = e and pe.id = e
$$;
revoke execute on function public.public_event(uuid) from public;
grant execute on function public.public_event(uuid) to anon, authenticated;

-- "Reservado" for visitors: when and where every scheduled event that isn't
-- public happens. Time and place only: no id, title, category or people.
create function public.public_slots(from_at timestamptz, to_at timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz, location_id uuid, location_name text)
language sql stable security definer set search_path = public as $$
  select e.starts_at, e.ends_at, e.location_id, l.name
  from public.events e
  join public.locations l on l.id = e.location_id
  where e.status = 'scheduled'
    and e.visibility <> 'public'
    and e.starts_at >= from_at and e.starts_at < to_at
    and to_at - from_at <= interval '400 days'
  order by e.starts_at
$$;
revoke execute on function public.public_slots(timestamptz, timestamptz) from public;
grant execute on function public.public_slots(timestamptz, timestamptz) to anon, authenticated;

-- The public program of a public event, once published: its Público items
-- in order, each with when it really ends (its own end, else the next
-- item's start, else the event's end; counted over every item, like
-- itemEndTimes) and its songs with the day's key (else the song's own),
-- like songOfTheDay. Never people.
create function public.public_program(e uuid)
returns table (
  id uuid,
  "position" int,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  songs jsonb
)
language sql stable security definer set search_path = public as $$
  select i.id, i.position, i.title, i.starts_at, greatest(i.ends_at, i.starts_at),
         coalesce((
           select jsonb_agg(
                    jsonb_build_object(
                      'title', coalesce(s.title, ps.free_title),
                      'key', coalesce(ps.key, s.default_key))
                    order by ps.position, ps.created_at)
           from public.program_item_songs ps
           left join public.songs s on s.id = ps.song_id
           where ps.program_item_id = i.id), '[]'::jsonb)
  from (
    select pi.id, pi.position, pi.title, pi.starts_at, pi.visibility,
           coalesce(pi.ends_at,
                    lead(pi.starts_at) over (order by pi.position),
                    ev.ends_at) as ends_at
    from public.program_items pi
    join public.events ev on ev.id = pi.event_id
    where ev.id = e and ev.visibility = 'public' and ev.program_published_at is not null
  ) i
  where i.visibility = 'public'
  order by i.position
$$;
revoke execute on function public.public_program(uuid) from public;
grant execute on function public.public_program(uuid) to anon, authenticated;
