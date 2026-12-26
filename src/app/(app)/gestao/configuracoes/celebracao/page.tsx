import type { Metadata } from "next";
import { ApplyTemplatePanel } from "@/components/ApplyTemplatePanel";
import { FixedScheduleForm } from "@/components/FixedScheduleForm";
import { Empty, SectionTitle } from "@/components/kit";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { TemplateEditor } from "@/components/TemplateEditor";
import { publicStartTime } from "@/lib/domain/events";
import { formatDateLong } from "@/lib/domain/time";
import { loadTemplatePage } from "@/lib/queries/template";
import { t } from "@/i18n/pt-BR";

const copy = t.template;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Modelo da Celebração: every Saturday's hours and program. Saving never
// changes a celebration that exists; "Aplicar" does, and only the ones
// nobody touched.
export default function TemplatePage() {
  return (
    <SettingsShell part="templates" title={copy.title}>
      <Template />
    </SettingsShell>
  );
}

async function Template() {
  const data = await loadTemplatePage(new Date());
  if (!data) return <Empty>{copy.noSchedule}</Empty>;
  const { schedule } = data;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section>
        <SectionTitle className="mb-3">{copy.program}</SectionTitle>
        <p className="mb-4 text-soft">{copy.intro}</p>
        {schedule.templateId ? (
          <TemplateEditor
            templateId={schedule.templateId}
            startTime={schedule.startTime}
            items={schedule.templateItems}
            types={data.types}
            positions={data.positions}
          />
        ) : (
          <Empty>{copy.empty}</Empty>
        )}
      </section>
      <aside className="flex flex-col gap-7">
        <FixedScheduleForm
          scheduleId={schedule.id}
          locations={data.locations}
          initial={{
            startTime: schedule.startTime,
            publicStart: publicStartTime(schedule.startTime, schedule.arrivalMinutes),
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
  );
}
