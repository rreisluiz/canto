import { joinNameParts } from "./people";
import { formatDateLong, formatDayMonth, formatLocalDate, formatTime } from "./time";
import type { LocalDate } from "./types";

// A meeting: pauta before it, ata during it, and a text that never changes
// after it. These build the WhatsApp messages.

export type MeetingDecision = {
  body: string;
  responsible: string | null;
  dueOn: LocalDate | null;
};
export type Minutes = {
  title: string;
  startsAt: Date;
  topics: readonly { title: string }[];
  body: string;
  decisions: readonly MeetingDecision[];
  participants: readonly string[];
};

const names = (list: readonly string[]) =>
  joinNameParts([...list]).map((part) => part.text).join("");

/** "Lucas, até 30 de setembro": who does it and until when. */
export function decisionMeta(decision: Omit<MeetingDecision, "body">): string | null {
  const due = decision.dueOn && `até ${formatLocalDate(decision.dueOn)}`;
  return [decision.responsible, due].filter(Boolean).join(", ") || null;
}

/** The invitation: when, where and what will be talked about. */
export function inviteText(meeting: {
  title: string;
  startsAt: Date;
  endsAt: Date;
  place: string | null;
  topics: readonly { title: string }[];
  url: string;
}): string {
  return [
    `*${meeting.title}*`,
    `${formatDateLong(meeting.startsAt)}, das ${formatTime(meeting.startsAt)} às ${formatTime(meeting.endsAt)}${meeting.place ? `, ${meeting.place}` : ""}`,
    ...(meeting.topics.length > 0
      ? ["", "Pauta:", ...meeting.topics.map((topic, i) => `${i + 1}. ${topic.title}`)]
      : []),
    "",
    `Para incluir um assunto: ${meeting.url}`,
  ].join("\n");
}

/** The ata as a message: decisions first, because they are what people look for. */
export function minutesText(minutes: Minutes): string {
  const part = (title: string, lines: string[]) => (lines.length > 0 ? ["", `*${title}*`, ...lines] : []);
  return [
    `*Ata: ${minutes.title}, ${formatDayMonth(minutes.startsAt)}*`,
    ...part(
      "Decisões",
      minutes.decisions.map((d) => {
        const meta = decisionMeta(d);
        return `- ${d.body}${meta ? ` (${meta})` : ""}`;
      }),
    ),
    ...part("Pauta", minutes.topics.map((topic, i) => `${i + 1}. ${topic.title}`)),
    ...part("Anotações", minutes.body.trim() ? [minutes.body.trim()] : []),
    ...part("Presentes", minutes.participants.length > 0 ? [names(minutes.participants)] : []),
  ].join("\n");
}
