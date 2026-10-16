import { t } from "@/i18n/pt-BR";
import type { AssignmentStatus, TeamAssignment } from "./types";

/** pt-BR label of an assignment status: "Pendente", "Confirmado" or "Recusado". */
export function assignmentStatusLabel(status: AssignmentStatus): string {
  return t.assignmentStatus[status];
}

/**
 * One status for a person's several assignments, "least settled wins": any
 * pending → pending, else any declined → declined, else confirmed. So the
 * check mark means "everything answered, and yes". Expects at least one status.
 */
export function combinedStatus(statuses: readonly AssignmentStatus[]): AssignmentStatus {
  if (statuses.includes("pending")) return "pending";
  if (statuses.includes("declined")) return "declined";
  return "confirmed";
}

/** One person inside a ministry group, with all their assignments there. */
export type TeamPerson<A extends TeamAssignment> = {
  personId: string;
  personName: string;
  status: AssignmentStatus;
  /** Ordered by position (e.g. Vocal before Violão). */
  assignments: A[];
};

/** One row of "Equipe escalada". */
export type TeamGroup<A extends TeamAssignment> = {
  ministry: A["ministry"];
  people: TeamPerson<A>[];
};

const byName = (a: string, b: string) => a.localeCompare(b, "pt-BR");

const byPositionOrder = (a: TeamAssignment, b: TeamAssignment) =>
  a.position.sortOrder - b.position.sortOrder || byName(a.position.name, b.position.name);

/**
 * Groups assignments for "Equipe escalada": one group per ministry (by its
 * sort order), one entry per person inside it (by their first position, then
 * name) with their combined status. Declined people stay listed.
 */
export function groupTeamByMinistry<A extends TeamAssignment>(
  assignments: readonly A[],
): TeamGroup<A>[] {
  // ministry id → person id → that person's assignments in the ministry
  const groups = new Map<string, Map<string, A[]>>();
  for (const assignment of assignments) {
    const people = groups.get(assignment.ministry.id) ?? new Map<string, A[]>();
    groups.set(assignment.ministry.id, people);
    people.set(assignment.personId, [...(people.get(assignment.personId) ?? []), assignment]);
  }

  return [...groups.values()]
    .map((people) => {
      const persons = [...people.values()].map((own): TeamPerson<A> => {
        const sorted = [...own].sort(byPositionOrder);
        return {
          personId: sorted[0].personId,
          personName: sorted[0].personName,
          status: combinedStatus(sorted.map((a) => a.status)),
          assignments: sorted,
        };
      });
      persons.sort(
        (a, b) =>
          byPositionOrder(a.assignments[0], b.assignments[0]) ||
          byName(a.personName, b.personName),
      );
      return { ministry: persons[0].assignments[0].ministry, people: persons };
    })
    .sort(
      (a, b) =>
        a.ministry.sortOrder - b.ministry.sortOrder || byName(a.ministry.name, b.ministry.name),
    );
}
