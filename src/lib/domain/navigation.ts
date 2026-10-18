import type { Access } from "./access";
import { t } from "@/i18n/pt-BR";

/** A page in the navigation; `key` also picks its icon. */
export type NavItem = { key: string; href: string; label: string };

/** Items under one heading ("Gestão", "Áreas", "Admin"); the members' group has none. */
export type NavGroup = { label: string | null; items: NavItem[] };

/** Cookie that remembers the desktop navbar collapsed to icons ("collapsed"). */
export const NAV_COOKIE = "nav";

const { nav } = t;

/** Everyone's pages: the bottom nav on phones and the top of the navbar. */
export const memberItems: NavItem[] = [
  { key: "home", href: "/", label: nav.home },
  { key: "celebrations", href: "/celebracoes", label: nav.celebrations },
  { key: "calendar", href: "/calendario", label: nav.calendar },
  { key: "mySchedules", href: "/minhas-escalas", label: nav.mySchedules },
];

const gestao = (key: string, slug: string, label: string): NavItem => ({
  key,
  href: `/gestao/${slug}`,
  label,
});

// No Calendário here: one /calendario for everyone, where leaders also
// create and edit events (developer, 2026-10-18).
const management: NavGroup = {
  label: nav.groups.management,
  items: [
    gestao("program", "programacao", nav.program),
    gestao("schedules", "escalas", nav.schedules),
    gestao("people", "pessoas", nav.people),
  ],
};
const areas: NavGroup = {
  label: nav.groups.areas,
  items: [gestao("worship", "louvor", nav.worship), gestao("media", "midia", nav.media)],
};
const admin: NavGroup = {
  label: nav.groups.admin,
  items: [gestao("settings", "configuracoes", nav.settings)],
};

/**
 * The navbar for my access: everyone gets the members' pages; leaders and
 * admin also Gestão and the areas (other leaders read the areas); only
 * admins get Configurações. `null` = access not known yet: members' pages.
 */
export function navGroups(access: Access | null): NavGroup[] {
  const groups: NavGroup[] = [{ label: null, items: memberItems }];
  if (access?.canManage) groups.push(management, areas);
  if (access?.isAdmin) groups.push(admin);
  return groups;
}

/** The Gestão page of a /gestao/… slug, or null for an unknown one. */
export function findGestaoSection(slug: string): (NavItem & { adminOnly: boolean }) | null {
  for (const group of [management, areas, admin]) {
    const found = group.items.find((item) => item.href === `/gestao/${slug}`);
    if (found) return { ...found, adminOnly: group === admin };
  }
  return null;
}
