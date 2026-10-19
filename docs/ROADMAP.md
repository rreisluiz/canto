# Roadmap — slices

A **slice** is a thin, complete piece of the app that works end to end and
can be used by real people. Each slice has its own SPEC with steps and
"Done when" checks. Finish and use one slice before specifying the next in
detail: real use changes the plan.

| Slice | Goal | Who it serves | Size |
| --- | --- | --- | --- |
| **1 — Celebração end to end** | Login, calendar list, celebration with Agora/A seguir, Minhas escalas | Members (read + confirm) | 1 day ✔ |
| **1.5 — Online** (`docs/SPEC-1.5.md`) | Deploy to Vercel + production Supabase + Gmail SMTP for login codes + daily health cron + home-screen icon | Everyone can open it on the phone | 1–2 h ✔ |
| **2 — Planning a celebration** (`docs/SPEC-2.md`) | One navbar by access; one calendar where leaders create events (recurrence, private events, guests); edit the program, pick songs, assign people with warnings; "Mensagem com …" / "Louvor com …" on the card; copy for WhatsApp | Leaders, weekly | 2–3 days ✔ (built, deploy pending) |
| **3 — Ministry areas** | Louvor area (month/year grid, repertoire, team), Escalas gerais grid, Pessoas + Ministérios e grupos | Louvor and other leaders, admin | 2 days |
| **4 — Communication** | Mídia e Comunicação area, Avisos (targeted), public Agenda with "Reservado" | Comms team, visitors | 1–2 days |
| **5 — Notifications** | Assignment and day-before emails, cancellation notices (extends the 1.5 daily cron) | Everyone | 1 day |
| **6 — Comfort** | Attachments upload, comments, dark mode switch, settings screens | Everyone | as needed |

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

**Slice 3 — Ministry areas**
- Final **Louvor positions** (Ministração, Vocal, Teclado, Violão, Baixo?, Bateria?).
- Who leads each ministry today?
- Which **groups** exist (Liderança geral, pequenos grupos…)?
- Is a **year view** of the Louvor schedule really used, or is month enough?

**Slice 4 — Communication**
- **Mídia e Comunicação:** one ministry with one leadership, or two ministries
  sharing one area?
- Who posts announcements: only its **leaders**, or also team **members**?
- Final list of **media positions**.
- Which changes create an **automatic announcement** (event cancelled, time
  changed, location changed…) and who receives each one?
- Public agenda: which locations appear to visitors?

**Slice 5 — Notifications**
- Which emails, and when: on assignment, the day before (at what time?), on
  cancellation?
- Can a person turn emails off?
- **Login code by SMS?** Only if people struggle with the email code. It needs
  a paid SMS provider (Twilio: about US$ 0.06 per SMS to Brazil + a sender
  number), a migration to link logins by phone, and a phone field on
  `/entrar`. Decided 2026-10-18: email only for now (R$ 0/month).

**Slice 6 — Comfort**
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
- **Areas (3) before communication (4):** the permission rules by ministry are
  the foundation that announcements also use ("who can post", "Para você").

## Slice 1.5 — Online
Steps and "Done when" checks: `docs/SPEC-1.5.md`.
