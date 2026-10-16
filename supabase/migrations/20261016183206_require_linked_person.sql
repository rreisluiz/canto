-- Invite only, enforced in the database: a login counts as a member only when
-- it is linked to a row in people. Before this, "members" meant any logged-in
-- user, so someone who created their own login (Supabase allows sign-ups by
-- default) could read member events, names and the schedule.

-- True when the logged-in user is linked to a person.
create function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_person_id() is not null
$$;

-- Same rule as before, but "members" now needs a linked person.
create or replace function public.visibility_allows(v public.visibility_level, e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case v
    when 'public' then true
    when 'members' then public.is_member()
    else public.is_admin() or public.is_leader() or public.is_assigned_to(e)
  end
$$;

-- Names only for members (CREATE OR REPLACE keeps the view's grants).
create or replace view public.people_public as
  select id, name from public.people
  where public.is_member();

-- Configurable lists, repertoire and assignments: members read, not any login.
drop policy "read when logged in" on public.ministries;
create policy "read as member" on public.ministries
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.positions;
create policy "read as member" on public.positions
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.ministry_members;
create policy "read as member" on public.ministry_members
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.person_positions;
create policy "read as member" on public.person_positions
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.locations;
create policy "read as member" on public.locations
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.event_categories;
create policy "read as member" on public.event_categories
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.program_item_types;
create policy "read as member" on public.program_item_types
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.songs;
create policy "read as member" on public.songs
  for select to authenticated using (public.is_member());

drop policy "read when logged in" on public.assignments;
create policy "read as member" on public.assignments
  for select to authenticated using (public.is_member());
