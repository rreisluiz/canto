import { Suspense } from "react";
import type { Metadata } from "next";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { EventForm } from "@/components/EventForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { Loading } from "@/components/Loading";
import { getAccess, requirePerson } from "@/lib/auth";
import { isLocalDate, localDayKey } from "@/lib/domain/time";
import { loadEventFormOptions } from "@/lib/queries/event-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.eventForm.newTitle} · ${t.app.name}` };

// "+ Novo evento" (leaders and admin); `?data=2027-03-14` starts on that
// day; `?tipo=reuniao` opens with a pauta; `?decisao=` links a decision. The title shows at once; the session, the URL
// and the form's choices stream in behind this page's own Suspense.
export default function NewEventPage({ searchParams }: PageProps<"/calendario/novo">) {
  return (
    <div className="flex flex-col gap-4">
      <BackLink fallbackHref="/calendario" />
      <h1 className="text-title font-extrabold tracking-tight">
        {t.eventForm.newTitle}
      </h1>
      <Suspense fallback={<Loading />}>
        <NewEvent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewEvent({ searchParams }: Pick<PageProps<"/calendario/novo">, "searchParams">) {
  const [person, access, { data, tipo, decisao }] = await Promise.all([requirePerson(), getAccess(), searchParams]);
  if (!access.editsAgenda) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  const options = await loadEventFormOptions();
  const meeting = tipo === "reuniao";
  const category = meeting ? options.categories.find((c) => /reuni/i.test(c.name)) : undefined;
  return (
    <EventForm
      meeting={meeting}
      decisionId={z.uuid().safeParse(decisao).data ?? null}
      options={options}
      meId={person.id}
      backHref="/calendario"
      initial={{
        title: category?.name ?? "",
        categoryId: category?.id ?? "",
        locationId: null,
        date: typeof data === "string" && isLocalDate(data) ? data : localDayKey(new Date()),
        startTime: "",
        endTime: "",
        visibility: category?.defaultVisibility ?? "members",
        visibilityMinistryId: null,
        guestIds: [],
      }}
    />
  );
}
