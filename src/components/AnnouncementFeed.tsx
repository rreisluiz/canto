"use client";

import { useEffect, useState } from "react";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { Empty, Rows, SectionTitle } from "@/components/kit";
import { markAnnouncementsSeen } from "@/lib/actions/announcements";
import { isUnread } from "@/lib/domain/announcements";
import type { AnnouncementView } from "@/lib/queries/announcements";
import { t } from "@/i18n/pt-BR";

/**
 * /avisos: "Para você" (Direcionado avisos that reach me), then
 * "Comunidade", each pinned first, then newest. Opening it marks every aviso
 * as seen (quietly, once): the dots on Início and the navbar go, while this
 * page keeps showing which ones were new, from when it opened.
 */
export function AnnouncementFeed({
  items,
  seenAt,
  unread,
  meId,
  now,
}: {
  items: AnnouncementView[];
  seenAt: Date | null;
  unread: number;
  meId: string;
  now: Date;
}) {
  // The page refreshes after marking them seen; the dots stay as they were.
  const [openedSeenAt] = useState(seenAt);
  useEffect(() => {
    if (unread > 0) void markAnnouncementsSeen();
  }, [unread]);

  const { announcements: copy } = t;
  if (items.length === 0) return <Empty>{copy.empty} {copy.emptyHint}</Empty>;

  const sections = [
    { id: "para-voce", title: copy.forYou, list: items.filter((item) => item.forMe) },
    { id: "comunidade", title: copy.community, list: items.filter((item) => !item.forMe) },
  ].filter((section) => section.list.length > 0);

  return (
    <div className="flex max-w-[860px] flex-col gap-10">
      {sections.map((section) => (
        <section key={section.id} aria-labelledby={section.id}>
          <SectionTitle id={section.id} className="pb-3">
            {section.title}
          </SectionTitle>
          <Rows>
            {section.list.map((item) => (
              <li key={item.id}>
                <AnnouncementCard item={item} unread={isUnread(item, openedSeenAt, meId)} now={now} />
              </li>
            ))}
          </Rows>
        </section>
      ))}
    </div>
  );
}
