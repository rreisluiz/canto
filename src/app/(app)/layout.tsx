import { Suspense } from "react";
import { cookies } from "next/headers";
import { AppHeader } from "@/components/AppHeader";
import { NavMenuButton, NavProvider, SideNav } from "@/components/AppNav";
import { BottomNav } from "@/components/BottomNav";
import { getAccess } from "@/lib/auth";
import { NAV_COOKIE, navGroups } from "@/lib/domain/navigation";
import { loadUnreadCount } from "@/lib/queries/announcements";

// App pages: header with ☰, the navbar on the left (a drawer on phones),
// content, and the bottom nav on phones. Each page checks the login itself
// (requirePerson), because layouts don't run again on client navigation.
// On desktop the content uses the width (up to 1440 px): each page lays its
// parts out in columns, so cards keep their natural size (DESIGN rule 8).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <NavProvider>
      <AppHeader menuButton={<NavMenuButton />} />
      <div className="flex flex-1">
        {/* Everyone's pages show at once; Gestão items stream in with my access. */}
        <Suspense fallback={<SideNav groups={navGroups(null)} collapsed={false} />}>
          <AppSideNav />
        </Suspense>
        <main className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
      {/* The Início tab's unread dot streams in with the session. */}
      <Suspense fallback={<BottomNav />}>
        <AppBottomNav />
      </Suspense>
    </NavProvider>
  );
}

async function AppBottomNav() {
  return <BottomNav unread={await loadUnreadCount()} />;
}

async function AppSideNav() {
  const [access, cookieStore, unread] = await Promise.all([
    getAccess(),
    cookies(),
    loadUnreadCount(),
  ]);
  return (
    <SideNav
      groups={navGroups(access, unread)}
      collapsed={cookieStore.get(NAV_COOKIE)?.value === "collapsed"}
    />
  );
}
