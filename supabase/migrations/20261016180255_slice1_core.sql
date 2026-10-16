-- Slice 1 core schema: people, ministries, events, program, songs, assignments.
-- Every table has RLS enabled, with its policies in this same file.

-- ============================================================================
-- Fixed sets (enums): they change behavior, so they live in code
-- ============================================================================

create type public.app_role as enum ('admin', 'member');
create type public.ministry_area as enum ('worship', 'media');
create type public.visibility_level as enum ('public', 'members', 'team');
create type public.event_status as enum ('scheduled', 'cancelled');
create type public.assignment_status as enum ('pending', 'confirmed', 'declined');

-- ============================================================================
-- Tables
-- ============================================================================

-- Everyone the community works with, with or without a login.
create table public.people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  phone text,
  email text unique check (email = lower(email)),
  notes text,
  active boolean not null default true,
  user_id uuid unique references auth.users (id) on delete set null,
  role public.app_role not null default 'member',
  created_at timestamptz not null default now()
);

-- Ministries and groups (a group is a ministry with no positions).
create table public.ministries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  full_name text, -- null = "Ministério de " + name (done in the app)
  area public.ministry_area,
  guidelines text, -- markdown ("Orientações")
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
-- At most one ministry per dedicated area (one Louvor, one Mídia e Comunicação).
create unique index ministries_area_key on public.ministries (area) where area is not null;

create table public.positions (
  id uuid primary key default gen_random_uuid(),
  ministry_id uuid not null references public.ministries (id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index positions_ministry_id_idx on public.positions (ministry_id);

create table public.ministry_members (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  ministry_id uuid not null references public.ministries (id) on delete cascade,
  is_leader boolean not null default false,
  created_at timestamptz not null default now(),
  unique (person_id, ministry_id)
);
create index ministry_members_ministry_id_idx on public.ministry_members (ministry_id);

-- Positions a person can fill (Vocal, Teclado…).
create table public.person_positions (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  position_id uuid not null references public.positions (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (person_id, position_id)
);
create index person_positions_position_id_idx on public.person_positions (position_id);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.event_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_worship boolean not null default false,
  default_visibility public.visibility_level not null default 'members',
  created_at timestamptz not null default now()
);

create table public.program_item_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category_id uuid not null references public.event_categories (id) on delete restrict,
  location_id uuid references public.locations (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  notes text,
  visibility public.visibility_level not null default 'members',
  status public.event_status not null default 'scheduled',
  cancel_reason text,
  series_id uuid, -- shared by all dates of one recurrence
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index events_starts_at_idx on public.events (starts_at);
create index events_category_id_idx on public.events (category_id);
create index events_location_id_idx on public.events (location_id);
create index events_series_id_idx on public.events (series_id);

create table public.program_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  position int not null, -- order inside the program
  title text not null,
  type_id uuid references public.program_item_types (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz, -- null = until the next item starts
  description text,
  -- 'public' adds no restriction: the event's own visibility still applies.
  visibility public.visibility_level not null default 'public',
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index program_items_event_id_idx on public.program_items (event_id, position);

-- The repertoire (songs library).
create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text,
  hymnal_number int, -- Hinário Adventista
  default_key text,
  notes text,
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array'), -- [{label, url}]
  created_at timestamptz not null default now()
);

-- Songs used in a program item: a library song or an ad hoc free title.
create table public.program_item_songs (
  id uuid primary key default gen_random_uuid(),
  program_item_id uuid not null references public.program_items (id) on delete cascade,
  song_id uuid references public.songs (id) on delete restrict,
  free_title text,
  position int not null, -- order inside the item (medleys)
  key text, -- key for that day
  notes text, -- notes for that day
  created_at timestamptz not null default now(),
  check (num_nonnulls(song_id, free_title) = 1)
);
create index program_item_songs_item_idx on public.program_item_songs (program_item_id, position);
create index program_item_songs_song_id_idx on public.program_item_songs (song_id);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  program_item_id uuid references public.program_items (id) on delete cascade, -- null = event-wide
  position_id uuid not null references public.positions (id) on delete restrict,
  person_id uuid not null references public.people (id) on delete restrict,
  status public.assignment_status not null default 'pending',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique nulls not distinct (event_id, program_item_id, position_id, person_id)
);
create index assignments_person_id_idx on public.assignments (person_id);
create index assignments_program_item_id_idx on public.assignments (program_item_id);
create index assignments_position_id_idx on public.assignments (position_id);

-- ============================================================================
-- Helper functions for policies
-- security definer: they read tables without being blocked by RLS (and
-- without policy recursion). search_path is fixed for safety.
-- ============================================================================

-- The people.id of the logged-in user (null for anon or users without a person).
create function public.current_person_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.people where user_id = auth.uid()
$$;

create function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.people where user_id = auth.uid() and role = 'admin')
$$;

-- Leader of any ministry.
create function public.is_leader()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.ministry_members mm
    where mm.is_leader and mm.person_id = public.current_person_id())
$$;

create function public.is_leader_of(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.ministry_members mm
    where mm.ministry_id = m and mm.is_leader and mm.person_id = public.current_person_id())
$$;

-- Edit a ministry's part (assignments, songs…): its leaders + admin.
create function public.can_edit_ministry(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_leader_of(m)
$$;

-- Any assignment on the event counts (also declined: they can still open it).
create function public.is_assigned_to(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.assignments a
    where a.event_id = e and a.person_id = public.current_person_id())
$$;

-- The rule behind the three levels, for one event:
-- public → everyone; members → logged in; team → assigned + leaders + admin.
create function public.visibility_allows(v public.visibility_level, e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case v
    when 'public' then true
    when 'members' then auth.uid() is not null
    else public.is_admin() or public.is_leader() or public.is_assigned_to(e)
  end
$$;

-- Cancelled events stay readable (they show "Cancelado").
create function public.can_view_event(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events ev
    where ev.id = e and public.visibility_allows(ev.visibility, ev.id))
$$;

-- An item needs both: its event is visible, and its own level allows it.
create function public.can_view_item(i uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.program_items pi
    where pi.id = i
      and public.can_view_event(pi.event_id)
      and public.visibility_allows(pi.visibility, pi.event_id))
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.people enable row level security;
alter table public.ministries enable row level security;
alter table public.positions enable row level security;
alter table public.ministry_members enable row level security;
alter table public.person_positions enable row level security;
alter table public.locations enable row level security;
alter table public.event_categories enable row level security;
alter table public.program_item_types enable row level security;
alter table public.events enable row level security;
alter table public.program_items enable row level security;
alter table public.songs enable row level security;
alter table public.program_item_songs enable row level security;
alter table public.assignments enable row level security;

-- people: full row (phone, email) only for the person themself, leaders and admin.
create policy "read own row, or all as leader/admin" on public.people
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.is_leader());
create policy "admin writes" on public.people
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Names only, for every logged-in user (team lists, pickers). The view runs
-- with its owner's rights, so it shows names while the table stays protected.
create view public.people_public as
  select id, name from public.people;
revoke all on public.people_public from anon, authenticated;
grant select on public.people_public to authenticated;

-- Configurable lists and the repertoire: read when logged in, admin writes.
create policy "read when logged in" on public.ministries
  for select to authenticated using (true);
create policy "admin writes" on public.ministries
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read when logged in" on public.positions
  for select to authenticated using (true);
create policy "admin writes" on public.positions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read when logged in" on public.ministry_members
  for select to authenticated using (true);
create policy "admin writes" on public.ministry_members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read when logged in" on public.person_positions
  for select to authenticated using (true);
create policy "admin writes" on public.person_positions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read when logged in" on public.locations
  for select to authenticated using (true);
create policy "admin writes" on public.locations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read when logged in" on public.event_categories
  for select to authenticated using (true);
create policy "admin writes" on public.event_categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read when logged in" on public.program_item_types
  for select to authenticated using (true);
create policy "admin writes" on public.program_item_types
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read when logged in" on public.songs
  for select to authenticated using (true);
create policy "admin writes" on public.songs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- events / program: read by visibility (anon sees only public), admin writes.
create policy "read by visibility" on public.events
  for select to anon, authenticated
  using (public.visibility_allows(visibility, id));
create policy "admin writes" on public.events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read by visibility" on public.program_items
  for select to anon, authenticated
  using (public.can_view_event(event_id) and public.visibility_allows(visibility, event_id));
create policy "admin writes" on public.program_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read by visibility" on public.program_item_songs
  for select to anon, authenticated
  using (public.can_view_item(program_item_id));
create policy "admin writes" on public.program_item_songs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- assignments: every logged-in user reads them (team list, overload warnings).
create policy "read when logged in" on public.assignments
  for select to authenticated using (true);
create policy "ministry editors insert" on public.assignments
  for insert to authenticated
  with check (public.can_edit_ministry((select p.ministry_id from public.positions p where p.id = position_id)));
create policy "ministry editors delete" on public.assignments
  for delete to authenticated
  using (public.can_edit_ministry((select p.ministry_id from public.positions p where p.id = position_id)));
-- A person answers their own assignment; ministry editors may change any of theirs.
-- Which columns a person may change is enforced by the trigger below.
create policy "answer own, or edit as ministry editor" on public.assignments
  for update to authenticated
  using (
    person_id = public.current_person_id()
    or public.can_edit_ministry((select p.ministry_id from public.positions p where p.id = position_id)))
  with check (
    person_id = public.current_person_id()
    or public.can_edit_ministry((select p.ministry_id from public.positions p where p.id = position_id)));

-- Someone who is not an editor of the ministry may only change status and
-- responded_at. A trigger (not column grants) so admins and leaders keep full
-- update rights. Skipped when there is no logged-in user (SQL editor, seed).
create function public.assignments_guard_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null
     and not public.can_edit_ministry((select p.ministry_id from public.positions p where p.id = old.position_id))
     and (new.id, new.event_id, new.program_item_id, new.position_id, new.person_id, new.created_at)
         is distinct from
         (old.id, old.event_id, old.program_item_id, old.position_id, old.person_id, old.created_at)
  then
    raise exception 'You can only change the status of your own assignment'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  return new;
end
$$;

create trigger assignments_guard_update
  before update on public.assignments
  for each row execute function public.assignments_guard_update();

-- ============================================================================
-- Link a new login to the person with the same email
-- ============================================================================

create function public.link_person_to_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.people
  set user_id = new.id
  where email = lower(new.email) and user_id is null;
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.link_person_to_auth_user();
