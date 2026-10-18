import { Suspense } from "react";
import Link from "next/link";
import { UserMenu } from "@/components/UserMenu";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * The top bar: "Canto" and the user menu. App pages pass the ☰ as
 * `menuButton` and use the full width (the navbar sits below it on the
 * left); the other pages (/entrar, /sem-acesso, 404) center it at 640 px,
 * like their content.
 */
export function AppHeader({ menuButton }: { menuButton?: React.ReactNode }) {
  return (
    <header className="no-print sticky top-0 z-10 bg-chrome text-on-chrome">
      <div
        className={cn("flex h-14 items-center gap-1 px-4", !menuButton && "mx-auto max-w-[640px]")}
      >
        {menuButton}
        <Link
          href="/"
          className="-mx-2 inline-flex min-h-11 items-center rounded-[8px] px-2 font-display text-[22px] leading-7 font-medium focus-visible:outline-2 focus-visible:outline-brass"
        >
          {t.app.name}
        </Link>
        {/* Reads the session: streams in after the rest of the page. */}
        <Suspense fallback={null}>
          <UserMenu />
        </Suspense>
      </div>
    </header>
  );
}
