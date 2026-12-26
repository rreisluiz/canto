// The open pages of Gestão, like a browser's tabs (Slice 8). Pure functions
// over a list, so the rules are tested here and the component only draws
// them. The list is kept in this browser, per person, and cleared on Sair.

export type Tab = {
  /** Path + query of the page: where the tab goes back to. */
  href: string;
  title: string;
  pinned: boolean;
};

/** More than this and names stop being readable: the oldest unpinned one leaves. */
export const TAB_LIMIT = 8;

/** localStorage key: one list per person, so a shared computer never mixes them. */
export const tabsKey = (personId: string) => `canto:abas:${personId}`;

/** Two addresses are the same tab when their path is the same: filters change inside a tab. */
export const pathOf = (href: string) => href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";

const sameTab = (a: string, b: string) => pathOf(a) === pathOf(b);

/** Pinned first, each group in the order it was opened. */
const ordered = (tabs: Tab[]) => [
  ...tabs.filter((tab) => tab.pinned),
  ...tabs.filter((tab) => !tab.pinned),
];

/**
 * The page I am on, as a tab: a new one goes last; an open one keeps its
 * place and learns the new filters and title. Over the limit, the oldest
 * unpinned tab closes (never the one just opened).
 */
export function openTab(tabs: readonly Tab[], page: { href: string; title: string }): Tab[] {
  const at = tabs.findIndex((tab) => sameTab(tab.href, page.href));
  if (at >= 0) {
    return tabs.map((tab, i) => (i === at ? { ...tab, href: page.href, title: page.title } : tab));
  }
  const next = [...tabs, { ...page, pinned: false }];
  while (next.length > TAB_LIMIT) {
    const oldest = next.findIndex((tab, i) => !tab.pinned && i < next.length - 1);
    if (oldest < 0) break;
    next.splice(oldest, 1);
  }
  return ordered(next);
}

/**
 * Closes a tab. `goTo` is where to land when it was the current one: the tab
 * that took its place, or the one before, or null (nothing left: the menu's
 * Início). null too when another tab was closed: stay where you are.
 */
export function closeTab(
  tabs: readonly Tab[],
  href: string,
  current: string,
): { tabs: Tab[]; goTo: string | null; closedCurrent: boolean } {
  const at = tabs.findIndex((tab) => sameTab(tab.href, href));
  const closedCurrent = sameTab(href, current);
  if (at < 0) return { tabs: [...tabs], goTo: null, closedCurrent: false };
  const left = tabs.filter((_, i) => i !== at);
  const neighbor = left[at] ?? left[at - 1] ?? null;
  return { tabs: left, goTo: closedCurrent ? (neighbor?.href ?? null) : null, closedCurrent };
}

/** Pins or releases a tab; pinned ones stay on the left and never close by themselves. */
export function pinTab(tabs: readonly Tab[], href: string): Tab[] {
  return ordered(
    tabs.map((tab) => (sameTab(tab.href, href) ? { ...tab, pinned: !tab.pinned } : tab)),
  );
}

/** What localStorage gave back, or [] for anything that isn't a list of tabs of this app. */
export function parseTabs(raw: string | null): Tab[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (tab): tab is Tab =>
          typeof tab?.href === "string" &&
          tab.href.startsWith("/") &&
          !tab.href.startsWith("//") &&
          typeof tab.title === "string",
      )
      .slice(0, TAB_LIMIT)
      .map((tab) => ({ href: tab.href, title: tab.title, pinned: tab.pinned === true }));
  } catch {
    return [];
  }
}

/** "Agenda · Canto" → "Agenda": a page's title as its tab's name. */
export const tabTitle = (documentTitle: string) => documentTitle.replace(/\s*·\s*Canto$/, "");
