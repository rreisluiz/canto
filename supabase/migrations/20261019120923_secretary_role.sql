-- Slice 4, Step 4.0 (1 of 2): the Secretaria role (developer, 2026-10-19).
-- Secretaria registers people and edits their name, contacts, notes and
-- photo, in Pessoas; otherwise it is like any member or leader. Admin sets
-- it. Its own file: Postgres can't use a new enum value inside the
-- transaction that adds it, and the next migration's functions mention it.
alter type public.app_role add value if not exists 'secretary';
