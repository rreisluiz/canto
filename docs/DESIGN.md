# DESIGN — the approved look

**Source of truth:** the final design, 80 screens on computer and phone, light
and dark: https://claude.ai/artifact/ML95J3zcMJvgq4CYzevZnv (source: project
folder `canto-design-final/`, styles in `project/canto.css`). It is the approved
design merged with the best of the December one (bigger, bolder letters), a
merge the developer chose on 2026-12-26 from this comparison:
https://claude.ai/artifact/B7fPEGniVpLGRkG8SWb6cp.

A drawing shows layout, content and states; it is not code to copy. If this
file and the drawing disagree, the drawing wins.

The code follows it since 2026-12-26: colors and sizes in `design/tokens.css`
(copied into `src/app/globals.css`), shared pieces in `src/components/kit.tsx`.

Light but solemn, modern, never gloomy. Letters that recall Greek and Roman
inscriptions; papyrus as a flat color, never as a texture.

## Colors

| Name | Light | Dark | Use |
| --- | --- | --- | --- |
| Petróleo | `#0B5351` | `#8FCFC6` | Brand, buttons, "Agora" |
| Petróleo-noite | `#062E31` | `#041B1D` | Management menu, footer |
| Tinta | `#12282A` | `#EFE8D8` | Text |
| Dourado | `#E2B75F` on dark, `#B8873A` on light | `#E2B75F` | Accents, focus ring |
| Papiro | `#F0E8D3` | `#143638` | What people follow on the day (the program) |
| Linho | `#FDFBF6` | `#0A2426` | Page background |
| Confirmado | `#2C6540` | `#93D3A6` | Status |
| Aguardando | `#855300` | `#F0C063` | Status, warnings |
| Não pode | `#9C2F2C` | `#F5A79E` | Status, cancelled |

Agenda and highlights:

| Name | Light | Dark |
| --- | --- | --- |
| Highlight band | Petróleo | `#0E6460`, labels `#FFE2A0` |
| Use of a space | `#DCE8EC`, border `#4C8390` | `#214A55` |
| Reservado | `#ECEAE3` | `#3A4442` |
| Saturday column | `#EFF4F1` | `#123437` |
| Month grid | the page | `#0D2B2D` |
| Note | see `canto.css` | `#3A3420` |
| Proposed, outline | see `canto.css` | `#F0C063` |

No navy, lilac or purple. Components use tokens, never a hex value.

## Letters

**Marcellus gives names, Ysabeau Office guides.**

- **Marcellus** (one weight, never a fake bold) for what has a name: a theme, a
  sermon, the brand.
- **Ysabeau Office 800** for what people look for: days, hours, page titles,
  people's names, buttons. Big, because whoever is serving reads it standing,
  in a second.
- **Ysabeau Office** in normal weights for running text, 20 px for the main
  text, with tabular numbers for times.
- Only **one element per page** gets the biggest size: bigger letters mean
  less fits on the screen.

Sizes in px, already multiplied by the scale below:

| Element | Computer | Phone |
| --- | --- | --- |
| "Agora" hour | 167 | 116 |
| Day on the public home | 179 | 128 |
| Day on the personal link | 128 | 105 |
| Day of the next celebration | 95 | 78 |
| Day on the Saturday page | 112 | 82 |
| Day in Minhas escalas | 88 | 70 |
| Day in the escala columns | 53 | 53 |
| Day in the week list | 46 | 46 |
| Page title, members / management | 51 / 44 | 41 / 41 |
| Section title | 29 | 27 |
| Program hour, management | 23 | see the drawing |
| Theme (Marcellus), public / Saturday page | 88 / 48 | 54 / 33 |
| Body / small text | 20 / 18 | 20 / 18 |

**One variable scales every highlight** (`--dz`, now `.85`). Keep it in the
code: the developer expects the leadership to ask for fine adjustments, and
then one number changes instead of every screen.

- Emails use Georgia and Arial: mail apps don't load our fonts.
- Roman numerals ("Canto XLIII") only as a small detail after the date and
  theme, never as the way to identify a Saturday.

## Logo

Canto's logo is **only its name, CΛNTO**. Beside it goes the **logo of the
Epopeia community**, which says whose app this is. That one is theirs: its shape
never changes, only its colors may be ours (letter in petróleo or white, dots in
gold), and it is always shown whole.

In `components/Logo.tsx`: `Logo` (Epopeia's symbol, then the name), `CantoName`,
`EpopeiaMark` (the symbol alone, also the icon of Celebração) and `EpopeiaLogo`
(with "Epopeia, Comunidade Adventista", for the public footer). The large Λ
behind the bands is the letter of our name, without dots. The app icon is
Epopeia's symbol. Drawings and their source: project folder `logo-exploracao/`.

## Navigation

- Menu on the left by function, with the user card at its foot. Dark for
  management, light for members.
- Management: one row of tabs that open, close and pin; opening something
  already open goes back to its tab. No second row of tabs inside a page.
  "Consultar ao lado" opens a page beside the current one. On phones, the tabs
  are a list of open pages.
- Members and visitors: no tabs.

### On phones
- Who manages something has **"Meu canto | Gestão"** under the top bar on every
  page. It is the only door to Gestão on a phone: never remove it without
  putting another in its place.
- The top bar is **dark in Gestão** and light in Meu canto, like the menus on
  computers. Both end in a **3 px gold line**.
- The bottom bar marks where I am with a **full petróleo block and a thick gold
  line on top**; the block slides to the item tapped.
- The computer's layout starts at **960 px** (`--breakpoint-lg`), not 1024: a
  phone's "site para computador" says it is 980 px wide.

## State of an item
Whoever edits must never wonder "did it publish?". `StateBar` is one band that
stays in view: the state (icon, word and color), who sees it, what I am doing
(editing, reviewing, reading) and whether it is saved. Used on programs, texts,
avisos, events, meetings and the public page's texts. In lists, `StateTag`
carries the same icon and word. A new kind of item with states uses both.

## Motion
Two measures. **Public pages** may move more: the page changes with a fade, the
program draws itself, sections rise as they come into view. **Gestão** moves
only to confirm something (a short fade, the seal that pops when the state
changes, a spinner in the button). Nothing moves for longer than about half a
second, except what is live. With "reduzir movimento" nothing moves.

### The celebration in motion
`components/LiveProgram.tsx`, on the day itself: what has passed fills with
gold, a light runs along what is on now, "faltam 4 min" counts down and the next
item takes the stage by itself. The rules (`passedPart`, `minutesUntil`,
`dayPhase`) are in `lib/domain/program.ts`. Leaders get one quiet line.

## Rules that stay from v1

Status = icon + word; one primary button per view; touch targets of at least
44 px; 360 px without sideways scroll; on desktop use the width with columns;
my own name stands out; people as labels with their photo; quiet motion that
"reduce motion" turns off; print always light; WCAG AA. Details and helpers:
`docs/v1/DESIGN.md`.

## Lists

Drag by the handle, with ↑ ↓ kept. On phones a swipe only reveals actions. The
"⋯" button shows the same actions everywhere. Undo after moving or removing.
