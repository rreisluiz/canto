-- Slice 3, Step 3.6: the Modelo da Celebração editor. ↑ ↓ swap two
-- neighbours and a new item goes in at its time, which renumbers every item
-- after it: one statement, like set_program_order, so a failure halfway
-- never leaves two items in the same place. No new table.

-- `ids` lists the template's items in their new order; they get positions
-- 1…n. Runs with the caller's rights, so RLS decides (only the admin writes
-- program_template_items): if it keeps even one row from changing, or an id
-- is not an item of `template`, nothing changes.
create function public.set_template_order(template uuid, ids uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
declare
  changed int;
begin
  update public.program_template_items ti
  set position = o.n
  from unnest(ids) with ordinality as o (id, n)
  where ti.id = o.id and ti.template_id = template;
  get diagnostics changed = row_count;
  if changed <> cardinality(ids) then
    raise exception 'Only the admin can reorder this template'
      using errcode = '42501'; -- insufficient_privilege
  end if;
end
$$;
revoke execute on function public.set_template_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_template_order(uuid, uuid[]) to authenticated;
