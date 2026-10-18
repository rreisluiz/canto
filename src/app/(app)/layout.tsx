import { Suspense } from "react";
import { cookies } from "next/headers";
import { AppHeader } from "@/components/AppHeader";
import { NavMenuButton, NavProvider, SideNav } from "@/components/AppNav";
import { BottomNav } from "@/components/BottomNav";
import { getAccess } from "@/lib/auth";
import { NAV_COOKIE, navGroups } from "@/lib/domain/navigation";

// App pages: header with ☰, the navbar on the left (a drawer on phones),
// content, and the bottom nav on phones. Each page checks the login itself
// (requirePerson), because layouts don't run again on client navigation.
// Gestão pages mark themselves data-wide (globals.css) for their grids.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <NavProvider>
      <AppHeader menuButton={<NavMenuButton />} />
      <div className="flex flex-1">
        {/* Everyone's pages show at once; Gestão items stream in with my access. */}
        <Suspense fallback={<SideNav groups={navGroups(null)} collapsed={false} />}>
          <AppSideNav />
        </Suspense>
        <main className="mx-auto max-w-[640px] min-w-0 flex-1 px-4 py-6 wide:max-w-[1200px]">
          {children}
        </main>
      </div>
      <BottomNav />
    </NavProvider>
  );
}

async function AppSideNav() {
  const [access, cookieStore] = await Promise.all([getAccess(), cookies()]);
  return (
    <SideNav
      groups={navGroups(access)}
      collapsed={cookieStore.get(NAV_COOKIE)?.value === "collapsed"}
    />
  );
}
