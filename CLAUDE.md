# CLAUDE.md — Canto (Epopeia)

What Claude Code needs to work here. Keep it short and current: update it when
a decision changes. `docs/README.md` says which document answers what.

**Read first:** `docs/STATUS.md` (where we are), `docs/ARCHITECTURE.md` (how
the code is organized), then `docs/DATABASE.md` and `docs/FEATURES.md` for the part you
touch. `docs/v1/` is history, never a task; the long description of version 1's
rules is `docs/v1/PROJECT-V1.md`.

## What we are building

**Canto** is a web app (PWA) for the **Epopeia** Seventh-day Adventist
community: the year's agenda, the program and the team of each Saturday,
communication, and a public side with **Canto Diário** (texts by people of the
community). An *epopeia* is divided into *cantos*; *canto* is also a song, and
the quiet corner of a home.

**The principle behind every choice (developer):** communication and sharing,
without absolute control. The app serves the unity and well-being of the
community. So it **shows and warns, it doesn't block**: missing people, clashes
of space and overlapping times are said with what and where, and the person
decides.

About 10 people manage it; many others use mostly WhatsApp. Nothing crucial may
depend on a gesture, on knowing apps, or on signing in to say yes.

## Configurable content, fixed behavior

- **Data, edited in the app:** ministries and their positions (with how many
  people), event categories, spaces, program models and item types, worship
  groups and formats, sermon series, reminders, and every text of the public
  page.
- **Code (enums):** roles, visibility, status, access areas and levels.
- Don't add behavior flags without asking. The ones there are: `is_worship`,
  `ministries.area`, `ministries.serves`, `positions.is_sermon`,
  `positions.slots`, `needed_position_id`, `needs_song`, `fixed_time`.
- Pickers are search + select + "Adicionar '…'": never a dead end.

## Who can do what

| Who | Can |
| --- | --- |
| `admin`, **Administração técnica** (Luiz) | Everything |
| `director`, **Direção** (Alexandre Nascimento) | The whole community side: agenda, celebrations, escalas, people, communication, public texts, models, reminders. **Not** roles, "Quem pode o quê", ministries' structure, lists, emails, storage |
| Leader (`ministry_members.is_leader`) | Plans the agenda, books spaces, sees the whole Saturday; changes only their own ministry's part |
| `secretary` | Registers people and contacts |
| `member` | Reads, answers escalas, comments, own profile |
| Extra access (`access_grants`) | One area (agenda, celebrations, sermon, schedules, repertoire, communication, texts, people) at Ver, Editar or Publicar |
| Visitor | Public page, open agenda, Canto Diário |
| Reader (login, not in `people`) | Only comments on a text |

- `is_admin()` means **either** administration. For something only the
  technical one may do, use `can_configure(part)` / `canConfigure`. The
  director's list is `DIRECTOR_CONFIGURES` in `lib/domain/access.ts` **and**
  `can_configure` in SQL: change both.
- A Saturday with a **coordinator** has its order and times changed by that
  person and the administration; without one, by any leader.
- **RLS enforces it**, the UI only explains it. Every table has RLS in the
  migration that creates it. RLS filters rows, not columns: for visitors use a
  function with chosen columns.

## Rules of the domain

- **Visibility** of events: Público, Membros, Liderança (`team`), Ministério. Of
  program items: Público, Membros, Equipe. What I can't see but takes a place
  shows as **"Reservado"** (time and place, nothing else).
- **Proposal** = `events.proposed_at` not null. Only who plans sees it; no
  escalas, no avisos, no emails. **Every query of events for members, jobs or
  pickers needs `.is("proposed_at", null)`.**
- **Fixed celebrations**: `ensure_fixed_events()` keeps one event per Saturday
  until the end of next year. They are cancelled, never deleted.
- **Two texts per item**: `description` is public; `program_item_notes`
  ("Apontamentos") is the team's, never public.
- **The preacher is read from the escala** (position `is_sermon`), never typed.
- **Songs are linked, never copied.** A key or note for the day lives in
  `program_item_songs`.
- **Moving an item proposes new times** (`flowTimes`); a person confirms.
- **Avisos**: written by Mídia's leaders, who was given that area, and the
  administration. Automatic ones come from triggers, only for changes that could
  send someone to the wrong place or time.
- **Emails** go through `email_outbox`; at most 400 a day; each kind can be
  turned off in Meu perfil.
- **A closed ata never changes**: use an adendo.
- **Names in public:** the preacher and the worship group, yes (developer,
  2026-10-18). Any other name only with that person's consent
  (`public_author_at`). Phones and emails, never (LGPD).
- **WhatsApp**: we write the text and open `wa.me`; a person sends it.

## Out of scope (don't build unless asked)

Paid WhatsApp API, chat or realtime, finances, attendance, multi-church,
automatic escalas, native apps, offline mode, form builder, task manager for
decisões, news from other sources. **R$ 0/month**: never add a paid service, and
explain any new dependency.

## Stack and its traps

Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript strict, Tailwind
v4 + shadcn (Radix), Supabase, Zod, date-fns, Vitest, Vercel.

- `proxy.ts` is Next 16's middleware. It refreshes the session and sends a
  visitor from `/` to `/epopeia`. It is not the authorization.
- Each page calls `requirePerson()` and `getAccess()`; what reads cookies, the
  address or the clock goes inside `<Suspense>`.
- A public page that shows dates needs `await connection()` first.
- Every Server Action that writes ends with `refresh()`, or with
  `refreshWithAgenda()` when visitors may see the change.
- An embed from `events` to `ministries` must say which relation:
  `ministries!visibility_ministry_id(name)`.
- Dates only through `lib/domain/time.ts` (São Paulo; the database is UTC).
- The secret key is used only in `lib/supabase/admin.ts`: invites, emails and
  the daily job.
- Two files must not differ only by capital letters (Windows).
- The dev server sometimes keeps old modules after moving files: stop it,
  delete `.next/dev`, start again.
- `?agora=10:05` on a celebration pretends the time (dev only).

## Design

Rules: `docs/DESIGN.md`; how to build a screen: the `canto-ui` skill.
**Tokens only**, never a hex value, so dark theme works by itself. Change
`design/tokens.css` first, then copy the block into `src/app/globals.css`.
Marcellus names (themes, texts), Ysabeau Office 800 guides (days, hours, titles,
people, buttons).

## Language

- Code, comments, commits and docs in clear, simple English. Everything a user
  reads in pt-BR, in `src/i18n/pt-BR.ts`.
- **Celebração** (never "Culto"), **Programa**, **Mensagem** (the Saturday's
  sermon), **Canto Diário** (public texts), **Escalas**, **Avisos**, **Áudio**,
  **Vem pra Poltrona**, **Guardar** (never "Salvar").
- Sentences and commas instead of " · ". No em dashes.
- `sábado, 17 de outubro`, `10:03`.

## How to work in this repo

1. **Never merge or push to `main`**: it is a production deploy, and the
   developer does it with the guide in `docs/deploy/`. Work on the thread's
   branch, pull request into **`v2`**.
2. **Never touch `canto-prod`.** A migration on dev needs the developer's yes.
3. Plan before coding anything bigger than a small fix, and wait.
4. Schema only by a **new** file in `supabase/migrations/`, RLS in the same
   file. Then `npm run db:types`.
5. Business rules are pure functions in `src/lib/domain/`, with tests. Only
   there: no component or E2E tests.
6. Before "done": `lint`, `typecheck`, `test`, `build`, and report the results.
   After a policy change, both `scripts/check-*.mts`.
7. Decisions go in `docs/DECISIONS.md` with the **why**; a changed rule, here;
   what production needs, in `docs/deploy/`, in the same commit.
8. The developer is a native Portuguese speaker learning English: explain the
   *why* in clear, simple English and point out mistakes in their English
   kindly.

## Commands

```
npm run dev | build | lint | typecheck
npm test                                  # vitest, domain only
npm run db:types                          # types from the dev database
npx supabase db push                      # migrations on dev (ask first)
npx supabase start                        # a local database (Docker)
node --env-file=.env.local scripts/check-rls.mts      # who can do what, part 1
node --env-file=.env.local scripts/check-access.mts   # part 2
node scripts/make-icons.mjs               # app icons
```
Test logins: `.claude/test-users.local.md` (never committed). Never
`--include-seed` or `config push` on production.
