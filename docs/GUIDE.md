# Guide — building Canto with Claude Code

This guide takes you from an empty folder to **Slice 1 running on your
computer** (login, calendar, celebration with "Agora / A seguir", and Minhas
escalas). Plan for about 4–6 hours. Each part says *what* to do and *why*.

---

## Part A — Install and create accounts (about 30 min)

1. **Node.js 22 LTS** (Next.js 16 needs Node 20.9 or newer):
   https://nodejs.org → check with `node -v`.
2. **Git**: https://git-scm.com → check with `git --version`.
   On Windows, Git for Windows also lets Claude Code use a Bash shell.
3. **Claude Code** (terminal):
   - macOS / Linux / WSL: `curl -fsSL https://claude.ai/install.sh | bash`
   - Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`
   - Then open a **new** terminal and run `claude --version`.
   - Or use the Claude desktop app → **Code** tab (no CLI install needed).
4. **Supabase project** (free): https://supabase.com → New project →
   name `canto-dev`, region **South America (São Paulo)**, save the database
   password somewhere safe.
   - Project Settings → **API Keys**: copy the **Project URL** and the
     **publishable key** (starts with `sb_publishable_`).
   - *Why a "dev" project:* your tests and seed data stay separate from the
     real one you'll create for the community later.
5. **Test users** (Authentication → Users → **Add user** → "Create new user",
   tick **Auto Confirm User**, set a password):
   - your real email → you will be **admin**
   - `bea@canto.test` (Beatriz) → Louvor leader
   - `dea@canto.test` (Andréa) → Louvor member
   - `jul@canto.test` (Juliana) → Recepção leader
   - `deb@canto.test` (Débora) → Mídia e Comunicação leader
   - `nic@canto.test` (Nicolas) → plain member with no ministry
   - `victor@canto.test` → plain member (not a leader), to test what
     non-team people see
   - *Why:* Supabase's built-in email only sends to your team and about 2
     emails per hour, so for testing we log in with a password. Magic links
     still work for your own email.

## Part B — Start the repository (5 min)

1. Unzip `canto-kit.zip` into a folder, e.g. `~/projetos/canto`.
2. In that folder:
   ```
   git init
   git add -A
   git commit -m "docs: project kit (CLAUDE.md, spec, design, skills)"
   ```
   *Why commit first:* if Claude Code does something you don't like, you can
   always go back with `git checkout .` or `git reset --hard`.
3. Open `docs/SEED.md` and replace `DEVELOPER_NAME` / `DEVELOPER_EMAIL` with
   your name and the email you used in Part A.
4. Start Claude Code in the folder: `claude`

## Part C — How to work with Claude Code (read once)

- **CLAUDE.md is read automatically** at the start of every session. You never
  need to re-explain the project.
- **Plan mode first.** Press **Shift+Tab** until the mode shows *plan*. In plan
  mode, Claude reads and proposes but doesn't change files. Read the plan,
  ask "why?" about anything unclear, then approve it.
- **One SPEC step per conversation.** After a step is done and committed, type
  `/clear` to start fresh. Long conversations get slower and less precise;
  CLAUDE.md and the docs carry the context instead.
- **Skills** in `.claude/skills/` are recipes. Type `/feature 6` to build SPEC
  step 6 with the full workflow (plan → build → tests → checks → commit). The
  other skills (`migration`, `domain-test`, `canto-ui`) are loaded
  automatically when needed.
- **Allowed without asking** (`.claude/settings.json`): lint, typecheck, tests,
  build, git add/commit. Claude still asks before `supabase db push` and before
  installing packages, because those change things outside the code.
- **When something breaks:** paste the full error message and say what you
  did. Ask Claude to explain the cause before fixing it, so you learn.
- **Check, then commit.** Open the page Claude tells you to check. If it's
  right, let it commit. If not, describe what you see, not how to fix it.

## Part D — The prompts (copy, paste, one at a time)

### Step 0 — Scaffold (≈ 40 min)
```
/feature 0
Notes: the repo folder is not empty (CLAUDE.md, docs, design, .claude), so
create the Next.js app in a temporary folder and move its files here without
overwriting ours. Use the latest Next.js 16 with src/, App Router, TypeScript,
ESLint, Tailwind. Then shadcn/ui, Vitest, @supabase/supabase-js, @supabase/ssr,
date-fns, zod. Copy design/tokens.css into globals.css. I already created
.env.local from .env.example.
```
Before approving, create `.env.local` yourself (copy `.env.example`, paste
your URL and publishable key). **Check:** `npm run dev` → http://localhost:3000
shows the Canto header and bottom nav.

### Step 1 — Schema (≈ 40 min)
```
/feature 1
Link the Supabase CLI to my cloud project first (I'll run `npx supabase login`
and `npx supabase link` when you tell me).
```
Run the two login/link commands yourself when asked (they open the browser
and ask for the database password). **Check:** Supabase → Table Editor shows
the tables, each with "RLS enabled".

### Step 2 — Seed (≈ 20 min)
```
/feature 2
```
**Check:** Table Editor → `program_items` has 32 rows (16 per celebration),
`people` has 16.

### Step 3 — Auth (≈ 40 min)
```
/feature 3
```
**Before checking (Supabase dashboard, once):**
- Authentication → **URL Configuration**: Site URL `http://localhost:3000`;
  Redirect URLs: add `http://localhost:3000/auth/callback`.
- Authentication → **Sign In / Providers**: turn off **Allow new users to sign
  up** (invite only; "Add user" in the dashboard still works).

**Check:** log in with your email + password → your first name appears; log
out; log in as bea@canto.test. A dashboard user whose email isn't in
`people` sees "Seu acesso ainda não foi liberado".

### Step 4 — Domain functions (≈ 30 min)
```
/feature 4
```
**Check:** `npm test` lists the tests, all green. Ask Claude: "explain the
tricky test cases in simple English".

### Step 5 — Calendário (≈ 30 min)
```
/feature 5
```
**Check:** http://localhost:3000/calendario lists 17 Oct (Celebração + Ensaio),
18 Oct (Uso externo — only if you can see team events), 21 Oct (cancelled),
24 Oct. Each card shows your part ("Você: …") when you are assigned.

### Step 6 — Celebração (≈ 60–90 min, the most important)
```
/feature 6
```
**Check:** open the 17 Oct celebration with `?agora=10:05` → Louvor 1 "Agora",
Louvor 2 "A seguir"; log in as Victor and open the **24 Oct** celebration
(he isn't assigned there and isn't a leader) → the 09:30 and 09:40
preparation items are hidden, but on 17 Oct (where he plays) he sees them;
Ctrl+P → clean print.

### Step 7 — Minhas escalas (≈ 30 min)
```
/feature 7
```
**Check:** as yourself, confirm your pending assignment → badge turns
"Confirmado" and the celebration's team list updates.

### Step 8 — Polish (≈ 30 min)
```
/feature 8
Also test at 360px wide in the browser's device toolbar and fix anything
that scrolls sideways or is smaller than 44px to tap.
```

## Part E — If you get stuck

| Problem | What to do |
| --- | --- |
| `claude` not found | Open a new terminal; see the install troubleshooting page |
| Login loops back to /entrar | Check `.env.local` values and restart `npm run dev` |
| "Seu acesso ainda não foi liberado" | The auth user's email doesn't match a `people.email` (lowercase) |
| Page shows nothing but data exists | Probably RLS: ask Claude "which policy blocks this query, and why?" |
| Migration fails on push | Don't edit the old file; ask for a new migration that fixes it |
| Claude goes off scope | Say "stop — only SPEC step N" and `/clear` if needed |

## Part F — After Slice 1

Use the app on Saturday and write down what feels wrong. Then Slice 2:
management (Calendário de gestão, create events with recurrence, Programação
editor with the song picker, WhatsApp text). We'll write its SPEC from what
you learn.
