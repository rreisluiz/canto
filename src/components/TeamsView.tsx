import Link from "next/link";
import { Lock } from "lucide-react";
import { GuidelinesEditor } from "@/components/GuidelinesEditor";
import { NewGroupForm } from "@/components/NewGroupForm";
import { TeamEditor } from "@/components/TeamEditor";
import type { Access } from "@/lib/domain/access";
import { canConfigure, canEditMinistry } from "@/lib/domain/access";
import { teamRows, type TeamRow } from "@/lib/domain/team";
import type { PeopleData, TeamOption } from "@/lib/queries/people";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { teams: copy } = t;
const caption = "px-2 pt-2 pb-1 text-xs  font-semibold tracking-wide text-soft uppercase";

/** A team's rows from Pessoas' data: members and position holders, with names and photos. */
export function rowsOf(data: PeopleData, team: TeamOption): TeamRow[] {
  const people = new Map(data.people.map((p) => [p.id, p]));
  const positionIds = new Set(team.positions.map((p) => p.id));
  const person = (personId: string) => {
    const p = people.get(personId);
    return p && { personId, name: p.name, photoPath: p.photoPath, active: p.active };
  };
  return teamRows(
    data.members.flatMap((m) => {
      const p = m.ministryId === team.id ? person(m.personId) : undefined;
      return p ? [{ ...p, isLeader: m.isLeader }] : [];
    }),
    data.holders.flatMap((h) => {
      const p = positionIds.has(h.positionId) ? person(h.personId) : undefined;
      return p ? [{ ...p, positionId: h.positionId }] : [];
    }),
  );
}

/**
 * One ministry or group: its full name, area and who edits it, then the
 * team (`TeamEditor`), editable for its leaders and admin, read-only with
 * the lock for everyone else. Used by Ministérios e grupos and the Louvor
 * area's Equipe tab.
 */
export function TeamPanel({
  data,
  team,
  access,
  meId,
}: {
  data: PeopleData;
  team: TeamOption;
  access: Access;
  meId: string;
}) {
  const rows = rowsOf(data, team);
  const inTeam = new Set(rows.map((row) => row.personId));
  const editable = canEditMinistry(access, team.id);
  const details = [
    team.isGroup ? t.people.groupTag : team.fullName,
    team.area && copy.area,
    copy.editors(team.name),
  ].filter(Boolean);

  return (
    <section
      aria-labelledby={`equipe-${team.id}`}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface pb-4"
    >
      <header className="flex flex-col gap-1 border-b border-line px-4 py-3">
        <h2 id={`equipe-${team.id}`} className="font-extrabold text-section ">
          {team.name}
        </h2>
        <p className="text-sm text-soft">{details.join(" · ")}</p>
        {!editable && (
          <p className="flex items-center gap-2 text-sm text-soft">
            <Lock aria-hidden className="size-4 shrink-0" />
            {copy.readOnly(team.name)}
          </p>
        )}
      </header>
      {!team.isGroup && (
        <GuidelinesEditor key={`orientacoes-${team.id}`} ministryId={team.id} guidelines={team.guidelines} editable={editable} />
      )}
      <TeamEditor
        key={team.id}
        team={team}
        rows={rows}
        candidates={data.people
          .filter((p) => p.active && !inTeam.has(p.id))
          .map(({ id, name, photoPath }) => ({ id, name, photoPath }))}
        editable={editable}
        isAdmin={access.isAdmin}
        configures={canConfigure(access, "ministries")}
        canRegister={access.editsPeople}
        meId={meId}
      />
    </section>
  );
}

/**
 * "Ministérios e grupos" (`/gestao/pessoas?aba=ministerios`): on the left
 * the ministries and then the groups, with how many active people each
 * has, and "+ Novo grupo" for the admin; on the right the chosen one
 * (`TeamPanel`). Phones: the list, then the chosen one under it.
 */
export function TeamsView({
  data,
  access,
  selectedId,
  meId,
}: {
  data: PeopleData;
  access: Access;
  selectedId: string | null;
  meId: string;
}) {
  const hrefPrefix = "/gestao/pessoas?aba=ministerios&ministerio=";
  const selected =
    data.teams.find((team) => team.id === selectedId) ??
    data.teams.find((team) => access.leads.includes(team.id) && !team.isGroup) ??
    data.teams.find((team) => !team.isGroup) ??
    null;
  const count = (team: TeamOption) => rowsOf(data, team).filter((row) => row.active).length;

  const link = (team: TeamOption) => {
    const active = team.id === selected?.id;
    return (
      <li key={team.id}>
        <Link
          href={`${hrefPrefix}${team.id}`}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-between gap-2 rounded-md px-2 text-sm focus-visible:outline-2 focus-visible:outline-gold",
            active ? "bg-sunken font-semibold" : "font-medium hover:bg-sunken",
          )}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate">{team.name}</span>
            {!canEditMinistry(access, team.id) && (
              <Lock aria-label={t.people.detail.readOnly} className="size-3.5 shrink-0 text-soft" />
            )}
          </span>
          <span className="tabular text-soft">{count(team)}</span>
        </Link>
      </li>
    );
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <nav
        aria-label={t.people.tabs.teams}
        className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-2"
      >
        <h2 className={caption}>{copy.ministries}</h2>
        <ul className="stagger flex flex-col gap-0.5">
          {data.teams.filter((team) => !team.isGroup).map(link)}
        </ul>
        <h2 className={caption}>{copy.groups}</h2>
        <ul className="stagger flex flex-col gap-0.5">
          {data.teams.filter((team) => team.isGroup).map(link)}
        </ul>
        <p className="px-2 py-2 text-xs text-soft">{copy.groupsHint}</p>
        {canConfigure(access, "ministries") && <NewGroupForm teamHref={hrefPrefix} />}
      </nav>
      {selected ? (
        <TeamPanel data={data} team={selected} access={access} meId={meId} />
      ) : (
        <p className="text-base text-soft">{copy.pick}</p>
      )}
    </div>
  );
}
