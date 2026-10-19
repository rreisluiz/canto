# Roadmap — slices

A **slice** is a thin, complete piece of the app that works end to end and
can be used by real people. Each slice has its own SPEC with steps and
"Done when" checks. Finish and use one slice before specifying the next in
detail: real use changes the plan.

| Slice | Goal | Who it serves | Size |
| --- | --- | --- | --- |
| **1 — Celebração end to end** | Login, calendar list, celebration with Agora/A seguir, Minhas escalas | Members (read + confirm) | 1 day ✔ |
| **1.5 — Online** (`docs/SPEC-1.5.md`) | Deploy to Vercel + production Supabase + Gmail SMTP for login codes + daily health cron + home-screen icon | Everyone can open it on the phone | 1–2 h ✔ |
| **2 — Planning a celebration** (`docs/SPEC-2.md`) | One navbar by access; one calendar where leaders create events (recurrence, private events, guests); edit the program, pick songs, assign people with warnings; "Mensagem com …" / "Louvor com …" on the card; copy for WhatsApp | Leaders, weekly | 2–3 days ✔ |
| **3 — Celebrações and the year** (`docs/SPEC-3.md`) | A celebration on every Saturday from a configurable template (no manual creation); Celebrações list with history; Modelo da Celebração; year view of all events (print); delete an event created by mistake; reactivate a cancelled one | Leaders, admin, members | 2 days ✔ |
| **4 — People and ministry areas** (`docs/SPEC-4.md`) | Pessoas (with or without login, contacts later, invites from the app) + Ministérios e grupos; Louvor area (month grid, year overview, songs per Saturday, team); Escalas gerais grid; WhatsApp text per month | Leaders, admin | 2–3 days ✔ |
| **5 — Communication** | Mídia e Comunicação area, Avisos (targeted), public Agenda with "Reservado" | Comms team, visitors | 1–2 days |
| **6 — Notifications** | Assignment and day-before emails, cancellation notices (extends the 1.5 daily cron) | Everyone | 1 day |
| **7 — Comfort** | Attachments upload, comments, dark mode switch, settings screens (other templates, locations, categories) | Everyone | as needed |

## Between slices (the routine)

1. **Finish:** all "Done when" checks pass on dev; `lint`, `typecheck`,
   `test`, `build` green; everything committed on the slice's branch
   `slice-N` (nothing is pushed during a slice).
2. **Status:** in Claude Code: *"Write docs/STATUS.md: what was built, what
   differs from the SPEC, current tables and routes, open problems."*
3. **Deploy:** run `docs/deploy/SPEC-N-DEPLOY.md` (migrations on prod, then
   merge `slice-N` into `main` and push, then the smoke test). Prod stays
   empty of real data until the last slice.
4. **Use it in dev:** plan a test Saturday with the test users, in their
   roles (leader, member, admin). Write down what felt wrong. Real use, with
   real people in prod, starts when the whole roadmap is done.
5. **Next SPEC (in the Claude project chat):** bring `docs/STATUS.md`,
   `CLAUDE.md` and your notes; answer that slice's open questions below; the
   new `docs/SPEC-N.md` is written from what really exists.
6. **Check the SPEC against the code (in Claude Code, plan mode):** *"Read
   docs/SPEC-N.md and check it against the code; list anything that doesn't
   fit before we start."* Create the slice's branch from `main` (`git
   checkout main`, `git pull`, `git checkout -b slice-N`), fix the SPEC
   there, update "Current milestone" in `CLAUDE.md`, then `/feature N.0`.

The repository is the **single source of truth**. Copies elsewhere (the
Claude project) are refreshed at step 4.

## Open questions (answer before the slice starts)

**Slices 1.5 and 2:** answered with defaults in the "Decisions taken for this
slice" table at the top of `SPEC-1.5.md` and `SPEC-2.md`. Still to confirm
with the community before real use:
- the template times (from one Saturday of the old app);
- the real list of **locations** and **event categories**, and the default
  visibility of each (today they are the seed values);
- the first 3–5 real users. (Answered 2026-10-18: during development only the
  developer and two leaders; names in the git-ignored `people.sql`.)

**Slice 3 — Celebrações and the year:** decided by the developer on
2026-10-19 (fixed Saturday celebration from a template, list with history,
year view for the leadership, deleting events); details in the decisions
table of `SPEC-3.md`. Still to confirm with the community: the Saturday times
and the template items.

**Slice 4 — People and ministry areas:** answered with defaults in the
"Decisions taken for this slice" table of `SPEC-4.md` (positions, leaders and
groups become data the admin edits in the app; Ano is an overview, not a
grid). Still to confirm with the community before launch: the final Louvor
positions, who leads each ministry, and which groups exist.

**Slice 5 — Communication**
- **Mídia e Comunicação:** one ministry with one leadership, or two ministries
  sharing one area?
- Who posts announcements: only its **leaders**, or also team **members**?
- Final list of **media positions**.
- Which changes create an **automatic announcement** (event cancelled, time
  changed, location changed…) and who receives each one?
- Public agenda: which locations appear to visitors?

**Slice 6 — Notifications**
- Which emails, and when: on assignment, the day before (at what time?), on
  cancellation?
- Can a person turn emails off?
- **Login code by SMS?** Only if people struggle with the email code. It needs
  a paid SMS provider (Twilio: about US$ 0.06 per SMS to Brazil + a sender
  number), a migration to link logins by phone, and a phone field on
  `/entrar`. Decided 2026-10-18: email only for now (R$ 0/month).

**Slice 7 — Comfort**
- Default theme for new users: Claro, or follow the phone (Sistema)?
- Is 1 GB of file storage enough, or should audio always be a link?

**After the roadmap (only if real use asks for it)**
- **Realtime refresh** (others' changes appear without waiting up to 5
  minutes) and **read-only offline** (last pages seen, without signal). Both
  are add-ons on top of the current design; estimates in DECISIONS
  2026-10-18. Offline editing is not planned.

## Why this order
- **1.5 before 2:** the app is only useful when people can open it on their
  phones. Going online early also catches deploy problems while the app is
  small.
- **2 before 3:** today the program and the team only come from seed data.
  Leaders must be able to plan next Saturday themselves before anything else
  is worth adding.
- **Celebrations and the year (3) before people (4):** the month grids of
  Slice 4 need a celebration on every Saturday to have columns, and the
  leadership plans the year at its start.
- **Areas (4) before communication (5):** the permission rules by ministry are
  the foundation that announcements also use ("who can post", "Para você").

## Slice 1.5 — Online
Steps and "Done when" checks: `docs/SPEC-1.5.md`.
