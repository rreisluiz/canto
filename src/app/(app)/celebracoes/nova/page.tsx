import { Suspense } from "react";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { ExtraCelebrationForm } from "@/components/ExtraCelebrationForm";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { localDayKey } from "@/lib/domain/time";
import { loadFixedSchedule } from "@/lib/queries/celebrations";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.celebrations.extraTitle} · ${t.app.name}` };

// "+ Celebração extra" (admin), from the Celebrações page. The title shows
// at once; the session and the schedule stream in behind this page's own
// Suspense.
export default function ExtraCelebrationPage() {
  return (
    <div className="flex flex-col gap-4">
      <BackLink fallbackHref="/celebracoes" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">
        {t.celebrations.extraTitle}
      </h1>
      <Suspense fallback={<Loading />}>
        <ExtraCelebration />
      </Suspense>
    </div>
  );
}

async function ExtraCelebration() {
  const access = await getAccess();
  if (!access.isAdmin) return <RestrictedNotice title={t.gestao.restrictedAdmin} />;
  const schedule = await loadFixedSchedule();
  if (!schedule) {
    return (
      <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {t.celebrations.extraNoSchedule}
      </p>
    );
  }
  return (
    <ExtraCelebrationForm
      from={t.celebrations.extraFrom(
        schedule.locationName,
        t.eventVisibility[schedule.visibility],
      )}
      initial={{
        title: t.celebrations.extraDefaultTitle,
        date: localDayKey(new Date()),
        startTime: schedule.startTime,
        endTime: schedule.endTime,
      }}
    />
  );
}
