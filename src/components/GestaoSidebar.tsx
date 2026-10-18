"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { GestaoGroup } from "@/lib/gestao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const linkBase =
  "flex min-h-11 items-center rounded-[8px] px-3 focus-visible:outline-2 focus-visible:outline-brass";

/**
 * Gestão's sidebar, desktop only: on phones /gestao lists the sections
 * instead. Like BottomNav, the path is read behind Suspense; the fallback is
 * the same sidebar with no active item.
 */
export function GestaoSidebar({ groups }: { groups: GestaoGroup[] }) {
  return (
    <Suspense fallback={<Sidebar groups={groups} pathname={null} />}>
      <CurrentSidebar groups={groups} />
    </Suspense>
  );
}

function CurrentSidebar({ groups }: { groups: GestaoGroup[] }) {
  return <Sidebar groups={groups} pathname={usePathname()} />;
}

function Sidebar({ groups, pathname }: { groups: GestaoGroup[]; pathname: string | null }) {
  return (
    <nav
      aria-label={t.gestao.menuLabel}
      className="sticky top-20 hidden w-[220px] shrink-0 flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-3 lg:flex"
    >
      <Link
        href="/gestao"
        aria-current={pathname === "/gestao" ? "page" : undefined}
        className={cn(linkBase, "font-display text-lg leading-6 font-medium")}
      >
        {t.gestao.title}
      </Link>
      {groups.map((group) => (
        <div key={group.sections[0].slug} className="flex flex-col gap-1">
          {group.label && (
            // The list carries the name for screen readers.
            <p
              aria-hidden
              className="px-3 pt-3 pb-1 text-xs leading-4 font-semibold tracking-[0.06em] text-stone uppercase"
            >
              {group.label}
            </p>
          )}
          <ul aria-label={group.label ?? undefined} className="flex flex-col gap-1">
            {group.sections.map((item) => {
              const active =
                pathname !== null &&
                (pathname === item.href || pathname.startsWith(`${item.href}/`));
              return (
                <li key={item.slug}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      linkBase,
                      "text-sm leading-5 text-ink",
                      active ? "bg-paper-sunk font-semibold" : "hover:bg-paper-sunk",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
