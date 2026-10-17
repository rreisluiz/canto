-- Production people: the first users and their ministries, until the Pessoas
-- screens exist (Slice 3).
--
-- How to use:
--   1. Copy this file to supabase/prod/people.sql. That copy is git-ignored:
--      real names and emails are personal data (LGPD) and never go in git.
--      Never put real data in this .example file.
--   2. Replace the example rows with the real people.
--   3. Paste it into the SQL editor of the canto-prod project and run it
--      BEFORE inviting anyone (Auth -> Users -> Invite user). The
--      on_auth_user_created trigger links each new login to the person with
--      the same email.
--
-- Safe to run twice: rows that already exist are skipped. Ministries and
-- positions are found by name (their ids are random in prod, see the
-- migration 20261017020111_reference_data.sql).

-- ============================================================================
-- People
-- ============================================================================

-- name:  required. Must tell people apart ("Ana Lúcia", "Ana P."): the inserts
--        below find each person by name, and a name already in the table is
--        skipped.
-- email: optional (null = no contact yet). Needed for the invite and to log
--        in; someone without email can still be assigned and appear in
--        schedules. Lower case only (a CHECK requires it; lower() below
--        guards against typos). Unique: the same email twice is an error.
-- role:  'admin' (everything, including Settings) or 'member'. Leadership is
--        per ministry, set in ministry_members, not here.
insert into public.people (name, email, role)
select v.name, lower(v.email), v.role::public.app_role
from (values
  ('Ana Exemplo', 'ana@example.com', 'admin'),     -- you
  ('Bruno Exemplo', 'bruno@example.com', 'member'), -- a leader (see below)
  ('Carla Exemplo', null, 'member')                 -- no email yet: no login
) as v (name, email, role)
where not exists (select 1 from public.people p where p.name = v.name);

-- ============================================================================
-- Ministries and groups
-- ============================================================================

-- person:    a name from the people list above (or already in the table).
-- ministry:  the short name, exactly as in the reference migration: Louvor,
--            Mídia e Comunicação, Recepção, Epokids, Dízimos e Ofertas,
--            Áudio, Mensagem, Vem pra Poltrona, or the group Liderança geral.
-- is_leader: true = leads this ministry (manages its escalas; any leader can
--            see everyone's phone and email). Group members are never
--            leaders, for that same reason.
insert into public.ministry_members (person_id, ministry_id, is_leader)
select p.id, m.id, v.is_leader
from (values
  ('Bruno Exemplo', 'Louvor', true),
  ('Carla Exemplo', 'Louvor', false),
  ('Ana Exemplo', 'Liderança geral', false),
  ('Bruno Exemplo', 'Liderança geral', false)
) as v (person, ministry, is_leader)
join public.people p on p.name = v.person
join public.ministries m on m.name = v.ministry
on conflict do nothing;

-- ============================================================================
-- Positions each person can fill (optional)
-- ============================================================================

-- Início shows them next to the ministry ("Louvor · Vocal"). Position names
-- are in the reference migration (e.g. Louvor: Ministração, Vocal, Teclado,
-- Violão, Bateria). Groups have no positions.
insert into public.person_positions (person_id, position_id)
select p.id, pos.id
from (values
  ('Bruno Exemplo', 'Louvor', 'Ministração'),
  ('Carla Exemplo', 'Louvor', 'Vocal')
) as v (person, ministry, position)
join public.people p on p.name = v.person
join public.ministries m on m.name = v.ministry
join public.positions pos on pos.ministry_id = m.id and pos.name = v.position
on conflict do nothing;

-- ============================================================================
-- Link logins that already exist
-- ============================================================================

-- Normally nobody has a login yet (invites come after this script). This
-- links anyone invited before it ran.
update public.people p
set user_id = u.id
from auth.users u
where lower(u.email) = p.email
  and p.user_id is null;

-- ============================================================================
-- Check the result
-- ============================================================================

-- A misspelled person, ministry or position name skips that row silently:
-- make sure everyone has the ministries you expect.
select p.name, p.email, p.role, p.user_id is not null as has_login,
       string_agg(m.name || case when mm.is_leader then ' (líder)' else '' end,
                  ', ' order by m.sort_order) as ministries
from public.people p
left join public.ministry_members mm on mm.person_id = p.id
left join public.ministries m on m.id = mm.ministry_id
group by p.id
order by p.name;
