import { Suspense } from "react";
import { GestaoSidebar } from "@/components/GestaoSidebar";
import { getAccess } from "@/lib/auth";
import { gestaoGroups } from "@/lib/gestao";

// Gestão: a wide page (data-wide, see globals.css) with the sidebar on
// desktop. Each page still checks access itself: layouts don't run again on
// client navigation.
export default function GestaoLayout({ children }: LayoutProps<"/gestao">) {
  return (
    <div data-wide className="flex items-start gap-8">
      <Suspense fallback={null}>
        <Sidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col gap-6">{children}</div>
    </div>
  );
}

/** Only for leaders and admin; others see the page's restricted message alone. */
async function Sidebar() {
  const access = await getAccess();
  if (!access.canManage) return null;
  return <GestaoSidebar groups={gestaoGroups(access)} />;
}
