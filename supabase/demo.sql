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
