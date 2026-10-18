-- Slice 2 schema: program templates, event organizer, draft / published
-- programs, what each item needs, unavailability, song search.
-- Every new table has RLS enabled, with its policies in this same file.

-- Accent-insensitive search ("aguas" finds "Águas").
create extension if not exists unaccent with schema extensions;

-- ============================================================================
-- Program templates (configurable; the template editor comes in Slice 6)
-- ============================================================================

create table public.program_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

-- Items store minutes from the event start, so one template fits any date.
create table public.program_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.program_templates (id) on delete cascade,
  position int not null, -- order inside the program
  offset_minutes int not null check (offset_minutes >= 0),
  duration_minutes int check (duration_minutes > 0), -- null = until the next item starts
  title text not null,
  type_id uuid references public.program_item_types (id) on delete set null,
  visibility public.visibility_level not null default 'public',
  description text,
  -- What the item needs, for "Falta para sábado" (copied into program_items).
  needed_position_id uuid references public.positions (id) on delete set null,
  needs_song boolean not null default false,
  created_at timestamptz not null default now()
);
create index program_template_items_template_idx on public.program_template_items (template_id, position);

-- The category points to its template (never both ways).
alter table public.event_categories
  add column default_template_id uuid references public.program_templates (id) on delete set null;

-- ============================================================================
-- Events: organizer, creator, draft / published program
-- ============================================================================

-- The creator becomes the organizer (both default to the logged-in person).
-- program_published_at: null = rascunho. Added with default now() so every
-- event that already exists (dev and prod) stays published; the default is
-- then dropped, so new events start as rascunho.
alter table public.events
  add column organizer_id uuid default public.current_person_id()
    references public.people (id) on delete set null,
  add column created_by uuid default public.current_person_id()
    references public.people (id) on delete set null,
  add column program_published_at timestamptz default now();
alter table public.events alter column program_published_at drop default;

-- ============================================================================
-- Program items: what each item needs
-- ============================================================================

-- A needed position is filled by someone not declined in it, on the item or
-- event-wide (the rule lives in src/lib/domain).
alter table public.program_items
  add column needed_position_id uuid references public.positions (id) on delete set null,
  add column needs_song boolean not null default false;

-- ============================================================================
-- Unavailability ("Marcar indisponibilidade")
-- ============================================================================

create table public.unavailability (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  note text, -- private: only the person and admin read it
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index unavailability_person_id_idx on public.unavailability (person_id);

-- ============================================================================
-- Helper functions for policies
-- ============================================================================

-- A draft program is seen only by the team, leaders and admin.
create function public.can_view_program(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from public.events ev
      where ev.id = e and ev.program_published_at is not null)
    or public.is_admin() or public.is_leader() or public.is_assigned_to(e)
$$;

-- Same rule as before, plus the draft rule. The program_items read policy
-- below repeats this check on the row's own columns: a function that looks
-- the item up again can't see a row inside its own INSERT … RETURNING.
create or replace function public.can_view_item(i uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.program_items pi
    where pi.id = i
      and public.can_view_event(pi.event_id)
      and public.visibility_allows(pi.visibility, pi.event_id)
      and public.can_view_program(pi.event_id))
$$;

-- Edit an event and its program structure: its organizer or admin.
create function public.can_edit_event(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.events ev
    where ev.id = e and ev.organizer_id = public.current_person_id())
$$;

-- Edit songs (repertoire and songs in programs): Louvor leaders or admin.
create function public.can_edit_worship()
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_edit_ministry((select m.id from public.ministries m where m.area = 'worship'))
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.program_templates enable row level security;
alter table public.program_template_items enable row level security;
alter table public.unavailability enable row level security;

-- Templates: members read, admin writes.
create policy "read as member" on public.program_templates
  for select to authenticated using (public.is_member());
create policy "admin writes" on public.program_templates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read as member" on public.program_template_items
  for select to authenticated using (public.is_member());
create policy "admin writes" on public.program_template_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- events: any leader creates, as its organizer; the organizer edits and
-- cancels. "admin writes" stays, so only admin deletes.
create policy "leaders create" on public.events
  for insert to authenticated
  with check (
    public.is_leader()
    and organizer_id = public.current_person_id()
    and created_by = public.current_person_id());
create policy "organizer edits" on public.events
  for update to authenticated
  using (organizer_id = public.current_person_id())
  with check (organizer_id = public.current_person_id());

-- program_items: read also needs a published program (or team, leader,
-- admin); the event's organizer edits the structure.
drop policy "read by visibility" on public.program_items;
create policy "read by visibility" on public.program_items
  for select to anon, authenticated
  using (
    public.can_view_event(event_id)
    and public.visibility_allows(visibility, event_id)
    and public.can_view_program(event_id));
create policy "organizer inserts" on public.program_items
  for insert to authenticated with check (public.can_edit_event(event_id));
create policy "organizer updates" on public.program_items
  for update to authenticated
  using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));
create policy "organizer deletes" on public.program_items
  for delete to authenticated using (public.can_edit_event(event_id));

-- songs: Louvor leaders create and edit the repertoire (delete stays admin).
create policy "louvor inserts" on public.songs
  for insert to authenticated with check (public.can_edit_worship());
create policy "louvor updates" on public.songs
  for update to authenticated
  using (public.can_edit_worship()) with check (public.can_edit_worship());

-- program_item_songs: Louvor leaders pick the songs of any program.
create policy "louvor inserts" on public.program_item_songs
  for insert to authenticated with check (public.can_edit_worship());
create policy "louvor updates" on public.program_item_songs
  for update to authenticated
  using (public.can_edit_worship()) with check (public.can_edit_worship());
create policy "louvor deletes" on public.program_item_songs
  for delete to authenticated using (public.can_edit_worship());

-- unavailability: a person manages their own rows; admin manages all.
create policy "manage own rows" on public.unavailability
  for all to authenticated
  using (person_id = public.current_person_id())
  with check (person_id = public.current_person_id());
create policy "admin writes" on public.unavailability
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Dates only (no note) for leaders and admin, for the warning when assigning.
-- Like people_public, the view runs with its owner's rights, so it shows
-- these columns while the table stays protected.
create view public.unavailability_dates as
  select id, person_id, starts_on, ends_on from public.unavailability
  where public.is_leader() or public.is_admin();
revoke all on public.unavailability_dates from anon, authenticated;
grant select on public.unavailability_dates to authenticated;

-- ============================================================================
-- Song search (song picker and Repertório)
-- ============================================================================

-- Accent- and case-insensitive match on title or artist, or the exact hymnal
-- number; an empty search lists every song. "Last sung" and "times sung"
-- count scheduled events that already started. Runs with the caller's
-- rights, so RLS still applies (members read songs; uses follow the program's
-- visibility).
create function public.search_songs(q text default null)
returns table (
  id uuid,
  title text,
  artist text,
  hymnal_number int,
  default_key text,
  last_sung_at timestamptz,
  times_sung bigint
)
language sql stable security invoker set search_path = public, extensions as $$
  with term as (
    select nullif(btrim(coalesce(q, '')), '') as t
  ),
  pattern as (
    -- % and _ typed by the user are plain characters, not wildcards.
    select t,
           '%' || unaccent(lower(replace(replace(replace(t, '\', '\\'), '%', '\%'), '_', '\_'))) || '%' as p
    from term
  )
  select s.id, s.title, s.artist, s.hymnal_number, s.default_key,
         max(e.starts_at) as last_sung_at,
         count(distinct e.id) as times_sung
  from public.songs s
  cross join pattern
  left join public.program_item_songs ps on ps.song_id = s.id
  left join public.program_items pi on pi.id = ps.program_item_id
  left join public.events e
    on e.id = pi.event_id and e.status = 'scheduled' and e.starts_at < now()
  where pattern.t is null
     or unaccent(lower(s.title)) like pattern.p
     or unaccent(lower(coalesce(s.artist, ''))) like pattern.p
     or s.hymnal_number::text = pattern.t
  group by s.id
  order by unaccent(lower(s.title))
$$;
revoke execute on function public.search_songs(text) from public, anon;
grant execute on function public.search_songs(text) to authenticated;

-- ============================================================================
-- Reference data: the Saturday template (found by name, like reference_data)
-- ============================================================================

insert into public.program_templates (name)
select 'Sábado — Celebração'
where not exists (select 1 from public.program_templates t where t.name = 'Sábado — Celebração');

-- From docs/SEED.md, as minutes from 09:30. Needed positions follow the
-- seed's item-linked assignments; Louvor items are covered by the event-wide
-- team, so they need a song but no position. Confirm with the community.
insert into public.program_template_items
  (template_id, position, offset_minutes, duration_minutes, title, type_id, visibility,
   needed_position_id, needs_song)
select pt.id, v.position, v.offset_minutes, v.duration_minutes, v.title, ty.id,
       v.visibility::public.visibility_level, pos.id, v.needs_song
from (values
  (1, 0, null, 'Abertura dos portões e passagem de som', 'Preparação', 'team', 'Áudio', 'Operação de som', false),
  (2, 10, null, 'Preparação da celebração (revisão e oração da equipe às 09:45)', 'Preparação', 'team', null, null, false),
  (3, 20, null, 'Ambientação instrumental', 'Ambientação', 'public', null, null, false),
  (4, 30, null, 'Abertura com oração', 'Abertura', 'public', 'Mensagem', 'Oração', false),
  (5, 33, null, 'Louvor 1', 'Louvor', 'public', null, null, true),
  (6, 39, null, 'Louvor 2', 'Louvor', 'public', null, null, true),
  (7, 45, null, 'Louvor 3', 'Louvor', 'public', null, null, true),
  (8, 46, null, 'Ofertório', 'Ofertório', 'public', 'Dízimos e Ofertas', 'Responsável', false),
  (9, 50, null, 'Música do ofertório', 'Ofertório', 'public', null, null, true),
  (10, 53, null, 'Oração da oferta', 'Oração', 'public', 'Dízimos e Ofertas', 'Oração da oferta', false),
  (11, 55, null, 'Mensagem', 'Mensagem', 'public', 'Mensagem', 'Mensagem', false),
  (12, 100, null, 'Louvor de apelo', 'Louvor', 'public', null, null, true),
  (13, 105, null, 'Oração final', 'Oração', 'public', 'Mensagem', 'Oração', false),
  (14, 107, 18, 'Momento CASA', 'Momento CASA', 'public', null, null, false),
  (15, 126, 44, 'Vem pra Poltrona', 'Vem pra Poltrona', 'public', 'Vem pra Poltrona', 'Condução', false),
  (16, 175, null, 'Fim da celebração', 'Encerramento', 'public', null, null, false)
) as v (position, offset_minutes, duration_minutes, title, type_name, visibility,
        ministry, position_name, needs_song)
join public.program_templates pt on pt.name = 'Sábado — Celebração'
left join public.program_item_types ty on ty.name = v.type_name
left join public.ministries m on m.name = v.ministry
left join public.positions pos on pos.ministry_id = m.id and pos.name = v.position_name
where not exists (
  select 1 from public.program_template_items ti
  where ti.template_id = pt.id and ti.position = v.position);

update public.event_categories c
set default_template_id = pt.id
from public.program_templates pt
where c.name = 'Celebração'
  and pt.name = 'Sábado — Celebração'
  and c.default_template_id is null;
