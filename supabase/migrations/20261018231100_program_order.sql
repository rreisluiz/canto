-- The program editor (Step 2.5): put an event's items in a new order, all
-- or nothing. ↑ ↓ swap two neighbours, and a new item goes in at its time,
-- which shifts every item after it: one statement instead of one update per
-- item, so a failure halfway never leaves two items in the same place.

-- `ids` lists the event's items in their new order; they get positions
-- 1…n. Runs with the caller's rights, so RLS decides (the organizer and
-- admin update program items): if it keeps even one row from changing, or
-- an id is not an item of `e`, nothing changes.
create function public.set_program_order(e uuid, ids uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
declare
  changed int;
begin
  update public.program_items pi
  set position = o.n
  from unnest(ids) with ordinality as o (id, n)
  where pi.id = o.id and pi.event_id = e;
  get diagnostics changed = row_count;
  if changed <> cardinality(ids) then
    raise exception 'Only the organizer or admin can reorder this program'
      using errcode = '42501'; -- insufficient_privilege
  end if;
end
$$;
revoke execute on function public.set_program_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_program_order(uuid, uuid[]) to authenticated;
