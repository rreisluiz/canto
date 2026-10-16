"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, House, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// Avisos gets no tab until Slice 4: for now it is a section of Início.
const items = [
  { href: "/", label: t.nav.home, icon: House },
  { href: "/celebracoes", label: t.nav.celebrations, icon: Music },
  { href: "/calendario", label: t.nav.calendar, icon: CalendarDays },
  { href: "/minhas-escalas", label: t.nav.mySchedules, icon: ClipboardList },
];

/**
 * The 4-tab nav. Pages with a dynamic param (/celebracoes/[id]) have no known
 * path at build time, so the path is read behind Suspense: the fallback is the
 * same nav with no active tab, and the active tab streams in with the page.
 */
export function BottomNav() {
  return (
    <Suspense fallback={<Nav pathname={null} />}>
      <CurrentNav />
    </Suspense>
  );
}

function CurrentNav() {
  return <Nav pathname={usePathname()} />;
}

function Nav({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label={t.nav.label}
      className="no-print sticky bottom-0 z-10 border-t border-hairline bg-paper"
    >
      <ul className="mx-auto grid max-w-[640px] grid-cols-4">
        {items.map(({ href, label, icon: Icon }) => {
          // "/" is active only on itself ("//" never starts a path).
          const active = pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 border-t-2 px-1 py-2 text-xs leading-4 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass",
                  active ? "border-ink font-semibold text-ink" : "border-transparent text-stone",
                )}
              >
                <Icon aria-hidden className="size-5" />
                <span className="text-center">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
