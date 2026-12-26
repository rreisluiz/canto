import { Suspense } from "react";
import { cookies } from "next/headers";
import { AppShell } from "@/components/AppShell";
import { getAccess, requirePerson } from "@/lib/auth";
import { NAV_COOKIE, navMenus } from "@/lib/domain/navigation";
import { loadUnreadCount } from "@/lib/queries/announcements";
import { loadPersonCaption } from "@/lib/queries/shell";

// App pages: the menu (Meu canto or Gestão), the tabs and the phone bars
// around the page. Each page checks the login itself (requirePerson),
// because layouts don't run again on client navigation.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)]">
      {/* The members' menu shows at once; my card and Gestão stream in. */}
      <Suspense
        fallback={<AppShell menus={navMenus(null)} person={null} unread={0} collapsed={false} />}
      >
        <MyShell />
      </Suspense>
      <main className="col-start-2 row-start-2 w-full min-w-0 flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-14 print:p-0">
        <div className="mx-auto w-full max-w-[1520px]">{children}</div>
      </main>
    </div>
  );
}

async function MyShell() {
  const [person, access, cookieStore, unread] = await Promise.all([
    requirePerson(),
    getAccess(),
    cookies(),
    loadUnreadCount(),
  ]);
  return (
    <AppShell
      menus={navMenus(access, unread)}
      person={{ ...person, caption: await loadPersonCaption(person) }}
      unread={unread}
      collapsed={cookieStore.get(NAV_COOKIE)?.value === "collapsed"}
    />
  );
}
