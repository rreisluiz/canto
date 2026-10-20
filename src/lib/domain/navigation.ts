import type { Access } from "./access";
import { t } from "@/i18n/pt-BR";

/** A page in the navigation; `key` also picks its icon; `badge` = how many new things (the dot). */
export type NavItem = { key: string; href: string; label: string; badge?: number };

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

/**
 * Avisos, for everyone, in the navbar only: on phones the bottom nav keeps
 * its 4 tabs, and Início shows the latest avisos (with the dot on its tab).
 */
export const announcementsItem: NavItem = {
  key: "announcements",
  href: "/avisos",
  label: nav.announcements,
};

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
 * The navbar for my access: everyone gets the members' pages and Avisos
 * (with `unread`, the dot); leaders and admin also Gestão and the areas
 * (other leaders read the areas); Secretaria, when it leads nothing, only
 * Gestão · Pessoas; only admins get Configurações. `null` = access not known
 * yet: members' pages.
 */
export function navGroups(access: Access | null, unread = 0): NavGroup[] {
  const groups: NavGroup[] = [
    { label: null, items: [...memberItems, { ...announcementsItem, badge: unread }] },
  ];
  if (access?.canManage) groups.push(management, areas);
  else if (access?.seesPeople) {
    groups.push({
      ...management,
      items: management.items.filter((item) => item.key === "people"),
    });
  }
  if (access?.isAdmin) groups.push(admin);
  return groups;
}

/**
 * A page of this app to go back to (`?voltar=` on Reativar and Excluir),
 * or null: only a path on this site ("/calendario?vista=ano"), never
 * another site ("//evil.example", "https://…") or a script.
 */
export function internalPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}

/** The `?ok=` messages a page shows after an action sent it back ("Evento excluído"). */
export type StatusKey = keyof typeof t.statusMessages;

/** `href` with its `?ok=` message, keeping its own query: "/calendario?vista=ano&ok=excluido". */
export function withStatus(href: string, key: StatusKey): string {
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("ok", key);
  return `${path}?${params.toString()}`;
}

/** The Gestão page of a /gestao/… slug, or null for an unknown one. */
export function findGestaoSection(slug: string): (NavItem & { adminOnly: boolean }) | null {
  for (const group of [management, areas, admin]) {
    const found = group.items.find((item) => item.href === `/gestao/${slug}`);
    if (found) return { ...found, adminOnly: group === admin };
  }
  return null;
}
