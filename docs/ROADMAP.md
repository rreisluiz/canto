# Roadmap — slices

A **slice** is a thin, complete piece of the app that works end to end and
can be used by real people. Each slice has its own SPEC with steps and
"Done when" checks. Finish and use one slice before specifying the next in
detail: real use changes the plan.

| Slice | Goal | Who it serves | Size |
| --- | --- | --- | --- |
| **1 — Celebração end to end** | Login, calendar list, celebration with Agora/A seguir, Minhas escalas | Members (read + confirm) | 1 day ✔ |
| **1.5 — Online** | Deploy to Vercel + production Supabase + Gmail SMTP for magic links | Everyone can open it on the phone | 1–2 h |
| **2 — Planning a celebration** (`docs/SPEC-2.md`) | Create events (with recurrence), edit the program, pick songs, assign people with warnings, copy for WhatsApp | Leaders, weekly | 1–2 days |
| **3 — Ministry areas** | Louvor area (month/year grid, repertoire, team), Escalas gerais grid, Pessoas + Ministérios e grupos | Louvor and other leaders, admin | 2 days |
| **4 — Communication** | Mídia e Comunicação area, Avisos (targeted), public Agenda with "Reservado" | Comms team, visitors | 1–2 days |
| **5 — Notifications** | Daily cron: assignment and day-before emails, cancellation notices; keeps Supabase awake | Everyone | 1 day |
| **6 — Comfort** | Attachments upload, comments, dark mode switch, PWA install, settings screens | Everyone | as needed |

## Between slices (the routine)

1. **Finish:** all "Done when" checks pass; `lint`, `typecheck`, `test`,
   `build` green; committed.
2. **Status:** in Claude Code: *"Write docs/STATUS.md: what was built, what
   differs from the SPEC, current tables and routes, open problems."*
3. **Use it:** at least one real Saturday (or a test with 2–3 leaders). Write
   down what felt wrong.
4. **Next SPEC (in the Claude project chat):** bring `docs/STATUS.md`,
   `CLAUDE.md` and your notes; answer that slice's open questions below; the
   new `docs/SPEC-N.md` is written from what really exists.
5. **Check the SPEC against the code (in Claude Code, plan mode):** *"Read
   docs/SPEC-N.md and check it against the code; list anything that doesn't
   fit before we start."* Fix the SPEC, update "Current milestone" in
   `CLAUDE.md`, then `/feature N.0`.

The repository is the **single source of truth**. Copies elsewhere (the
Claude project) are refreshed at step 4.

## Open questions (answer before the slice starts)

**Slice 1.5 — Online**
- Which Google account sends the login emails? (A community account, not a
  personal one, survives people changing roles.)
- The address: `canto-epopeia.vercel.app` or another name?
- Who are the first 3–5 real users to invite?

**Slice 2 — Planning a celebration**
- Are the seed template times right? (They came from one Saturday of the old app.)
- What happens in the **Momento CASA**? (Its name and type in the program.)
- Who can create a **Celebração**: any leader, or only admin? (Other events: any leader.)
- **States** for an event / celebration / schedule (developer's idea): draft,
  published, historical…? Today everything a member may see (RLS
  visibility) counts as published, so the "Celebração" tab can show a
  program that is still being planned.
- The real list of **locations** and of **event categories**, and the default
  visibility of each.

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

**Slice 6 — Comfort**
- Default theme for new users: Claro, or follow the phone (Sistema)?
- Is 1 GB of file storage enough, or should audio always be a link?

## Why this order
- **1.5 before 2:** the app is only useful when people can open it on their
  phones. Going online early also catches deploy problems while the app is
  small.
- **2 before 3:** today the program and the team only come from seed data.
  Leaders must be able to plan next Saturday themselves before anything else
  is worth adding.
- **Areas (3) before communication (4):** the permission rules by ministry are
  the foundation that announcements also use ("who can post", "Para você").

## Slice 1.5 — Online (short checklist)
1. Create a second Supabase project `canto-prod` (São Paulo region); link it
   and run `npx supabase db push` (no seed; add real people instead).
2. Auth → SMTP settings: Gmail with an **app password** (Google account →
   Security → 2-step verification → App passwords). Set the Site URL and
   redirect URL to the Vercel address.
3. Vercel → New project from the GitHub repo; env vars
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   (prod values). `NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN` **not set** in production.
4. Add yourself and 2–3 real leaders in `people` (SQL editor or a quick
   admin script) and log in with a magic link from your phone.
