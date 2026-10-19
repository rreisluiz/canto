"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navIcons } from "@/components/navIcons";
import { memberItems } from "@/lib/domain/navigation";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * The 4-tab nav, phones only (on desktop the navbar on the left lists the
 * same pages). Avisos gets no tab until Slice 4: for now it is a section of
 * Início. Pages with a dynamic param (/celebracoes/[id]) have no known path
 * at build time, so the path is read behind Suspense: the fallback is the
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

// "/" is active only on itself ("//" never starts a path).
const isActive = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));

function Nav({ pathname }: { pathname: string | null }) {
  const current = memberItems.findIndex(({ href }) => isActive(pathname, href));
  return (
    <nav
      aria-label={t.nav.label}
      className="no-print sticky bottom-0 z-10 border-t border-hairline bg-paper lg:hidden"
    >
      <ul className="relative mx-auto grid max-w-[640px] grid-cols-4">
        {/* The 2 px bar over the active tab slides to the next one. */}
        {current >= 0 && (
          <li
            aria-hidden
            className="absolute top-0 left-0 h-0.5 w-1/4 bg-ink transition-transform duration-300 ease-soft"
            style={{ transform: `translateX(${current * 100}%)` }}
          />
        )}
        {memberItems.map(({ key, href, label }) => {
          const Icon = navIcons[key];
          const active = isActive(pathname, href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 px-1 pt-2.5 pb-2 text-xs leading-4 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass",
                  active ? "font-semibold text-ink" : "text-stone",
                )}
              >
                <Icon aria-hidden className={cn("size-5", active && "scale-110")} />
                <span className="text-center">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
