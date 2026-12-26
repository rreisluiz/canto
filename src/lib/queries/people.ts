import "server-only";
import { z } from "zod";
import { ministryFullName } from "@/lib/domain/ministries";
import { personAccessState, type ListedPerson } from "@/lib/domain/people";
import type { AppRole, MinistryArea } from "@/lib/domain/types";
import type { Enums } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type MinistryServes = Enums<"ministry_serves">;

/** A ministry or group as Pessoas and Ministérios e grupos show it. */
export type TeamOption = {
  id: string;
  name: string;
  /** "Ministério de Louvor" (`ministryFullName`). */
  fullName: string;
  area: MinistryArea | null;
  /** No positions: a group, never in escalas. */
  isGroup: boolean;
  positions: { id: string; name: string; slots: number }[];
  serves: MinistryServes;
  /** The kinds of event it serves in (`serves` = categories), or the event's title. */
  servesIn: string[];
  archived: boolean;
  /** "Orientações" (one per line, "- " bullets), edited by its leaders and admin. */
  guidelines: string | null;
};

/** One of a person's ministries or groups: "Louvor (líder) · Ministração, Vocal". */
export type PersonTeam = {
  ministryId: string;
  name: string;
  isGroup: boolean;
  isLeader: boolean;
  /** A membership row exists (not only a position). */
  member: boolean;
  /** Names of the positions they fill there, in order. */
  positions: string[];
};

/** A person in Pessoas, with everything the list and the detail show. */
export type PersonRecord = ListedPerson & {
  id: string;
  photoPath: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  role: AppRole;
  hasLogin: boolean;
  invitedAt: Date | null;
  teams: PersonTeam[];
};

export type PeopleData = {
  people: PersonRecord[];
  /** In their sort order: ministries first in the lists, groups after. */
  teams: TeamOption[];
  /** `ministry_members` rows. */
  members: { personId: string; ministryId: string; isLeader: boolean }[];
  /** `person_positions` rows. */
  holders: { personId: string; positionId: string }[];
};

/**
 * Everyone the community works with, for Pessoas and Ministérios e grupos:
 * people (contacts too: only leaders, Secretaria and admin open these
 * pages, and RLS gives them the rows), their access state
 * (`people_access`, never an email), ministries and groups with positions,
 * memberships and positions held. Small (tens of people), so it is loaded
 * once and filtered in the page.
 */
export async function loadPeople(): Promise<PeopleData> {
  const supabase = await createClient();
  const [people, members, holders, ministries, access] = await Promise.all([
    supabase
      .from("people")
      .select("id, name, phone, email, notes, active, role, user_id, invited_at, photo_path"),
    supabase.from("ministry_members").select("person_id, ministry_id, is_leader"),
    supabase.from("person_positions").select("person_id, position_id"),
    supabase
      .from("ministries")
      .select("id, name, full_name, area, sort_order, guidelines, serves, archived_at, positions(id, name, sort_order, slots, archived_at), event:events!serves_event_id(title), categories:ministry_categories(category:event_categories(name))")
      .order("sort_order")
      .order("name"),
    supabase.rpc("people_access"),
  ]);
  for (const result of [people, members, holders, ministries, access]) {
    if (result.error) throw new Error(`People: ${result.error.message}`);
  }

  const teams: TeamOption[] = (ministries.data ?? []).map((row) => ({
    ...row,
    positions: row.positions.filter((p) => p.archived_at === null),
  })).map((m) => ({
    id: m.id,
    name: m.name,
    fullName: ministryFullName({ name: m.name, fullName: m.full_name }),
    area: m.area,
    isGroup: m.positions.length === 0,
    positions: [...m.positions]
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "pt-BR"))
      .map(({ id, name, slots }) => ({ id, name, slots })),
    serves: m.serves,
    servesIn:
      m.serves === "one_event"
        ? m.event
          ? [m.event.title]
          : []
        : m.categories.flatMap((c) => (c.category ? [c.category.name] : [])),
    archived: m.archived_at !== null,
    guidelines: m.guidelines,
  }));
  const teamOrder = new Map(teams.map((team, i) => [team.id, i]));
  const positionOf = new Map(
    teams.flatMap((team) =>
      team.positions.map((p, i) => [p.id, { team, name: p.name, order: i }] as const),
    ),
  );
  const lastSignIn = new Map(
    (access.data ?? []).map((row) => [
      row.person_id,
      row.last_sign_in_at ? new Date(row.last_sign_in_at) : null,
    ]),
  );

  const memberRows = (members.data ?? []).map((m) => ({
    personId: m.person_id,
    ministryId: m.ministry_id,
    isLeader: m.is_leader,
  }));
  const holderRows = (holders.data ?? []).map((h) => ({
    personId: h.person_id,
    positionId: h.position_id,
  }));

  const teamsOf = new Map<string, Map<string, PersonTeam & { order: number[] }>>();
  const entry = (personId: string, team: TeamOption) => {
    const own = teamsOf.get(personId) ?? new Map<string, PersonTeam & { order: number[] }>();
    teamsOf.set(personId, own);
    const found = own.get(team.id) ?? {
      ministryId: team.id,
      name: team.name,
      isGroup: team.isGroup,
      isLeader: false,
      member: false,
      positions: [],
      order: [],
    };
    own.set(team.id, found);
    return found;
  };
  for (const m of memberRows) {
    const team = teams.find((x) => x.id === m.ministryId);
    if (!team) continue;
    const found = entry(m.personId, team);
    found.member = true;
    found.isLeader ||= m.isLeader;
  }
  for (const h of holderRows) {
    const position = positionOf.get(h.positionId);
    if (!position) continue;
    const found = entry(h.personId, position.team);
    found.positions.push(position.name);
    found.order.push(position.order);
  }

  return {
    people: (people.data ?? []).map((p): PersonRecord => {
      const own = [...(teamsOf.get(p.id)?.values() ?? [])]
        .sort((a, b) => (teamOrder.get(a.ministryId) ?? 0) - (teamOrder.get(b.ministryId) ?? 0))
        .map(({ order, positions, ...team }) => ({
          ...team,
          positions: positions
            .map((name, i) => ({ name, at: order[i] }))
            .sort((a, b) => a.at - b.at)
            .map(({ name }) => name),
        }));
      return {
        id: p.id,
        name: p.name,
        photoPath: p.photo_path,
        phone: p.phone,
        email: p.email,
        notes: p.notes,
        role: p.role,
        active: p.active,
        hasLogin: p.user_id !== null,
        invitedAt: p.invited_at ? new Date(p.invited_at) : null,
        access: personAccessState(
          { hasLogin: p.user_id !== null },
          lastSignIn.get(p.id) ?? null,
        ),
        ministryIds: own.map((team) => team.ministryId),
        teams: own,
      };
    }),
    teams,
    members: memberRows,
    holders: holderRows,
  };
}

/** One ministry's name, for its page's tab; null when the id is unknown. */
export async function loadMinistryName(id: string): Promise<string | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("ministries").select("name").eq("id", id).maybeSingle();
  return data?.name ?? null;
}
