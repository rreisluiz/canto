-- New enum values (Slices 8 and 9). In their own file because Postgres does
-- not let a transaction use an enum value it has just added.

-- The community's director: runs the community side of the app, without the
-- technical settings (see can_configure in the next migration).
alter type public.app_role add value if not exists 'director';

-- Automatic avisos aimed at one person: someone booked over the period they
-- restricted, or freed the space they had booked.
alter type public.system_kind add value if not exists 'over_restriction';
alter type public.system_kind add value if not exists 'space_freed';
