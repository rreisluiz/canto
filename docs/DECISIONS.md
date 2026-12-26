# Decisions log

Newest first, each with its **why**. This log starts with the new direction of
2026-12-26. Everything decided before is in `docs/v1/DECISIONS.md`; the ones
that still hold are listed in `docs/v1/README.md`. A code comment that says
"DECISIONS 2026-10-…" means the v1 log.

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
