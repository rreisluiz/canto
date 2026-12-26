"use client";

import { Suspense, useSyncExternalStore, ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LinkButton } from "@/components/kit";
import { Logo } from "@/components/Logo";
import { publicItems } from "@/lib/domain/navigation";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";
import { wrap } from "./wrap";

/**
 * The public pages' top bar. The page itself is the same for everyone; only
 * the button looks at this browser: who is signed in goes back to the app.
 */
export function PublicHeader() {
  return (
    <header className="no-print border-b border-line bg-page">
      <div className={cn(wrap, "flex flex-wrap items-center gap-x-2 pt-3 lg:gap-x-8 lg:pt-0")}>
        <Link href="/epopeia" aria-label={t.publicPages.home} className="rounded-md lg:py-4">
          <Logo />
        </Link>
        <Suspense fallback={<Nav current={null} />}>
          <CurrentNav />
        </Suspense>
        <div className="ml-auto lg:order-3">
          <EnterButton />
        </div>
      </div>
    </header>
  );
}

function CurrentNav() {
  return <Nav current={usePathname()} />;
}

function Nav({ current }: { current: string | null }) {
  return (
    <nav
      aria-label={t.publicPages.navLabel}
      className="order-3 flex w-full gap-6 overflow-x-auto lg:order-2 lg:w-auto lg:gap-7"
    >
      {publicItems.map((item) => {
        const here = current === item.href || current?.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={here ? "page" : undefined}
            className={cn(
              "relative inline-flex min-h-12 items-center border-b-[3px] border-transparent font-bold whitespace-nowrap hover:border-line",
              here && "text-primary hover:border-transparent",
            )}
          >
            {item.label}
            {here && (
              <ViewTransition name="nav-mark" share="nav-mark" default="none">
                <span aria-hidden className="absolute inset-x-0 -bottom-[3px] h-[3px] bg-primary" />
              </ViewTransition>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

const noChanges = () => () => {};
/** Supabase's session cookie, by its name only: the server checks it when it matters. */
const hasSession = () => document.cookie.includes("-auth-token");

function EnterButton() {
  const signedIn = useSyncExternalStore(noChanges, hasSession, () => false);
  return (
    <LinkButton href={signedIn ? "/" : "/entrar"} prefetch={false} className="max-sm:px-3 max-sm:text-sm">
      {signedIn ? t.publicPages.backToApp : t.auth.signIn}
    </LinkButton>
  );
}
