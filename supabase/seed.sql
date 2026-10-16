-- Seed for Slice 1: the data in docs/SEED.md (fictional contacts, real structure).
--
-- Idempotent: safe to run twice. Rows are matched by their natural key (name,
-- title, event + position). Tables with a unique constraint use
-- "on conflict do nothing"; the others use "where not exists".
--
-- Only the 5 events have fixed ids, so dev URLs stay the same after a reset
-- (e.g. /celebracoes/00000000-0000-4000-8008-000000000001). They are valid v4
-- UUIDs (the "4" and "8" digits), which zod's z.uuid() requires.
--
-- Times are written in America/Sao_Paulo; Postgres stores them as UTC.

-- ============================================================================
-- People and ministries
-- ============================================================================

-- email = null: no contact yet, no login (shows that people without login work).
insert into public.people (name, email, role)
select v.name, v.email, v.role::public.app_role
from (values
  ('Luiz', 'rluizreis.rodrigo@gmail.com', 'admin'),
  ('Alexandre', 'alexandre@canto.test', 'member'),
  ('Beatriz', 'bea@canto.test', 'member'),
  ('Andréa', 'dea@canto.test', 'member'),
  ('Kadu', null, 'member'),
  ('Rennan', null, 'member'),
  ('Victor', 'victor@canto.test', 'member'),
  ('Abimael', null, 'member'),
  ('Manu', null, 'member'),
  ('Juliana', 'juliana@canto.test', 'member'),
  ('Ruan', null, 'member'),
  ('Adilza', null, 'member'),
  ('Pedro', null, 'member'),
  ('Débora', 'debora@canto.test', 'member'),
  ('Alice', null, 'member'),
  ('Nicolas', 'nic@canto.test', 'member') -- plain member, no ministry
) as v (name, email, role)
where not exists (select 1 from public.people p where p.name = v.name);

-- Guidelines are markdown lists; concat_ws joins the lines with a newline.
insert into public.ministries (name, full_name, area, guidelines, sort_order)
select v.name, v.full_name, v.area::public.ministry_area, v.guidelines, v.sort_order
from (values
  ('Louvor', 'Ministério de Louvor', 'worship', concat_ws(E'\n',
    '- Subir nos momentos certos, sem deixar vácuos na programação.',
    '- Verificar afinação e cabos antes do início; remover só com o ok do Áudio.',
    '- Subir pela lateral direita e descer dividido pelas laterais.'), 1),
  ('Mídia e Comunicação', 'Ministério de Mídia e Comunicação', 'media', null, 2),
  ('Recepção', 'Ministério de Recepção', null, concat_ws(E'\n',
    '- Direcionar visitantes com atenção e cuidado.',
    '- Manter a porta fechada e ajudar na passagem das crianças.',
    '- Deixar duas rodas de cadeiras brancas e ajudar a organizar as cadeiras acolchoadas ao fim da primeira parte.',
    '- Uma pessoa posiciona e retira o púlpito.'), 3),
  ('Epokids', 'Ministério Infantil (Epokids)', null, null, 4),
  ('Dízimos e Ofertas', 'Ministério de Dízimos e Ofertas', null, null, 5),
  ('Áudio', 'Ministério de Áudio', null, '- Passagem de som finalizada às 09:40.', 6),
  ('Mensagem', 'Ministério da Mensagem', null, null, 7),
  ('Vem pra Poltrona', 'Vem pra Poltrona', null, null, 8),
  -- A group: a ministry with no positions (never in escalas). full_name is set
  -- so the app never shows "Ministério de Liderança geral".
  ('Liderança geral', 'Liderança geral', null, null, 9)
) as v (name, full_name, area, guidelines, sort_order)
where not exists (select 1 from public.ministries m where m.name = v.name);

insert into public.positions (ministry_id, name, sort_order)
select m.id, v.name, v.sort_order
from (values
  ('Louvor', 'Ministração', 1),
  ('Louvor', 'Vocal', 2),
  ('Louvor', 'Teclado', 3),
  ('Louvor', 'Violão', 4),
  ('Louvor', 'Bateria', 5),
  ('Mídia e Comunicação', 'Fotografia', 1),
  ('Mídia e Comunicação', 'Filmagem', 2),
  ('Mídia e Comunicação', 'Transmissão', 3),
  ('Mídia e Comunicação', 'Edição de vídeo', 4),
  ('Mídia e Comunicação', 'Postagem nas redes', 5),
  ('Recepção', 'Recepção', 1),
  ('Epokids', 'Responsável', 1),
  ('Dízimos e Ofertas', 'Responsável', 1),
  ('Dízimos e Ofertas', 'Oração da oferta', 2),
  ('Áudio', 'Operação de som', 1),
  ('Mensagem', 'Mensagem', 1),
  ('Mensagem', 'Oração', 2),
  ('Vem pra Poltrona', 'Condução', 1)
) as v (ministry, name, sort_order)
join public.ministries m on m.name = v.ministry
where not exists (
  select 1 from public.positions p where p.ministry_id = m.id and p.name = v.name);

insert into public.ministry_members (person_id, ministry_id, is_leader)
select p.id, m.id, v.is_leader
from (values
  ('Luiz', 'Mensagem', false),
  ('Alexandre', 'Mensagem', true),
  ('Alexandre', 'Dízimos e Ofertas', true),
  ('Beatriz', 'Louvor', true),
  ('Andréa', 'Louvor', false),
  ('Kadu', 'Louvor', false),
  ('Kadu', 'Mídia e Comunicação', false),
  ('Rennan', 'Louvor', false),
  ('Victor', 'Louvor', false),
  ('Abimael', 'Louvor', false),
  ('Manu', 'Louvor', false),
  ('Juliana', 'Recepção', true),
  ('Juliana', 'Mídia e Comunicação', false),
  ('Ruan', 'Recepção', false),
  ('Ruan', 'Mídia e Comunicação', false),
  ('Adilza', 'Epokids', false),
  ('Pedro', 'Vem pra Poltrona', false),
  ('Débora', 'Vem pra Poltrona', false),
  ('Débora', 'Mídia e Comunicação', true),
  ('Alice', 'Áudio', true),
  -- Group members are never leaders: a leader of any ministry passes
  -- is_leader() and can read everyone's phone and email.
  ('Luiz', 'Liderança geral', false),
  ('Alexandre', 'Liderança geral', false),
  ('Beatriz', 'Liderança geral', false),
  ('Juliana', 'Liderança geral', false),
  ('Débora', 'Liderança geral', false),
  ('Alice', 'Liderança geral', false)
) as v (person, ministry, is_leader)
join public.people p on p.name = v.person
join public.ministries m on m.name = v.ministry
on conflict do nothing;

-- Positions each person can fill, as listed in SEED.md. Positions people are
-- assigned to are added after the assignments, at the end of this file.
insert into public.person_positions (person_id, position_id)
select p.id, pos.id
from (values
  ('Beatriz', 'Louvor', 'Ministração'),
  ('Beatriz', 'Louvor', 'Vocal'),
  ('Andréa', 'Louvor', 'Ministração'),
  ('Andréa', 'Louvor', 'Vocal'),
  ('Kadu', 'Louvor', 'Vocal'),
  ('Kadu', 'Mídia e Comunicação', 'Filmagem'),
  ('Rennan', 'Louvor', 'Vocal'),
  ('Rennan', 'Louvor', 'Violão'),
  ('Victor', 'Louvor', 'Teclado'),
  ('Abimael', 'Louvor', 'Violão'),
  ('Manu', 'Louvor', 'Violão'),
  ('Manu', 'Louvor', 'Bateria'),
  ('Juliana', 'Mídia e Comunicação', 'Fotografia'),
  ('Ruan', 'Mídia e Comunicação', 'Edição de vídeo'),
  ('Débora', 'Mídia e Comunicação', 'Postagem nas redes'),
  ('Alice', 'Áudio', 'Operação de som')
) as v (person, ministry, position)
join public.people p on p.name = v.person
join public.ministries m on m.name = v.ministry
join public.positions pos on pos.ministry_id = m.id and pos.name = v.position
on conflict do nothing;

-- ============================================================================
-- Settings: locations, event categories, program item types
-- ============================================================================

insert into public.locations (name, sort_order)
select v.name, v.sort_order
from (values
  ('Salão principal', 1),
  ('Sala 2', 2)
) as v (name, sort_order)
where not exists (select 1 from public.locations l where l.name = v.name);

insert into public.event_categories (name, is_worship, default_visibility)
select v.name, v.is_worship, v.default_visibility::public.visibility_level
from (values
  ('Celebração', true, 'public'),
  ('Ensaio', false, 'members'),
  ('Reunião', false, 'members'),
  ('Evento extra', false, 'public'),
  ('Uso externo', false, 'team')
) as v (name, is_worship, default_visibility)
where not exists (select 1 from public.event_categories c where c.name = v.name);

insert into public.program_item_types (name, sort_order)
select v.name, v.sort_order
from (values
  ('Preparação', 1),
  ('Ambientação', 2),
  ('Abertura', 3),
  ('Louvor', 4),
  ('Ofertório', 5),
  ('Oração', 6),
  ('Mensagem', 7),
  ('Momento CASA', 8),
  ('Vem pra Poltrona', 9),
  ('Encerramento', 10)
) as v (name, sort_order)
where not exists (select 1 from public.program_item_types t where t.name = v.name);

-- ============================================================================
-- Repertoire
-- ============================================================================

insert into public.songs (title, default_key, links)
select v.title, v.default_key, v.links::jsonb
from (values
  ('Sede', 'D', '[{"label": "Cifra", "url": "https://example.com/cifra/sede"}, {"label": "YouTube", "url": "https://example.com/youtube/sede"}]'),
  ('Tu és', 'G', '[{"label": "Cifra", "url": "https://example.com/cifra/tu-es"}]'),
  ('Águas Purificadoras', 'A', '[{"label": "Cifra", "url": "https://example.com/cifra/aguas-purificadoras"}, {"label": "YouTube", "url": "https://example.com/youtube/aguas-purificadoras"}]'),
  ('Santo pra sempre', 'E', '[{"label": "Cifra", "url": "https://example.com/cifra/santo-pra-sempre"}]'),
  ('Obrigado', 'C', '[{"label": "Cifra", "url": "https://example.com/cifra/obrigado"}]'),
  ('Eu me rendo', 'A', '[{"label": "Cifra", "url": "https://example.com/cifra/eu-me-rendo"}, {"label": "Spotify", "url": "https://example.com/spotify/eu-me-rendo"}]')
) as v (title, default_key, links)
where not exists (select 1 from public.songs s where s.title = v.title);

-- ============================================================================
-- Events (fixed ids: the last digit is the event number in SEED.md)
-- ============================================================================

insert into public.events
  (id, title, category_id, location_id, starts_at, ends_at, visibility, status, cancel_reason)
select v.id::uuid, v.title, c.id, l.id, v.starts_at::timestamptz, v.ends_at::timestamptz,
       v.visibility::public.visibility_level, v.status::public.event_status, v.cancel_reason
from (values
  ('00000000-0000-4000-8008-000000000001', 'Celebração', 'Celebração', 'Salão principal',
   '2026-10-17 09:30 America/Sao_Paulo', '2026-10-17 12:25 America/Sao_Paulo', 'public', 'scheduled', null),
  ('00000000-0000-4000-8008-000000000002', 'Ensaio do louvor', 'Ensaio', 'Salão principal',
   '2026-10-17 14:30 America/Sao_Paulo', '2026-10-17 16:00 America/Sao_Paulo', 'members', 'scheduled', null),
  ('00000000-0000-4000-8008-000000000003', 'Reunião de líderes', 'Reunião', 'Sala 2',
   '2026-10-21 19:30 America/Sao_Paulo', '2026-10-21 21:00 America/Sao_Paulo', 'members', 'cancelled', 'Remarcada para 28/10'),
  ('00000000-0000-4000-8008-000000000004', 'Celebração', 'Celebração', 'Salão principal',
   '2026-10-24 09:30 America/Sao_Paulo', '2026-10-24 12:25 America/Sao_Paulo', 'public', 'scheduled', null),
  ('00000000-0000-4000-8008-000000000005', 'Uso externo', 'Uso externo', 'Sala 2',
   '2026-10-18 15:00 America/Sao_Paulo', '2026-10-18 18:00 America/Sao_Paulo', 'team', 'scheduled', null)
) as v (id, title, category, location, starts_at, ends_at, visibility, status, cancel_reason)
join public.event_categories c on c.name = v.category
join public.locations l on l.name = v.location
on conflict do nothing;

-- ============================================================================
-- Program: written once, inserted for both Celebrações (24 Oct is a copy)
-- ============================================================================

-- ends = null: the item lasts until the next one starts (|| with null gives null).
insert into public.program_items (event_id, position, title, type_id, starts_at, ends_at, visibility)
select e.id, i.position, i.title, t.id,
       (d.day || ' ' || i.starts || ' America/Sao_Paulo')::timestamptz,
       (d.day || ' ' || i.ends || ' America/Sao_Paulo')::timestamptz,
       i.visibility::public.visibility_level
from (values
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
cross join (values ('2026-10-17'), ('2026-10-24')) as d (day)
join public.events e
  on e.title = 'Celebração'
 and (e.starts_at at time zone 'America/Sao_Paulo')::date = d.day::date
join public.program_item_types t on t.name = i.type_name
where not exists (
  select 1 from public.program_items pi where pi.event_id = e.id and pi.position = i.position);

-- Songs per item. A library song (song) or an ad hoc entry (free_title);
-- position orders a medley inside one item; key is the key for that day.
insert into public.program_item_songs (program_item_id, song_id, free_title, position, key)
select pi.id, s.id, v.free_title, v.position, v.key
from (values
  ('2026-10-17', 3, null, '(Instrumental)', 1, null),
  ('2026-10-17', 5, 'Sede', null, 1, 'D'),
  ('2026-10-17', 6, 'Tu és', null, 1, 'G'),
  ('2026-10-17', 6, 'Águas Purificadoras', null, 2, 'A'),
  ('2026-10-17', 7, 'Santo pra sempre', null, 1, 'E'),
  ('2026-10-17', 9, 'Obrigado', null, 1, 'C'),
  ('2026-10-17', 12, 'Eu me rendo', null, 1, 'A'),
  -- 24 Oct: Louvor 1 and 2 only. Sede in C (library key D): the day's key can differ.
  ('2026-10-24', 5, 'Sede', null, 1, 'C'),
  ('2026-10-24', 6, 'Eu me rendo', null, 1, 'A')
) as v (day, item_position, song, free_title, position, key)
join public.events e
  on e.title = 'Celebração'
 and (e.starts_at at time zone 'America/Sao_Paulo')::date = v.day::date
join public.program_items pi on pi.event_id = e.id and pi.position = v.item_position
left join public.songs s on s.title = v.song
where not exists (
  select 1 from public.program_item_songs ps
  where ps.program_item_id = pi.id and ps.position = v.position);

-- ============================================================================
-- Assignments (item = its position in the program; null = event-wide)
-- ============================================================================

insert into public.assignments (event_id, program_item_id, position_id, person_id, status, responded_at)
select e.id, pi.id, pos.id, p.id, v.status::public.assignment_status,
       case when v.status <> 'pending' then '2026-10-14 19:00 America/Sao_Paulo'::timestamptz end
from (values
  -- 17 Oct, linked to a program item
  ('2026-10-17', 1, 'Alice', 'Áudio', 'Operação de som', 'confirmed'),
  ('2026-10-17', 3, 'Victor', 'Louvor', 'Teclado', 'confirmed'),
  ('2026-10-17', 3, 'Abimael', 'Louvor', 'Violão', 'confirmed'),
  ('2026-10-17', 4, 'Alexandre', 'Mensagem', 'Oração', 'confirmed'),
  ('2026-10-17', 8, 'Alexandre', 'Dízimos e Ofertas', 'Responsável', 'confirmed'),
  ('2026-10-17', 10, 'Alexandre', 'Dízimos e Ofertas', 'Oração da oferta', 'confirmed'),
  ('2026-10-17', 11, 'Alexandre', 'Mensagem', 'Mensagem', 'confirmed'),
  ('2026-10-17', 13, 'Luiz', 'Mensagem', 'Oração', 'pending'), -- the developer: tests Confirmar / Recusar
  ('2026-10-17', 15, 'Pedro', 'Vem pra Poltrona', 'Condução', 'confirmed'),
  ('2026-10-17', 15, 'Débora', 'Vem pra Poltrona', 'Condução', 'confirmed'),
  -- 17 Oct, event-wide
  ('2026-10-17', null, 'Beatriz', 'Louvor', 'Ministração', 'confirmed'),
  ('2026-10-17', null, 'Andréa', 'Louvor', 'Vocal', 'confirmed'),
  ('2026-10-17', null, 'Kadu', 'Louvor', 'Vocal', 'pending'),
  ('2026-10-17', null, 'Rennan', 'Louvor', 'Vocal', 'pending'),
  ('2026-10-17', null, 'Victor', 'Louvor', 'Teclado', 'confirmed'),
  ('2026-10-17', null, 'Abimael', 'Louvor', 'Violão', 'confirmed'),
  ('2026-10-17', null, 'Manu', 'Louvor', 'Bateria', 'confirmed'),
  ('2026-10-17', null, 'Juliana', 'Recepção', 'Recepção', 'confirmed'),
  ('2026-10-17', null, 'Ruan', 'Recepção', 'Recepção', 'declined'),
  ('2026-10-17', null, 'Adilza', 'Epokids', 'Responsável', 'confirmed'),
  ('2026-10-17', null, 'Juliana', 'Mídia e Comunicação', 'Fotografia', 'confirmed'),
  ('2026-10-17', null, 'Kadu', 'Mídia e Comunicação', 'Filmagem', 'pending'), -- overlaps his Vocal on purpose (future warning)
  -- 24 Oct: Louvor Ministração + Vocal only
  ('2026-10-24', null, 'Andréa', 'Louvor', 'Ministração', 'pending'),
  ('2026-10-24', null, 'Beatriz', 'Louvor', 'Vocal', 'confirmed'),
  ('2026-10-24', null, 'Rennan', 'Louvor', 'Vocal', 'pending')
) as v (day, item_position, person, ministry, position, status)
join public.events e
  on e.title = 'Celebração'
 and (e.starts_at at time zone 'America/Sao_Paulo')::date = v.day::date
left join public.program_items pi on pi.event_id = e.id and pi.position = v.item_position
join public.people p on p.name = v.person
join public.ministries m on m.name = v.ministry
join public.positions pos on pos.ministry_id = m.id and pos.name = v.position
on conflict do nothing;

-- Anyone assigned to a position can fill it (SEED.md lists positions only
-- for Louvor, Mídia and Áudio; pickers will filter by person_positions).
insert into public.person_positions (person_id, position_id)
select distinct a.person_id, a.position_id
from public.assignments a
on conflict do nothing;

-- ============================================================================
-- Link logins that already exist
-- ============================================================================

-- The on_auth_user_created trigger links logins created after this seed;
-- this links test users created in the dashboard before it.
update public.people p
set user_id = u.id
from auth.users u
where lower(u.email) = p.email
  and p.user_id is null;
