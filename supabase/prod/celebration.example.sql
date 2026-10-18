-- One Celebração with the standard 16-item program, for the production smoke
-- test (Step 1.5.5), until events can be created in the app (Slice 2).
--
-- How to use: it holds no personal data, so there is nothing to copy. Paste it
-- into the SQL editor of the canto-prod project, change the date in the "day"
-- line to the Saturday you want, and run it.
--
-- Safe to run twice: if a Celebração already exists on that day, nothing is
-- inserted. Category, location and item types are found by name (their ids
-- are random in prod). The program is the same as in supabase/seed.sql.
-- Times are written in America/Sao_Paulo; Postgres stores them as UTC.

with day as (
  select date '2026-10-24' as d -- the Saturday: change this date
),
new_event as (
  -- program_published_at: published right away (since Slice 2, null = rascunho).
  insert into public.events (title, category_id, location_id, starts_at, ends_at, visibility,
                             program_published_at)
  select 'Celebração', c.id, l.id,
         (day.d + time '09:30') at time zone 'America/Sao_Paulo',
         (day.d + time '12:25') at time zone 'America/Sao_Paulo',
         c.default_visibility, now()
  from day
  join public.event_categories c on c.name = 'Celebração'
  join public.locations l on l.name = 'Salão principal'
  where not exists (
    select 1 from public.events e
    where e.category_id = c.id
      and (e.starts_at at time zone 'America/Sao_Paulo')::date = day.d)
  returning id
)
-- ends = null: the item lasts until the next one starts.
insert into public.program_items (event_id, position, title, type_id, starts_at, ends_at, visibility)
select ne.id, i.position, i.title, t.id,
       (day.d + i.starts::time) at time zone 'America/Sao_Paulo',
       (day.d + i.ends::time) at time zone 'America/Sao_Paulo',
       i.visibility::public.visibility_level
from new_event ne
cross join day
cross join (values
  (1, '09:30', null, 'Abertura dos portões e passagem de som', 'Preparação', 'team'),
  (2, '09:40', null, 'Preparação da celebração (revisão e oração da equipe às 09:45)', 'Preparação', 'team'),
  (3, '09:50', null, 'Ambientação instrumental', 'Ambientação', 'public'),
  (4, '10:00', null, 'Abertura com oração', 'Abertura', 'public'),
  (5, '10:03', null, 'Louvor 1', 'Louvor', 'public'),
  (6, '10:09', null, 'Louvor 2', 'Louvor', 'public'),
  (7, '10:15', null, 'Louvor 3', 'Louvor', 'public'),
  (8, '10:16', null, 'Ofertório', 'Ofertório', 'public'),
  (9, '10:20', null, 'Música do ofertório', 'Ofertório', 'public'),
  (10, '10:23', null, 'Oração da oferta', 'Oração', 'public'),
  (11, '10:25', null, 'Mensagem', 'Mensagem', 'public'),
  (12, '11:10', null, 'Louvor de apelo', 'Louvor', 'public'),
  (13, '11:15', null, 'Oração final', 'Oração', 'public'),
  (14, '11:17', '11:35', 'Momento CASA', 'Momento CASA', 'public'),
  (15, '11:36', '12:20', 'Vem pra Poltrona', 'Vem pra Poltrona', 'public'),
  (16, '12:25', null, 'Fim da celebração', 'Encerramento', 'public')
) as i (position, starts, ends, title, type_name, visibility)
join public.program_item_types t on t.name = i.type_name;

-- Check: the Celebrações from today on, with their item count. Open one at
-- /celebracoes/<id>.
select e.id, e.starts_at at time zone 'America/Sao_Paulo' as starts_local,
       count(pi.id) as items
from public.events e
join public.event_categories c on c.id = e.category_id and c.name = 'Celebração'
left join public.program_items pi on pi.event_id = e.id
where e.starts_at >= current_date
group by e.id
order by e.starts_at;
