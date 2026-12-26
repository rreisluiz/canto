-- The community's facts on the public page: when, where and the Instagram.
-- They come from the community's own flyers (developer, 2026-12-26) and are
-- edited in Configurações, Textos da página pública. What somebody already
-- wrote there stays.
insert into public.site_texts (key, body) values
  ('service_time', 'Todo sábado, às 10h'),
  ('instagram', '@epopeiacomunidade'),
  ('address', 'Rua Coriolano, 376, Vila Romana')
on conflict (key) do update set body = excluded.body
  where public.site_texts.body = '';
