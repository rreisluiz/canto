# Status

**2026-12-26 — the new direction is approved; nothing of it is built yet.**

| | |
| --- | --- |
| Code | `main`, end of Slice 7 (merge `132e567`, 2026-10-20). What exists, table by table and route by route: `docs/v1/STATUS.md` |
| Features | Approved: `PRODUCT.md` |
| Design and logo | Approved: `DESIGN.md` |
| Next slice | 8, `SPEC-8.md`, then 9, `SPEC-9.md` |
| Integration branch | **`v2`**, created from `main` on 2026-12-26. Pull requests go into it |
| Before building | The merge of the two designs is drawn on all screens (`DESIGN.md`) and waits for the developer's review. Slice 8 starts after that, with the developer's go |

## To check before the first deploy of the new version

- `docs/v1/STATUS.md` says Slices 5, 6 and 7 were "not deployed yet", but they
  are merged into `main`. Confirm that their three guides (`docs/v1/deploy/`)
  ran on prod, migrations included.
- `LAUNCH.md` still describes the launch of version 1. Rewrite its lists when
  the first slices of the new version are ready.
- Open problems of version 1 that the new slices don't solve by themselves are
  listed at the end of `docs/v1/STATUS.md`.
