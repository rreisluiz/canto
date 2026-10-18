# DESIGN — Canto

**Look:** a well-printed church bulletin. Reverent, warm, traditional, clear.
Calm surfaces, one accent, generous spacing, readable on a phone in sunlight.

**Sources of truth**
- Design system (tokens, brand book, components):
  https://claude.ai/artifact/4K7zgbK7HqwNrRJPHPVZBj
- Screen mockups (light and dark pages):
  https://claude.ai/artifact/J8V8YwigwGtYiRH4gvTELc
- Tokens as CSS: `design/tokens.css` (copy into `src/app/globals.css`).

The mockups show **layout, content and states**; they are not code to copy.
Rebuild them with Tailwind utilities + shadcn/ui components.

## Rules that always apply

1. **Tokens only.** Use `bg-paper`, `text-stone`, `border-hairline`,
   `bg-brass-tint`… Never write a hex value in a component.
2. **One accent.** `brass` marks at most one thing per view: the Sábado
   badge, the "Agora" item, the focus ring, the unread dot. Brass is never
   small text: accent text uses `text-brass-text`.
3. **One primary button per view** (`bg-primary text-on-primary`). Other
   buttons: secondary (paper + hairline border) or ghost. No disabled
   buttons: hide what isn't available, or explain in a line.
4. **Status = icon + word**, never color alone: ✓ Confirmado (olive),
   relógio Pendente (amber), ✕ Recusado (wine). Icons: lucide `circle-check`,
   `clock`, `circle-x`.
5. **Visibility = icon + word** in a neutral chip: globe Público, users
   Membros, lock Equipe.
6. **Borders, not shadows.** Cards: `bg-paper border border-hairline
   rounded-[12px]`. Controls: `rounded-[8px]`. Badges: `rounded-[6px]`.
7. **Type.** Fraunces 500 (`font-display`) for page titles (32/38), event
   titles (22/28) and section headings (18/24). Inter for everything else:
   body 15/22, labels 14/20 (500), captions 12/16 (500, the minimum size).
   Times always `tabular` (tabular numbers).
8. **Mobile first at 360 px.** 16 px side gutter, touch targets ≥ 44 px, no
   horizontal scroll. Member pages max 640 px wide on desktop.
9. **Header and navigation:** header `bg-chrome text-on-chrome` with ☰ and
   "Canto" in Fraunces 22. On every app page, a **navbar on the left**
   (`bg-paper`, hairline right border) lists the pages my access allows:
   the 4 members' pages, then "Gestão", "Áreas" and "Admin" groups (caption
   headings, stone, uppercase); active item `bg-paper-sunk font-semibold`.
   Desktop: ☰ switches it between icons + names and icons only. Phones: ☰
   opens it as a drawer from the left (slides in, dimmed background), and
   the bottom nav stays: 4 items (Início, Celebração, Calendário, Minhas
   escalas; Avisos is a section of Início until Slice 4), active item
   `font-semibold` with a 2 px ink bar on top.
10. **Dark mode** comes later, but every component must already look right
    with `<html data-theme="dark">` because it only uses tokens.
11. **My name stands out.** Wherever people's names are listed (team lists,
    program rows, schedule grids, pickers), the logged-in person's name uses
    `PersonName` / `PeopleNames`: semibold `text-ink` on a quiet
    `bg-paper-sunk` pill (`rounded-[6px] px-1`), read as "Luiz (você)" by
    screen readers. Never brass (rule 2). The header's own name is not
    highlighted: there it is always me.

## Components for Slice 1

| Component | What it shows | Mockup |
| --- | --- | --- |
| `AppHeader`, `BottomNav` | Header bar and 4-tab nav | Celebração (membro) |
| `EventCard` | Date line (stone), title (display), time, location (map-pin), Sábado badge, "Mensagem com … — tema" and "Louvor com … · formato" when set (Step 2.8; the preacher via `PersonName`), my role + status; cancelled = strikethrough + "Cancelado — motivo" | Minhas escalas |
| `StatusBadge` | ok / pending / no + Sábado variant | design system |
| `VisibilityTag` | Público / Membros / Equipe | design system |
| `ProgramTimeline` | 52 px time column (tabular), item name (label), detail line (stone: songs + keys, people); `now` = brass-tint + 3 px inner brass bar + "Agora" in brass-text; `next` = "A seguir" in stone; past = stone | Celebração (membro) |
| `TeamList` | Ministry name (stone) left, names right, one row per ministry | Celebração (membro) |
| `PersonName` | A name; mine highlighted (rule 11). `PeopleNames` joins several ("Pedro e Débora") | — |
| `SongRow` | Number, title, meta (stone), link chips, key in a bordered box on the right | Celebração (membro), Seletor de música |
| `Welcome` | Início's top: "Olá, Nome" (page title) + "Administrador"; card with my ministries and positions + "Líder" (neutral chips, never brass) and "N escalas aguardam sua resposta" → Minhas escalas | — |
| `MyAssignmentCard` | "Você está escalado", positions, status, collapsible Orientações, Confirmar (primary) + Recusar (secondary) | Celebração (membro) |

## Copy (pt-BR)

Use the community's words: Celebração, Cronograma, Equipe escalada,
Mensagem, Vem pra Poltrona, Momento CASA, Avisos, Minhas escalas,
Orientações, Áudio. Buttons are short verbs: "Confirmar", "Recusar",
"Baixar cronograma", "Entrar". Dates `sábado, 17 de outubro`; times `10:03`.

Empty states invite, they don't apologize:
- Minhas escalas: "Nenhuma escala por enquanto. Quando um líder te escalar, ela aparece aqui."
- Calendário: "Nada marcado nas próximas semanas."

## Print ("Baixar cronograma")

White page, ink text, no header/nav/buttons (`no-print`), no brass fills.
Order: title + date + location, Cronograma, Equipe escalada, Músicas do dia.
Fit on one or two A4 pages.
