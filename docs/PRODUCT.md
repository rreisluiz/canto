# Product — what Canto will be

Approved by the developer on 2026-12-26. The full text in Portuguese, with the
reasons, is the proposal: https://claude.ai/artifact/68saYJw9ncUZLSYmwziySU.
This is the short version for building. `CLAUDE.md` describes **what the code
does today**; where the two differ, this file is where we are going.

## Who it is for

- **The team** (leaders and members who serve): plan each Saturday together, so
  each person finds their own *canto* in that day's epic.
- **The community:** know what happens, where, and when a space is in use.
- **Anyone:** see the next celebrations and read texts about faith and music,
  at their own pace. We attract by identification, never by pressure.

Most of them rarely use apps and live in WhatsApp. So every feature starts
from a link or a short question, not from learning a menu.

## Principles

1. **See widely, edit narrowly.** Every leader sees the whole Saturday; each
   edits only their part. RLS enforces it, not only the screen.
2. **Function, not ministry.** The menu is the same for every ministry.
3. **Warn, never block a leader.**
4. **One source for each fact.** The preacher comes from the escala; a song's
   references come from the library.
5. **Nothing crucial depends on a gesture.**
6. **What changes with use is data:** lists, templates, public texts.
7. **R$ 0 a month.**

## Menu

| Who | Items |
| --- | --- |
| Visitor | Próximas celebrações, Agenda, Canto Diário |
| Member | Início, Celebração, Agenda, Minhas escalas, Avisos, Canto Diário |
| Leaders | Início, Agenda, Celebrações, Mensagem, Escalas, Repertório, Comunicação, Pessoas |
| Admin | the leaders' and Configurações |

Management works like a browser: pages open as tabs that can be closed and
pinned, and "Consultar ao lado" shows a page without leaving the current one.
Members have no tabs.

## The parts

- **Agenda** — the year planned as proposals and published at once; the use of
  spaces visible to everyone; notes; meetings with pauta, ata and decisões.
  Detail: `SPEC-9.md`.
- **Página do sábado** — Mensagem, Louvor, Áudio, Mídia, the other teams and
  the program on one page, each section saying who edits it. The **"Contexto
  do dia"** band (preacher, theme, passage, group and format) repeats on the
  escala grid and in the song picker. Short notes from one team to another.
- **Programa** — two texts per item (public; team, with notes by area), "Ver
  como", a check before publishing that warns, "Recalcular horários" with
  before and after, undo. A **coordinator** per celebration edits the structure.
- **Mensagem** — every Saturday of the year in one list: preacher, theme,
  passage, series, summary.
- **Escalas** — one screen for all ministries, mine open on top, with Mensagem,
  Louvor and Mídia always visible.
- **Ministérios** — one form (admin): name and leaders, positions and how many
  people, where it serves (every Saturday, some categories, one event), and an
  optional program item. The escala row appears by itself. Louvor and Mídia use
  the same form.
- **Acessos** — three levels, Ver · Editar · Publicar, by area. The admin can
  give an area to someone who isn't a leader. "Quem pode o quê" says it in
  plain sentences. No free grid of permissions.
- **WhatsApp** — previews for links, texts ready to paste, and a personal link
  that opens one escala with "Confirmo" and "Não posso", without login. It
  shows only the first name and the escala, and ends on the day of the event.
- **Página pública and Canto Diário** — next celebration, events, texts and
  series; authors with name and photo when they agree; draft, review,
  published. No login to read or share.
- **Contas de leitor** — last: Google or email code, only to comment, with
  approval before a comment appears. Never opens the members' side.

"Mensagem" is always the Saturday sermon. The public texts are Canto Diário.

## Not now

News from Christian sources (the developer left it for the future), a task
manager for decisions, attendance reports, the paid WhatsApp API, and what
`CLAUDE.md` lists as out of scope.
