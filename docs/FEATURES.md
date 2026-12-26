# Features — what exists, where it is, how it works

Addresses on the left; where to start reading the code on the right. Menus are
by function, never by ministry (`lib/domain/navigation.ts`).

## Visitors (no login)

| Page | What it does | Code |
| --- | --- | --- |
| `/epopeia` | Next celebration, the ones after, Canto Diário, how a celebration is, how to get there | `app/(publico)/epopeia` |
| `/agenda`, `/agenda/[id]` | Public events, "Reservado", public avisos; one celebration's program | `components/public/PublicProgram` |
| `/canto-diario`, `/[slug]`, `/serie/[slug]` | Texts, series, share, message to the author, comments | `lib/queries/public-texts.ts`, `components/public/Conversation` |
| `/r/[token]` | "Confirmo" or "Não posso" for one escala, a recado, the day in the phone's calendar | `lib/domain/answer-link.ts` |

- **Share** makes a picture with a sentence of the text, in the browser
  (`lib/share-image.ts`), so nothing is stored.
- **Comments start closed.** They open in Configurações, Textos da página
  pública, and each one waits for approval.
- The texts of the page are edited there too. An empty field hides its part.

## Members ("Meu canto")

| Page | What it does |
| --- | --- |
| `/` | Next celebration, escalas waiting for an answer, this week, avisos |
| `/celebracoes`, `/[id]` | The day: program with "Agora" and "A seguir", team, songs, comments |
| `/celebracoes/[id]/folha` | The A4 sheet: for the public, or for the team with apontamentos and names |
| `/calendario` | Agenda in Lista, Semana, Mês, Ano |
| `/minhas-escalas` | My escalas, guidelines, "Quando não posso" |
| `/avisos`, `/perfil` | Avisos; my photo, phone, theme, emails, and whether I sign texts in public |

## Gestão

| Page | What it does | Code |
| --- | --- | --- |
| `/gestao` | The next Saturday, whole | `components/saturday` |
| `/gestao/celebracoes`, `/gestao/sabado/[id]` | Every Saturday and its state; one day with all teams, each part saying who edits it | `loadDay.ts` |
| `/gestao/programacao/[id]` | Montar programa: drag, times, public text, apontamentos, songs, "Ver como", publish | `components/program` |
| `/gestao/mensagem` | Who preaches when, theme, passage, series | `components/sermon` |
| `/gestao/escalas` | All teams on the same Saturdays; Pedir confirmação by WhatsApp | `ScheduleGrid`, `AskConfirmation` |
| `/gestao/repertorio` | Songs, keys, when each was last sung | `Repertoire` |
| `/gestao/comunicacao` | Canto Diário (write, review, publish, schedule), Avisos, Leitores | `TextEditor`, `TextReview`, `AnnouncementForm` |
| `/gestao/pessoas` | People, Ministérios (one form), Quem pode o quê | `components/people` |
| `/gestao/configuracoes` | Models, lists, public texts, reminders, emails, storage | `components/settings` |
| `/ao-vivo/[id]` | Following the program while it happens, on a computer or tablet: what is on, the countdown, the delay, "Começar o próximo" | `components/live/LiveConsole` |
| `/ao-vivo/[id]/apoio` | The stage's TV: a copy of the projector and the countdown beside it | `components/live/StageScreen` |
| `/calendario` in Gestão | Proposals, Publicar agenda, use of spaces, restricted periods, notes, Decisões | `components/agenda` |
| `/calendario/[id]` | An event that isn't a celebration, with pauta and ata | `components/meeting` |

## How the less obvious parts work

- **Times that follow each other.** Moving or stretching an item doesn't save
  by itself: `flowTimes` works out what every time would become, the screen
  shows it, the person decides. An item with "Hora fixa" stays, and what comes
  before it gets shorter; the screen says which.
- **Coordinator.** A Saturday with a coordinator is changed in order and times
  by that person and the administration. Without one, by any leader. Each
  ministry always changes only its own escalas.
- **Points, not blocks.** Before publishing, `dayPoints` lists what is missing.
  Publishing stays allowed: the app helps people see, it doesn't command.
- **Warnings when escalar.** Same day, same hour, or "Não posso" show with what
  and where. Nobody is hidden or suggested.
- **Ao vivo.** Until somebody taps "Começar o próximo", the live screens follow
  the planned times. From the first tap on, `liveState` counts each item's
  planned length from when it really started, so a late start doesn't shorten
  it, and the difference to the plan is the delay. The planned times don't
  change. An item of the list opens to "Começar agora"; "Voltar" undoes the last
  tap. A tap of another day doesn't count, so people can rehearse. Screens ask
  `/ao-vivo/[id]/estado` every 3 seconds and count with the server's clock.
- **Quick changes, live.** On the item that is on, −5, −1, +1 and +5 minutes; on
  one to come, also "Pular hoje" and "Recuperar N min aqui", which takes the
  delay out of it. Every time after it moves, on all screens, and the list says
  when the program should end. The plan is untouched and any change goes back.
  Changes of another day don't count. Who may tap "Começar o próximo" may do it.
- **Tela de apoio.** The projection is the browser's screen sharing
  (`getDisplayMedia`), shown on the same computer and sent nowhere. It needs
  Chrome or Edge on a computer, the TV as its own screen ("Estender", not
  "Duplicar"), and one permission each time the page opens. The arrangement and
  size stay in that browser. "Só o tempo" needs no projection.
  Until "O programa começa" (`stageState`) it shows only "Começa em" and the
  first moment; the team's items stay on the live screen.
- **WhatsApp.** The app writes texts and opens `wa.me`; a person always sends.
  There is no paid API.
- **Emails.** Everything goes into `email_outbox` first and leaves with the
  daily job at 08:00, except urgent changes within 72 hours.
- **Two levels of administration.** `ARCHITECTURE.md`, "Who can do what".

## Left out on purpose

Google login for comments (needs credentials of a Google Cloud project; the
email code already works), a task manager for decisões, attendance reports,
news from other sources, offline mode.
