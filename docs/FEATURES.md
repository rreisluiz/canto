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
- **WhatsApp.** The app writes texts and opens `wa.me`; a person always sends.
  There is no paid API.
- **Emails.** Everything goes into `email_outbox` first and leaves with the
  daily job at 08:00, except urgent changes within 72 hours.
- **Two levels of administration.** `ARCHITECTURE.md`, "Who can do what".

## Left out on purpose

Google login for comments (needs credentials of a Google Cloud project; the
email code already works), a task manager for decisões, attendance reports,
news from other sources, offline mode.
