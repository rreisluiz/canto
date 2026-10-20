-- Slice 7, Step 7.0: files, comments, the theme, and the settings lists.
-- - attachments: a file (private bucket "anexos", opened through the app
--   with a 60-second signed link) or a link, on exactly one of an event, a
--   program item, a library song or one day's use of a song. Visibility
--   Público · Membros · Equipe, never more open than its event and item.
-- - comments: a flat list per event for members who see it; the author
--   edits for 15 minutes (a guard, not only the UI) and removes any time;
--   the admin removes any.
-- - people.theme (Claro · Escuro · Sistema), the person's own.
-- - Settings: archived_at (and sort_order where missing) on locations,
--   event categories, program item types and templates (worship groups and
--   formats keep their `active`, the same idea since Slice 2);
--   locations.public (the public agenda leaves the others out);
--   general_reminders; each ministry's leaders edit its Orientações.
-- - storage_usage() and biggest_attachments() for the admin.
-- Every new table has RLS enabled, with its policies in this same file.

-- ============================================================================
-- Attachments
-- ============================================================================

create type public.attachment_kind as enum ('file', 'link');

-- A library song's files follow the song (members); the others pick
-- Público, Membros or Equipe. A file lives at `storage_path`
-- ("<attachment id>/<file name>") in the bucket "anexos".
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events (id) on delete cascade,
  program_item_id uuid references public.program_items (id) on delete cascade,
  song_id uuid references public.songs (id) on delete cascade,
  program_item_song_id uuid references public.program_item_songs (id) on delete cascade,
  kind public.attachment_kind not null,
  label text not null check (char_length(btrim(label)) between 1 and 120),
  url text check (url ~ '^https?://' and char_length(url) <= 2000),
  storage_path text unique,
  size_bytes bigint check (size_bytes between 1 and 10485760),
  mime_type text,
  visibility public.visibility_level not null default 'members',
  created_by uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint attachments_one_parent_check
    check (num_nonnulls(event_id, program_item_id, song_id, program_item_song_id) = 1),
  constraint attachments_kind_check
    check ((kind = 'link') = (url is not null) and (kind = 'file') = (storage_path is not null)),
  constraint attachments_visibility_check
    check (visibility <> 'ministry' and (song_id is null or visibility = 'members'))
);
create index attachments_event_id_idx on public.attachments (event_id);
create index attachments_program_item_id_idx on public.attachments (program_item_id);
create index attachments_song_id_idx on public.attachments (song_id);
create index attachments_program_item_song_id_idx on public.attachments (program_item_song_id);

-- The event of a parent (through its item or song use); null for a library song.
create function public.attachment_event(ev uuid, item uuid, use uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    ev,
    (select pi.event_id from public.program_items pi where pi.id = item),
    (select pi.event_id from public.program_item_songs ps
       join public.program_items pi on pi.id = ps.program_item_id
     where ps.id = use))
$$;

-- The program item of a parent (an item, or the item of a song use).
create function public.attachment_item(item uuid, use uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(item, (select ps.program_item_id from public.program_item_songs ps where ps.id = use))
$$;

-- Who sees an attachment, from its own columns: a library song's, the
-- members; the others, whoever sees its event at its level and, under an
-- item, sees that item (a draft's items only the team and leaders; a
-- file can't be more open than its item). Anon gets Público files of
-- public items of public, published events.
create function public.attachment_visible(
  vis public.visibility_level, ev uuid, item uuid, song uuid, use uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when song is not null then public.is_member()
    else coalesce((
      select public.can_view_event(x.e)
         and public.visibility_allows(vis, x.e)
         and (x.i is null or public.can_view_item(x.i))
      from (select public.attachment_event(ev, item, use) as e,
                   public.attachment_item(item, use) as i) x), false)
  end
$$;

create function public.can_view_attachment(a uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.attachments x
    where x.id = a
      and public.attachment_visible(
        x.visibility, x.event_id, x.program_item_id, x.song_id, x.program_item_song_id))
$$;

-- Who adds files to a parent: songs and one day's songs, the Louvor
-- leaders and admin (can_edit_worship); an event or program item, whoever
-- edits that event (can_edit_event).
create function public.can_attach_to(ev uuid, item uuid, song uuid, use uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when song is not null or use is not null then public.can_edit_worship()
    else coalesce(public.can_edit_event(public.attachment_event(ev, item, null)), false)
  end
$$;

alter table public.attachments enable row level security;

create policy "read by visibility" on public.attachments
  for select to anon, authenticated
  using (public.attachment_visible(visibility, event_id, program_item_id, song_id, program_item_song_id));
-- The uploader is the person adding it, and may attach to that parent.
create policy "editors insert" on public.attachments
  for insert to authenticated
  with check (
    created_by = public.current_person_id()
    and public.can_attach_to(event_id, program_item_id, song_id, program_item_song_id));
-- Label and visibility; "Salvar no repertório" moves a day's files to the
-- new song (allowed on both sides). The guard keeps the file's columns.
create policy "editors update" on public.attachments
  for update to authenticated
  using (public.can_attach_to(event_id, program_item_id, song_id, program_item_song_id))
  with check (public.can_attach_to(event_id, program_item_id, song_id, program_item_song_id));
create policy "uploader or editors delete" on public.attachments
  for delete to authenticated
  using (
    created_by = public.current_person_id()
    or public.can_attach_to(event_id, program_item_id, song_id, program_item_song_id));

-- What a file is never changes after it is added (its place, size, type,
-- who added it): only the label, the visibility and, for "Salvar no
-- repertório", the parent. The app's own code (security definer) passes.
create function public.attachments_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if (new.id, new.kind, new.url, new.storage_path, new.size_bytes, new.mime_type,
      new.created_by, new.created_at)
     is distinct from
     (old.id, old.kind, old.url, old.storage_path, old.size_bytes, old.mime_type,
      old.created_by, old.created_at) then
    raise exception 'A file stays as it was added: only its label, visibility and place change'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  return new;
end
$$;

create trigger attachments_guard
  before update on public.attachments
  for each row execute function public.attachments_guard();

-- The private bucket, with the limits on the bucket itself: 10 MB, PDF,
-- images and audio (long audio and video stay as links).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anexos', 'anexos', false, 10485760, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a'])
on conflict (id) do nothing;

-- Storage follows the attachment row: reading a file needs its row to be
-- visible; uploading needs a row I just added for that path, on a parent I
-- may attach to; removing, the uploader or the parent's editors (the row
-- still exists: the app removes the file first, then the row).
create policy "attachment readers" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'anexos'
    and exists (
      select 1 from public.attachments a
      where a.storage_path = name and public.can_view_attachment(a.id)));
create policy "attachment uploaders" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'anexos'
    and exists (
      select 1 from public.attachments a
      where a.storage_path = name
        and a.created_by = public.current_person_id()
        and public.can_attach_to(a.event_id, a.program_item_id, a.song_id, a.program_item_song_id)));
create policy "attachment removers" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'anexos'
    and exists (
      select 1 from public.attachments a
      where a.storage_path = name
        and (a.created_by = public.current_person_id()
             or public.can_attach_to(a.event_id, a.program_item_id, a.song_id, a.program_item_song_id))));

-- The Público files of a public, published event's public items (and of
-- the event itself), for /agenda/[id]: what a visitor may open.
create function public.public_attachments(e uuid)
returns table (id uuid, program_item_id uuid, program_item_song_id uuid, kind public.attachment_kind,
               label text, mime_type text)
language sql stable security definer set search_path = public as $$
  select a.id, public.attachment_item(a.program_item_id, a.program_item_song_id),
         a.program_item_song_id, a.kind, a.label, a.mime_type
  from public.attachments a
  join public.events ev on ev.id = public.attachment_event(a.event_id, a.program_item_id, a.program_item_song_id)
  left join public.program_items pi on pi.id = public.attachment_item(a.program_item_id, a.program_item_song_id)
  where ev.id = e
    and ev.visibility = 'public'
    and ev.program_published_at is not null
    and a.visibility = 'public'
    and a.song_id is null
    and (pi.id is null or pi.visibility = 'public')
  order by a.created_at
$$;
revoke execute on function public.public_attachments(uuid) from public;
grant execute on function public.public_attachments(uuid) to anon, authenticated;

-- ============================================================================
-- Comments
-- ============================================================================

-- A flat list per event, newest last. A removed comment stays as "Comentário
-- removido" (its text is cleared).
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  person_id uuid not null default public.current_person_id() references public.people (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint comments_body_check
    check (deleted_at is not null or char_length(btrim(body)) between 1 and 1000)
);
create index comments_event_id_idx on public.comments (event_id, created_at);

alter table public.comments enable row level security;

-- Members who see the event read and write (always members, never anon).
create policy "members who see the event read" on public.comments
  for select to authenticated
  using (public.is_member() and public.can_view_event(event_id));
create policy "members who see the event comment" on public.comments
  for insert to authenticated
  with check (
    person_id = public.current_person_id()
    and public.is_member()
    and public.can_view_event(event_id));
-- The author edits and removes; the admin removes. The guard decides what.
create policy "author or admin update" on public.comments
  for update to authenticated
  using (person_id = public.current_person_id() or public.is_admin())
  with check (person_id = public.current_person_id() or public.is_admin());

-- Through the API: a new comment is mine and now; editing the text is the
-- author's, within 15 minutes, on a comment not removed (it gets
-- edited_at); removing (deleted_at, the text cleared) once, by the author
-- or the admin (the policy); nothing else moves.
create function public.comments_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.person_id := public.current_person_id();
    new.created_at := now();
    new.edited_at := null;
    new.deleted_at := null;
    return new;
  end if;

  if (new.id, new.event_id, new.person_id, new.created_at)
     is distinct from (old.id, old.event_id, old.person_id, old.created_at) then
    raise exception 'A comment stays on its event and with its author'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  if old.deleted_at is not null then
    raise exception 'A removed comment does not change'
      using errcode = '42501';
  end if;

  if new.deleted_at is not null then
    new.deleted_at := now();
    new.body := '';
    new.edited_at := old.edited_at;
    return new;
  end if;

  if new.body is distinct from old.body then
    if old.person_id is distinct from public.current_person_id() then
      raise exception 'Only the author edits a comment'
        using errcode = '42501';
    end if;
    if now() > old.created_at + interval '15 minutes' then
      raise exception 'A comment can be edited only in its first 15 minutes'
        using errcode = '42501';
    end if;
    new.edited_at := now();
  else
    new.edited_at := old.edited_at;
  end if;
  return new;
end
$$;

create trigger comments_guard
  before insert or update on public.comments
  for each row execute function public.comments_guard();

-- ============================================================================
-- People: the theme
-- ============================================================================

alter table public.people
  add column theme text not null default 'claro' check (theme in ('claro', 'escuro', 'sistema'));

-- As in notifications.sql, plus: the theme is the person's own, like their
-- preferences and when they last opened Avisos.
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
     and (new.announcements_seen_at, new.email_prefs, new.theme)
         is distinct from (old.announcements_seen_at, old.email_prefs, old.theme) then
    raise exception 'Only the person changes their own settings'
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and new.last_digest_at is distinct from old.last_digest_at then
    raise exception 'The last digest is set only by the daily job'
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
-- Settings lists: archive, order, public places
-- ============================================================================

-- Archived items leave pickers and forms but stay on old events. Lists in
-- use are archived, never deleted.
alter table public.locations
  add column archived_at timestamptz,
  add column public boolean not null default true;
alter table public.event_categories
  add column archived_at timestamptz,
  add column sort_order int not null default 0;
alter table public.program_item_types add column archived_at timestamptz;
alter table public.program_templates
  add column archived_at timestamptz,
  add column sort_order int not null default 0;

-- The categories and templates keep the order they were made in.
update public.event_categories c
set sort_order = o.n
from (select id, row_number() over (order by created_at, name) as n from public.event_categories) o
where c.id = o.id;
update public.program_templates p
set sort_order = o.n
from (select id, row_number() over (order by created_at, name) as n from public.program_templates) o
where p.id = o.id;

-- "Lembretes gerais": for everyone serving, next to each ministry's
-- Orientações in Minhas escalas. Members read; the admin writes.
create table public.general_reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 2000),
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.general_reminders enable row level security;
create policy "read as member" on public.general_reminders
  for select to authenticated using (public.is_member());
create policy "admin writes" on public.general_reminders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Each ministry's Orientações belong to its leaders (and the admin, who
-- keeps "admin writes"): they update only that column.
create policy "leaders update their guidelines" on public.ministries
  for update to authenticated
  using (public.can_edit_ministry(id)) with check (public.can_edit_ministry(id));

create function public.ministries_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  rest public.ministries := new;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  rest.guidelines := old.guidelines;
  if to_jsonb(rest) is distinct from to_jsonb(old) then
    raise exception 'A ministry''s leaders change only its Orientações'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  return new;
end
$$;

create trigger ministries_guard
  before update on public.ministries
  for each row execute function public.ministries_guard();

-- ============================================================================
-- The public agenda leaves out places that aren't public
-- ============================================================================

-- As in announcements.sql: a public event at a place that isn't public
-- still shows, without its place; "Reservado" never shows such a place.
create or replace function public.public_events(from_at timestamptz, to_at timestamptz)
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
  select e.id, e.title, e.starts_at, e.ends_at,
         case when l.public then e.location_id end,
         case when l.public then l.name end,
         e.status, e.cancel_reason,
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

create or replace function public.public_slots(from_at timestamptz, to_at timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz, location_id uuid, location_name text)
language sql stable security definer set search_path = public as $$
  select e.starts_at, e.ends_at, e.location_id, l.name
  from public.events e
  join public.locations l on l.id = e.location_id and l.public
  where e.status = 'scheduled'
    and e.visibility <> 'public'
    and e.starts_at >= from_at and e.starts_at < to_at
    and to_at - from_at <= interval '400 days'
  order by e.starts_at
$$;

-- ============================================================================
-- Storage, for the admin
-- ============================================================================

-- Files and bytes per bucket (attachments and photos); nothing for anyone
-- who isn't the admin.
create function public.storage_usage()
returns table (bucket text, files bigint, bytes bigint)
language sql stable security definer set search_path = public, storage as $$
  select o.bucket_id, count(*), coalesce(sum((o.metadata ->> 'size')::bigint), 0)
  from storage.objects o
  where public.is_admin() and o.bucket_id in ('anexos', 'fotos')
  group by o.bucket_id
$$;
revoke execute on function public.storage_usage() from public, anon;
grant execute on function public.storage_usage() to authenticated;

-- The biggest attached files and where they are used (admin only).
create function public.biggest_attachments(n int default 10)
returns table (
  id uuid, label text, size_bytes bigint, mime_type text,
  parent text, parent_title text, song_id uuid, event_id uuid, event_title text,
  event_starts_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, a.label, a.size_bytes, a.mime_type,
         case when a.song_id is not null then 'song'
              when a.program_item_song_id is not null then 'day_song'
              when a.program_item_id is not null then 'item'
              else 'event' end,
         coalesce(s.title, us.title, ps.free_title, pi.title, ev.title),
         a.song_id, ev.id, ev.title, ev.starts_at
  from public.attachments a
  left join public.songs s on s.id = a.song_id
  left join public.program_item_songs ps on ps.id = a.program_item_song_id
  left join public.songs us on us.id = ps.song_id
  left join public.program_items pi on pi.id = public.attachment_item(a.program_item_id, a.program_item_song_id)
  left join public.events ev on ev.id = public.attachment_event(a.event_id, a.program_item_id, a.program_item_song_id)
  where public.is_admin() and a.kind = 'file'
  order by a.size_bytes desc nulls last
  limit least(greatest(n, 1), 50)
$$;
revoke execute on function public.biggest_attachments(int) from public, anon;
grant execute on function public.biggest_attachments(int) to authenticated;
