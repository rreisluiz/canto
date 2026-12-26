import type { Access, AccessArea } from "./access";
import { t } from "@/i18n/pt-BR";

/** A page in the navigation; `key` also picks its icon; `badge` = how many new things (the dot). */
export type NavItem = { key: string; href: string; label: string; badge?: number };

/** The two menus: "Meu canto" (everyone) and "Gestão" (empty for who manages nothing). */
export type NavMenus = { member: NavItem[]; management: NavItem[] };

export type NavArea = "canto" | "gestao";

/** Cookie that remembers the menu narrowed to icons ("collapsed"). */
export const NAV_COOKIE = "nav";

const { nav } = t;

/** The phone's bottom bar for members; Avisos is the bell on top. */
export const memberItems: NavItem[] = [
  { key: "home", href: "/", label: nav.home },
  { key: "celebrations", href: "/celebracoes", label: nav.celebrations },
  { key: "calendar", href: "/calendario", label: nav.calendar },
  { key: "mySchedules", href: "/minhas-escalas", label: nav.mySchedules },
];

export const announcementsItem: NavItem = {
  key: "announcements",
  href: "/avisos",
  label: nav.announcements,
};

const diaryItem: NavItem = { key: "diary", href: "/canto-diario", label: nav.diary };

/** The visitors' menu: the public pages, no login. */
export const publicItems = [
  { href: "/epopeia", label: nav.home },
  { href: "/agenda", label: nav.calendar },
  { href: diaryItem.href, label: diaryItem.label },
] as const;

const gestao = (key: string, slug: string, label: string): NavItem => ({
  key,
  href: `/gestao${slug}`,
  label,
});

// By function, never by ministry (docs/PRODUCT.md): the same menu for every
// leader. What each one may change inside a page is another question
// (access.ts), and the page answers it.
const managementItems: NavItem[] = [
  gestao("saturday", "", nav.home),
  { key: "calendar", href: "/calendario", label: nav.calendar },
  gestao("celebrations", "/celebracoes", nav.celebrationsAll),
  gestao("sermon", "/mensagem", nav.sermon),
  gestao("schedules", "/escalas", nav.schedules),
  gestao("songs", "/repertorio", nav.songs),
  gestao("communication", "/comunicacao", nav.communication),
  gestao("people", "/pessoas", nav.people),
];
const settingsItem = gestao("settings", "/configuracoes", nav.settings);

/** Which menu item opens the way to each area a person can be given. */
const itemOfArea: Record<AccessArea, string> = {
  agenda: "calendar",
  celebrations: "celebrations",
  sermon: "sermon",
  schedules: "schedules",
  repertoire: "songs",
  communication: "communication",
  texts: "communication",
  people: "people",
};

/**
 * The menus for my access: everyone gets Meu canto; leaders and admin the
 * whole Gestão (only admins Configurações); someone who leads nothing sees
 * only the pages of the areas the admin gave them, and Secretaria sees
 * Pessoas. `null` = access not known yet: only the members' menu.
 */
export function navMenus(access: Access | null, unread = 0): NavMenus {
  const member = [...memberItems, { ...announcementsItem, badge: unread }, diaryItem];
  if (!access) return { member, management: [] };
  if (access.canManage) {
    return { member, management: access.isAdmin ? [...managementItems, settingsItem] : managementItems };
  }
  const given = new Set(access.grants.map((grant) => itemOfArea[grant.area]));
  if (access.seesPeople) given.add("people");
  return { member, management: managementItems.filter((item) => given.has(item.key)) };
}

const EXTRA_CELEBRATION = "/celebracoes/nova";

/** Whether a path belongs to a menu item: "/" and "/gestao" only on themselves. */
export function isCurrent(item: NavItem, pathname: string | null): boolean {
  if (pathname === null) return false;
  if (item.key === "saturday") return pathname === "/gestao" || pathname.startsWith("/gestao/sabado");
  if (item.key === "celebrations" && pathname.startsWith("/gestao/programacao")) {
    return item.href.startsWith("/gestao");
  }
  // "Celebração extra" is opened from Gestão's list, whatever its address.
  if (item.href.endsWith("/celebracoes") && pathname === EXTRA_CELEBRATION) {
    return item.href.startsWith("/gestao");
  }
  return pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
}

/**
 * Which menu a page shows. /gestao and the extra celebration's form are
 * always Gestão and the others Meu canto; the Agenda is one page for everyone, so it keeps the side the
 * person came from (`last`).
 */
export function areaOf(pathname: string | null, last: NavArea, hasManagement: boolean): NavArea {
  if (!hasManagement || pathname === null) return "canto";
  if (pathname.startsWith("/gestao") || pathname === EXTRA_CELEBRATION) return "gestao";
  if (pathname.startsWith("/calendario")) return last;
  return "canto";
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
