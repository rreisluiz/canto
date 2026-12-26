-- The public side (Slices 13 and 14): Canto Diário, the texts of the public
-- page, messages from readers, and comments.

create type public.text_kind as enum ('sermon', 'meditation', 'lesson', 'music');
create type public.text_status as enum ('draft', 'review', 'published');

create function public.can_write_texts()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.can_post_announcement() or public.can_edit_sermon()
    or public.has_grant('texts', 'edit')
$$;
-- Reviews, publishes, answers readers.
create function public.can_publish_texts()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.has_grant('texts', 'publish') or exists (
    select 1 from public.ministry_members mm
    join public.ministries m on m.id = mm.ministry_id
    where m.area = 'media' and mm.is_leader and mm.person_id = public.current_person_id())
$$;

create table public.text_series (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint text_series_name_check check (char_length(btrim(name)) between 1 and 80),
  constraint text_series_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint text_series_description_check check (char_length(description) <= 300)
);

create table public.texts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind public.text_kind not null default 'meditation',
  title text not null default '',
  summary text not null default '',
  body text not null default '',
  -- The sentence that goes on the image to share.
  quote text not null default '',
  status public.text_status not null default 'draft',
  -- Who signs. Shown to visitors only while people.public_author_at is set.
  author_id uuid references public.people (id) on delete set null,
  series_id uuid references public.text_series (id) on delete set null,
  event_id uuid references public.events (id) on delete set null,
  image_path text,
  image_alt text not null default '',
  featured boolean not null default false,
  -- Published and in the future = scheduled.
  publish_at timestamptz,
  created_by uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  constraint texts_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint texts_title_check check (char_length(title) <= 120),
  constraint texts_summary_check check (char_length(summary) <= 240),
  constraint texts_quote_check check (char_length(quote) <= 180),
  constraint texts_body_check check (char_length(body) <= 40000),
  constraint texts_alt_check check (char_length(image_alt) <= 200),
  constraint texts_published_check check (
    status <> 'published'
    or (publish_at is not null and btrim(title) <> '' and btrim(summary) <> '' and btrim(body) <> ''
        and (image_path is null or btrim(image_alt) <> '')))
);
create index texts_publish_idx on public.texts (publish_at desc) where status = 'published';
create index texts_series_idx on public.texts (series_id, publish_at);
create unique index texts_one_featured on public.texts (featured) where featured;

alter table public.texts enable row level security;
alter table public.text_series enable row level security;
create policy "writers read theirs, publishers all" on public.texts
  for select to authenticated
  using (created_by = public.current_person_id() or author_id = public.current_person_id()
         or public.can_publish_texts());
create policy "writers create drafts" on public.texts
  for insert to authenticated
  with check (public.can_write_texts() and created_by = public.current_person_id()
              and (status <> 'published' or public.can_publish_texts()));
create policy "writers edit until published" on public.texts
  for update to authenticated
  using (public.can_publish_texts()
         or (status <> 'published' and public.can_write_texts()
             and (created_by = public.current_person_id() or author_id = public.current_person_id())))
  with check (public.can_publish_texts()
         or (status <> 'published' and not featured
             and (created_by = public.current_person_id() or author_id = public.current_person_id())));
create policy "publishers, or the writer of a draft, delete" on public.texts
  for delete to authenticated
  using (public.can_publish_texts() or (status = 'draft' and created_by = public.current_person_id()));
create policy "read as member" on public.text_series
  for select to authenticated using (public.is_member());
create policy "writers write" on public.text_series
  for all to authenticated using (public.can_write_texts()) with check (public.can_write_texts());
grant select, insert, update, delete on public.texts, public.text_series to authenticated;

create function public.texts_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := clock_timestamp();
  if new.status = 'review' and old.status <> 'review' then
    new.submitted_at := now();
  end if;
  return new;
end
$$;
create trigger texts_touch before update on public.texts
  for each row execute function public.texts_touch();

-- "Anotações": from the reviewer to the writer, over a passage of the text.
create table public.text_notes (
  id uuid primary key default gen_random_uuid(),
  text_id uuid not null references public.texts (id) on delete cascade,
  quote text not null default '',
  body text not null,
  author_id uuid default public.current_person_id() references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint text_notes_body_check check (char_length(btrim(body)) between 1 and 600),
  constraint text_notes_quote_check check (char_length(quote) <= 400)
);
create index text_notes_text_idx on public.text_notes (text_id, created_at);
alter table public.text_notes enable row level security;
-- The subquery goes through the policies of texts.
create policy "who reads the text" on public.text_notes
  for select to authenticated using (exists (select 1 from public.texts t where t.id = text_id));
create policy "who reads the text adds" on public.text_notes
  for insert to authenticated
  with check (author_id = public.current_person_id() and exists (select 1 from public.texts t where t.id = text_id));
create policy "author or publisher deletes" on public.text_notes
  for delete to authenticated using (author_id = public.current_person_id() or public.can_publish_texts());
grant select, insert, delete on public.text_notes to authenticated;

-- Images of public texts: a public bucket, because anyone may see them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('publico', 'publico', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
create policy "text writers upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'publico' and public.can_write_texts());
create policy "text publishers see and remove" on storage.objects
  for delete to authenticated using (bucket_id = 'publico' and public.can_publish_texts());
create policy "text writers list" on storage.objects
  for select to authenticated using (bucket_id = 'publico' and public.can_write_texts());

-- What a visitor reads. Exactly these columns.
create function public.public_texts(
  one_slug text default null, of_kind public.text_kind default null, of_series text default null,
  how_many int default 60)
returns table (
  id uuid, slug text, kind public.text_kind, title text, summary text, body text, quote text,
  image_path text, image_alt text, featured boolean, publish_at timestamptz,
  author text, author_caption text, series_slug text, series_name text, minutes int)
language sql stable security definer
set search_path = public
as $$
  select t.id, t.slug, t.kind, t.title, t.summary,
         -- The list doesn't need the texts themselves.
         case when one_slug is not null then t.body else '' end,
         t.quote, t.image_path, t.image_alt, t.featured, t.publish_at,
         case when p.public_author_at is not null then p.name end,
         case when p.public_author_at is not null then p.public_caption end,
         s.slug, s.name,
         greatest(1, round(array_length(regexp_split_to_array(btrim(t.body), '\s+'), 1) / 200.0)::int)
  from public.texts t
  left join public.people p on p.id = t.author_id
  left join public.text_series s on s.id = t.series_id
  where t.status = 'published' and t.publish_at <= now()
    and (one_slug is null or t.slug = one_slug)
    and (of_kind is null or t.kind = of_kind)
    and (of_series is null or s.slug = of_series)
  order by t.publish_at desc
  limit least(greatest(how_many, 1), 200)
$$;

create function public.public_text_series()
returns table (slug text, name text, description text, texts bigint, next_title text, next_at timestamptz)
language sql stable security definer
set search_path = public
as $$
  select s.slug, s.name, s.description,
         count(t.id) filter (where t.publish_at <= now()),
         (array_agg(t.title order by t.publish_at) filter (where t.publish_at > now()))[1],
         min(t.publish_at) filter (where t.publish_at > now())
  from public.text_series s
  join public.texts t on t.series_id = s.id and t.status = 'published'
  where s.archived_at is null
  group by s.id
  having count(t.id) filter (where t.publish_at <= now()) > 0
  order by max(t.publish_at) desc
$$;
grant execute on function public.public_texts(text, public.text_kind, text, int) to anon, authenticated;
grant execute on function public.public_text_series() to anon, authenticated;

-- ============================================================================
-- The words of the public page, edited in the app
-- ============================================================================

create table public.site_texts (
  key text primary key,
  body text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.people (id) on delete set null,
  constraint site_texts_body_check check (char_length(body) <= 2000)
);
alter table public.site_texts enable row level security;
create policy "everyone reads" on public.site_texts
  for select to anon, authenticated using (true);
create policy "configurers write" on public.site_texts
  for all to authenticated
  using (public.can_configure('texts') or public.can_publish_texts())
  with check (public.can_configure('texts') or public.can_publish_texts());
grant select on public.site_texts to anon, authenticated;
grant insert, update, delete on public.site_texts to authenticated;

insert into public.site_texts (key, body) values
  ('slogan', 'Cada sábado é um canto da mesma epopeia.'),
  ('about_title', 'Como é uma celebração'),
  ('about_intro', 'Para você saber o que esperar antes de vir.'),
  ('about_1_title', 'Quando começa'),
  ('about_1', 'A música começa às 09:50 e a abertura é às 10:00. Dá para chegar a qualquer momento.'),
  ('about_2_title', 'O que acontece'),
  ('about_2', 'Louvor, uma mensagem de cerca de 45 minutos e, depois, café e conversa no Momento CASA.'),
  ('about_3_title', 'Com crianças'),
  ('about_3', 'O Epokids recebe as crianças durante a celebração, em uma sala própria.'),
  ('about_4_title', 'Se for sua primeira vez'),
  ('about_4', 'Sente onde quiser e só acompanhe, se preferir. O programa fica aberto aqui no celular.'),
  ('diary_intro', 'Anotações de fé, música e vida em comunidade.'),
  -- Empty = hidden: nobody invents the community's address.
  ('address', ''),
  ('map_url', ''),
  ('comments_open', '')
on conflict (key) do nothing;

-- ============================================================================
-- Readers: a private message to the team, and comments
-- ============================================================================

create table public.reader_messages (
  id uuid primary key default gen_random_uuid(),
  text_id uuid references public.texts (id) on delete set null,
  name text not null,
  contact text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  constraint reader_messages_name_check check (char_length(btrim(name)) between 1 and 80),
  constraint reader_messages_contact_check check (char_length(contact) <= 120),
  constraint reader_messages_body_check check (char_length(btrim(body)) between 1 and 2000)
);
alter table public.reader_messages enable row level security;
create policy "publishers read" on public.reader_messages
  for select to authenticated using (public.can_publish_texts());
create policy "publishers mark" on public.reader_messages
  for update to authenticated using (public.can_publish_texts()) with check (public.can_publish_texts());
create policy "publishers delete" on public.reader_messages
  for delete to authenticated using (public.can_publish_texts());
grant select, update (done_at), delete on public.reader_messages to authenticated;

-- A form open to everybody needs a ceiling: 40 an hour in all.
create function public.send_reader_message(about text, who text, contact text, message text)
returns boolean
language plpgsql security definer
set search_path = public
as $$
begin
  if (select count(*) from public.reader_messages where created_at > now() - interval '1 hour') >= 40 then
    return false;
  end if;
  insert into public.reader_messages (text_id, name, contact, body)
  values ((select id from public.texts where slug = about and status = 'published' and publish_at <= now()),
          left(btrim(who), 80), left(btrim(coalesce(contact, '')), 120), left(btrim(message), 2000));
  return true;
end
$$;
grant execute on function public.send_reader_message(text, text, text, text) to anon, authenticated;

-- A reader's account: a login that is nobody in `people`, so every rule of
-- the app (is_member) still says no.
create table public.readers (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  -- Agreed to show name and comment (it may reveal their faith: LGPD art. 11).
  consent_at timestamptz not null default now(),
  constraint readers_name_check check (char_length(btrim(name)) between 1 and 60)
);
alter table public.readers enable row level security;
create policy "mine" on public.readers
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.readers to authenticated;

create table public.reader_comments (
  id uuid primary key default gen_random_uuid(),
  text_id uuid not null references public.texts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.readers (user_id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  constraint reader_comments_body_check check (char_length(btrim(body)) between 1 and 1000)
);
create index reader_comments_text_idx on public.reader_comments (text_id, created_at);
create function public.comments_are_open()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.site_texts where key = 'comments_open' and body = 'sim')
$$;
alter table public.reader_comments enable row level security;
create policy "mine, or as publisher" on public.reader_comments
  for select to authenticated using (user_id = auth.uid() or public.can_publish_texts());
create policy "readers write, waiting for approval" on public.reader_comments
  for insert to authenticated
  with check (user_id = auth.uid() and approved_at is null and public.comments_are_open());
create policy "publishers approve" on public.reader_comments
  for update to authenticated using (public.can_publish_texts()) with check (public.can_publish_texts());
create policy "mine, or as publisher, deletes" on public.reader_comments
  for delete to authenticated using (user_id = auth.uid() or public.can_publish_texts());
grant select, insert, delete, update (approved_at) on public.reader_comments to authenticated;

create function public.public_comments(of_slug text)
returns table (id uuid, name text, body text, created_at timestamptz)
language sql stable security definer
set search_path = public
as $$
  select c.id, r.name, c.body, c.created_at
  from public.reader_comments c
  join public.readers r on r.user_id = c.user_id
  join public.texts t on t.id = c.text_id and t.status = 'published' and t.publish_at <= now()
  where t.slug = of_slug and c.approved_at is not null and public.comments_are_open()
  order by c.created_at
$$;
create function public.reader_names()
returns table (user_id uuid, name text)
language sql stable security definer
set search_path = public
as $$
  select r.user_id, r.name from public.readers r where public.can_publish_texts()
$$;
grant execute on function public.public_comments(text) to anon, authenticated;
revoke execute on function public.reader_names() from public, anon;
grant execute on function public.reader_names() to authenticated;

-- ============================================================================
-- The public agenda again: longer events, the series and the passage
-- ============================================================================

drop function public.public_event(uuid);
drop function public.public_events(timestamptz, timestamptz);
create function public.public_events(from_at timestamptz, to_at timestamptz)
returns table (
  id uuid, title text, starts_at timestamptz, ends_at timestamptz, location_id uuid, location_name text,
  status public.event_status, cancel_reason text, is_worship boolean, published boolean, preachers text[],
  message_theme text, worship_group text, worship_format text, passage text, sermon_summary text,
  sermon_series text)
language sql stable security definer
set search_path = public
as $$
  select e.id, e.title, e.starts_at, e.ends_at,
         case when l.public then e.location_id end,
         case when l.public then l.name end,
         e.status, e.cancel_reason,
         c.is_worship, p.published,
         case when p.published then coalesce(s.preachers, '{}') else '{}' end,
         case when p.published then nullif(btrim(e.message_theme), '') end,
         case when p.published then g.name end,
         case when p.published then f.name end,
         case when p.published then nullif(btrim(e.passage), '') end,
         case when p.published then nullif(btrim(e.sermon_summary), '') end,
         case when p.published then ss.name end
  from public.events e
  join public.event_categories c on c.id = e.category_id
  left join public.locations l on l.id = e.location_id
  left join public.worship_groups g on g.id = e.worship_group_id
  left join public.worship_formats f on f.id = e.worship_format_id
  left join public.sermon_series ss on ss.id = e.sermon_series_id
  cross join lateral (
    select e.program_published_at is not null
        or not exists (select 1 from public.program_items pi where pi.event_id = e.id) as published
  ) p
  left join lateral (
    select array_agg(pe.name order by x.first_at) as preachers
    from (
      select a.person_id, min(a.created_at) as first_at
      from public.assignments a
      join public.positions pos on pos.id = a.position_id and pos.is_sermon
      where a.event_id = e.id and a.status <> 'declined'
      group by a.person_id
    ) x
    join public.people pe on pe.id = x.person_id
  ) s on true
  where e.visibility = 'public' and e.proposed_at is null
    and e.starts_at < to_at and e.ends_at > from_at
    and to_at - from_at <= interval '400 days'
  order by e.starts_at
$$;
create function public.public_event(e uuid)
returns table (
  id uuid, title text, starts_at timestamptz, ends_at timestamptz, location_id uuid, location_name text,
  status public.event_status, cancel_reason text, is_worship boolean, published boolean, preachers text[],
  message_theme text, worship_group text, worship_format text, passage text, sermon_summary text,
  sermon_series text)
language sql stable security definer
set search_path = public
as $$
  select pe.*
  from public.events x
  cross join lateral public.public_events(x.starts_at, x.starts_at + interval '1 minute') pe
  where x.id = e and pe.id = e
$$;
grant execute on function public.public_events(timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.public_event(uuid) to anon, authenticated;

-- can_invite also for who was given the area Pessoas.
create or replace function public.can_invite(p uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.has_grant('people', 'edit')
    or exists (
      select 1 from public.ministry_members mm
      where mm.person_id = p and public.is_leader_of(mm.ministry_id))
    or exists (
      select 1 from public.person_positions pp
      join public.positions pos on pos.id = pp.position_id
      where pp.person_id = p and public.is_leader_of(pos.ministry_id))
$$;
