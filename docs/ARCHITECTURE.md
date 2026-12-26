# Architecture — how the code is organized, and why

Read this before changing code by hand. `DATABASE.md` explains the tables and
the rules in Postgres; `FEATURES.md` says which files make each screen.

## The whole thing in one picture

```mermaid
flowchart LR
  B[Browser] -->|page| P[proxy.ts<br/>refreshes the session]
  P --> S[Server Component<br/>src/app]
  S --> Q[src/lib/queries<br/>reads]
  B -->|button, form| A[src/lib/actions<br/>Server Actions]
  Q --> DB[(Supabase Postgres<br/>RLS decides what comes back)]
  A --> DB
  S --> D[src/lib/domain<br/>pure rules, tested]
  A --> D
  C[Vercel cron 08:00] --> H[/api/health/] --> E[src/lib/email<br/>src/lib/storage]
  E --> DB
```

One Next.js app and one Supabase project. No separate API, no state library,
no paid service.

**The idea behind everything: the database decides, the app explains.** Every
query runs with the person's own session, so Row Level Security (RLS) returns
only what that person may see and refuses what they may not change. The code
in `domain/access.ts` repeats the same rules only to decide which buttons to
show. If the two ever disagree, the database wins, and nobody sees or changes
something by mistake.

## Folders

| Folder | What lives there | Rule |
| --- | --- | --- |
| `src/app/(app)/` | Pages that need a login. Its `layout.tsx` draws the menus and tabs | Each page checks the login itself with `requirePerson()` |
| `src/app/(publico)/` | Pages for visitors: `/epopeia`, `/agenda`, `/canto-diario` | Never read a table; only the `public_*` functions |
| `src/app/r/[token]/` | The personal link that answers one escala without a login | Same |
| `src/app/api/health` | The daily job | Needs `CRON_SECRET` |
| `src/components/` | Pieces of screen. `kit.tsx` has the small ones every page uses | See "Components" |
| `src/lib/queries/` | Reads. Turn database rows into the types the screens use | `server-only`, never write |
| `src/lib/actions/` | Writes (Server Actions): validate with Zod, write, refresh | One file per subject |
| `src/lib/domain/` | Rules with no database and no React | The only place with unit tests |
| `src/lib/email/`, `storage/` | The daily job, the email outbox, orphan files | The only users of the secret key, with `actions/invites.ts` |
| `src/i18n/pt-BR.ts` | Every fixed text | Texts the community changes are data (`site_texts`), not here |
| `supabase/migrations/` | The database, step by step | Never edit an old file; add a new one |

A folder in parentheses, like `(app)`, groups pages under one layout and does
not appear in the address.

## What happens when a page opens

1. `src/proxy.ts` (Next 16's name for middleware) renews the Supabase cookie.
   A visitor who opens `/` goes to `/epopeia`.
2. The page draws its title at once, and the part that needs data inside
   `<Suspense>`. Why: with `cacheComponents`, anything that reads cookies or
   the address must be inside a `Suspense`, or the build fails. The gain is
   that the frame of the page appears without waiting for the database.
3. `requirePerson()` finds the person of this login, or sends to `/entrar` or
   `/sem-acesso`. `getAccess()` says what they may do. Both run once per
   request, however many components ask.
4. A function in `lib/queries/` reads what the page needs.

## What happens when someone saves

1. The form or button calls a Server Action through `useAction`
   (`components/useAction.tsx`), which gives `pending`, the error text and
   what to do after it works.
2. The action checks the input with Zod and writes with the person's session.
   RLS may still refuse.
3. It answers `{ status: "ok" }` or `{ status: "error", message }`. It never
   throws for something expected, so the screen can say it in plain words.
4. It ends with `refresh()`, or `refreshWithAgenda()` (`lib/refresh.ts`) when
   visitors may see the change.

Why step 4 matters: the browser keeps visited pages for 5 minutes and the
public pages are cached for 5 minutes on the server. An action that forgets
it shows old data to the person who just saved.

When several rows must change together or not at all (moving a whole program,
saving a ministry with its positions), the action calls one SQL function
instead of several updates.

## Who can do what

`people.role` has four values: `admin` (**Administração técnica**),
`director` (**Direção**), `secretary`, `member`. Being a leader is not a role:
it is `ministry_members.is_leader`, per ministry.

| Question | SQL | TypeScript |
| --- | --- | --- |
| Runs the community (both administrations) | `is_admin()` | `access.isAdmin` |
| Technical administration only | `is_system_admin()` | `access.isSystem` |
| May configure one part | `can_configure(part)` | `canConfigure(access, part)` |
| Has an extra access ("Quem pode o quê") | `has_grant(area, level, ministry)` | `hasGrant(...)` |
| Edits an event and its program | `can_edit_event(id)` | `canEditEvent(...)` |
| Edits one ministry's part | `can_edit_ministry(id)` | `canEditMinistry(...)` |

**To change what the director may configure**, change two lists that must stay
equal: `can_configure` in SQL (a new migration) and `DIRECTOR_CONFIGURES` in
`src/lib/domain/access.ts`. The page "Quem pode o quê" reads from them.

## Components

- `kit.tsx`: page head, big day, rows, marks, notices, fields. Look here first.
- `Sheet.tsx`: every panel, phone menu and question. `RouteSheet.tsx` is a
  panel with its own address. `dialog-panel.ts` is only the look of the two
  pickers (Escalar and songs).
- `DragList.tsx`: lists that reorder by dragging, keyboard or ↑ ↓.
- `RowMenu.tsx`: the "⋯" with the same actions a swipe shows on phones.
- `ManageGate`, `AdminGate`: "Área restrita" instead of the page.
- One folder per big subject: `agenda`, `saturday`, `program`, `sermon`,
  `meeting`, `people`, `settings`, `public`.
- Two file names must not differ only in capital letters: Windows treats
  them as the same file.

## Colors, sizes, dark theme

`design/tokens.css` holds every color for light and dark; the same block is
copied into `src/app/globals.css`. Components only use the names (`bg-page`,
`text-soft`, `border-line`), so the dark theme needs no extra code. `--dz`
scales every big number and theme at once.

The theme is chosen in Meu perfil. A tiny script in the `<head>` applies it
before the first paint, so the page doesn't flash white.

## Tabs of Gestão

Open tabs live in `localStorage` of that browser (`lib/tabs-store.ts`), with
address and title only, and are cleared on Sair. "Consultar ao lado" opens a
page in a frame; `data-embed` hides its menus.

## Dates

The database stores UTC. Everything on screen is São Paulo time, always through
`lib/domain/time.ts`. Never call `toLocaleString` or `getHours` in a
component: on Vercel the server's clock is UTC. A public page that shows dates
needs `await connection()` first, or Next would freeze "today" at build time.

## Adding something: a recipe

1. New data? A migration with the table **and its policies** in the same file.
   Then `npm run db:types`.
2. A rule? A pure function in `lib/domain/`, with its test.
3. A read in `lib/queries/`, a write in `lib/actions/` ending in a refresh.
4. The page, with its texts in `pt-BR.ts`.
5. A line in `scripts/check-access.mts` for who can and who can't.
6. `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Running it on your computer

`docs/v1/GUIDE.md` sets up the computer. To have a database of your own,
without the cloud (needs Docker):

```
npx supabase start            # a local Supabase with every migration and the seed
npx supabase status           # its address and keys, for .env.local
docker exec -i supabase_db_src psql -U postgres < supabase/demo.sql   # optional: a full sample year
```

`supabase/demo.sql` has invented people and texts. Never run it on production.
