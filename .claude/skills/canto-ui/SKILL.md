---
name: canto-ui
description: Build or change any Canto screen or component so it matches the design system — tokens, typography, status badges, cards, program timeline, pt-BR copy, mobile-first, print. Use for every UI change in src/app or src/components.
---

# Canto UI

Rules and sizes: `docs/DESIGN.md`. Pieces: `src/components/kit.tsx`. Look for one
there before writing markup: most screens are made of `PageHead`,
`SectionTitle`, `BigDay`, `Rows`, `RowDay`, `Mark`, `AnswerMark`, `Notice`,
`Field`, `Facts`, `Empty`, `LinkButton`.

## Checklist for every screen
- [ ] **Tokens only.** `bg-page`, `bg-surface`, `bg-sunken`, `bg-papyrus`,
      `bg-band text-on-band`, `bg-night text-on-night`, `border-line`,
      `text-ink`, `text-soft`, `bg-primary text-on-primary`, `text-gold-text`,
      `bg-gold-tint`, `text-ok`/`warn`/`danger` with their `-tint`. No hex, no
      Tailwind palette colors.
- [ ] Look at it in the dark theme too (Meu perfil, or
      `<html data-theme="dark">`).
- [ ] One primary button per view; one element with the biggest size.
- [ ] Marcellus (`nm`, `font-display`) only for names: a theme, a text, the
      brand. Never bold. Everything else is Ysabeau; what guides is 800.
- [ ] Big sizes through `dz` or `nm` with `--s` (phone) and `--S` (computer), so
      `--dz` scales them all.
- [ ] Status = icon + word (`Mark`), never color alone.
- [ ] Something with states (draft, published…): `StateBar` on its page,
      `StateTag` in lists.
- [ ] Every page can be reached by tapping, on a phone too.
- [ ] Names through `PersonName` / `PeopleNames` with `meId`.
- [ ] 360 px with no sideways scroll; targets of 44 px (`min-h-11`).
- [ ] On computers use the width with columns, not by stretching.
- [ ] Panels, menus and questions use `Sheet`; order uses `DragList` with ↑ ↓;
      "⋯" (`RowMenu`) shows what a swipe shows.
- [ ] Who can't edit sees who edits it (`EditedBy`), not a dead button.
- [ ] Texts in `src/i18n/pt-BR.ts`: plain sentences, "Guardar", no " · ", no em
      dash. Times `tabular`.
- [ ] Empty, loading and error states, each saying what to do next.
- [ ] `no-print` on menus and buttons.

## Writing data
Call a Server Action through `useAction` or `ActionButton`: they give the
pending state and the error text. The action ends with `refresh()` or
`refreshWithAgenda()`.
