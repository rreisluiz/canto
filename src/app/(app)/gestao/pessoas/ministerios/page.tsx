import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { LinkButton, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { MinistryMenu } from "@/components/people/MinistryMenu";
import { PeopleHead } from "@/components/people/PeopleHead";
import { PersonAvatar } from "@/components/PersonName";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { loadPeople, type PeopleData, type TeamOption } from "@/lib/queries/people";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.teams.title} · ${t.app.name}` };

const { teams: copy } = t;

// Ministérios: what each one is made of (functions, vagas, where it serves)
// and who leads it. Creating one here is enough for it to show in the escalas.
export default function MinistriesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Ministries />
    </Suspense>
  );
}

async function Ministries() {
  const access = await getAccess();
  if (!access.seesPeople) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  const data = await loadPeople();
  const configures = canConfigure(access, "ministries");
  const active = data.teams.filter((team) => !team.archived);
  const archived = data.teams.filter((team) => team.archived);
  const list = (teams: TeamOption[]) => (
    <ul className="border-b border-line">
      {teams.map((team) => (
        <MinistryRow key={team.id} team={team} data={data} configures={configures} />
      ))}
    </ul>
  );

  return (
    <>
      <PeopleHead title={copy.title} at="teams" access={access} note={copy.note}>
        {configures && (
          <LinkButton href="/gestao/pessoas/ministerios/novo" variant="default">
            <Plus aria-hidden />
            {copy.newMinistry}
          </LinkButton>
        )}
      </PeopleHead>
      {list(active.filter((team) => !team.isGroup))}
      <p className="mt-6 max-w-prose text-soft">{copy.footnote}</p>
      <section className="mt-10">
        <SectionTitle>{copy.groups}</SectionTitle>
        <p className="mb-4 max-w-prose text-soft">{copy.groupsHint}</p>
        {list(active.filter((team) => team.isGroup))}
        {configures && (
          <LinkButton href="/gestao/pessoas/ministerios/novo?grupo=1" className="mt-5">
            <Plus aria-hidden />
            {copy.newGroup}
          </LinkButton>
        )}
      </section>
      {archived.length > 0 && (
        <Disclosure
          className="mt-8 border-y border-line"
          summary={`${copy.archivedTitle} (${archived.length})`}
        >
          {list(archived)}
        </Disclosure>
      )}
    </>
  );
}

function MinistryRow({
  team,
  data,
  configures,
}: {
  team: TeamOption;
  data: PeopleData;
  configures: boolean;
}) {
  const members = data.members.filter((m) => m.ministryId === team.id);
  const leaders = members
    .filter((m) => m.isLeader)
    .flatMap((m) => data.people.find((p) => p.id === m.personId) ?? []);
  const slots = team.positions.reduce((sum, position) => sum + position.slots, 0);
  return (
    <li className="relative grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-line py-2.5 hover:bg-sunken/60 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)_44px]">
      <div className="min-w-0">
        <Link
          href={`/gestao/pessoas/ministerios/${team.id}`}
          className="font-extrabold after:absolute after:inset-0"
        >
          {team.name}
        </Link>
        <p className="text-sm text-soft">
          {team.isGroup
            ? copy.peopleIn(members.length)
            : team.positions.map((position) => position.name).join(", ")}
        </p>
      </div>
      <div className="max-md:col-start-1">
        {!team.isGroup && (
          <>
            <p>{copy.slots(slots)}</p>
            <p className="text-sm text-soft">
              {copy.servesIn[team.serves](team.servesIn.join(", "))}
            </p>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 max-md:col-start-1">
        {leaders.map((person) => (
          <span key={person.id} className="inline-flex items-center gap-2">
            <PersonAvatar name={person.name} photoPath={person.photoPath} size="sm" />
            {person.name}
          </span>
        ))}
        {leaders.length === 0 && <span className="text-soft">{copy.noLeader}</span>}
      </div>
      {configures && (
        <div className="max-md:col-start-2 max-md:row-start-1">
          <MinistryMenu
            id={team.id}
            name={team.name}
            archived={team.archived}
            canArchive={team.area === null}
          />
        </div>
      )}
    </li>
  );
}
