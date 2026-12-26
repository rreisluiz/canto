# Version 1 — how Canto got here (October 2026)

History, kept unchanged. **Nothing here is a task.** Files in this folder name
each other as `docs/…`: read it as `docs/v1/…`. Rules for today: `docs/README.md`.

## The steps

| Slice | What it brought | Merged into `main` | Spec |
| --- | --- | --- | --- |
| 1 — Celebração end to end | Login, calendar, celebration with "Agora / A seguir", Minhas escalas | 16 Oct | `SPEC.md` |
| 1.5 — Online | Production, email code login, daily job, app icon | 16–17 Oct | `SPEC-1.5.md` |
| 2 — Planning a celebration | Leaders create events, edit programs, pick songs, assign people; private events; WhatsApp text | 19 Oct | `SPEC-2.md` |
| 3 — Celebrações and the year | A celebration on every Saturday from a template, the year view | 19 Oct | `SPEC-3.md` |
| 4 — People and ministry areas | Pessoas, teams, Secretaria, invites, Louvor area, month grids | 19 Oct | `SPEC-4.md` |
| 5 — Communication | Mídia area, avisos, public agenda | 20 Oct | `SPEC-5.md` |
| 6 — Notifications | Emails: morning digest, urgent changes, leaders' summary | 20 Oct | `SPEC-6.md` |
| 7 — Comfort and launch | Files, comments, dark mode, Configurações lists, launch checklist | 20 Oct | `SPEC-7.md` |

What exists at the end, table by table: `STATUS.md`. Deploy guides: `deploy/`.
Look of version 1: `DESIGN.md`. Setup of a computer: `GUIDE.md`.

On 26 December 2026 the developer rethought the design, the navigation and
several features (`docs/PRODUCT.md`).

## Key decisions that still hold

Full text and reasons in `DECISIONS.md`, by date.

| Decision | Why, in a line |
| --- | --- |
| People are separate from logins (16 Oct) | Many who serve will never use the app, and leaders still schedule them |
| Groups are ministries without positions (16 Oct) | One idea instead of two |
| Warnings never block and never suggest a substitute (16 Oct) | The leader decides |
| Songs are linked, never copied; the setlist comes from the program (16 Oct) | Fix once, right everywhere |
| Recurrence is one row per date (16 Oct) | Each date can change on its own |
| Login by code, not by link (18 Oct) | A link opens in Safari, not in the installed app |
| `/entrar` never says whether an email is registered (18 Oct) | Belonging to a religious community is sensitive data (LGPD) |
| One calendar; private events show as "Reservado" (18 Oct) | Everyone must know a place is taken |
| The preacher is read from the escala (18 Oct) | Never typed twice, so never contradictory |
| A draft program shows only to the team (18 Oct) | People don't follow something unfinished |
| Fixed celebrations are cancelled, never deleted (19 Oct) | The year has no holes |
| Only Secretaria and admin register people (19 Oct) | One place and few hands for personal data |
| Files open through the app with a 60-second link (19 Oct) | No file has a public address |
| One email outbox, one morning email a day (19 Oct) | Gmail's limit is shared with the login codes |
| Permissions live in RLS, checked by a script (18 Oct) | The screen alone protects nothing |

## Decisions the new direction replaces

| Decision | Now |
| --- | --- |
| Own areas for Louvor and Mídia in the menu (16 and 18 Oct) | Menu by function |
| Any leader edits a fixed celebration (19 Oct) | A coordinator per celebration, and the admin |
| Only leaders and admin book spaces | Also a member who was given that access |
| An event ends on the day it starts (18 Oct) | Events and bookings of several days |
| Login only by invite and email code (18 Oct) | Still so for members; readers may sign up, last of all |
| Names never public except the preacher | Also authors who agree |
| Navy church bulletin look, Fraunces and Inter (16 Oct) | `docs/DESIGN.md` |

Each one changes in the code only when its slice is built (`docs/ROADMAP.md`).
