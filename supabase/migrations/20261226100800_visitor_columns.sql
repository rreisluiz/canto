-- What a visitor reads straight from the API. The public page only uses
-- functions with chosen columns (public_events, public_program…), but the
-- tables' policies also let anon read the rows of a public event, with every
-- column: the leadership's observations, who organizes it, the notes of a
-- song for the day. RLS chooses rows, not columns, so the columns are
-- granted one by one here.
revoke select on public.events from anon;
grant select (id, title, category_id, location_id, starts_at, ends_at, visibility, status)
  on public.events to anon;

revoke select on public.program_item_songs from anon;
grant select (id, program_item_id, position, song_id, free_title, key)
  on public.program_item_songs to anon;
