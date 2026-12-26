import { t } from "@/i18n/pt-BR";
import { emailColors as c } from "@/lib/brand-colors";
import { systemAnnouncementText, type SystemChange } from "./announcements";
import { escapeHtml, markdownToText, renderMarkdownLite } from "./markdown";
import type { Digest, EscalaLine, LeaderSummary } from "./notifications";
import { addLocalDays, formatDateLong, formatTime, localDayKey, weekdayName } from "./time";
import type { SystemKind } from "./types";

/** What one email says, by kind. `name` is the person's first name. */
export type EmailContent =
  | { kind: "digest" | "reminder"; name: string; digest: Digest }
  | { kind: "urgent"; name: string; systemKind: SystemKind; change: SystemChange }
  | { kind: "announcement"; name: string; title: string; body: string }
  | {
      kind: "leader_summary";
      name: string;
      ministry: string;
      event: { id: string; title: string; startsAt: Date };
      summary: LeaderSummary;
    }
  | { kind: "test"; name: string };

export type RenderedEmail = { subject: string; html: string; text: string };

const { emails } = t;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "hoje, 14:30", "amanhã, 09:30", or "sábado, 31 de outubro, 14:30". */
export function whenFromNow(at: Date, now: Date): string {
  const day = localDayKey(at);
  const today = localDayKey(now);
  const label =
    day === today
      ? emails.today
      : day === addLocalDays(today, 1)
        ? emails.tomorrow
        : formatDateLong(at);
  return emails.when(label, formatTime(at));
}

/** "sábado, 31 de outubro, 14:30, Celebração, Louvor, Vocal" */
const escalaText = (line: EscalaLine) =>
  `${formatDateLong(line.startsAt)}, ${formatTime(line.startsAt)}, ${line.title}, ${line.positionLabel}`;

/** A part of an email: a heading with lines, or a paragraph (html and its text). */
type Section = { heading?: string; lines?: string[]; html?: string; text?: string };

const paragraph = (text: string): Section => ({
  html: `<p style="margin:0 0 12px">${escapeHtml(text)}</p>`,
  text,
});

/** The page around every email: "Canto", a white card, one link, the footer to the preferences. */
function layout(
  title: string,
  intro: string | null,
  sections: Section[],
  action: { label: string; href: string },
  prefsHref: string,
): { html: string; text: string } {
  const body = sections
    .map((section) => {
      const heading = section.heading
        ? `<h2 style="margin:16px 0 6px;font-size:16px;line-height:22px;font-weight:700;color:${c.soft}">${escapeHtml(section.heading)}</h2>`
        : "";
      const list = section.lines?.length
        ? `<ul style="margin:0 0 12px;padding-left:20px">${section.lines
            .map((line) => `<li style="margin:0 0 4px">${escapeHtml(line)}</li>`)
            .join("")}</ul>`
        : "";
      return heading + list + (section.html ?? "");
    })
    .join("");
  const font =
    "font-family:Arial,Helvetica,sans-serif";
  const serif = "font-family:Georgia,&#39;Times New Roman&#39;,serif";
  const html = [
    `<!doctype html>`,
    `<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(title)}</title></head>`,
    `<body style="margin:0;padding:0;background:${c.page}">`,
    `<div style="max-width:560px;margin:0 auto;padding:24px 16px;${font};font-size:18px;line-height:26px;color:${c.ink}">`,
    `<div style="padding:20px 26px;border-radius:14px 14px 0 0;border-bottom:3px solid ${c.gold};background:${c.night};color:${c.onNight};${serif};font-size:24px;line-height:30px;letter-spacing:.06em"><span style="color:${c.gold}">&#923;</span>&nbsp; C&#923;NTO</div>`,
    `<div style="padding:26px 24px;background:${c.surface};border:1px solid ${c.line};border-top:0;border-radius:0 0 14px 14px">`,
    `<h1 style="margin:0 0 12px;font-weight:700;font-size:27px;line-height:33px">${escapeHtml(title)}</h1>`,
    intro ? `<p style="margin:0 0 12px">${escapeHtml(intro)}</p>` : "",
    body,
    `<p style="margin:20px 0 0"><a href="${escapeHtml(action.href)}" style="display:block;padding:15px 22px;border-radius:10px;text-align:center;background:${c.primary};color:${c.onPrimary};text-decoration:none;font-weight:700">${escapeHtml(action.label)}</a></p>`,
    `<p style="margin:24px 0 0;font-size:15px;line-height:21px;color:${c.soft}">${escapeHtml(emails.footer)} <a href="${escapeHtml(prefsHref)}" style="color:${c.soft}">${escapeHtml(emails.changePrefs)}</a></p>`,
    `</div></div></body></html>`,
  ].join("\n");

  const lines = [
    title,
    "",
    ...(intro ? [intro, ""] : []),
    ...sections.flatMap((section) => [
      ...(section.heading ? [section.heading] : []),
      ...(section.lines ?? []).map((line) => `- ${line}`),
      ...(section.text ? [section.text] : []),
      "",
    ]),
    `${action.label}: ${action.href}`,
    "",
    "--",
    `${emails.footer} ${emails.changePrefs}: ${prefsHref}`,
  ];
  return { html, text: lines.join("\n") };
}

/**
 * An email in pt-BR, as HTML (light colors inline, system
 * fonts, no images and no tracking) and as text. Every name and title is
 * escaped; an aviso's body is markdown lite. `appUrl` is the app's address
 * ("https://canto-epopeia.vercel.app"), for the link and the footer's
 * "Mudar as notificações" (/perfil#notificacoes). Subjects: "Suas escalas:
 * segunda-feira, 19 de outubro", "Amanhã você serve: sábado, 31 de
 * outubro", "Cancelado: Ensaio do louvor (hoje, 14:30)", "Falta para sábado:
 * Louvor", "Aviso: …".
 */
export function renderEmail(
  content: EmailContent,
  { appUrl, now }: { appUrl: string; now: Date },
): RenderedEmail {
  const prefsHref = `${appUrl}/perfil#notificacoes`;
  const schedules = { label: emails.digest.open, href: `${appUrl}/minhas-escalas` };
  const hello = emails.hello(content.name);
  let subject: string;
  let built: { html: string; text: string };

  switch (content.kind) {
    case "digest":
    case "reminder": {
      const { digest } = content;
      const tomorrow = digest.tomorrow[0]?.startsAt;
      subject =
        content.kind === "reminder" && tomorrow
          ? emails.digest.reminderSubject(formatDateLong(tomorrow))
          : emails.digest.subject(formatDateLong(now));
      const sections: Section[] = [
        { heading: emails.digest.tomorrow, lines: digest.tomorrow.map(escalaText) },
        { heading: emails.digest.added, lines: digest.added.map(escalaText) },
        { heading: emails.digest.removed, lines: digest.removed.map(escalaText) },
      ].filter((section) => section.lines.length > 0);
      if (digest.added.length > 0) sections.push(paragraph(emails.digest.confirm));
      built = layout(
        content.kind === "reminder" ? emails.digest.tomorrow : emails.digest.title,
        hello,
        sections,
        schedules,
        prefsHref,
      );
      break;
    }
    case "urgent": {
      const text = systemAnnouncementText(content.systemKind, content.change);
      subject = `${text.title} (${whenFromNow(content.change.startsAt, now)})`;
      built = layout(
        text.title,
        `${hello} ${emails.urgent.intro}`,
        [paragraph(text.body)],
        schedules,
        prefsHref,
      );
      break;
    }
    case "announcement": {
      subject = emails.announcement.subject(content.title);
      built = layout(
        content.title,
        null,
        [{ html: renderMarkdownLite(content.body), text: markdownToText(content.body) }],
        { label: emails.announcement.open, href: `${appUrl}/avisos` },
        prefsHref,
      );
      break;
    }
    case "leader_summary": {
      const { event, summary, ministry } = content;
      subject = emails.summary.subject(weekdayName(localDayKey(event.startsAt)), ministry);
      built = layout(
        subject,
        `${hello} ${emails.summary.intro(ministry, event.title, formatDateLong(event.startsAt))}`,
        [
          { heading: emails.summary.open, lines: summary.open },
          { heading: emails.summary.pending, lines: summary.pending },
          { heading: emails.summary.declined, lines: summary.declined },
        ].filter((section) => section.lines.length > 0),
        { label: emails.summary.openProgram, href: `${appUrl}/gestao/programacao/${event.id}` },
        prefsHref,
      );
      break;
    }
    case "test": {
      subject = emails.test.subject;
      built = layout(subject, hello, [paragraph(emails.test.body)], { label: t.app.name, href: appUrl }, prefsHref);
      break;
    }
  }
  return { subject: capitalize(subject), ...built };
}
