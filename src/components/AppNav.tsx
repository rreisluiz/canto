"use client";

import { createContext, Suspense, use, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { navIcons } from "@/components/navIcons";
import { NAV_COOKIE, type NavGroup } from "@/lib/domain/navigation";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// Tailwind's `lg`: from here on the navbar is a column, below it a drawer.
const DESKTOP = "(min-width: 64rem)";

const control =
  "flex min-h-11 items-center gap-3 rounded-[8px] focus-visible:outline-2 focus-visible:outline-brass";

// The drawer slides in from the left and back out, and the dimmed area
// fades: @starting-style gives the first frame, and allow-discrete
// (transition-discrete) keeps the dialog on screen while it leaves. Older
// browsers just open and close it at once; "reduce motion" turns it off.
// A plain string, not cn(): tailwind-merge could drop transition-discrete
// as a clash with transition-[…].
const drawerMotion = [
  "-translate-x-full open:translate-x-0 starting:open:-translate-x-full",
  "transition-[translate,display,overlay] transition-discrete duration-200 ease-out",
  "backdrop:bg-chrome/50 backdrop:opacity-0 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
  "backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-200",
  "motion-reduce:transition-none motion-reduce:backdrop:transition-none",
].join(" ");

type NavState = {
  /** Set once ☰ is used; until then the navbar follows the cookie the server read. */
  collapsed: boolean | null;
  toggleCollapsed: () => void;
};

// Two contexts: the React Compiler treats every value next to a ref as a
// ref, so reading `collapsed` while rendering would count as reading one.
const NavStateContext = createContext<NavState | null>(null);
const DrawerContext = createContext<RefObject<HTMLDialogElement | null> | null>(null);

function useNavState(): NavState {
  const state = use(NavStateContext);
  if (!state) throw new Error("useNavState needs a <NavProvider>");
  return state;
}

function useDrawer(): RefObject<HTMLDialogElement | null> {
  const drawer = use(DrawerContext);
  if (!drawer) throw new Error("useDrawer needs a <NavProvider>");
  return drawer;
}

const cookieSaysCollapsed = () =>
  document.cookie.split("; ").includes(`${NAV_COOKIE}=collapsed`);

/** Shares the navbar's state between the header's ☰ and the navbar itself. */
export function NavProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const drawer = useRef<HTMLDialogElement>(null);

  function toggleCollapsed() {
    const next = !(collapsed ?? cookieSaysCollapsed());
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <NavStateContext value={{ collapsed, toggleCollapsed }}>
      <DrawerContext value={drawer}>{children}</DrawerContext>
    </NavStateContext>
  );
}

/** The header's ☰: on desktop it collapses the navbar to icons and back; on phones it opens the drawer. */
export function NavMenuButton() {
  const { toggleCollapsed } = useNavState();
  const drawer = useDrawer();
  return (
    <button
      type="button"
      aria-label={t.nav.menu}
      title={t.nav.menu}
      onClick={() => (matchMedia(DESKTOP).matches ? toggleCollapsed() : drawer.current?.showModal())}
      className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-[8px] hover:bg-on-chrome/10 focus-visible:outline-2 focus-visible:outline-brass"
    >
      <Menu aria-hidden className="size-5" />
    </button>
  );
}

/**
 * The navbar on the left of every app page, with the items my access allows
 * (`navGroups`). Desktop: a column with icons + names, or icons only (☰ in
 * the header switches; the cookie keeps the choice). Phones: the same items
 * in a drawer, a native <dialog> (focus stays inside, Esc closes it, focus
 * returns to ☰), next to the bottom nav.
 */
export function SideNav({
  groups,
  collapsed: cookieCollapsed,
}: {
  groups: NavGroup[];
  collapsed: boolean;
}) {
  const collapsed = useNavState().collapsed ?? cookieCollapsed;
  const drawer = useDrawer();
  const closeDrawer = () => drawer.current?.close();

  return (
    <>
      <dialog
        ref={drawer}
        aria-label={t.nav.label}
        // A tap on the dimmed area outside the drawer lands on the dialog itself.
        onClick={(e) => e.target === e.currentTarget && closeDrawer()}
        className={`fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[280px] max-w-[85vw] border-r border-hairline bg-paper p-3 text-ink ${drawerMotion}`}
      >
        <div className="flex items-center justify-between pb-2 pl-3">
          <Link
            href="/"
            onClick={closeDrawer}
            className={cn(control, "font-display text-[22px] leading-7 font-medium")}
          >
            {t.app.name}
          </Link>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label={t.nav.closeMenu}
            className={cn(control, "size-11 justify-center hover:bg-paper-sunk")}
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <Links groups={groups} collapsed={false} onNavigate={closeDrawer} />
      </dialog>

      <nav
        aria-label={t.nav.label}
        className={cn(
          "no-print sticky top-14 hidden h-[calc(100dvh-3.5rem)] shrink-0 flex-col gap-1 self-start overflow-x-hidden overflow-y-auto border-r border-hairline bg-paper p-2 transition-[width] duration-200 ease-soft lg:flex",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <Links groups={groups} collapsed={collapsed} />
      </nav>
    </>
  );
}

type LinksProps = { groups: NavGroup[]; collapsed: boolean; onNavigate?: () => void };

/**
 * The items, grouped. Like BottomNav, the path is read behind Suspense; the
 * fallback is the same list with no active item.
 */
function Links(props: LinksProps) {
  return (
    <Suspense fallback={<LinkList {...props} pathname={null} />}>
      <CurrentLinkList {...props} />
    </Suspense>
  );
}

function CurrentLinkList(props: LinksProps) {
  return <LinkList {...props} pathname={usePathname()} />;
}

function LinkList({
  groups,
  collapsed,
  onNavigate,
  pathname,
}: LinksProps & { pathname: string | null }) {
  return groups.map((group) => (
    <div key={group.items[0].key} className="flex flex-col gap-1">
      {group.label &&
        (collapsed ? (
          <div aria-hidden className="mx-2 my-2 h-px bg-hairline" />
        ) : (
          // The list carries the name for screen readers.
          <p
            aria-hidden
            className="px-3 pt-3 pb-1 text-xs leading-4 font-semibold tracking-[0.06em] text-stone uppercase"
          >
            {group.label}
          </p>
        ))}
      <ul aria-label={group.label ?? undefined} className="flex flex-col gap-1">
        {group.items.map((item) => {
          const Icon = navIcons[item.key];
          // "/" is active only on itself ("//" never starts a path).
          const active =
            pathname !== null && (pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                aria-label={
                  collapsed
                    ? `${item.label}${item.badge ? `, ${t.nav.unread(item.badge)}` : ""}`
                    : undefined
                }
                title={collapsed ? item.label : undefined}
                // One layout for both widths, so the navbar can animate:
                // px-3.5 centers the icon in the 48 px of the narrow one, and
                // the name fades out there (the link keeps it as its label).
                className={cn(
                  control,
                  "overflow-hidden px-3.5 text-sm leading-5 whitespace-nowrap text-ink",
                  active ? "bg-paper-sunk font-semibold" : "hover:bg-paper-sunk",
                )}
              >
                <span className="relative shrink-0">
                  <Icon
                    aria-hidden
                    className={cn("size-5", active ? "text-ink" : "text-stone")}
                  />
                  {/* The unread dot: brass, the view's one accent. */}
                  {(item.badge ?? 0) > 0 && (
                    <span
                      aria-hidden
                      className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-brass ring-2 ring-paper"
                    />
                  )}
                </span>
                <span
                  aria-hidden={collapsed || undefined}
                  className={cn("transition-opacity duration-200", collapsed && "opacity-0")}
                >
                  {item.label}
                </span>
                {(item.badge ?? 0) > 0 && (
                  <span className="sr-only">, {t.nav.unread(item.badge ?? 0)}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}
