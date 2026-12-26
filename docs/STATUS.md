# Status

**2026-12-26 — the new Canto is in production** (https://canto-epopeia.vercel.app).

| | |
| --- | --- |
| Code | `main` = `v2` (pull requests 3 and 4) |
| Built | Slices 8 to 14 of `ROADMAP.md`: `FEATURES.md` lists every page |
| Production database | Has every `20261226…` migration, up to `20261226101100` (applied 2026-12-26) |
| Dev database | **Paused, and without the twelve `20261226…` migrations**: restore it in the Supabase dashboard, then `npx supabase db push` |
| Next | Publish the corrections of the check-up (below), then the "Open points" |

## Checked
- Domain tests, `lint`, `typecheck` and `build`.
- The rules in the database: 122 checks of version 1 and 53 new ones, on a
  local Supabase.
- The conversion of old data: a database with version 1 and its sample data got
  the nine new migrations. People, events, program items, escalas, songs and
  avisos kept the same counts.
- Every page seen at 1440 and 390 px, light and dark, against the drawings.

- Production after the deploy: functions, policies, constraints and triggers
  are the same as in the rehearsal (fingerprints compared), every table has RLS,
  and no table lost a row.

## Check-up of 2026-12-26
Every page was opened as visitor, member, leader and administration (1440, 390
and 360 px, light and dark), and the main jobs were done for real on a local
database: create, move, assign, publish, answer by link, the live screen.
Corrected: words lost when a save had no internet, the ministry page wider than
the phone, an old Mídia link opening the wrong tab, "Celebração extra" leaving
Gestão, a missing page drawn inside another page, two tabs with the same name,
proposals left out of the reminder emails, and "salvar" where the rule is
"guardar".

## Not checked, because it needs the real services
- The signed-in pages with production's data.
- Real emails, and the preview a shared link gets inside WhatsApp.
- An iPhone: everything was seen in Chromium.

## Open points
- `backup_20261226` in the production database is a copy of the 27 tables as
  they were just before the migrations. The app can't read it. It holds
  personal data: drop it once the new version is approved
  (`drop schema backup_20261226 cascade;`).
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
