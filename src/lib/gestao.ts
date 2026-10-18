import type { Access } from "@/lib/domain/access";
import { t } from "@/i18n/pt-BR";

/** Cookie that remembers the desktop navbar collapsed to icons ("collapsed"). */
export const NAV_COOKIE = "gestao-nav";

/** A section of /gestao (navbar on the left, stacked list on phones). */
export type GestaoSection = { slug: string; href: string; label: string };

/** Sections under one heading ("Áreas", "Admin"); the first group has none. */
export type GestaoGroup = { label: string | null; sections: GestaoSection[] };

const section = (slug: string, label: string): GestaoSection => ({
  slug,
  href: `/gestao/${slug}`,
  label,
});

const { sections: s, groups: g } = t.gestao;

// In the mockups' order. Every leader sees the areas (other leaders get
// read-only views there); Configurações is for admins only.
const groups: (GestaoGroup & { adminOnly?: true })[] = [
  {
    label: null,
    sections: [
      section("calendario", s.calendar),
      section("programacao", s.program),
      section("escalas", s.schedules),
      section("pessoas", s.people),
    ],
  },
  { label: g.areas, sections: [section("louvor", s.worship), section("midia", s.media)] },
  { label: g.admin, adminOnly: true, sections: [section("configuracoes", s.settings)] },
];

/** The groups of sections I can open. */
export function gestaoGroups(access: Access): GestaoGroup[] {
  return groups
    .filter((group) => !group.adminOnly || access.isAdmin)
    .map(({ label, sections }) => ({ label, sections }));
}

/** The section a /gestao/… URL starts with, or null for an unknown one. */
export function findSection(slug: string): (GestaoSection & { adminOnly: boolean }) | null {
  for (const group of groups) {
    const found = group.sections.find((item) => item.slug === slug);
    if (found) return { ...found, adminOnly: group.adminOnly ?? false };
  }
  return null;
}
