# Status

**2026-12-26 — the new Canto is built and tested on a local database. It is
not on dev nor on production yet.**

| | |
| --- | --- |
| Code | Branch `claude/project-thread-5vbrjr`, pull request into `v2` |
| Built | Slices 8 to 14 of `ROADMAP.md`: `FEATURES.md` lists every page |
| Site online | Still version 1 (`main`) |
| Next | `deploy/V2-DEPLOY.md`, Part 2 (production), run by the developer. Part 1 (dev) skipped by choice, 2026-12-26 |

## Checked
- Domain tests, `lint`, `typecheck` and `build`.
- The rules in the database: 122 checks of version 1 and 35 new ones, on a
  local Supabase.
- The conversion of old data: a database with version 1 and its sample data got
  the nine new migrations. People, events, program items, escalas, songs and
  avisos kept the same counts.
- Every page seen at 1440 and 390 px, light and dark, against the drawings.

## Not checked, because it needs the real services
- The migrations on dev and production data. `v1/STATUS.md` says Slices 5 to 7
  were "not deployed yet"; the dry run in the deploy guide shows the truth.
- Real emails, and the preview a shared link gets inside WhatsApp.
- An iPhone: everything was seen in Chromium.

## Open points
- Google login for comments: needs credentials from the developer.
- Address, map link and texts of the public page are sample texts: they are
  edited in Configurações, Textos da página pública.
- `next` 16.4.2 has known vulnerabilities of moderate severity (`npm audit`,
  2026-12-26), fixed in 16.5.3. Update it in a step of its own, with the
  build and the pages checked again.
- `LAUNCH.md` still describes version 1: review its lists before inviting
  people.
- The leadership will evaluate the design; `--dz` in `design/tokens.css`
  changes every big size at once.
