import { Suspense } from "react";
import type { Metadata } from "next";
import { ApplyTemplatePanel } from "@/components/ApplyTemplatePanel";
import { BackLink } from "@/components/BackLink";
import { FixedScheduleForm } from "@/components/FixedScheduleForm";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { TemplateEditor } from "@/components/TemplateEditor";
import { getAccess } from "@/lib/auth";
import { addLocalDays, formatDateLong, weekdayName } from "@/lib/domain/time";
import { loadTemplatePage } from "@/lib/queries/template";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.template.title} · ${t.app.name}` };

const sectionTitle = "font-display text-lg leading-6 font-medium";

// Configurações · Modelo da Celebração (Step 3.6, admin): the fixed
// schedule ("Todo sábado", times, place, who sees it) and the template's
// program; "Aplicar às próximas celebrações" brings both to the future
// celebrations nobody touched. Saving alone never changes a celebration.
// Desktop: the program on the left, the schedule and Aplicar on the right.
export default function TemplatePage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.template.title}</h1>
      <Suspense fallback={<Loading />}>
        <Template />
      </Suspense>
    </>
  );
}

// A date that falls on `weekday` (0 = Sunday), for its pt-BR name.
const SUNDAY = "2026-10-18";

async function Template() {
  const access = await getAccess();
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  if (!access.isAdmin) return <RestrictedNotice title={t.gestao.restrictedAdmin} />;

  const data = await loadTemplatePage(new Date());
  if (!data) {
    return (
      <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {t.template.noSchedule}
      </p>
    );
  }
  const { schedule } = data;
  return (
    <>
      <p className="-mt-2 max-w-2xl text-[15px] leading-[22px] text-stone">{t.template.intro}</p>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
        <section aria-labelledby="modelo" className="flex min-w-0 grow flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="modelo" className={sectionTitle}>
              {t.template.program}
            </h2>
            <p className="text-sm leading-5 text-stone">
              {t.template.programIntro(schedule.startTime)}
            </p>
          </div>
          {schedule.templateId ? (
            <TemplateEditor
              templateId={schedule.templateId}
              startTime={schedule.startTime}
              items={schedule.templateItems}
              types={data.types}
              positions={data.positions}
            />
          ) : (
            <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
              {t.template.empty}
            </p>
          )}
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-5 xl:w-[340px]">
          <FixedScheduleForm
            scheduleId={schedule.id}
            weekday={t.template.weekday(weekdayName(addLocalDays(SUNDAY, schedule.weekday)))}
            locations={data.locations}
            initial={{
              startTime: schedule.startTime,
              endTime: schedule.endTime,
              locationId: schedule.locationId,
              visibility: schedule.visibility === "ministry" ? "team" : schedule.visibility,
            }}
          />
          <ApplyTemplatePanel
            scheduleId={schedule.id}
            updateCount={data.toUpdate.length}
            skippedDays={data.skipped.map((event) => formatDateLong(event.startsAt))}
          />
        </aside>
      </div>
    </>
  );
}
