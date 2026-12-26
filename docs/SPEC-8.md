# SPEC — Slice 8: "New base"

> Built on 2026-12-26. Kept as the reason behind the choices; what exists is in
> `FEATURES.md`.

Goal: the app that exists today, with the approved design and the menu by
function, so every later slice is built once, in its final look. **No feature
changes and no change of permissions.**

It has nothing to do with the old local branch `slice-8` (`DECISIONS.md`,
2026-12-26).

Read `DESIGN.md`, `PRODUCT.md` (Menu) and `v1/STATUS.md` (what exists).

## Decisions taken for this slice

Defaults: change them here if you disagree.

| Question | Decision and why |
| --- | --- |
| New token names or the old ones? | New names, by role (`brand`, `surface`, `now`…). `brass` or `parchment` holding a teal value would lie to whoever reads the code. |
| Menu items whose page doesn't exist yet | Hidden: **Mensagem** (Slice 10) and **Canto Diário** (Slice 13). No "Em breve". |
| Louvor and Mídia leave the menu | Their tabs move: Escalas → **Escalas**, Músicas and Repertório → **Repertório**, Avisos → **Comunicação**, Equipe → **Pessoas**. Old addresses redirect, because links were shared. |
| Who edits what | Exactly as today. The coordinator and areas by person come later. |
| Where open tabs are kept | In that browser only, per person, addresses and titles and nothing else; cleared on Sair. Nobody needs them on another device, and a server copy would be one more table of personal habits. |
| A tab with something not saved | Closing it asks first. Changing tabs keeps the text. |
| Texts | Words of the new menu go in `pt-BR.ts`. Editable public texts come with the public page (Slice 13). |

## Out of this slice
Everything in Slices 9 to 14, also when the drawing of a page already shows it.

---

## Step 8.0 — Foundations
Tokens light and dark, the two typefaces with `next/font` (Ysabeau Office up to
800) and one text style per role of `DESIGN.md` (name, guide, text),
the highlight scale in one variable, logo and app icons
(`make-icons.mjs` replaced by the approved files), theme color, `canto-ui`
skill rewritten for the new tokens.
**Done when:** contrast is AA in both themes for every pair in use; the
installed app shows the new icon.

## Step 8.1 — Menu by function
`navGroups` rewritten with tests, the side menu (light, dark, narrow), user
card, phone navigation, redirects from the old addresses.
**Done when:** each role sees its items of `PRODUCT.md` that exist; every old
Louvor and Mídia address lands on the right place.

## Step 8.2 — Tabs for management
Pure functions first (`openTab`, `closeTab`, `pinTab`, a limit, what closing
the current one opens), then the row of tabs, the list on phones, "Consultar
ao lado".
**Done when:** a leader edits a program, checks the escalas in another tab and
comes back to the text still there; it all works with the keyboard.

## Step 8.3 — Shared pieces
Buttons, fields, cards, chips, lists with handle, swipe and "⋯", dialogs,
messages, empty and error states.
**Done when:** no component uses an old token.

## Step 8.4 — Members' pages
Início, Celebração, Agenda (today's calendar), Minhas escalas, Avisos, Meu
perfil, Entrar, Sem acesso, 404.

## Step 8.5 — Management pages
Agenda, Celebrações and the program editor, Escalas, Repertório, Comunicação,
Pessoas, Configurações.

## Step 8.6 — Public agenda, print and emails

## Step 8.7 — Polish
Every role over every page, 360 px, dark, print, "reduce motion". The old
tokens and `design/tokens.css` removed. `CLAUDE.md`, `STATUS.md`,
`DECISIONS.md`, `docs/deploy/SPEC-8-DEPLOY.md`.
**Done when:** `lint`, `typecheck`, `test`, `build` pass and nothing that
worked in Slice 7 is missing.
