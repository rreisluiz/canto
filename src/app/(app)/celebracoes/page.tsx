import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditProgram } from "@/lib/domain/access";
import { canViewProgram } from "@/lib/domain/visibility";
import { currentOrNextCelebration } from "@/lib/domain/calendar";
import { loadCelebrationShare } from "@/lib/queries/share";
import { loadCelebration } from "@/lib/queries/celebration";
import { loadUpcomingEvents } from "@/lib/queries/events";
import { t } from "@/i18n/pt-BR";
import { CelebrationView } from "./CelebrationView";
import { Loading } from "@/components/Loading";

export const metadata: Metadata = { title: `${t.celebrations.detailTitle} · ${t.app.name}` };

// The "Celebração" tab: today's celebration (all day), otherwise the next one,
// as it stands now. No static title: the celebration's own title is the h1,
// so everything streams in behind this page's Suspense.
export default function CurrentCelebrationPage({ searchParams }: PageProps<"/celebracoes">) {
  return (
    <div className="flex flex-col gap-6 print:gap-4">
      <Suspense fallback={<Loading />}>
        <CurrentCelebration searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CurrentCelebration({
  searchParams,
}: Pick<PageProps<"/celebracoes">, "searchParams">) {
  const person = await requirePerson();
  // Celebrations I may see (RLS) from 00:00 today, 8 weeks ahead.
  const now = new Date();
  const [{ events }, access] = await Promise.all([
    loadUpcomingEvents(person, now, { worshipOnly: true }),
    getAccess(),
  ]);
  const shown = currentOrNextCelebration(events, now);
  const celebration = shown && (await loadCelebration(shown.id, person));

  if (!celebration) {
    return (
      <div className="flex flex-col gap-2 rounded-[12px] border border-hairline bg-paper p-4">
        <h1 className="font-display text-[22px] leading-7 font-medium">
          {t.celebrations.detailTitle}
        </h1>
        <p className="text-[15px] leading-[22px] text-stone">{t.celebrations.empty}</p>
        <Link
          href="/calendario"
          className="inline-flex min-h-11 items-center self-start font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
        >
          {t.celebrations.seeCalendar}
        </Link>
      </div>
    );
  }
  return (
    <CelebrationView
      celebration={celebration}
      person={person}
      agora={(await searchParams).agora}
      canEdit={canEditProgram(access, celebration.organizerId)}
      share={
        access.canManage && celebration.event.status === "scheduled"
          ? await loadCelebrationShare(celebration)
          : null
      }
      programVisible={canViewProgram({
        published: celebration.programPublishedAt !== null,
        isAdmin: access.isAdmin,
        isLeader: access.leads.length > 0,
        isAssigned: celebration.mine.length > 0,
      })}
    />
  );
}
