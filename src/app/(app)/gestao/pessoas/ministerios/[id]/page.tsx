import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SlidersHorizontal } from "lucide-react";
import { CrumbLink } from "@/components/CrumbLink";
import { GuidelinesEditor } from "@/components/GuidelinesEditor";
import { EditedBy, LinkButton, PageHead, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { TeamEditor } from "@/components/TeamEditor";
import { getAccess } from "@/lib/auth";
import { canConfigure, canEditMinistry } from "@/lib/domain/access";
import { teamRows } from "@/lib/domain/team";
import { loadMinistryName, loadPeople } from "@/lib/queries/people";
import { t } from "@/i18n/pt-BR";

type Props = PageProps<"/gestao/pessoas/ministerios/[id]">;

/** The tab says which ministry, so two open ones don't look the same. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const name = await loadMinistryName(id);
  return { title: `${name ?? t.teams.team} · ${t.app.name}` };
}

const { teams: copy } = t;

// One ministry: who serves in it, in what, and its orientações. Its leaders
// and the admins edit; other leaders read.
export default function TeamPage({ params }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Team params={params} />
    </Suspense>
  );
}

async function Team({ params }: Pick<Props, "params">) {
  const [{ id }, access] = await Promise.all([params, getAccess()]);
  if (!access.seesPeople) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  const data = await loadPeople();
  const team = data.teams.find((one) => one.id === id);
  if (!team) notFound();

  const people = new Map(data.people.map((p) => [p.id, p]));
  const positionIds = new Set(team.positions.map((p) => p.id));
  const person = (personId: string) => {
    const found = people.get(personId);
    return (
      found && { personId, name: found.name, photoPath: found.photoPath, active: found.active }
    );
  };
  const rows = teamRows(
    data.members.flatMap((m) => {
      const found = m.ministryId === id ? person(m.personId) : undefined;
      return found ? [{ ...found, isLeader: m.isLeader }] : [];
    }),
    data.holders.flatMap((h) => {
      const found = positionIds.has(h.positionId) ? person(h.personId) : undefined;
      return found ? [{ ...found, positionId: h.positionId }] : [];
    }),
  );
  const inTeam = new Set(rows.map((row) => row.personId));
  const editable = canEditMinistry(access, id);

  return (
    <>
      <PageHead
        above={<CrumbLink href="/gestao/pessoas/ministerios">{copy.all}</CrumbLink>}
        title={team.name}
      >
        {canConfigure(access, "ministries") && !team.archived && (
          <LinkButton href={`/gestao/pessoas/ministerios/${id}/editar`}>
            <SlidersHorizontal aria-hidden />
            {copy.configure}
          </LinkButton>
        )}
      </PageHead>
      <p className="-mt-3 mb-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-soft">
        {team.isGroup
          ? copy.groupsHint
          : [
              copy.slots(team.positions.reduce((sum, position) => sum + position.slots, 0)),
              copy.servesIn[team.serves](team.servesIn.join(", ")),
            ].join(". ")}
        <EditedBy mine={editable} name={team.name} />
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
        <TeamEditor
          key={team.id}
          team={team}
          rows={rows}
          candidates={data.people
            .filter((p) => p.active && !inTeam.has(p.id))
            .map(({ id: personId, name, photoPath }) => ({ id: personId, name, photoPath }))}
          editable={editable}
          isAdmin={access.isAdmin}
          canRegister={access.editsPeople}
          meId={access.personId}
        />
        {!team.isGroup && (
          <section>
            <SectionTitle>{t.guidelinesEditor.title}</SectionTitle>
            <GuidelinesEditor
              key={team.id}
              ministryId={team.id}
              guidelines={team.guidelines}
              editable={editable}
            />
          </section>
        )}
      </div>
    </>
  );
}
