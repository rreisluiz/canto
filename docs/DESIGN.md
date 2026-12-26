# DESIGN — the approved look

**Source of truth:** the approved design merged with the best of the December
one (bigger, bolder letters), chosen by the developer on 2026-12-26.

- **The merge**, compared page by page, ten screens and the month view:
  https://claude.ai/artifact/B7fPEGniVpLGRkG8SWb6cp
- **Every other screen**, until it is redrawn with the merge:
  https://claude.ai/artifact/G9VtFBJFiCK83BXvBtHgdP. Its colors, content,
  layout and states hold; its letters and logo follow the rules below.

A drawing shows layout, content and states; it is not code to copy.

**The code still has the v1 look** (`docs/v1/DESIGN.md`, `design/tokens.css`)
until Slice 8 replaces it.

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
- Emails use Georgia and Arial: mail apps don't load our fonts.
- Roman numerals ("Canto XLIII") only as a small detail after the date and
  theme, never as the way to identify a Saturday.

## Logo

The symbol is the Λ with Epopeia's three dots below; the name is written CΛNTO.
In the menu and at the top of a page the **symbol comes before the name**: dots
inside the name become too small to see there. Files: project
folder `canto-logo/` (light, dark, one color, small, icons); Slice 8 brings
them into the repo.

## Navigation

- Menu on the left by function, with the user card at its foot. Dark for
  management, light for members.
- Management: one row of tabs that open, close and pin; opening something
  already open goes back to its tab. No second row of tabs inside a page.
  "Consultar ao lado" opens a page beside the current one. On phones, the tabs
  are a list of open pages.
- Members and visitors: no tabs.

## Rules that stay from v1

Status = icon + word; one primary button per view; touch targets of at least
44 px; 360 px without sideways scroll; on desktop use the width with columns;
my own name stands out; people as labels with their photo; quiet motion that
"reduce motion" turns off; print always light; WCAG AA. Details and helpers:
`docs/v1/DESIGN.md`.

## Lists

Drag by the handle, with ↑ ↓ kept. On phones a swipe only reveals actions. The
"⋯" button shows the same actions everywhere. Undo after moving or removing.
