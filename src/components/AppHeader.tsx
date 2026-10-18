import { Suspense } from "react";
import Link from "next/link";
import { UserMenu } from "@/components/UserMenu";
import { t } from "@/i18n/pt-BR";

export function AppHeader() {
  return (
    <header className="no-print sticky top-0 z-10 bg-chrome text-on-chrome">
      <div className="mx-auto flex h-14 max-w-[640px] items-center px-4 wide:max-w-[1200px]">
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
