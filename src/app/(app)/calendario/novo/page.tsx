import { Suspense } from "react";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { EventForm } from "@/components/EventForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { Loading } from "@/components/Loading";
import { getAccess, requirePerson } from "@/lib/auth";
import { localDayKey } from "@/lib/domain/time";
import { loadEventFormOptions } from "@/lib/queries/event-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.eventForm.newTitle} · ${t.app.name}` };

// "+ Novo evento" (leaders and admin). The title shows at once; the session
// and the form's choices stream in behind this page's own Suspense.
export default function NewEventPage() {
  return (
    <div className="flex flex-col gap-4">
      <BackLink fallbackHref="/calendario" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">
        {t.eventForm.newTitle}
      </h1>
      <Suspense fallback={<Loading />}>
        <NewEvent />
      </Suspense>
    </div>
  );
}

async function NewEvent() {
  const [person, access] = await Promise.all([requirePerson(), getAccess()]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  const options = await loadEventFormOptions();
  return (
    <EventForm
      options={options}
      meId={person.id}
      backHref="/calendario"
      initial={{
        title: "",
        categoryId: "",
        locationId: null,
        date: localDayKey(new Date()),
        startTime: "",
        endTime: "",
        visibility: "members",
        visibilityMinistryId: null,
        guestIds: [],
      }}
    />
  );
}
