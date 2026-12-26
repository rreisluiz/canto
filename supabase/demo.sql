-- Demo content for a LOCAL database only (never dev in the cloud, never prod):
-- themes, preachers, songs, a full team and some avisos on the next Saturdays,
-- so every screen has something to show. Run it again at will:
--   docker exec -i supabase_db_src psql -U postgres < supabase/demo.sql
begin;
create temp table sats on commit drop as
  select id, starts_at, row_number() over (order by starts_at) n
  from public.events where fixed_schedule_id is not null and starts_at > now() - interval '1 day'
  order by starts_at limit 8;

update public.events e set
  message_theme = (array['Recomeços','A mesa posta',null,'O bom samaritano','O filho que volta',null,'Águas tranquilas',null])[s.n],
  passage = (array['Isaías 43.18-19','Lucas 14.15-24',null,'Lucas 10.25-37','Lucas 15.11-32',null,'Salmo 23',null])[s.n],
  sermon_summary = case when s.n = 1 then 'Deus não termina a nossa história no pior capítulo. Uma conversa sobre começar de novo, mesmo quando parece tarde.' end,
  program_published_at = case when s.n <= 1 then now() end
from sats s where s.id = e.id;

delete from public.assignments a using sats s where a.event_id = s.id;
insert into public.assignments (event_id, position_id, person_id, status, program_item_id)
select s.id, p.id, pe.id, v.st::public.assignment_status,
  (select i.id from public.program_items i where i.event_id = s.id and i.title = v.item limit 1)
from (values
  (1,'Mensagem','Mensagem','Alexandre','confirmed','Mensagem'),
  (1,'Louvor','Ministração','Beatriz','confirmed',null),
  (1,'Louvor','Vocal','Kadu','confirmed',null),
  (1,'Louvor','Vocal','Rennan','confirmed',null),
  (1,'Louvor','Violão','Victor','confirmed',null),
  (1,'Louvor','Teclado','Andréa','pending',null),
  (1,'Mídia e Comunicação','Fotografia','Juliana','confirmed',null),
  (1,'Mídia e Comunicação','Filmagem','Kadu','confirmed',null),
  (1,'Áudio','Operação de som','Nicolas','confirmed',null),
  (1,'Recepção','Recepção','Adilza','confirmed',null),
  (1,'Dízimos e Ofertas','Oração da oferta','Pedro','confirmed','Oração da oferta'),
  (1,'Vem pra Poltrona','Condução','Débora','confirmed','Vem pra Poltrona'),
  (2,'Mensagem','Mensagem','Beatriz','confirmed','Mensagem'),
  (2,'Louvor','Ministração','Andréa','confirmed',null),
  (2,'Louvor','Vocal','Juliana','pending',null),
  (2,'Louvor','Violão','Victor','pending',null),
  (2,'Mídia e Comunicação','Filmagem','Juliana','pending',null),
  (2,'Mídia e Comunicação','Fotografia','Débora','declined',null),
  (2,'Áudio','Operação de som','Nicolas','pending',null),
  (3,'Mensagem','Mensagem','Alexandre','pending','Mensagem'),
  (3,'Louvor','Vocal','Juliana','pending',null),
  (4,'Mensagem','Mensagem','Alexandre','confirmed','Mensagem'),
  (5,'Mensagem','Mensagem','Beatriz','pending','Mensagem')
) v(n, ministry, pos, who, st, item)
join sats s on s.n = v.n
join public.ministries m on m.name = v.ministry
join public.positions p on p.ministry_id = m.id and p.name = v.pos
join public.people pe on pe.name = v.who;

delete from public.program_item_songs u using public.program_items i, sats s where u.program_item_id = i.id and i.event_id = s.id;
insert into public.program_item_songs (program_item_id, song_id, key, position)
select i.id, so.id, v.k, v.p from (values
  (1,'Louvor 1','Sede','E',1),(1,'Louvor 2','Tu és','D',1),(1,'Louvor 2','Águas Purificadoras','D',2),
  (1,'Louvor 3','Santo pra sempre','A',1),(1,'Música do ofertório','Obrigado','C',1),(1,'Louvor de apelo','Eu me rendo','G',1),
  (2,'Louvor 1','Sede','D',1),(2,'Louvor 2','Obrigado','C',1)) v(n,item,song,k,p)
join sats s on s.n=v.n join public.program_items i on i.event_id=s.id and i.title=v.item join public.songs so on so.title=v.song;

update public.events e set program_published_at = now() from sats s where s.id=e.id and s.n=1;
update public.people set role='director' where name='Alexandre';

delete from public.events where notes = 'demo';
insert into public.events (title, category_id, location_id, starts_at, ends_at, organizer_id, visibility, notes)
select v.t, c.id, l.id, ((current_date + v.d) + v.h::time) at time zone 'America/Sao_Paulo',
  ((current_date + v.d) + v.h2::time) at time zone 'America/Sao_Paulo', pe.id, v.vis::public.visibility_level, 'demo'
from (values ('Ensaio do Louvor','Ensaio','Salão principal',0,'15:00','17:00','Andréa','members'),
 ('Reunião de liderança','Reunião','Sala 2',3,'20:00','21:30','Alexandre','team'),
 ('Ação solidária no bairro','Evento extra','Salão principal',15,'09:00','12:00','Débora','public'),
 ('Ensaio do Louvor','Ensaio','Salão principal',6,'19:30','21:00','Andréa','members'),
 ('Encontro de jovens','Evento extra','Salão principal',21,'19:00','21:30','Nicolas','public')) v(t,cat,loc,d,h,h2,who,vis)
join public.event_categories c on c.name=v.cat join public.locations l on l.name=v.loc join public.people pe on pe.name=v.who;

delete from public.announcements where title in ('Acampamento: inscrições abertas','Filmagem: chegar às 09:00');
with a as (insert into public.announcements (title, body, audience, created_by, publish_at, pinned)
 select 'Acampamento: inscrições abertas','De 5 a 7 de fevereiro. Fale com Juliana para reservar o seu lugar.','public'::public.audience, id, now() - interval '2 days', true from public.people where name='Juliana'
 union all select 'Filmagem: chegar às 09:00','Vamos testar a câmera nova antes da passagem de som.','targeted'::public.audience, id, now() - interval '3 hours', false from public.people where name='Juliana' returning id, audience)
insert into public.announcement_targets (announcement_id, ministry_id) select a.id, m.id from a, public.ministries m where a.audience='targeted' and m.name='Mídia e Comunicação';
commit;

-- Canto Diário
insert into text_series (slug, name, description) values
  ('salmos-para-a-semana', 'Salmos para a semana', 'Um salmo por semana, para ler devagar e levar com você.'),
  ('parabolas', 'Parábolas', 'Acompanha os sábados da série.')
on conflict (slug) do nothing;
update people set public_author_at = now(), public_caption = c.caption
from (values ('Débora', 'Educadora'), ('Alexandre', 'Pastor'), ('Andréa', 'Música')) c(who, caption)
where people.name like c.who || '%';
insert into texts (slug, kind, title, summary, body, quote, status, author_id, series_id, publish_at, featured, submitted_at)
select v.slug, v.kind::text_kind, v.title, v.summary, v.body, v.quote, v.status::text_status,
  (select id from people where name like v.who || '%' order by name limit 1),
  (select id from text_series where slug = v.series),
  case when v.days is null then null else now() - (v.days || ' days')::interval end, v.featured,
  case when v.status = 'review' then now() - interval '1 day' end
from (values
  ('o-silencio-tambem-ora', 'meditation', 'O silêncio também ora', 'Sobre as orações que não acham palavras, e por que elas não são menores.',
   E'Há orações que chegam prontas, com começo, meio e fim. E há aquelas que ficam presas antes da primeira palavra. A gente se senta, fecha os olhos e não sai nada.\n\nPor muito tempo achei que isso era falha minha. Que faltava fé, ou costume, ou talvez um vocabulário melhor.\n\nO Salmo 62 começa de outro lugar. Quem escreve não pede, não explica e não promete. Apenas espera, em silêncio, e chama essa espera de confiança.\n\n> Nem todo silêncio é falta de resposta. Às vezes é o jeito de ouvir.\n\nPenso nas pessoas que me acompanharam em dias difíceis. Lembro pouco do que disseram. **Lembro que ficaram.**\n\nTalvez orar também seja isso: ficar. Sem pressa de resolver, sem medo de não saber o que dizer.',
   'Nem todo silêncio é falta de resposta. Às vezes é o jeito de ouvir.', 'published', 'Débora', 'salmos-para-a-semana', 14, true),
  ('perto-de-quem-chora', 'meditation', 'Perto de quem chora', 'Há visitas que não levam resposta nenhuma, e mesmo assim consolam.',
   E'Os amigos de Jó acertaram na primeira semana: sentaram no chão com ele e não disseram nada.\n\n> Consolar é chegar perto antes de chegar com a resposta.\n\nNesta semana, visite alguém sem levar um conselho.', '', 'published', 'Débora', 'salmos-para-a-semana', 7, false),
  ('recomecos', 'sermon', 'Recomeços', 'Voltar ao começo não é perder o caminho. Às vezes é a única forma de enxergá-lo.',
   E'Pedro voltou a pescar. Era o que ele sabia fazer antes de tudo.\n\nE foi ali, na mesma praia, que a conversa recomeçou.\n\n> A mesma praia, a mesma rede, e outra conversa.', '', 'published', 'Alexandre', null, 8, false),
  ('cantar-quando-falta-voz', 'music', 'Cantar quando falta voz', 'Um ensaio que quase não aconteceu e o que ele ensinou a quem estava lá.',
   E'Éramos três naquela noite. Quase desmarcamos.\n\nCantamos baixo, e deu para ouvir cada um.', '', 'published', 'Andréa', null, 11, false),
  ('a-casa-na-rocha', 'meditation', 'A casa na rocha', 'Um salmo para quando a chuva aperta.',
   E'Quando a chuva aperta, a gente descobre de que é feita a casa. O Salmo 61 fala de uma rocha mais alta do que nós, um lugar aonde não se chega sozinho.\n\nGosto que o pedido seja esse: ser levado.\n\n> Não é subir por mérito, é aceitar a mão.\n\nNesta semana, experimente ler o salmo em voz alta, devagar, uma vez por dia.', '', 'review', 'Débora', 'salmos-para-a-semana', null, false),
  ('rascunho-demo0001', 'music', 'Por que cantamos juntos', '', 'Ainda pensando nisto.', '', 'draft', 'Andréa', null, null, false)
) v(slug, kind, title, summary, body, quote, status, who, series, days, featured)
on conflict (slug) do nothing;

-- Agenda: a space in use, a restricted period, a note, two proposals (one clashes) and a meeting.
with places as (select id, name from locations), who as (select id from people where name ilike 'Andréa%' limit 1),
b as (
  insert into space_bookings (kind, reason, starts_at, ends_at, created_by)
  select v.kind::space_booking_kind, v.reason, v.a::timestamptz, v.b::timestamptz, who.id
  from who, (values
    ('use', 'Limpeza', (current_date + 2) || ' 14:00-03', (current_date + 2) || ' 16:00-03'),
    ('restriction', 'Retiro de Carnaval', '2027-02-05 00:00-03', '2027-02-09 23:59-03')) v(kind, reason, a, b)
  where not exists (select 1 from space_bookings s where s.reason = v.reason)
  returning id, kind)
insert into space_booking_locations (booking_id, location_id)
select b.id, p.id from b join places p on b.kind = 'restriction' or p.name = 'Salão principal';

insert into calendar_notes (body, starts_on, ends_on, created_by)
select 'Confirmar o lanche com as famílias', current_date + 3, current_date + 3, id from people
where name ilike 'Andréa%' and not exists (select 1 from calendar_notes) limit 1;

insert into events (title, category_id, location_id, starts_at, ends_at, organizer_id, visibility, proposed_at, program_published_at)
select v.title, c.id, l.id, v.a::timestamptz, v.b::timestamptz, p.id, 'members', now(), now()
from (values ('Santa Ceia', '2027-03-27 17:00-03', '2027-03-27 19:00-03'),
             ('Noite de louvor', '2027-03-27 18:00-03', '2027-03-27 20:00-03'),
             ('Encontro de casais', '2027-05-14 19:00-03', '2027-05-16 12:00-03')) v(title, a, b),
  (select id from event_categories where name = 'Evento extra') c,
  (select id from locations where name = 'Salão principal') l,
  (select id from people where name ilike 'Andréa%' limit 1) p
where not exists (select 1 from events e where e.title = v.title);

insert into meeting_records (event_id, secretary_id)
select e.id, p.id from events e, (select id from people where name ilike 'Débora%' limit 1) p
where e.title = 'Reunião de liderança' on conflict do nothing;
insert into meeting_topics (event_id, position, title, added_by)
select e.id, v.n, v.title, p.id
from events e
cross join (values (0, 'Datas da Santa Ceia', 'Beatriz%'), (1, 'Retiro de Carnaval', 'Andréa%'), (2, 'Equipamento de som', 'Luiz%')) v(n, title, who)
join lateral (select id from people where name ilike v.who limit 1) p on true
where e.title = 'Reunião de liderança' and not exists (select 1 from meeting_topics t where t.event_id = e.id);
insert into event_guests (event_id, person_id)
select e.id, p.id from events e, people p
where e.title = 'Reunião de liderança' and p.name similar to '(Andréa|Beatriz|Débora|Juliana)%' on conflict do nothing;

-- The Saturday page: a fixed time, notes on two items and two recados.
do $$
declare
  day uuid;
  item uuid;
begin
  select e.id into day from public.events e
  where e.message_theme = 'A mesa posta' order by e.starts_at limit 1;
  if day is null or exists (select 1 from public.team_messages where event_id = day) then
    return;
  end if;
  update public.program_items set fixed_time = true
  where event_id = day and title in ('Abertura com oração', 'Vem pra Poltrona');
  update public.program_items set description = 'Boas-vindas e uma oração para começar.'
  where event_id = day and title = 'Abertura com oração' and description is null;
  select id into item from public.program_items where event_id = day and title = 'Ofertório' limit 1;
  insert into public.program_item_notes (program_item_id, ministry_id, body, author_id)
  select item, null, 'Recepção se posiciona às 10:14.', (select id from public.people where name like 'Alexandre%' limit 1)
  where item is not null;
  insert into public.program_item_notes (program_item_id, ministry_id, body, author_id)
  select item, m.id, 'abrir o microfone 3 para a oração.', (select id from public.people where name like 'Lucas%' limit 1)
  from public.ministries m where m.name = 'Áudio' and item is not null;
  insert into public.team_messages (event_id, from_ministry_id, to_ministry_id, body, author_id)
  select day, f.id, g.id, x.body, (select id from public.people where name like 'Alexandre%' limit 1)
  from (values ('Mensagem', 'Louvor', 'Uma música calma logo antes da mensagem, por favor.'),
               ('Louvor', 'Áudio', 'Violão e duas vozes. Não vamos usar teclado neste sábado.')) as x (a, b, body)
  join public.ministries f on f.name = x.a
  join public.ministries g on g.name = x.b;
end
$$;
