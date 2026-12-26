---
name: canto-ui
description: Build or change any Canto screen or component so it matches the design system — tokens, typography, status badges, cards, program timeline, pt-BR copy, mobile-first, print. Use for every UI change in src/app or src/components.
---

# Canto UI

**Which look?** Until Slice 8 (`docs/SPEC-8.md`) replaces the tokens, a fix on
an existing screen follows this skill and `docs/v1/DESIGN.md`. Slice 8 and
later follow `docs/DESIGN.md`; Step 8.0 rewrites this skill.

Read `docs/v1/DESIGN.md` (rules + component table). The mockups are the visual
reference (layout and content), not code to paste.

## Checklist for every screen
- [ ] Only token utilities: `bg-parchment`, `bg-paper`, `bg-paper-sunk`,
      `border-hairline`, `text-ink`, `text-stone`, `bg-primary
      text-on-primary`, `bg-chrome text-on-chrome`, `text-brass-text`,
      `bg-brass-tint`, `text-olive bg-olive-tint`, `text-amber bg-amber-tint`,
      `text-wine bg-wine-tint`. No hex, no Tailwind palette colors (`gray-500`).
- [ ] At most ONE brass accent and ONE primary button in the view.
- [ ] Status and visibility shown with icon + word.
- [ ] People's names go through `PersonName` / `PeopleNames` with `meId`, so
      the logged-in person's name is highlighted (DESIGN.md rule 11).
- [ ] Headings `font-display font-medium`; times `tabular`.
- [ ] Mobile at 360 px: `px-4`, targets `min-h-11` (44 px), no horizontal scroll.
- [ ] Desktop uses the width (up to 1440 px) with columns, never by
      stretching one element: lists as grids (`DaySection`, 2–3 columns),
      detail pages main + side column, forms two columns (DESIGN rule 8).
- [ ] Motion like the rest of the app, quiet (DESIGN "Motion"): `stagger`
      on lists, `Disclosure` for secondary parts and options,
      `animate-fade-down` for panels that open in place, `animate-pop` for a
      success check; nothing showy; works with "reduce motion".
- [ ] Real elements: `<button>`, `<a>`, `<label>` + `<input>`; icon-only
      buttons have `aria-label`; focus ring visible (`ring-brass`).
- [ ] All text from `src/i18n/pt-BR.ts`; dates via `formatDate`, times via
      `formatTime`.
- [ ] Works unchanged under `<html data-theme="dark">` (tokens only).
- [ ] Empty, loading and error states written (short, pt-BR, inviting).

## Snippets
Card:
```tsx
<article className="rounded-[12px] border border-hairline bg-paper p-4">…</article>
```
Status badge:
```tsx
<span className="inline-flex items-center gap-1 rounded-[6px] bg-olive-tint px-2 py-0.5 text-xs font-medium text-olive">
  <CircleCheck className="size-3.5" aria-hidden /> Confirmado
</span>
```
"Agora" program row:
```tsx
<li className="grid grid-cols-[52px_1fr] gap-3 px-4 py-3 bg-brass-tint shadow-[inset_3px_0_0_var(--brass)]">
  <span className="tabular font-medium text-brass-text">{formatTime(item.startsAt)}</span>
  <div><span className="text-sm font-medium">{item.title}</span>
    <span className="ml-2 text-xs font-medium text-brass-text">{t.program.now}</span></div>
</li>
```
Print: put `no-print` on header, nav and buttons.
