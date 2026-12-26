import { eventHighlights, type EventHighlights } from "@/lib/domain/highlights";
import type { AssignmentStatus } from "@/lib/domain/types";

/**
 * The columns an events query adds for "Mensagem com …" and "Louvor com …":
 * theme, passage, series, group, format, and the assignments (filtered to the sermon
 * position by `highlightsOf`; RLS lets members read assignments).
 */
export const HIGHLIGHT_COLUMNS =
  "message_theme, passage, sermon_summary, sermon_series:sermon_series(name), worship_group:worship_groups(name), worship_format:worship_formats(name), sermon:assignments(person_id, status, created_at, person:people_public(name), position:positions(is_sermon))" as const;

/** What `HIGHLIGHT_COLUMNS` gives back for one event. */
type HighlightsRow = {
  message_theme: string | null;
  passage: string | null;
  sermon_summary: string | null;
  sermon_series: { name: string } | null;
  worship_group: { name: string } | null;
  worship_format: { name: string } | null;
  sermon: {
    person_id: string;
    status: AssignmentStatus;
    created_at: string;
    person: { name: string | null } | null;
    position: { is_sermon: boolean };
  }[];
};

/** An event row's highlights: preachers in the order they were assigned. */
export function highlightsOf(row: HighlightsRow): EventHighlights {
  return eventHighlights(
    {
      messageTheme: row.message_theme,
      passage: row.passage,
      summary: row.sermon_summary,
      series: row.sermon_series?.name ?? null,
      worshipGroup: row.worship_group?.name ?? null,
      worshipFormat: row.worship_format?.name ?? null,
    },
    row.sermon
      .filter((a) => a.position.is_sermon)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((a) => ({ personId: a.person_id, personName: a.person?.name ?? "", status: a.status })),
  );
}
