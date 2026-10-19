-- Slice 6, Step 6.0: email notifications.
-- - email_outbox: every email goes here first, then is sent (retries, the
--   daily cap, the admin's "E-mails" page). Written only by server code
--   with the secret key (it bypasses RLS); the admin reads it.
-- - people.email_prefs (opt-out per kind, Meu perfil) and
--   people.last_digest_at ("new since the last digest", set by the job).
-- - announcements.send_email / emailed_at ("Também enviar por e-mail").
-- - assignment_log: escalas added and removed, so the morning digest can
--   say "removida" for one that no longer exists.
-- - email_recipients(): who may receive emails, for the server only.
-- Every new table has RLS enabled, with its policies in this same file.

-- ============================================================================
-- The outbox
-- ============================================================================

create type public.email_kind as enum
  ('digest', 'reminder', 'urgent', 'announcement', 'leader_summary', 'test');
create type public.email_status as enum ('pending', 'sent', 'failed', 'skipped');

-- `dedupe_key` makes enqueueing safe to repeat ("digest:<person>:<date>").
-- `to_email` is copied when enqueued: the outbox shows where it went.
create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  person_id uuid references public.people (id) on delete set null,
  to_email text not null check (to_email = lower(to_email) and position('@' in to_email) > 1),
  kind public.email_kind not null,
  dedupe_key text not null unique,
  subject text not null,
  html text not null,
  text text not null,
  status public.email_status not null default 'pending',
  attempts int not null default 0,
  scheduled_for timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index email_outbox_pending_idx on public.email_outbox (status, scheduled_for);
create index email_outbox_created_at_idx on public.email_outbox (created_at desc);
create index email_outbox_person_id_idx on public.email_outbox (person_id);

alter table public.email_outbox enable row level security;
-- The admin reads it ("E-mails" page); nobody writes through the API: the
-- server's secret key bypasses RLS.
create policy "admin reads" on public.email_outbox
  for select to authenticated using (public.is_admin());

-- ============================================================================
-- People: preferences and the last digest
-- ============================================================================

alter table public.people
  add column email_prefs jsonb not null
    default '{"escalas": true, "lembretes": true, "urgentes": true, "avisos": true, "lideranca": true}'
    check (jsonb_typeof(email_prefs) = 'object'),
  add column last_digest_at timestamptz;

-- As in announcements.sql, plus: email_prefs is the person's own (like
-- announcements_seen_at), and last_digest_at is written only by the daily
-- job (the secret key, where auth.uid() is null and this guard is skipped).
create or replace function public.people_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.user_id is not null and new.email is distinct from old.email then
    raise exception 'The email is this person''s login and can''t change'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  if tg_op = 'UPDATE' and old.id is distinct from public.current_person_id()
     and (new.announcements_seen_at, new.email_prefs)
         is distinct from (old.announcements_seen_at, old.email_prefs) then
    raise exception 'Only the person changes their own settings'
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and new.last_digest_at is distinct from old.last_digest_at then
    raise exception 'The last digest is set only by the daily job'
      using errcode = '42501';
  end if;

  if public.is_admin() then
    if tg_op = 'UPDATE' and old.role = 'admin' and old.active
       and (new.role <> 'admin' or not new.active)
       and not exists (
         select 1 from public.people p
         where p.role = 'admin' and p.active and p.user_id is not null and p.id <> old.id)
    then
      raise exception 'The last admin can''t stop being admin'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role <> 'member' or not new.active or new.user_id is not null
       or new.invited_at is not null then
      raise exception 'Only the admin sets roles, access and invites'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if (new.id, new.role, new.active, new.user_id, new.invited_at, new.created_at)
     is distinct from
     (old.id, old.role, old.active, old.user_id, old.invited_at, old.created_at) then
    raise exception 'Only the admin sets roles, access and invites'
      using errcode = '42501';
  end if;
  if public.is_secretary() then
    return new;
  end if;
  if (new.name, new.email, new.notes) is distinct from (old.name, old.email, old.notes) then
    raise exception 'You can only change your own phone and photo'
      using errcode = '42501';
  end if;
  return new;
end
$$;

-- Who may get emails, for the daily job and the actions (secret key only):
-- each active person with a login and an email, their preferences, their
-- last digest and when they last signed in (Ativo = signed in once).
create function public.email_recipients()
returns table (
  person_id uuid,
  name text,
  email text,
  email_prefs jsonb,
  last_digest_at timestamptz,
  last_sign_in_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.email, p.email_prefs, p.last_digest_at, u.last_sign_in_at
  from public.people p
  join auth.users u on u.id = p.user_id
  where p.active and p.email is not null
$$;
revoke execute on function public.email_recipients() from public, anon, authenticated;
grant execute on function public.email_recipients() to service_role;

-- ============================================================================
-- Avisos by email
-- ============================================================================

-- "Também enviar por e-mail": Membros and Direcionado only (Público has no
-- address list). emailed_at: when it was sent, so an edit never sends it
-- again; set only with the secret key.
alter table public.announcements
  add column send_email boolean not null default false,
  add column emailed_at timestamptz,
  add constraint announcements_send_email_check check (not (send_email and audience = 'public'));

-- As in announcements.sql, plus: emailed_at is never set through the API.
create or replace function public.announcements_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  rest public.announcements := new;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.source <> 'manual' or new.system_kind is not null or new.change is not null then
      raise exception 'Automatic avisos are written only by the app''s triggers'
        using errcode = '42501'; -- insufficient_privilege
    end if;
    new.created_by := public.current_person_id();
    new.created_at := now();
    new.updated_at := now();
    new.emailed_at := null;
    return new;
  end if;

  if old.source = 'system' then
    rest.hidden_at := old.hidden_at;
    rest.pinned := old.pinned;
    rest.updated_at := old.updated_at;
    if to_jsonb(rest) is distinct from to_jsonb(old) then
      raise exception 'An automatic aviso can only be hidden or pinned'
        using errcode = '42501';
    end if;
  elsif (new.id, new.source, new.system_kind, new.change, new.created_by, new.created_at, new.emailed_at)
        is distinct from
        (old.id, old.source, old.system_kind, old.change, old.created_by, old.created_at, old.emailed_at) then
    raise exception 'An aviso keeps its kind and author'
      using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end
$$;

-- ============================================================================
-- The escalas log
-- ============================================================================

-- One row each time someone is put on or taken off an escala, with what
-- the email will say (the event's title and times, "Louvor · Vocal"), so
-- it still reads after the event is gone. No foreign key to the event or
-- the position for the same reason.
create table public.assignment_log (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  event_id uuid not null,
  position_id uuid not null,
  action text not null check (action in ('added', 'removed')),
  event_title text not null,
  event_starts_at timestamptz not null,
  event_ends_at timestamptz not null,
  position_label text not null,
  at timestamptz not null default now()
);
create index assignment_log_at_idx on public.assignment_log (at);
create index assignment_log_person_idx on public.assignment_log (person_id, at);

alter table public.assignment_log enable row level security;
create policy "admin reads" on public.assignment_log
  for select to authenticated using (public.is_admin());

-- "Louvor · Vocal" (the app's positionLabel: a position named like its
-- ministry is just the ministry).
create function public.position_label(pos uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when p.name = m.name then m.name else m.name || ' · ' || p.name end
  from public.positions p join public.ministries m on m.id = p.ministry_id
  where p.id = pos
$$;
revoke execute on function public.position_label(uuid) from public, anon;
grant execute on function public.position_label(uuid) to authenticated, service_role;

-- An escala added or removed. When its event is being deleted, the event
-- is already gone here: the event's own trigger below logged it.
create function public.log_assignment()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a public.assignments;
  ev public.events;
begin
  if tg_op = 'INSERT' then a := new; else a := old; end if;
  select * into ev from public.events where id = a.event_id;
  if not found then
    return null;
  end if;
  insert into public.assignment_log
    (person_id, event_id, position_id, action, event_title, event_starts_at, event_ends_at, position_label)
  values (a.person_id, a.event_id, a.position_id,
          case when tg_op = 'INSERT' then 'added' else 'removed' end,
          ev.title, ev.starts_at, ev.ends_at, coalesce(public.position_label(a.position_id), ''));
  return null;
end
$$;

create trigger assignments_log
  after insert or delete on public.assignments
  for each row execute function public.log_assignment();

-- An event with escalas is deleted: each of them is logged as removed,
-- while the event can still be read.
create function public.log_deleted_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.assignment_log
    (person_id, event_id, position_id, action, event_title, event_starts_at, event_ends_at, position_label)
  select a.person_id, old.id, a.position_id, 'removed', old.title, old.starts_at, old.ends_at,
         coalesce(public.position_label(a.position_id), '')
  from public.assignments a
  where a.event_id = old.id;
  return old;
end
$$;

create trigger events_deleted_log
  before delete on public.events
  for each row execute function public.log_deleted_event();
