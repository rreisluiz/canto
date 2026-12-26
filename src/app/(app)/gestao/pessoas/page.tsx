import { Suspense } from "react";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { z } from "zod";
import { LinkButton } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { PeopleHead } from "@/components/people/PeopleHead";
import { PeopleList, type PersonRow } from "@/components/people/PeopleList";
import { PersonPanel } from "@/components/people/PersonPanel";
import { PersonForm } from "@/components/PersonForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { RouteSheet } from "@/components/RouteSheet";
import { getAccess } from "@/lib/auth";
import { loadGrants } from "@/lib/queries/grants";
import { loadPeople, type PersonRecord } from "@/lib/queries/people";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.people.title} · ${t.app.name}` };

const { people: copy } = t;
type Props = PageProps<"/gestao/pessoas">;

/** What a person does, for the list: "Lidera Recepção. Fotografia, Vocal". */
function rowOf(person: PersonRecord): PersonRow {
  const leads = person.teams.filter((team) => team.isLeader).map((team) => team.name);
  const positions = [...new Set(person.teams.flatMap((team) => team.positions))];
  return {
    id: person.id,
    name: person.name,
    photoPath: person.photoPath,
    role: person.role,
    active: person.active,
    access: person.access,
    ministryIds: [...person.ministryIds],
    teams: person.teams.map((team) => team.name).join(", "),
    does: [leads.length > 0 && copy.leaderOf(leads.join(", ")), positions.join(", ")]
      .filter(Boolean)
      .join(". "),
    words: person.teams.flatMap((team) => [team.name, ...team.positions]),
  };
}

// Pessoas: everyone the community works with, with or without the app.
// Leaders read (contacts too), Secretaria and admins register and edit.
export default function PeoplePage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <People searchParams={searchParams} />
    </Suspense>
  );
}

async function People({ searchParams }: Pick<Props, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.seesPeople) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  const [data, grants] = await Promise.all([loadPeople(), loadGrants()]);

  const asked = z.uuid().safeParse(params.pessoa).data;
  const selected = data.people.find((person) => person.id === asked);
  const adding = params.novo === "1" && access.editsPeople;

  return (
    <>
      <PeopleHead title={copy.title} at="people" access={access} note={copy.contactsNote}>
        {access.editsPeople && (
          <LinkButton href="/gestao/pessoas?novo=1" variant="default" scroll={false}>
            <Plus aria-hidden />
            {copy.add}
          </LinkButton>
        )}
      </PeopleHead>
      <PeopleList
        people={data.people.map(rowOf)}
        teams={data.teams.filter((team) => !team.archived).map(({ id, name }) => ({ id, name }))}
        meId={access.personId}
      />
      {adding ? (
        <RouteSheet title={copy.form.title} backHref="/gestao/pessoas">
          <PersonForm
            personId={null}
            initial={{
              name: typeof params.nome === "string" ? params.nome.slice(0, 120) : "",
              phone: "",
              email: "",
              notes: "",
            }}
            personHref="/gestao/pessoas?pessoa="
            cancelHref="/gestao/pessoas"
          />
        </RouteSheet>
      ) : (
        selected && (
          <RouteSheet key={selected.id} title={selected.name} backHref="/gestao/pessoas">
            <PersonPanel
              person={selected}
              access={access}
              teams={data.teams}
              grants={grants.filter((grant) => grant.personId === selected.id)}
              nameOf={(id) => data.people.find((person) => person.id === id)?.name ?? null}
            />
          </RouteSheet>
        )
      )}
    </>
  );
}
