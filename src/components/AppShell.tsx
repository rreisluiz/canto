"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bell, Copy, Eye, List, LogOut, PanelLeft, Pin, Plus, X } from "lucide-react";
import { Logo, EpopeiaMark } from "@/components/Logo";
import { navIcons } from "@/components/navIcons";
import { PersonAvatar } from "@/components/PersonName";
import { Sheet } from "@/components/Sheet";
import { ThemeButton, ThemeSync } from "@/components/ThemeControls";
import { signOut } from "@/app/auth/actions";
import {
  areaOf,
  isCurrent,
  memberItems,
  NAV_COOKIE,
  type NavArea,
  type NavItem,
  type NavMenus,
} from "@/lib/domain/navigation";
import { closeTab, openTab, pathOf, pinTab, tabTitle, type Tab } from "@/lib/domain/tabs";
import type { ThemePref } from "@/lib/domain/theme";
import { clearTabs, isUnsaved, markSaved, markUnsaved, updateTabs, useTabs } from "@/lib/tabs-store";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export type ShellPerson = {
  id: string;
  name: string;
  photoPath: string | null;
  theme: ThemePref;
  /** "Líder do Louvor", "Administração", "Louvor, Mídia"… */
  caption: string;
};

export type ShellProps = {
  menus: NavMenus;
  /** null while the session is still loading: the menu shows, the card waits. */
  person: ShellPerson | null;
  unread: number;
  collapsed: boolean;
};

const setCookie = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

// Pages that ask one question and leave: they never become a tab.
const PASSING = /\/(cancelar|excluir|reativar)$/;

const embedded = () => window.self !== window.top;

/**
 * Everything around a page of the app (Slice 8). Two looks, one component:
 * Meu canto (light menu, no tabs) and Gestão (petróleo-noite menu, the open
 * pages as tabs, "Consultar ao lado"). On phones the menu becomes a bar at
 * the bottom. The path is read behind Suspense; the fallback is the members'
 * menu with nothing marked.
 */
export function AppShell(props: ShellProps) {
  return (
    <Suspense
      fallback={<Frame {...props} pathname={null} query="" area="canto" setArea={() => {}} />}
    >
      <CurrentFrame {...props} />
    </Suspense>
  );
}

function CurrentFrame(props: ShellProps) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const hasManagement = props.menus.management.length > 0;
  // Which side the Agenda shows: the last one used, on this device.
  const [last, setLast] = useState<NavArea>("gestao");
  const here = areaOf(pathname, last, hasManagement);
  if (hasManagement && here !== last && !pathname.startsWith("/calendario")) setLast(here);
  return (
    <Frame {...props} pathname={pathname} query={query} area={here} setArea={setLast} />
  );
}

type FrameProps = ShellProps & {
  pathname: string | null;
  query: string;
  area: NavArea;
  setArea: (area: NavArea) => void;
};

function Frame(props: FrameProps) {
  const { menus, person, unread, pathname, area } = props;
  const [menuOpen, setMenuOpen] = useState(false);
  const gestao = area === "gestao";
  return (
    <>
      <SideMenu {...props} />
      <PhoneTop {...props} person={person} unread={unread} />
      {gestao && person ? (
        <ManagementBars {...props} person={person} openMenu={() => setMenuOpen(true)} />
      ) : (
        <PhoneBar
          label={t.nav.label}
          count={memberItems.length}
          active={memberItems.findIndex((item) => isCurrent(item, pathname))}
        >
          {memberItems.map((item) => (
            <BarItem key={item.key} item={item} current={isCurrent(item, pathname)} />
          ))}
        </PhoneBar>
      )}
      <Sheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={t.nav.menu}
        side="menu"
      >
        {/* A tap on a link closes the menu; the page changes under it. */}
        <div
          className="h-full"
          onClick={(event) => (event.target as Element).closest("a") && setMenuOpen(false)}
        >
          <MenuBody {...props} collapsed={false} inSheet />
        </div>
      </Sheet>
      {person && <ThemeSync saved={person.theme} />}
      {menus.management.length > 0 && <UnsavedWatcher pathname={pathname} />}
    </>
  );
}

/** The menu on the left, on computers. */
function SideMenu(props: FrameProps) {
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const narrow = collapsed ?? props.collapsed;
  return (
    <aside
      className={cn(
        "shell-chrome no-print sticky top-0 col-start-1 row-span-2 row-start-1 hidden h-dvh shrink-0 self-start overflow-y-auto transition-[width] duration-200 ease-soft lg:block",
        narrow ? "w-[78px]" : "w-[262px]",
      )}
    >
      <MenuBody
        {...props}
        collapsed={narrow}
        onToggle={() => {
          setCollapsed(!narrow);
          setCookie(NAV_COOKIE, narrow ? "expanded" : "collapsed");
        }}
      />
    </aside>
  );
}

function MenuBody({
  menus,
  person,
  pathname,
  area,
  setArea,
  collapsed,
  onToggle,
  inSheet = false,
}: FrameProps & { onToggle?: () => void; inSheet?: boolean }) {
  const dark = area === "gestao";
  const items = dark ? menus.management : menus.member;
  return (
    <div
      className={cn(
        "flex min-h-full flex-col px-4 pt-6 pb-4",
        dark ? "bg-night text-on-night" : "bg-sunken text-ink",
        !dark && !inSheet && "border-r border-line",
        collapsed && "px-3",
      )}
    >
      <div className={cn("mb-5 flex items-center", collapsed ? "justify-center" : "pl-2")}>
        <Link href="/" className="rounded-md">
          <Logo onDark={dark} compact={collapsed} className="in-data-[theme=dark]:text-white" />
        </Link>
      </div>
      {menus.management.length > 0 && !collapsed && (
        <AreaSwitch menus={menus} area={area} setArea={setArea} dark={dark} className="mb-4" />
      )}
      <nav aria-label={dark ? t.nav.groups.management : t.nav.label}>
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => {
            const Icon = navIcons[item.key];
            const current = isCurrent(item, pathname);
            const name = item.badge ? `${item.label}, ${t.nav.unread(item.badge)}` : item.label;
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  aria-label={collapsed || item.badge ? name : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-md px-3 text-base font-semibold whitespace-nowrap",
                    collapsed && "justify-center px-0",
                    current
                      ? dark
                        ? "bg-gold-night text-[#12282A]"
                        : "bg-primary text-on-primary"
                      : dark
                        ? "hover:bg-white/10"
                        : "hover:bg-line/50",
                  )}
                >
                  <span className="relative">
                    <Icon aria-hidden className="size-[22px]" />
                    {(item.badge ?? 0) > 0 && (
                      <span
                        aria-hidden
                        className="absolute -top-1 -right-1 size-2.5 rounded-full bg-gold ring-2 ring-sunken"
                      />
                    )}
                  </span>
                  {!collapsed && item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto flex flex-col gap-2 pt-6">
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? t.nav.expand : t.nav.collapse}
            title={collapsed ? t.nav.expand : t.nav.collapse}
            className={cn(
              "inline-flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-semibold",
              collapsed && "justify-center px-0",
              dark ? "text-on-night-soft hover:bg-white/10" : "text-soft hover:bg-line/50",
            )}
          >
            <PanelLeft aria-hidden className="size-5" />
            {!collapsed && t.nav.collapse}
          </button>
        )}
        {person && <PersonCard person={person} dark={dark} collapsed={collapsed} />}
      </div>
    </div>
  );
}

/** "Meu canto | Gestão": the two sides of the app, for who manages something. */
function AreaSwitch({
  menus,
  area,
  setArea,
  dark = false,
  className,
}: Pick<FrameProps, "menus" | "area" | "setArea"> & { dark?: boolean; className?: string }) {
  const sides = [
    { side: "canto", href: "/", label: t.nav.myCanto },
    { side: "gestao", href: menus.management[0].href, label: t.nav.groups.management },
  ] as const;
  return (
    <div
      role="group"
      aria-label={t.nav.area}
      className={cn(
        "grid grid-cols-2 rounded-md border p-[3px]",
        dark ? "border-white/30" : "border-line",
        className,
      )}
    >
      {sides.map(({ side, href, label }) => (
        <Link
          key={side}
          href={href}
          onClick={() => setArea(side)}
          aria-current={area === side ? "true" : undefined}
          className={cn(
            "grid min-h-11 place-items-center rounded-sm text-sm font-bold whitespace-nowrap transition-colors duration-200",
            area === side
              ? dark
                ? "bg-white text-[#12282A]"
                : "bg-primary text-on-primary"
              : dark
                ? "hover:bg-white/10"
                : "hover:bg-line/50",
          )}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

/** My card at the foot of the menu: to Meu perfil, the theme, and Sair. */
function PersonCard({
  person,
  dark,
  collapsed,
}: {
  person: ShellPerson;
  dark: boolean;
  collapsed: boolean;
}) {
  const quiet = dark ? "hover:bg-white/10" : "hover:bg-line/50";
  return (
    <div
      className={cn(
        "flex flex-col rounded-lg border",
        dark ? "border-white/30" : "border-line bg-page",
        collapsed && "border-0 bg-transparent",
      )}
    >
      <Link
        href="/perfil"
        aria-label={`${t.profile.link}: ${person.name}`}
        className={cn("flex items-center gap-3 rounded-lg p-2.5", quiet, collapsed && "justify-center p-1")}
      >
        <PersonAvatar
          name={person.name}
          photoPath={person.photoPath}
          size="nav"
          className={dark ? "bg-gold-night text-[#12282A]" : "bg-primary text-on-primary"}
        />
        {!collapsed && (
          <span className="min-w-0 leading-tight">
            <b className="block truncate text-base font-bold">{person.name.split(" ")[0]}</b>
            <span className={cn("block truncate text-xs", dark ? "text-on-night-soft" : "text-soft")}>
              {person.caption}
            </span>
          </span>
        )}
      </Link>
      {!collapsed && (
        <div
          className={cn("flex items-center border-t px-1", dark ? "border-white/20" : "border-line")}
        >
          <ThemeButton saved={person.theme} />
          <form
            action={signOut}
            onSubmit={() => clearTabs(person.id)}
            className="ml-auto"
          >
            <button
              type="submit"
              className={cn("inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold", quiet)}
            >
              <LogOut aria-hidden className="size-[18px]" />
              {t.auth.signOut}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/**
 * Phones: the logo, the bell and my photo, then the way into Gestão and back
 * (without it a phone has no door to it). Dark in Gestão, like its menu on
 * computers, so the color says which side I am on. The gold line below it
 * answers the one of the bottom bar.
 */
function PhoneTop({ menus, person, unread, area, setArea }: FrameProps) {
  const dark = area === "gestao";
  return (
    <div
      className={cn(
        "shell-chrome no-print border-b-[3px] border-gold-night px-4 py-2 transition-colors duration-300 lg:hidden dark:border-gold-text",
        dark ? "bg-night text-on-night" : "bg-page",
      )}
    >
      <header className="flex items-center gap-1">
        <Link href="/" className="mr-auto rounded-md">
          <Logo onDark={dark} className="in-data-[theme=dark]:text-white" />
        </Link>
        <Link
          href="/avisos"
          aria-label={unread > 0 ? `${t.nav.announcements}, ${t.nav.unread(unread)}` : t.nav.announcements}
          className="relative inline-grid size-12 place-items-center rounded-md"
        >
          <Bell aria-hidden className="size-6" />
          {unread > 0 && (
            <span
              aria-hidden
              className={cn(
                "absolute top-2 right-2 size-3 rounded-full ring-2",
                dark ? "bg-gold-night ring-night" : "bg-gold ring-page",
              )}
            />
          )}
        </Link>
        {person && (
          <Link href="/perfil" aria-label={t.profile.link} className="rounded-full">
            <PersonAvatar
              name={person.name}
              photoPath={person.photoPath}
              size="nav"
              className={dark ? "bg-gold-night text-[#12282A]" : "bg-primary text-on-primary"}
            />
          </Link>
        )}
      </header>
      {menus.management.length > 0 && (
        <AreaSwitch
          menus={menus}
          area={area}
          setArea={setArea}
          dark={dark}
          className="mx-auto mt-2 max-w-[640px]"
        />
      )}
    </div>
  );
}

const barItem =
  "grid min-h-16 w-full place-content-center justify-items-center gap-0.5 pt-1 pb-[env(safe-area-inset-bottom)] text-xs font-semibold -outline-offset-4";
const barItemOn = "font-bold text-on-primary";

/**
 * Where I am fills its whole part of the bar, edge to edge, under a thick
 * gold line. One block slides from item to item, so a tap is seen to land.
 */
function PhoneBar({
  label,
  count,
  active,
  children,
}: {
  label: string;
  count: number;
  /** The item I am on; -1 when the page isn't in the bar. */
  active: number;
  children: React.ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      className="shell-chrome no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-page lg:hidden"
    >
      <div className="relative mx-auto max-w-[640px]">
        <span
          aria-hidden
          className={cn(
            "absolute -top-px bottom-0 left-0 border-t-[5px] border-gold-night bg-primary transition-[translate,opacity] duration-300 ease-soft dark:border-gold-text",
            active < 0 && "opacity-0",
          )}
          style={{ width: `${100 / count}%`, translate: `${Math.max(active, 0) * 100}% 0` }}
        />
        <ul className="relative grid auto-cols-fr grid-flow-col">{children}</ul>
      </div>
    </nav>
  );
}

function BarItem({ item, current }: { item: NavItem; current: boolean }) {
  const Icon = navIcons[item.key];
  return (
    <li>
      <Link
        href={item.href}
        aria-current={current ? "page" : undefined}
        className={cn(barItem, current && barItemOn)}
      >
        <Icon aria-hidden className="size-6" />
        {item.key === "mySchedules" ? t.nav.mySchedulesShort : item.label}
      </Link>
    </li>
  );
}

/** Gestão: the row of tabs on computers, the bar on phones, and "Consultar ao lado". */
function ManagementBars({
  menus,
  person,
  pathname,
  query,
  openMenu,
}: FrameProps & { person: ShellPerson; openMenu: () => void }) {
  const router = useRouter();
  const tabs = useTabs(person.id);
  const [listOpen, setListOpen] = useState(false);
  const [aside, setAside] = useState<string | null>(null);
  const [asking, setAsking] = useState<Tab | null>(null);
  const here = pathname ?? "/gestao";
  // The phone bar: what is open over the page, else Sábado when I am there.
  const bar = aside !== null ? 3 : listOpen ? 2 : here === "/gestao" ? 1 : -1;

  // The page I am on becomes a tab, with its own title once it is known
  // (titles can stream in after the page).
  useEffect(() => {
    if (pathname === null || embedded() || PASSING.test(pathname)) return;
    const href = query ? `${pathname}?${query}` : pathname;
    const item = menus.management.find((entry) => entry.href === pathname);
    const open = () => {
      const title = tabTitle(document.title) || item?.label || t.app.name;
      updateTabs(person.id, (list) => openTab(list, { href, title }));
    };
    open();
    const observer = new MutationObserver(open);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [pathname, query, person.id, menus.management]);

  const close = (tab: Tab) => {
    const result = closeTab(tabs, tab.href, here);
    markSaved(tab.href);
    updateTabs(person.id, () => result.tabs);
    if (result.closedCurrent) router.push(result.goTo ?? menus.management[0].href);
  };
  const askClose = (tab: Tab) => (isUnsaved(tab.href) ? setAsking(tab) : close(tab));
  const pin = (tab: Tab) => updateTabs(person.id, (list) => pinTab(list, tab.href));

  return (
    <>
      <div className="shell-chrome no-print sticky top-0 z-20 col-start-2 row-start-1 hidden h-[68px] min-w-0 items-end gap-0.5 bg-tabbar px-2.5 pt-2.5 lg:flex">
        <ul
          aria-label={t.tabs.open}
          className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]"
        >
          {tabs.map((tab) => {
            const on = pathOf(tab.href) === here;
            return (
              <li
                key={pathOf(tab.href)}
                className={cn(
                  "flex h-[58px] min-w-24 items-center rounded-t-lg pl-1",
                  on ? "shrink-0 bg-page" : "bg-surface/45",
                )}
              >
                {tab.pinned && (
                  <button
                    type="button"
                    onClick={() => pin(tab)}
                    aria-label={t.tabs.unpin(tab.title)}
                    title={t.tabs.unpin(tab.title)}
                    className="inline-grid size-9 shrink-0 place-items-center rounded-sm hover:bg-line/60"
                  >
                    <Pin aria-hidden className="size-4" />
                  </button>
                )}
                <Link
                  href={tab.href}
                  aria-current={on ? "page" : undefined}
                  onDoubleClick={() => pin(tab)}
                  className={cn(
                    "flex min-h-11 max-w-52 min-w-0 flex-1 items-center rounded-sm text-sm font-semibold",
                    tab.pinned ? "pr-4" : "pl-3",
                    on && "font-bold",
                  )}
                >
                  <span className="truncate">{tab.title}</span>
                </Link>
                {!tab.pinned && (
                  <button
                    type="button"
                    onClick={() => askClose(tab)}
                    aria-label={t.tabs.close(tab.title)}
                    className="mx-1 inline-grid size-9 shrink-0 place-items-center rounded-sm hover:bg-line/60"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => setListOpen(true)}
          aria-label={t.tabs.add}
          title={t.tabs.add}
          className="mb-1 inline-grid size-12 shrink-0 place-items-center rounded-md hover:bg-surface/50"
        >
          <Plus aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => setAside(aside ? null : (tabs.find((tab) => pathOf(tab.href) !== here)?.href ?? "/gestao"))}
          aria-expanded={aside !== null}
          className="mb-1.5 ml-auto inline-flex min-h-12 shrink-0 items-center gap-2 rounded-md border-[1.5px] border-primary px-3.5 text-sm font-bold"
        >
          <Eye aria-hidden className="size-5" />
          {t.tabs.aside}
        </button>
      </div>

      <PhoneBar label={t.nav.groups.management} count={4} active={bar}>
        <li>
          <button type="button" onClick={openMenu} className={barItem}>
            <List aria-hidden className="size-6" />
            {t.nav.menu}
          </button>
        </li>
        <li>
          <Link
            href="/gestao"
            aria-current={here === "/gestao" ? "page" : undefined}
            className={cn(barItem, bar === 1 && barItemOn)}
          >
            <EpopeiaMark className="size-6" dots="fill-current" />
            {t.nav.saturday}
          </Link>
        </li>
        <li>
          <button type="button" onClick={() => setListOpen(true)} className={cn(barItem, bar === 2 && barItemOn)}>
            <Copy aria-hidden className="size-6" />
            {t.tabs.openCount(tabs.length)}
          </button>
        </li>
        <li>
          <button
            type="button"
            onClick={() => setAside(aside ?? "/gestao")}
            className={cn(barItem, bar === 3 && barItemOn)}
          >
            <Eye aria-hidden className="size-6" />
            {t.tabs.asideShort}
          </button>
        </li>
      </PhoneBar>

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title={t.tabs.pages}>
        {tabs.length > 0 && (
          <>
            <h3 className="text-sm font-bold text-soft">{t.tabs.open}</h3>
            <ul className="mb-6 divide-y divide-line border-b border-line">
              {tabs.map((tab) => (
                <li key={pathOf(tab.href)} className="flex items-center">
                  <Link
                    href={tab.href}
                    onClick={() => setListOpen(false)}
                    className="flex min-h-14 min-w-0 flex-1 items-center font-bold"
                  >
                    <span className="truncate">{tab.title}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => pin(tab)}
                    aria-pressed={tab.pinned}
                    aria-label={tab.pinned ? t.tabs.unpin(tab.title) : t.tabs.pin(tab.title)}
                    className={cn(
                      "inline-grid size-12 place-items-center rounded-md",
                      tab.pinned ? "text-primary" : "text-soft",
                    )}
                  >
                    <Pin aria-hidden className={cn("size-5", tab.pinned && "fill-current")} />
                  </button>
                  <button
                    type="button"
                    onClick={() => askClose(tab)}
                    aria-label={t.tabs.close(tab.title)}
                    className="inline-grid size-12 place-items-center rounded-md text-soft"
                  >
                    <X aria-hidden className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3 className="text-sm font-bold text-soft">{t.tabs.openAnother}</h3>
        <ul className="grid gap-1 pt-1">
          {menus.management.map((item) => {
            const Icon = navIcons[item.key];
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={() => setListOpen(false)}
                  className="flex min-h-12 items-center gap-3 rounded-md px-2 font-semibold hover:bg-sunken"
                >
                  <Icon aria-hidden className="size-[22px] text-primary" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </Sheet>

      {aside !== null && (
        <AsidePanel
          href={aside}
          tabs={tabs}
          items={menus.management}
          onChange={setAside}
          onClose={() => setAside(null)}
        />
      )}

      <Sheet
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={t.tabs.unsavedTitle}
        side="ask"
      >
        <p className="mb-5">{t.tabs.unsavedBody(asking?.title ?? "")}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setAsking(null)}
            className="min-h-12 rounded-md bg-primary px-5 font-bold text-on-primary"
          >
            {t.tabs.keep}
          </button>
          <button
            type="button"
            onClick={() => {
              if (asking) close(asking);
              setAsking(null);
            }}
            className="min-h-12 rounded-md border-[1.5px] border-danger px-5 font-bold text-danger"
          >
            {t.tabs.closeAnyway}
          </button>
        </div>
      </Sheet>
    </>
  );
}

/**
 * "Consultar ao lado": another page of Gestão next to this one, without
 * leaving it. It is the real page in a frame (THEME_SCRIPT marks it with
 * `data-embed`, and the menus hide), so it is always right and needs no
 * second version of any screen.
 */
function AsidePanel({
  href,
  tabs,
  items,
  onChange,
  onClose,
}: {
  href: string;
  tabs: Tab[];
  items: NavItem[];
  onChange: (href: string) => void;
  onClose: () => void;
}) {
  const options = new Map<string, string>();
  for (const tab of tabs) options.set(tab.href, tab.title);
  for (const item of items) if (!options.has(item.href)) options.set(item.href, item.label);
  if (!options.has(href)) options.set(href, t.nav.saturday);
  return (
    <section
      aria-label={t.tabs.aside}
      className="shell-chrome no-print fixed inset-0 z-40 flex animate-rise-in flex-col border-line bg-page lg:inset-y-0 lg:right-0 lg:left-auto lg:w-[min(46vw,720px)] lg:border-l lg:shadow-[-14px_0_34px_#0b2a2a2e]"
    >
      <header className="flex items-center gap-2 border-b border-line px-4 py-2">
        <Eye aria-hidden className="size-5 shrink-0 text-primary" />
        <select
          aria-label={t.tabs.asideChoose}
          value={href}
          onChange={(event) => onChange(event.target.value)}
          data-no-dirty
          className="min-h-12 min-w-0 flex-1 rounded-md border-[1.5px] border-line bg-surface px-3 font-bold"
        >
          {[...options].map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="inline-grid size-12 place-items-center rounded-md hover:bg-sunken"
        >
          <X aria-hidden className="size-6" />
        </button>
      </header>
      <iframe key={href} src={href} title={t.tabs.aside} className="w-full flex-1 border-0" />
    </section>
  );
}

/**
 * Remembers which pages have something typed and not saved, so closing their
 * tab asks first. It listens once, on the page: a change inside a <form>
 * marks it, submitting clears it. Searches and filters don't count.
 */
function UnsavedWatcher({ pathname }: { pathname: string | null }) {
  const path = useRef(pathname);
  useEffect(() => {
    path.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const onInput = (event: Event) => {
      const field = event.target as HTMLElement;
      if (!path.current || !field.closest("form")) return;
      if (field.closest("[data-no-dirty], [role=search], [role=combobox], [type=search]")) return;
      markUnsaved(path.current);
    };
    const onSubmit = () => path.current && markSaved(path.current);
    document.addEventListener("input", onInput);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("input", onInput);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);
  return null;
}
