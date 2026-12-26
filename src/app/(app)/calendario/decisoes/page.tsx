import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Lock } from "lucide-react";
import { AgendaPanels, PanelButton } from "@/components/agenda/AgendaPanels";
import { Field, LinkButton, PageHead, textLink } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { fieldClass } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getAccess, requirePerson } from "@/lib/auth";
import { decisionMeta } from "@/lib/domain/meetings";
import { matchesSearch } from "@/lib/domain/people";
import { formatDayMonth, localDayKey, toLocal } from "@/lib/domain/time";
import { loadPlaces } from "@/lib/queries/agenda-lines";
import { loadDecisions } from "@/lib/queries/meeting";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.meeting.decisions} · ${t.app.name}` };
const copy = t.meeting;

// Every decision of the atas I may read, found by a word or by who does it.
export default function DecisionsPage({ searchParams }: PageProps<"/calendario/decisoes">) {
  return (
    <>
      <PageHead title={copy.decisions} />
      <Suspense fallback={<Loading />}>
        <Decisions searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Decisions({ searchParams }: Pick<PageProps<"/calendario/decisoes">, "searchParams">) {
  const [person, access, { busca }] = await Promise.all([requirePerson(), getAccess(), searchParams]);
  const [all, places] = await Promise.all([loadDecisions(), loadPlaces()]);
  const query = typeof busca === "string" ? busca.trim() : "";
  const found = all.filter((d) =>
    matchesSearch(`${d.body} ${d.responsible ?? ""} ${d.meeting}`, query),
  );
  return (
    <AgendaPanels
      data={{
        day: localDayKey(new Date()),
        places,
        bookings: [],
        notes: [],
        leaders: [],
        categories: [],
        proposals: [],
        meId: person.id,
        canRestrict: access.canManage,
      }}
    >
      <p className="-mt-2 mb-5">{copy.decisionsHint}</p>
      <form action="/calendario/decisoes" className="mb-6 flex max-w-[560px] items-end gap-3">
        <Field label={copy.search} htmlFor="busca" className="flex-1">
          <input id="busca" name="busca" type="search" defaultValue={query} className={fieldClass} />
        </Field>
        <Button type="submit" variant="outline">
          {copy.find}
        </Button>
      </form>
      <h2 className="mb-3 font-bold" role="status">
        {copy.found(found.length, query)}
      </h2>
      <ul className="max-w-[860px]">
        {found.map((d) => (
          <li key={d.id} className="border-t border-line py-4 last:border-b">
            <p className="font-bold">{d.body}</p>
            {decisionMeta(d) && <p className="text-sm text-soft">{decisionMeta(d)}</p>}
            <p className="text-sm">
              <Link href={`/calendario/${d.eventId}`} className={textLink}>
                {d.meeting}, {formatDayMonth(d.meetingAt)} de {toLocal(d.meetingAt).getFullYear()}
              </Link>
            </p>
            {d.became ? (
              <p className="mt-1 flex items-center gap-1.5 text-xs font-bold">
                {d.became === "event" ? (
                  <CalendarDays aria-hidden className="size-4" />
                ) : (
                  <Lock aria-hidden className="size-4" />
                )}
                {copy.became[d.became]}
              </p>
            ) : (
              access.canManage && (
                <div className="mt-3 flex flex-wrap gap-3">
                  <LinkButton href={`/calendario/novo?decisao=${d.id}`}>{copy.makeEvent}</LinkButton>
                  <PanelButton variant="outline" panel={{ kind: "restriction", decisionId: d.id }}>
                    {copy.makeRestriction}
                  </PanelButton>
                </div>
              )
            )}
          </li>
        ))}
      </ul>
    </AgendaPanels>
  );
}
