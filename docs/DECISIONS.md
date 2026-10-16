# Decisions log

One short entry per decision: what, why, date. Newest first.

## 2026-10-16 — Slice 1 runs against a Supabase cloud dev project
Free plan, no Docker needed. Schema changes still only through
`supabase/migrations/` (`npx supabase db push`). A production project will be
a second, separate Supabase project later.

## 2026-10-16 — Dev login: magic link + optional password
Supabase's built-in email only reaches project team members (about 2 emails
per hour), which is too little for testing several roles. Test users are
created in the dashboard with a password and "Auto confirm"; password login is
shown only when `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN=true`. Production uses magic
link with our own SMTP (Gmail app password).

## 2026-10-16 — People are separate from logins
`people` holds everyone (with or without contact info); `user_id` is
optional. Many members never use apps; leaders still need them in schedules.

## 2026-10-16 — Groups are ministries without positions
No extra flag: no positions means "never in escalas".

## 2026-10-16 — Ministry areas (`ministries.area`)
Louvor (`worship`) and Mídia e Comunicação (`media`) have their own areas;
only their leaders + admin edit them. Second approved behavior setting
after `is_worship`.

## 2026-10-16 — Warnings never block, never suggest
Location conflicts, unavailability and same-day overload only warn. No
automatic substitute suggestions: leaders decide.

## 2026-10-16 — Song references are linked, never copied
A program uses the song's library references; day-specific attachments are
extra and listed first. Fixes in the library reach every program.

## 2026-10-16 — Setlist is derived from the program
No setlist table: songs belong to program items, in program order.

## 2026-10-16 — Recurrence = one row per date
Shared `series_id`; edit scope "this" or "this and following". No RRULE engine.

## 2026-10-16 — Stack and cost
Next.js 16 + TypeScript + Tailwind v4 + shadcn/ui + Supabase + Vercel, target
R$ 0/month. Tests only for pure domain functions.

## 2026-10-16 — Name and look
"Canto" (an epopeia is made of cantos; canto = song). Church-bulletin look:
ink navy, parchment, single brass accent, Fraunces + Inter.
