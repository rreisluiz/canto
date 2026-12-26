# Decisions log

Newest first, each with its **why**. This log starts with the new direction of
2026-12-26. Everything decided before is in `docs/v1/DECISIONS.md`; the ones
that still hold are listed in `docs/v1/README.md`. A code comment that says
"DECISIONS 2026-10-…" means the v1 log.

## 2026-12-26 — Next.js 16.4.2 to 16.5.3, in a step of its own (developer)
- **What:** `next` and `eslint-config-next`, exact versions. No code changed.
- **Why:** 16.4.4 and older have seven moderate advisories, several about cached
  pages, which we use (`cacheComponents`). `npm audit --omit=dev` finds nothing
  now; what is left is in development tools and never reaches the site.
- **Why alone:** if a page breaks, the cause is clear, and undoing it is one
  revert.

## 2026-12-26 — A save that can't reach the server is an answer, not an error page
- **What:** `useAction` and the forms where people write call Server Actions
  through `attempt()` (`src/lib/attempt.ts`). Small controls (photo, theme,
  phone, email switches, a few "Excluir") still don't: use it when touching them.
- **Why:** with no internet the call throws, Next showed the error page in place
  of the form, and the words typed were gone. The check-up lost a whole text of
  the Canto Diário this way. Now the form stays, says it wasn't kept, and the
  person tries again. It is not an offline mode: nothing is queued.

## 2026-12-26 — Visitors see when the program begins (developer)
- **What:** Saturdays start at 09:00 for the team and at 10:00 for visitors.
  `starts_at` stays the team's; `arrival_minutes` is the difference, edited in
  the Saturday's model and on each celebration.
- **Why not the first public item:** that is the instrumental music at 09:55.
- **Why minutes and not a second time:** moving the event moves both.

## 2026-12-26 — A live screen, and the stage's TV (developer)
- **What:** a full page to follow the program during the celebration, and one
  for the TV on the stage: the projection, and beside it the countdown.
- **"Começar o próximo" instead of only the planned clock** (developer). Why: a
  celebration rarely keeps to the minute, and a wrong "Agora" is worse than
  none. Whoever serves in Mídia that day may tap too: they are at the notebook.
- **Quick changes kept apart from the program** (developer asked to adjust it
  when there are delays). Why: during the celebration nobody should fear
  breaking the plan, and the public page and the escalas keep the agreed times.
  The app shows the delay and where it fits; a person decides what to shorten.
- **Asked every 3 seconds, not realtime.** Why: two or three screens for three
  hours a week; the countdown runs in each browser, so only taps travel.
- **The browser's screen sharing instead of Holyrics.** Why: it copies any
  program that projects and has no setup in Holyrics. Holyrics has an API for
  text and countdowns if we need it later (github.com/holyrics/API-Server).
- **Sizes are changed on the TV itself.** Why: only someone on the stage can say
  whether the letters are readable.
- **Before the program begins the TV says only "Começa em"** (developer). Why:
  who comes early sees it, and the team's preparation isn't for them.

## 2026-12-26 — Canto's logo is its name; Epopeia's logo goes beside it (developer)
- **What:** the symbol we had (the Λ of Marcellus over Epopeia's three dots) is
  gone. Canto is written CΛNTO, and the community's own logo accompanies it.
- **Why:** our symbol was their logo with another letter, so it looked like the
  community's logo changed. A different symbol for Canto was drawn in ten ways
  and set aside: the app belongs to the community, it doesn't need one.
- Epopeia's logo was redrawn over the community's flyers, because nobody has the
  original file. If it appears, replace the paths in `components/Logo.tsx`.
- Icons and the share image have new file names, for the reason below.

## 2026-12-26 — The community's day, address and Instagram on the public page (developer)
- **What:** after the next Saturdays, and in the footer of every public page.
  New keys `service_time` and `instagram` in `site_texts`; the address existed,
  empty. Migration `20261226100900` fills the three from the flyers.
- **Why texts and not code:** they change without a developer, like every other
  text of that page. The migration only writes where nothing was written.

## 2026-12-26 — The phone's top bar is dark in Gestão, with a gold line (developer)
- **What:** petróleo-noite in Gestão, light in Meu canto, a 3 px gold line under
  both.
- **Why:** the line makes clear where the menu ends and the page starts. The dark
  bar matches the Gestão menu on computers, so the color says which side of the
  app this is.

## 2026-12-26 — A new drawing of the app icon gets a new file name
- **What:** `public/icons/canto-*.png` replaces `icon-*.png`. The drawings are
  the same approved ones, already in production.
- **Why:** the new logo had been saved over the old file names. Since Chrome 144
  an installed app only looks for a new icon when the manifest or the icon's
  address changes, so phones that had Canto installed could keep the old logo.
  Source: developer.chrome.com, "A better way to update your web apps".

## 2026-12-26 — First corrections after the developer used the live app
- **"Meu canto | Gestão" on phones.** The switch was only in the computer's side
  menu, so on a phone nobody could reach Gestão. The approved drawings show
  Gestão on phones but not the way in, and nobody noticed: the pages had been
  checked by opening their addresses, not by walking to them.
- **Computer layout from 960 px.** Why: "site para computador" on a phone is 980
  px wide and got the phone's layout.
- **Bottom bar: full block, thick top border** (developer), instead of the
  papyrus pill.
- **More motion on public pages, brief in Gestão** (developer): public pages
  should be pleasant; Gestão is work, and motion there only confirms.
- **One element for the state of an item** (developer), `StateBar` and
  `StateTag`: to be sure something was published or is being edited.
- **The celebration moves while it happens** (developer): the sense that time
  passes. It follows the clock; there is no realtime connection.
- **Avisos in Gestão show "Editar" and "⋯"**: four buttons in each row broke the
  layout on phones and were not in the drawings.

## 2026-12-26 — Straight to production, without trying it on dev first (developer)
- **What:** the nine migrations and the code go to production following Part 2
  of `deploy/V2-DEPLOY.md`; the developer was away from the
  computer, so Claude Code ran it through the Supabase connector, with the
  developer approving on the phone the two that Supabase asks about.
- **Why:** the developer's choice between three ways offered; the reason wasn't
  written. What replaced the trial on dev: production's structure compared
  with the rehearsed one before and after, and a copy of the data in the schema
  `backup_20261226`. That copy undoes a bad conversion, but it isn't a backup
  outside Supabase.
- **Worth knowing:** migrations 3 to 9 ran in one transaction. The history table
  was then corrected to the names of the files, so `db push` doesn't repeat
  them.

## 2026-12-26 — The whole direction is built at once (developer)
- **What:** Slices 8 to 14 were built in one thread and enter `v2` in one pull
  request, instead of one step per thread.
- **Why:** the developer asked for a working version with everything drawn.
  From here on the normal rule returns: one step per thread.

## 2026-12-26 — Two levels of administration (developer; the split is ours)
- **What:** `admin` is the technical administration (Luiz); the new role
  `director` is the Direção (Alexandre Nascimento). The director sees and runs
  the whole community side. Roles, "Quem pode o quê", ministries' structure,
  lists and system pages stay with the technical one.
- **Why:** the developer asked for two levels without listing the limits. The
  line we drew: what can hurt people's access or break the app is technical;
  what happens in the community is the director's.
- **Easy to change:** `can_configure` in SQL and `DIRECTOR_CONFIGURES` in
  `domain/access.ts`.
- `is_admin()` now means either of them, so no rule of version 1 had to be
  written again; the few technical ones ask `can_configure`.

## 2026-12-26 — Points and warnings, never blocks
- **What:** missing people, songs or theme, clashes of space and of time are
  shown, and publishing or escalar stays possible.
- **Why:** the developer's principle: Canto serves the unity of the community,
  it doesn't control it. A tool that refuses creates arguments; one that shows
  lets people talk.

## 2026-12-26 — A new time is proposed, not applied
- **What:** when an item moves or gets longer, the app works out the other
  times and asks. "Hora fixa" items never move.
- **Why:** moving the sermon because the offertory grew is a decision for a
  person.

## 2026-12-26 — The personal link answers for one escala only
- **What:** a random token for one person, event and ministry. It shows the
  first name and that day, accepts an answer and a recado, and closes after
  the event. The table that holds the tokens can't be read, not even by
  leaders, who only get the link they send.
- **Why:** most people live in WhatsApp and won't sign in to say yes. Whoever
  gets a forwarded link can at most answer for that day, and the person can
  change it.

## 2026-12-26 — Names in public only with consent
- **What:** a text is signed with name and photo only if the person turned it
  on in Meu perfil; without it the text goes out unsigned. Readers
  agree before commenting, and comments wait for approval.
- **Why:** LGPD treats religious conviction as sensitive data (art. 5, II and
  11). It can be turned off any time.

## 2026-12-26 — Comments with an email code, no Google login yet
- **Why:** Google login needs a Google Cloud project and its credentials, which
  only the developer can create. The email code does the same job, and
  comments start closed anyway.

## 2026-12-26 — Visitors read chosen columns
- **What:** `anon` lost the full SELECT on `events` and `program_item_songs`.
- **Why:** found while testing: the rule let a visitor read the row of a public
  event straight from the API, with the leadership's observations in it. RLS
  filters rows, not columns. The pages never used it; they use functions.

## 2026-12-26 — "Folha" instead of printing the page
- **What:** `/celebracoes/[id]/folha` is an A4 page, in two versions.
- **Why:** the printed page of the app carried what the team must not hand
  out. Two sheets make the choice visible before printing.

## 2026-12-26 — "Guardar", and no middle dots
- **What:** the button is "Guardar" everywhere; lists of facts use commas and
  sentences instead of " · ".
- **Why:** plain words read better aloud and for whoever isn't used to apps.

## 2026-12-26 — SPEC-9's two open questions, with our defaults
- Both administrations read every ata, and the page says so.
- Any leader publishes the agenda. A member books spaces only when given the
  area Agenda. The rule is one function, `can_book_spaces()`.

## 2026-12-26 — The design is merged with the December one (developer)
- **What:** same colors, same two typefaces. Marcellus gives names; Ysabeau
  Office 800 guides (days, hours, page titles, people, buttons), in big sizes.
  The symbol goes before the written name.
- **Why:** the December design was easier to read at a glance, the current one
  has the identity. Marcellus has a single weight and a forced bold deforms
  it, so the emphasis comes from the other typeface.
- Changes "symbol and name never side by side" of the design approved earlier
  the same day.

## 2026-12-26 — The agenda has four views (developer)
- **What:** Lista, Semana, Mês and Ano, above all for management. Built in
  Step 9.3; today there is no month.
- **Why:** each answers a different question: what comes next, when a space
  is free, how a month balances, how the year is spread.

## 2026-12-26 — `v2` is the integration branch (developer)
- **What:** `v2` starts from `main`; every step enters it by pull request.
  `main`, and so the site online, changes only when the developer decides.
- **Why:** the new menu and design touch every screen. Merging slice by slice
  into `main`, as in v1, would leave the site half new and half old.

## 2026-12-26 — Docs reorganized: v1 is history (developer)
- **What:** the specs, status, roadmap, design, setup guide, decisions and
  deploy guides of Slices 1–7 moved to `docs/v1/`, unchanged. New docs with the
  same way of working start in `docs/`.
- **Why:** the developer wants the history kept, but two directions side by
  side would let someone build the old one by mistake.
- **Stayed in `docs/`:** `PRODUCTION.md` and `LAUNCH.md` (they describe
  production, which hasn't changed) and `SEED.md` (tests and the seed use it).

## 2026-12-26 — The local `slice-8` is set aside (developer)
Work it held (only on the developer's computer) no longer fits the new
direction. The base is `main` at the end of Slice 7. The number 8 is used
again, for the new design; it has nothing to do with that branch.

## 2026-12-26 — New design and logo approved (developer)
- **What:** petróleo and gold on linen, Marcellus and Ysabeau Office, the Λ
  with Epopeia's three dots, a dark side menu for management with tabs that
  open and close, a simpler menu for members. Rules: `docs/DESIGN.md`.
- **Why:** light but solemn, with letters that recall Greek and Roman
  inscriptions, the time epics were written. It replaces the navy church
  bulletin look of 2026-10-16.

## 2026-12-26 — Public texts are data, not code (developer)
- **What:** texts that inform or invite ("Como é uma celebração", the line
  under Canto Diário, what a shared link says) are edited in the app by the
  communication team, never fixed in the code.
- **Why:** the community changes them during use, without a developer.
- **Limit (our reading):** buttons, labels and error messages stay in
  `src/i18n/pt-BR.ts`. They are tied to what each button does, and a changed
  label could say something the app doesn't do.

## 2026-12-26 — New direction for the features (developer)
The developer approved the features proposal with adjustments. It changes how
the app is organized, in six stages (`docs/ROADMAP.md`): the year's agenda, the Saturday page with
Mensagem and programs, ministries and access, entry from WhatsApp, the public
side, reader accounts. Until a stage is built, the
entries in `docs/v1/DECISIONS.md` describe the app.
- **Menu by function, not by ministry**, and no own menu for Louvor and Mídia
  (their exclusive tools become Repertório and Comunicação). Why: the lack of
  visibility between leaders is the problem Canto exists to solve. On `main`,
  whoever picks the songs in the Louvor area doesn't see who preaches or the
  theme. Replaces the "Áreas" group of 2026-10-18.
- **One page per Saturday, and a "Contexto do dia" band** (preacher, theme,
  passage, worship group and format) on every escala screen. Everyone sees the
  whole day, each edits their part.
- **A coordinator per celebration** edits its structure, with the admin.
  Replaces "any leader edits a fixed celebration" (2026-10-19), because one
  team must not interfere in another's part.
- **Two texts per program item**, one for the public and one for the team:
  today's single description shows only in the editor.
- **Spaces:** any leader books and frees them, the app warns and never blocks
  a leader, and everybody sees when a space is in use, also for cleaning or
  preparing. A plain member books only with access given to them.
- **Access by area** (Ver · Editar · Publicar), and an area can be given to a
  person who isn't a leader. No free permission grid: with about 10 active
  users it has more boxes than people, and one wrong tick exposes phones or
  stops a leader on a Saturday.
- **Canto Diário** (the developer's name) for the public texts; "Mensagem"
  stays the Saturday sermon. Reading and sharing need no login. Reader
  accounts (Google or email code) come last, only to comment, and never reach
  the members' side. Before sign-ups open, `link_person_to_auth_user` must
  wait for a confirmed email: today it links on insert.
- **Drag to reorder and swipe on phones**, wherever they fit. A swipe only
  reveals actions; the same ones are always in a visible button, because
  nothing crucial may depend on a gesture.
