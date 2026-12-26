-- The celebration's model is reordered like a program: the items follow each
-- other again, so order and minutes are saved together, in one step.
create function public.set_template_times(template uuid, ids uuid[], offsets int[], durations int[])
returns void
language plpgsql security invoker
set search_path = public
as $$
declare
  changed int;
begin
  -- RLS decides: only who configures the models changes these rows.
  update public.program_template_items ti
  set position = o.n, offset_minutes = o.offset_minutes, duration_minutes = o.duration_minutes
  from unnest(ids, offsets, durations) with ordinality as o (id, offset_minutes, duration_minutes, n)
  where ti.id = o.id and ti.template_id = template;
  get diagnostics changed = row_count;
  if changed <> cardinality(ids) then
    raise exception 'Only who configures the models can change this one' using errcode = '42501';
  end if;
end
$$;
revoke execute on function public.set_template_times(uuid, uuid[], int[], int[]) from public, anon;
grant execute on function public.set_template_times(uuid, uuid[], int[], int[]) to authenticated;
