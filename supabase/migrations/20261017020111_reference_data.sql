-- Reference data: the configurable lists every database needs, dev and prod
-- alike: ministries (and the "Liderança geral" group), positions, locations,
-- event categories and program item types. Demo people, events, songs and
-- assignments stay in supabase/seed.sql (dev only).
--
-- Rows are found by name ("where not exists"), never by fixed ids: the dev
-- database already has them (from the Slice 1 seed) with random ids, so this
-- migration changes nothing there and inserts every row on a new database.
-- Code and SQL scripts find these rows by name, too.

-- ============================================================================
-- Ministries and positions
-- ============================================================================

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
