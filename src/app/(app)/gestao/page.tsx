import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { gestaoGroups } from "@/lib/gestao";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.gestao.title} · ${t.app.name}` };

// Gestão's home, for leaders and admin. On phones it lists the sections; on
// desktop the navbar on the left already does, so one line points to it.
export default function GestaoPage() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.gestao.title}</h1>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <Sections />
      </Suspense>
    </>
  );
}

async function Sections() {
  const access = await getAccess();
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  return (
    <>
      <p className="hidden text-[15px] leading-[22px] text-stone lg:block">
        {t.gestao.chooseSection}
      </p>
      <div className="flex flex-col gap-4 lg:hidden">
        {gestaoGroups(access).map((group) => (
          <div key={group.sections[0].slug} className="flex flex-col gap-2">
            {group.label && (
              <h2 className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-stone uppercase">
                {group.label}
              </h2>
            )}
            <ul className="divide-y divide-hairline rounded-[12px] border border-hairline bg-paper">
              {group.sections.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={item.href}
                    className="flex min-h-12 items-center gap-2 rounded-[12px] px-4 text-[15px] leading-[22px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass"
                  >
                    {item.label}
                    <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-stone" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
