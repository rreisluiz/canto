import { t } from "@/i18n/pt-BR";
import type { AssignmentStatus, EventStatus, TeamAssignment } from "./types";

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

/**
 * Assignments as one flat list in "Equipe escalada" order: by ministry, then
 * person, then position. For my own assignments: ministry, then position.
 */
export function inTeamOrder<A extends TeamAssignment>(assignments: readonly A[]): A[] {
  return groupTeamByMinistry(assignments).flatMap(({ people }) =>
    people.flatMap((person) => person.assignments),
  );
}

/**
 * Who does a program item, for its detail line: the people assigned to it in
 * team order, each once. Declined assignments are left out (that person
 * doesn't do it); "Equipe escalada" still lists them.
 */
export function servingPeople(
  assignments: readonly TeamAssignment[],
): { personId: string; personName: string; personPhoto: string | null }[] {
  const serving = groupTeamByMinistry(assignments.filter((a) => a.status !== "declined"));
  const people = new Map<string, { personId: string; personName: string; personPhoto: string | null }>();
  for (const { personId, personName, assignments: own } of serving.flatMap((group) => group.people)) {
    if (!people.has(personId)) {
      people.set(personId, { personId, personName, personPhoto: own[0].personPhoto ?? null });
    }
  }
  return [...people.values()];
}

/**
 * Who the assignment picker lists for a position: the people who fill it
 * (`person_positions`), or everyone with "Mostrar todas as pessoas", in
 * alphabetical order; people without login like anyone. Warnings never
 * hide or reorder anyone: only people already in this very position here
 * are left out (they are listed as assigned).
 */
export function candidatePeople<P extends { id: string; name: string }>(
  people: readonly P[],
  fillers: readonly string[],
  showAll: boolean,
  alreadyHere: readonly string[],
): P[] {
  return people
    .filter((p) => (showAll || fillers.includes(p.id)) && !alreadyHere.includes(p.id))
    .sort((a, b) => byName(a.name, b.name));
}

/**
 * Which answers would change something for my assignments in an event:
 * Confirmar while any is not confirmed, Recusar while any is not declined.
 */
export function answerOptions(statuses: readonly AssignmentStatus[]): {
  confirm: boolean;
  decline: boolean;
} {
  return {
    confirm: statuses.some((status) => status !== "confirmed"),
    decline: statuses.some((status) => status !== "declined"),
  };
}

/** Assignments can still be answered while their event is scheduled and has not ended. */
export function canAnswer(event: { status: EventStatus; endsAt: Date }, now: Date): boolean {
  return event.status === "scheduled" && now.getTime() < event.endsAt.getTime();
}

/**
 * How many events still wait for my answer: ones I can answer (`canAnswer`)
 * with at least one pending assignment. Counts events, not positions, like
 * the cards in Minhas escalas.
 */
export function eventsAwaitingAnswer(
  events: readonly {
    status: EventStatus;
    endsAt: Date;
    mine: readonly { status: AssignmentStatus }[];
  }[],
  now: Date,
): number {
  return events.filter(
    (event) => canAnswer(event, now) && event.mine.some((a) => a.status === "pending"),
  ).length;
}
