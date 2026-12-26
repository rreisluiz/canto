# Roadmap — the new direction

A **slice** is a thin, complete piece of the app that real people can use.
Version 1 (Slices 1–7) is in `docs/v1/`.

| Slice | Goal | Who it serves | Spec |
| --- | --- | --- | --- |
| **8 — New base** | The approved design on every page that exists today: colors, letters, logo, menu by function, tabs for management | Everyone | `SPEC-8.md` |
| **9 — The year's agenda** | Plan and publish the year, use of spaces, notes, meetings, ata, decisões | Leaders, then everyone | `SPEC-9.md` |
| **10 — The whole Saturday** | Página do sábado, "Contexto do dia", Mensagem, two texts per item, check before publishing, coordinator | Leaders, teams | later |
| **11 — Ministries and access** | One form for a ministry, positions with numbers, areas by person, "Quem pode o quê" | Admin, leaders | later |
| **12 — Entry from WhatsApp** | Link previews, confirm by personal link | People who serve | later |
| **13 — Open doors** | Public page, Canto Diário, sharing, editable public texts | Visitors | later |
| **14 — Conversation** | Reader accounts, Google login, comments with approval | Readers | later |

> **All seven were built together on 2026-12-26** (`STATUS.md`). The table stays
> as the map of what each one brought. `SPEC-8.md` and `SPEC-9.md` are history.

Slices 9 to 14 are the order the developer approved. **Slice 8 was added
before them** when the design was approved: the agenda's screens are drawn in
the new design, so building them in the old one would mean building them twice.

A later SPEC is written when the slice before it is done: real use changes the
plan.

## How we work

The same routine as v1, with threads and pull requests:

1. **One step per thread**, with `/feature N.M`. Show the plan and wait.
2. The thread works on its own branch and opens a pull request into the
   **integration branch**, `v2`. Never into `main`: a push to
   `main` is a production deploy.
3. Before "done": `lint`, `typecheck`, `test`, `build`, with the results.
4. A migration on dev needs the developer's yes. Never touch prod.
5. New decision → `DECISIONS.md`, with the why. A changed rule → `CLAUDE.md`.
6. What prod needs goes in `docs/deploy/SPEC-N-DEPLOY.md`, in the same pull
   request. The developer runs it.
7. End of the slice: update `STATUS.md`, try it on dev in each role, then check
   the next SPEC against the code before starting it.
