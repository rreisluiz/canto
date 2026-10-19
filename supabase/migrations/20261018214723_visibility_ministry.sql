-- The new visibility level "Ministério" (events only, Step 2.4): one
-- ministry's members and leaders + admin, plus the people assigned, the
-- guests and the organizer. Alone in its file: Postgres can't use a new enum
-- value in the same transaction that adds it, and the next migration does.
alter type public.visibility_level add value if not exists 'ministry';
