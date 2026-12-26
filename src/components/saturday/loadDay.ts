import "server-only";
import { z } from "zod";
import type { Access } from "@/lib/domain/access";
import { canEditEvent, canEditMinistry } from "@/lib/domain/access";
import { dayPoints, type DayPoint } from "@/lib/domain/readiness";
import {
  dayTeams,
  loadAssignOptions,
  loadProgramEditor,
  type AssignOptions,
  type DayTeam,
  type ProgramEditorData,
} from "@/lib/queries/programacao";
import { createClient } from "@/lib/supabase/server";

/** One day for who plans it: the program, every team, what is missing and what is mine. */
export type Day = {
  data: ProgramEditorData;
  options: AssignOptions;
  teams: DayTeam[];
  points: DayPoint[];
  /** I change the structure: order, times, texts, publishing. */
  canEdit: boolean;
  /** The same, while the event isn't cancelled. */
  editable: boolean;
  songsEditable: boolean;
};

/** Null when it doesn't exist or I can't see it. */
export async function loadDay(id: string, access: Access): Promise<Day | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const data = await loadProgramEditor(id);
  if (!data) return null;
  const { event } = data;
  const cancelled = event.status === "cancelled";
  const options = await loadAssignOptions(event.startsAt);
  const teams = dayTeams(data, options, (ministry) => !cancelled && canEditMinistry(access, ministry));
  const canEdit = canEditEvent(access, event.organizerId, event.fixed, event);
  return {
    data,
    options,
    teams,
    points: cancelled
      ? []
      : dayPoints(
          event.isWorship === true,
          data.items,
          teams.flatMap((team) =>
            team.rows.map(({ position, cell }) => ({
              positionId: position.id,
              positionName: position.name,
              ministryId: team.ministryId,
              ministryName: team.ministryName,
              missing: cell.missing,
            })),
          ),
          data.lines.theme,
        ),
    canEdit,
    editable: canEdit && !cancelled,
    songsEditable: access.editsWorship && !cancelled,
  };
}

/** Who can coordinate a day: active people with a login. */
export async function loadCoordinators(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .select("id, name")
    .eq("active", true)
    .not("user_id", "is", null)
    .order("name");
  if (error) throw new Error(`Coordinators: ${error.message}`);
  return data;
}
