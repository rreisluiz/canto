"use client";

import { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Camera,
  ClipboardList,
  ListOrdered,
  Menu,
  Music,
  Settings,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { NAV_COOKIE, type GestaoGroup } from "@/lib/gestao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// Icons live here, not in lib/gestao.ts: a component can't be passed from the
// server layout to this client component.
const icons: Record<string, LucideIcon> = {
  calendario: CalendarDays,
  programacao: ListOrdered,
  escalas: ClipboardList,
  pessoas: Users,
  louvor: Music,
  midia: Camera,
  configuracoes: Settings,
};

const control =
  "flex min-h-11 items-center gap-3 rounded-[8px] focus-visible:outline-2 focus-visible:outline-brass";
const iconButton = cn(control, "size-11 justify-center hover:bg-paper-sunk");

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

/**
 * Gestão's navbar on the left. Desktop: ☰ switches between icons + names
 * and icons only, remembered in a cookie (the layout reads it, so a reload
 * doesn't flash). Phones: "Menu" opens the same links in a drawer, a native
 * <dialog>: it keeps focus inside, closes on Esc and returns focus by itself.
 */
export function GestaoNav({
  groups,
  collapsed: startCollapsed,
}: {
  groups: GestaoGroup[];
  collapsed: boolean;
}) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const drawer = useRef<HTMLDialogElement>(null);
  const closeDrawer = () => drawer.current?.close();

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "expanded"}; path=/gestao; max-age=31536000; samesite=lax`;
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}
        className={cn(
          control,
          "gap-2 self-start border border-hairline bg-paper px-3 text-sm font-medium lg:hidden",
        )}
      >
        <Menu aria-hidden className="size-5" />
        {t.gestao.menu}
      </button>

      <dialog
        ref={drawer}
        aria-label={t.gestao.menuLabel}
        // A tap on the dimmed area outside the drawer lands on the dialog itself.
        onClick={(e) => e.target === e.currentTarget && closeDrawer()}
        className={`fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[280px] max-w-[85vw] border-r border-hairline bg-paper p-3 text-ink ${drawerMotion}`}
      >
        <div className="flex items-center justify-between pb-2 pl-3">
          <Link
            href="/gestao"
            onClick={closeDrawer}
            className={cn(control, "px-0 font-display text-lg leading-6 font-medium")}
          >
            {t.gestao.title}
          </Link>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label={t.gestao.closeMenu}
            className={iconButton}
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <Links groups={groups} collapsed={false} onNavigate={closeDrawer} />
      </dialog>

      <nav
        aria-label={t.gestao.menuLabel}
        className={cn(
          "sticky top-20 hidden shrink-0 flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-2 lg:flex",
          collapsed ? "w-[62px]" : "w-[220px]",
        )}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? t.gestao.expandMenu : t.gestao.collapseMenu}
            title={collapsed ? t.gestao.expandMenu : t.gestao.collapseMenu}
            className={cn(iconButton, "shrink-0")}
          >
            <Menu aria-hidden className="size-5" />
          </button>
          {!collapsed && (
            <Link
              href="/gestao"
              className={cn(control, "px-2 font-display text-lg leading-6 font-medium")}
            >
              {t.gestao.title}
            </Link>
          )}
        </div>
        <Links groups={groups} collapsed={collapsed} />
      </nav>
    </>
  );
}

type LinksProps = { groups: GestaoGroup[]; collapsed: boolean; onNavigate?: () => void };

/**
 * The sections, grouped. Like BottomNav, the path is read behind Suspense;
 * the fallback is the same list with no active item.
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
    <div key={group.sections[0].slug} className="flex flex-col gap-1">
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
        {group.sections.map((item) => {
          const Icon = icons[item.slug];
          const active =
            pathname !== null && (pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.slug}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  control,
                  "text-sm leading-5 text-ink",
                  collapsed ? "size-11 justify-center" : "px-3",
                  active ? "bg-paper-sunk font-semibold" : "hover:bg-paper-sunk",
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0 text-stone" />
                {!collapsed && item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}
