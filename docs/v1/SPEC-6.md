# SPEC — Slice 6: "Notifications"

Goal: people learn about their escalas **without opening the app**: a
morning email when they have new escalas or serve tomorrow, an immediate
email when something they serve in is cancelled or moved at short notice,
and avisos by email when the communication team chooses. Leaders get a
short summary of what is still missing before Saturday. Everyone can turn
each kind off. Cost stays R$ 0.

Starting point: `docs/STATUS.md` (end of Slice 5). Read `CLAUDE.md` first.
Build on the branch `slice-6` with `/feature 6.N`.

Written on 2026-10-19, after Slices 3 and 4 were built and **before Slice
5**, together with SPEC-5 and SPEC-7 (the developer asked for all remaining
specs at once). Routine step 6 matters: check the names Slice 5 creates
(`announcements`, the system avisos, the Mídia area) against the code first.

## What already exists (from Slices 1.5–4)

- `/api/health`, the **daily cron** (Vercel, `0 10 * * *` UTC today): checks
  `Bearer ${CRON_SECRET}`, keeps Supabase awake and runs
  `ensure_fixed_events()`.
- The community **Gmail** sends login codes and invites through Supabase's
  custom SMTP (app password; PRODUCTION.md, the `535` lesson).
- `src/lib/supabase/admin.ts`: the only place with `SUPABASE_SECRET_KEY`
  (server-only, Slice 4 invites).
- `personAccessState` (Sem acesso · Convidado · Ativo), `people_access()`
  (last sign-in), `programReadiness` / "Falta para…", `celebrationState`.
- Meu perfil (`/perfil`): each person edits their phone and photo;
  `people_guard` decides the columns.
- Event actions in `src/lib/actions/events.ts`: `updateEvents`,
  `cancelEvents`, `reactivateEvent`, `deleteEvents`.

## Decisions taken for this slice (change them here if you disagree)

| Question (ROADMAP) | Decision |
| --- | --- |
| Channel | **Email only.** SMS needs a paid provider (decided 2026-10-18); web push stays "after the roadmap". |
| How emails are sent | The **same community Gmail account**, through SMTP with an app password, from the app's server with `nodemailer` (one new dependency: Node can't speak SMTP alone, and it is the standard library for it). Server-only env vars `GMAIL_USER`, `GMAIL_APP_PASSWORD` (the same app password as Supabase's SMTP, or a second one for the same account). Gmail allows about 500 emails a day **including the login codes**, so the app stops at **400 a day** and leaves the rest for the next run. |
| Reliability | Every email goes into an **outbox table** first, then is sent. A failure stays there and is retried by the daily job (3 tries). Nothing is lost if Gmail is down for a moment, and the admin can see what was sent. |
| Who writes the outbox | Only **server code with the secret key** (`admin.ts`): the cron route and Server Actions, after the action itself passed RLS. The table has RLS with read for the admin only and no write policies. Why: the cron has no session, and recipients' emails must be read across people anyway; one server-only path is simpler than a security-definer function that guesses its caller. |
| When | **One daily job at about 08:00**: the existing `/api/health` cron moves to `0 11 * * *` UTC (08:00 in São Paulo; Hobby crons fire within the hour). It sends the **morning digest** to each person: new escalas since the last digest, removed escalas, and "Amanhã você serve" for tomorrow's escalas. One email per person per day at most for these. |
| What can't wait for tomorrow | **Immediate** emails (sent right after the change, inside `after()` so the leader's screen doesn't wait): an event the person **serves in** (an escala not declined) is cancelled, rescheduled, moved or deleted **within the next 72 hours**; also reactivated within 72 h. Plus avisos marked "Também enviar por e-mail". |
| Leaders | The morning job sends each ministry leader, **two days before** each celebration, "Falta para sábado" for **their** ministry: open positions, pending answers, declined people. Only when something is missing; nothing for a draft no one has touched. |
| Who receives emails | Only **Ativo** people (logged in at least once, `personAccessState`) and **active**. People without login or only invited get nothing: they never agreed to emails, and leaders reach them by WhatsApp (Slice 2 links). |
| Opt-out | Per kind, in **Meu perfil › Notificações** (`/perfil`): Escalas (digest), Lembretes (tomorrow), Mudanças urgentes, Avisos, Resumo para líderes (leaders only). All on by default. Every email ends with a link there. |
| Dev | `EMAIL_MODE=log` (the default when unset): nothing leaves the computer; the outbox fills and the admin page shows each email as it would arrive. `EMAIL_MODE=smtp` only in prod (and for one manual test). |
| Format | Plain, readable HTML (the tokens' light colors inline, a serif title, system fonts) **plus** a text version. No images, no tracking pixels, no link tracking. Names are escaped. |
| One cron, several tasks | `/api/health` keeps its name (Vercel and `CRON_SECRET` are already set up for it) and runs the tasks in order, each in its own `try/catch`, so one failure doesn't stop the others. |

## Out of this slice
SMS, web push, WhatsApp API, read receipts, open or click tracking, emails
to people without login, digest frequency settings (daily is fixed), emails
for comments or attachments (Slice 7).

---

## Step 6.0 — Schema (one migration)
- `email_outbox`: person_id, to_email (copied when enqueued), kind
  (`digest | reminder | urgent | announcement | leader_summary | test`),
  dedupe_key (unique), subject, html, text, status (`pending | sent | failed
  | skipped`), attempts, scheduled_for, sent_at, last_error, created_at.
  RLS on, select for `is_admin()` only, no insert/update policies (the
  secret key bypasses RLS).
- `people.email_prefs jsonb not null default` all true:
  `{ "escalas": true, "lembretes": true, "urgentes": true, "avisos": true,
  "lideranca": true }`; `people_guard` lets a person change it on their own
  row (like phone and photo).
- `people.last_digest_at timestamptz` (what "new since the last digest"
  means; null = since 24 h ago).
- `announcements.send_email boolean default false`, `emailed_at`.
- A view or function the cron uses for "escalas created or removed since":
  removed escalas need a trace, so `assignment_log` (person, event, position,
  action `added | removed`, at), filled by a trigger on `assignments`
  (insert and delete). RLS: admin read only.

**Done when:** `db push` on dev; a member changes their own prefs and
nobody else's.

## Step 6.1 — Domain functions + tests
- `digestFor(person, added, removed, tomorrow, prefs)` → null (nothing to
  say) or the digest content; an escala added and removed between two
  digests says nothing.
- `urgentFor(change, person, now)` → only within 72 h and only for people
  serving in that event (declined people don't count).
- `leaderSummaryFor(leader, ministry, event, readiness)` → null when nothing
  is missing.
- `renderEmail(kind, content)` → `{ subject, html, text }` in pt-BR, e.g.
  "Suas escalas · sábado, 31 de outubro" / "Cancelado: Ensaio do louvor
  (hoje, 14:30)" / "Falta para sábado · Louvor".
- `canReceive(person, kind)` → Ativo + active + email + pref on.
- `dailyBudget(sentToday, cap = 400)`.

**Done when:** tests cover nothing new (no email), a removed and a new
escala in the same digest, the 72 h boundary, opt-out per kind, a person
without login and a Convidado, the daily cap, and HTML with names that need
escaping (`<`, `&`).

## Step 6.2 — Transport and outbox
- `src/lib/email/transport.ts` (`server-only`): `log` writes to the console;
  `smtp` uses `nodemailer` with `GMAIL_USER` and `GMAIL_APP_PASSWORD`. Never
  logs the password.
- `src/lib/email/outbox.ts` (`server-only`, uses `admin.ts`): `enqueue(rows)`
  (ignores a repeated `dedupe_key`) and `sendPending(limit)`: takes pending
  rows due now, sends, marks `sent`, or increments `attempts` (after 3,
  `failed` with the error), within the daily budget.
- `.env.example`: the three variables with comments. `docs/PRODUCTION.md`:
  the Gmail account now sends app emails too; changing the Google password
  breaks both (the `535` lesson).

**Done when:** in `log` mode an enqueued test email shows in the console and
becomes `sent`; a forced failure is retried and ends `failed` after 3 tries.

## Step 6.3 — The daily job (`/api/health`)
`vercel.json`: schedule `0 11 * * *`. In order, each in its own try/catch
with a log line:
1. `ensure_fixed_events()` (also the keep-alive query).
2. Build and enqueue **digests** (`dedupe_key = digest:<person>:<date>`)
   and update `last_digest_at`.
3. Enqueue **leader summaries** for celebrations two days ahead
   (`summary:<leader>:<ministry>:<event>`).
4. Enqueue avisos with `send_email` whose `publish_at` has arrived and
   `emailed_at` is null (scheduled avisos).
5. `sendPending()` within the budget.
Returns `{ ok, created, emails: { digest, leader_summary, … }, errors }`
for Vercel's cron logs.

**Done when:** calling the route by hand on dev (with the secret) twice in
a row enqueues each digest once; the answer shows the counts.

## Step 6.4 — Immediate emails
- In `updateEvents` (date, time or location changed), `cancelEvents`,
  `reactivateEvent` and `deleteEvents`: after a successful change, read
  (before the delete, for `deleteEvents`) the people serving, enqueue
  **urgent** emails for those within 72 h
  (`urgent:<person>:<event>:<kind>:<minute>`), then `sendPending()` inside
  `after()`.
- Avisos: the editor gets **"Também enviar por e-mail"** (Membros and
  Direcionado; never Público, which has no address list). On publish, each
  recipient who allows avisos gets one email; `emailed_at` prevents a second
  send on edit. A scheduled aviso is emailed by the daily job (6.3).

**Done when:** cancelling tomorrow's rehearsal sends Victor an email at once
(seen in `log` mode); cancelling one 10 days ahead sends nothing; an aviso
with the box ticked is emailed once.

## Step 6.5 — Preferences (Meu perfil › Notificações)
- A section on `/perfil`: toggles per kind with one line each explaining
  what it sends; "Resumo para líderes" only for leaders. Saves on change
  ("Salvo"), like the team checkboxes.
- A line at the top: "Os e-mails vão para {email}. Para mudar o e-mail,
  fale com a secretaria." (Secretaria and admin edit emails, Slice 4.)
- Every email's footer links to `/perfil#notificacoes`.

**Done when:** Victor turns off Lembretes and the next run sends him no
"Amanhã você serve", while the digest still arrives.

## Step 6.6 — Admin: e-mails sent (`/gestao/configuracoes/emails`)
- A card on the Configurações hub. Last 100 outbox rows: time, person, kind,
  subject, status (icon + word), error; filter by status; open one to see
  its HTML and text as sent.
- "Reenviar" on failed ones; "Enviar e-mail de teste para mim" (kind
  `test`).
- Today's count against the 400 budget.

**Done when:** the admin sees today's digests and can resend a failed one.

## Step 6.7 — Polish, check, status, deploy guide
Check the emails in Gmail on a phone (dark and light mode of the mail app),
`lint` / `typecheck` / `test` / `build`, `check-rls.mts` all ✓ (outbox,
log and prefs added). Update `CLAUDE.md` (notification rules, env vars),
`docs/DECISIONS.md`, `docs/ROADMAP.md` (Slice 6 ✔), the Slice 6 section of
`docs/STATUS.md`, `docs/PRODUCTION.md`, and `docs/deploy/SPEC-6-DEPLOY.md`:
migration, Vercel env vars (`GMAIL_USER`, `GMAIL_APP_PASSWORD`,
`EMAIL_MODE=smtp`), the cron schedule change, and a smoke test that sends
one test email to the developer only.

**Done when:** every check passes on dev and the deploy guide is complete.
