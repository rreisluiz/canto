import { t } from "@/i18n/pt-BR";
import { highlightLines, type EventHighlights } from "./highlights";
import { firstName, joinNames } from "./people";
import { formatDateLong, formatDayMonth, formatTime, formatTimeRange } from "./time";
import type { TeamAssignment, VisibilityLevel } from "./types";

/** What the WhatsApp text needs from a program item: the Cronograma row (`TimelineItem`). */
export type ShareItem = {
  position: number;
  title: string;
  visibility: VisibilityLevel;
  startsAt: Date;
  /** Songs + keys: "Tu és (G) + Águas Purificadoras (A)"; "" without songs. */
  songs: string;
  /** "até 11:35" for an explicit end; null = until the next item. */
  until: string | null;
  /** Who does it, in team order (declined left out). */
  people: readonly { personName: string }[];
};

/** The event as the WhatsApp text shows it. */
export type ShareEvent = {
  title: string;
  startsAt: Date;
  endsAt: Date;
  locationName: string | null;
  /** "Mensagem com …" and "Louvor com …" (Step 2.8); none when not set. */
  highlights?: EventHighlights;
};

const byName = (a: string, b: string) => a.localeCompare(b, "pt-BR");

/** Ministry order, then position order inside it (Louvor · Ministração before Vocal). */
const byPositionOrder = (a: TeamAssignment, b: TeamAssignment) =>
  a.ministry.sortOrder - b.ministry.sortOrder ||
  byName(a.ministry.name, b.ministry.name) ||
  a.position.sortOrder - b.position.sortOrder ||
  byName(a.position.name, b.position.name);

/** "Louvor · Vocal", or only "Recepção" when the position has the ministry's name. */
export function positionLabel(assignment: Pick<TeamAssignment, "ministry" | "position">): string {
  const { ministry, position } = assignment;
  return position.name === ministry.name ? ministry.name : `${ministry.name} · ${position.name}`;
}

/** A Cronograma line: "10:09 Louvor 2 — Tu és (G) + Águas Purificadoras (A)". */
function programLine(item: ShareItem): string {
  const details = [
    item.songs,
    item.until,
    joinNames(item.people.map((person) => person.personName)),
  ].filter(Boolean);
  const line = `${formatTime(item.startsAt)} ${item.title}`;
  return details.length > 0 ? `${line} — ${details.join(" · ")}` : line;
}

/**
 * The team, one line per position in ministry then position order, names
 * alphabetical and each once: "Louvor · Vocal: Andréa, Kadu, Rennan".
 * Declined people are left out.
 */
function teamLines(team: readonly TeamAssignment[]): string[] {
  // ministry + position → the first assignment (for the label) and person id → name
  const lines = new Map<string, { assignment: TeamAssignment; people: Map<string, string> }>();
  for (const assignment of team) {
    if (assignment.status === "declined") continue;
    const key = `${assignment.ministry.id}|${assignment.position.name}`;
    const line = lines.get(key) ?? { assignment, people: new Map<string, string>() };
    line.people.set(assignment.personId, assignment.personName);
    lines.set(key, line);
  }
  return [...lines.values()]
    .sort((a, b) => byPositionOrder(a.assignment, b.assignment))
    .map(
      ({ assignment, people }) =>
        `${positionLabel(assignment)}: ${[...people.values()].sort(byName).join(", ")}`,
    );
}

/**
 * The program as a WhatsApp message (`*text*` shows bold): title and date,
 * place and time (from the first public item to the event's end),
 * "Mensagem com …" and "Louvor com …" when set, the Cronograma with public
 * items only, the team by position, and the link to confirm. A section with
 * nothing to show is left out.
 */
export function buildWhatsAppText(
  event: ShareEvent,
  items: readonly ShareItem[],
  team: readonly TeamAssignment[],
  confirmUrl: string,
): string {
  const program = items
    .filter((item) => item.visibility === "public")
    .sort((a, b) => a.position - b.position);
  const from = program[0]?.startsAt ?? event.startsAt;
  const lines = [
    `*${event.title} · ${formatDateLong(event.startsAt)}*`,
    [event.locationName, formatTimeRange(from, event.endsAt)].filter(Boolean).join(" · "),
    ...(event.highlights ? highlightLines(event.highlights) : []),
  ];
  if (program.length > 0) {
    lines.push("", `*${t.program.title}*`, ...program.map(programLine));
  }
  const teamText = teamLines(team);
  if (teamText.length > 0) {
    lines.push("", `*${t.team.title}*`, ...teamText, "", t.whatsapp.confirmInApp(confirmUrl));
  }
  return lines.join("\n");
}

/**
 * The personal message for one person's `wa.me` link: "Oi, Kadu! Você está
 * escalado(a) em Louvor · Vocal e Mídia e Comunicação · Filmagem na
 * Celebração de 17 de outubro. Confirme no app: …". Declined positions are
 * left out; null when nothing is left to confirm.
 */
export function buildAssignmentMessage(
  personName: string,
  assignments: readonly TeamAssignment[],
  event: Pick<ShareEvent, "title" | "startsAt">,
  confirmUrl: string,
): string | null {
  const serving = assignments.filter((a) => a.status !== "declined").sort(byPositionOrder);
  const roles = [...new Set(serving.map(positionLabel))];
  if (roles.length === 0) return null;
  return t.whatsapp.assignmentMessage(
    firstName(personName),
    joinNames(roles),
    event.title,
    formatDayMonth(event.startsAt),
    confirmUrl,
  );
}

/**
 * The number WhatsApp needs: digits only, with the country code. A number
 * starting with "+" is already international; otherwise leading zeros
 * (trunk "0", or "00" before the country code) are dropped, DDD + number
 * (10 or 11 digits) gets 55, and 55 + DDD + number stays. Anything else
 * (no DDD, too short) can't be used.
 */
function whatsAppNumber(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }
  const national = digits.replace(/^0+/, "");
  if (national.length === 10 || national.length === 11) return `55${national}`;
  if ((national.length === 12 || national.length === 13) && national.startsWith("55")) {
    return national;
  }
  return null;
}

/**
 * A `wa.me` link that opens a chat with this phone, the message filled in;
 * null for a phone that can't be used (see `whatsAppNumber`).
 */
export function buildWaMeUrl(phone: string | null, text: string): string | null {
  const number = whatsAppNumber(phone);
  if (number === null) return null;
  const url = `https://wa.me/${number}`;
  return text ? `${url}?text=${encodeURIComponent(text)}` : url;
}
