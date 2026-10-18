import { Suspense } from "react";
import { cookies } from "next/headers";
import { GestaoNav } from "@/components/GestaoNav";
import { getAccess } from "@/lib/auth";
import { gestaoGroups, NAV_COOKIE } from "@/lib/gestao";

// Gestão: a wide page (data-wide, see globals.css) with its navbar on the
// left. Each page still checks access itself: layouts don't run again on
// client navigation.
export default function GestaoLayout({ children }: LayoutProps<"/gestao">) {
  return (
    <div data-wide className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
      <Suspense fallback={null}>
        <Nav />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col gap-6">{children}</div>
    </div>
  );
}

/** Only for leaders and admin; others see the page's restricted message alone. */
async function Nav() {
  const [access, cookieStore] = await Promise.all([getAccess(), cookies()]);
  if (!access.canManage) return null;
  return (
    <GestaoNav
      groups={gestaoGroups(access)}
      collapsed={cookieStore.get(NAV_COOKIE)?.value === "collapsed"}
    />
  );
}
