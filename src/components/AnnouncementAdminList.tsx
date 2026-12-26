import { Bot, Pin } from "lucide-react";
import { AnnouncementRowActions } from "@/components/AnnouncementRowActions";
import { AudienceTag } from "@/components/AudienceTag";
import { Empty, Mark, Rows, SectionTitle } from "@/components/kit";
import { StateTag } from "@/components/StateBar";
import { publishedAgo } from "@/lib/domain/announcements";
import { formatDayMonth, formatTime } from "@/lib/domain/time";
import type { EditorAnnouncement } from "@/lib/queries/announcement-editor";
import { t } from "@/i18n/pt-BR";

const copy = t.noticesAdmin;

/**
 * Comunicação › Avisos for its editors: what is on air, what the app sent by
 * itself, what is scheduled and what is off, each with its audience and its
 * actions (Editar, Ocultar, Fixar, Excluir; automatic ones are only hidden
 * or pinned).
 */
export function AnnouncementAdminList({ items, now }: { items: EditorAnnouncement[]; now: Date }) {
  if (items.length === 0) return <Empty>{t.avisosEditor.empty}</Empty>;
  const live = items.filter((i) => i.state === "published");
  const sections = [
    {
      title: copy.live,
      rows: live
        .filter((i) => i.source === "manual")
        .sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    },
    { title: copy.automatic, rows: live.filter((i) => i.source === "system") },
    { title: copy.scheduled, rows: items.filter((i) => i.state === "scheduled").toReversed() },
    { title: copy.past, rows: items.filter((i) => i.state === "expired" || i.state === "hidden") },
  ].filter((s) => s.rows.length > 0);
  return (
    <div className="flex max-w-5xl flex-col gap-10">
      {sections.map(({ title, rows }) => (
        <section key={title}>
          <SectionTitle className="mb-3">{title}</SectionTitle>
          <Rows>
            {rows.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                <div className="min-w-0 flex-1 max-sm:basis-full">
                  <h3 className="flex flex-wrap items-center gap-x-3 font-bold">
                    {item.display.title}
                    {item.pinned && (
                      <Mark tone="soft" icon={Pin}>
                        {t.announcements.pinned}
                      </Mark>
                    )}
                  </h3>
                  <div
                    className="markdown-lite line-clamp-2 text-sm"
                    // Safe: renderMarkdownLite escapes everything typed.
                    dangerouslySetInnerHTML={{ __html: item.display.html }}
                  />
                  <p className="mt-1 text-sm text-soft">{whenOf(item, now)}</p>
                </div>
                <StateOf item={item} />
                <AnnouncementRowActions
                  id={item.id}
                  title={item.display.title}
                  manual={item.source === "manual"}
                  hidden={item.hiddenAt !== null}
                  pinned={item.pinned}
                />
              </li>
            ))}
          </Rows>
        </section>
      ))}
    </div>
  );
}

function StateOf({ item }: { item: EditorAnnouncement }) {
  if (item.state === "scheduled")
    return (
      <StateTag state="scheduled">
        {copy.appears(`${formatDayMonth(item.publishAt)}, ${formatTime(item.publishAt)}`)}
      </StateTag>
    );
  if (item.state === "hidden" || item.state === "expired")
    return <StateTag state="hidden">{t.avisosEditor.states[item.state]}</StateTag>;
  if (item.source === "system")
    return (
      <Mark tone="soft" icon={Bot}>
        {t.announcements.automaticShort}
      </Mark>
    );
  return (
    <span className="flex flex-wrap items-center gap-2">
      <StateTag state="published" />
      <AudienceTag audience={item.audience} targets={item.targetLabels} />
    </span>
  );
}

function whenOf(item: EditorAnnouncement, now: Date): string {
  const parts = [
    item.author?.name,
    item.state === "scheduled" ? null : publishedAgo(item.publishAt, now),
    item.expiresAt && t.announcements.until(formatDayMonth(item.expiresAt)).toLowerCase(),
  ];
  const line = parts.filter(Boolean).join(", ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}
