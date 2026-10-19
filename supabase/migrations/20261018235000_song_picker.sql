-- Slice 2, Step 2.6: the song picker and the Repertório.
-- 1. search_songs also returns each song's notes and links, for the
--    picker's "Do repertório" box and the Repertório edit form (one query
--    instead of a second lookup).
-- 2. set_song_order renumbers one item's songs (a medley's ↑ ↓) in one
--    statement, like set_program_order.

-- A function's result columns can't change with "create or replace".
drop function public.search_songs(text);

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
  notes text,
  links jsonb,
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
  select s.id, s.title, s.artist, s.hymnal_number, s.default_key, s.notes, s.links,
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

-- The songs of one program item in the given order (1…n), in one statement.
-- Caller's rights: RLS lets only Louvor leaders and admin change them, and
-- the call fails if even one row didn't change (not allowed, or not a song
-- of that item), so a medley is never left half reordered.
create function public.set_song_order(item uuid, ids uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
declare
  changed int;
begin
  update public.program_item_songs ps
  set position = o.n
  from unnest(ids) with ordinality as o (id, n)
  where ps.id = o.id and ps.program_item_id = item;
  get diagnostics changed = row_count;
  if changed <> cardinality(ids) then
    raise exception 'Only Louvor leaders or admin can reorder these songs'
      using errcode = '42501'; -- insufficient_privilege
  end if;
end
$$;
revoke execute on function public.set_song_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_song_order(uuid, uuid[]) to authenticated;
