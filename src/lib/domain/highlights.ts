import { joinNames } from "./people";
import type { AssignmentStatus } from "./types";
import { t } from "@/i18n/pt-BR";

/** One person in the sermon position (`positions.is_sermon`) of an event. */
export type SermonAssignment = { personId: string; personName: string; status: AssignmentStatus };

/**
 * The identification lines of an event: "Mensagem com …" (preachers from
 * the sermon assignments + theme) and "Louvor com …" (group + format).
 * Either is null when nothing of it is set.
 */
export type EventHighlights = {
  message: { preachers: { personId: string; personName: string }[]; theme: string | null } | null;
  worship: { group: string | null; format: string | null } | null;
  /** "Lucas 14.15-24" */
  passage?: string | null;
  /** The sermon in two lines. */
  summary?: string | null;
  /** The sermon series it belongs to. */
  series?: string | null;
};

/**
 * An event's highlights. The preachers are read from the assignments in the
 * sermon position, never typed: declined ones left out, each person once,
 * in the order given. The theme, group and format are the event's own
 * (blank = not set).
 */
export function eventHighlights(
  event: {
    messageTheme: string | null;
    worshipGroup: string | null;
    worshipFormat: string | null;
    passage?: string | null;
    summary?: string | null;
    series?: string | null;
  },
  sermon: readonly SermonAssignment[],
): EventHighlights {
  const preachers = new Map<string, { personId: string; personName: string }>();
  for (const a of sermon) {
    if (a.status !== "declined" && !preachers.has(a.personId)) {
      preachers.set(a.personId, { personId: a.personId, personName: a.personName });
    }
  }
  const theme = event.messageTheme?.trim() || null;
  const group = event.worshipGroup?.trim() || null;
  const format = event.worshipFormat?.trim() || null;
  return {
    message: preachers.size > 0 || theme ? { preachers: [...preachers.values()], theme } : null,
    worship: group || format ? { group, format } : null,
    ...(event.passage?.trim() ? { passage: event.passage.trim() } : {}),
    ...(event.summary?.trim() ? { summary: event.summary.trim() } : {}),
    ...(event.series?.trim() ? { series: event.series.trim() } : {}),
  };
}

/**
 * The highlights as text (WhatsApp, the card's accessible name):
 * "Mensagem com Alexandre — A graça que sustenta", "Mensagem — A graça…"
 * (nobody assigned yet), "Louvor com Ministério EON · Acústico", "Louvor ·
 * Acústico" (only the format). Nothing set → no lines.
 */
export function highlightLines(highlights: EventHighlights): string[] {
  const { message: m, worship: w } = highlights;
  const h = t.highlights;
  const lines: string[] = [];
  if (m) {
    const names = m.preachers.map((p) => p.personName);
    lines.push(
      [
        h.message,
        names.length > 0 && `${h.with} ${joinNames(names)}`,
        m.theme && `${h.themeSeparator} ${m.theme}`,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }
  if (w) {
    lines.push(
      [h.worship, w.group && `${h.with} ${w.group}`, w.format && `${h.formatSeparator} ${w.format}`]
        .filter(Boolean)
        .join(" "),
    );
  }
  return lines;
}

/**
 * "Contexto do dia": what whoever plans any part of a Saturday needs to see
 * first. Always the same five, "a definir" when nobody set it yet (the
 * series only when there is one).
 */
export function dayContext(highlights: EventHighlights | undefined): { label: string; value: string }[] {
  const c = t.dayContext;
  const preachers = highlights?.message?.preachers.map((p) => p.personName) ?? [];
  const worship = highlights?.worship;
  return [
    { label: c.message, value: preachers.length > 0 ? joinNames(preachers) : c.open },
    { label: c.theme, value: highlights?.message?.theme ?? c.open },
    { label: c.passage, value: highlights?.passage ?? c.open },
    ...(highlights?.series ? [{ label: c.series, value: highlights.series }] : []),
    {
      label: c.worship,
      value: worship ? [worship.group, worship.format].filter(Boolean).join(", ") : c.open,
    },
  ];
}
