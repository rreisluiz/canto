"use client";

import { useEffect, useState } from "react";
import { AnnouncementCard } from "@/components/AnnouncementCard";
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
  if (items.length === 0) {
    return (
      <div className="flex max-w-2xl flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-4">
        <p className="text-[15px] leading-[22px] font-medium">{copy.empty}</p>
        <p className="text-[15px] leading-[22px] text-stone">{copy.emptyHint}</p>
      </div>
    );
  }

  const sections = [
    { id: "para-voce", title: copy.forYou, list: items.filter((item) => item.forMe) },
    { id: "comunidade", title: copy.community, list: items.filter((item) => !item.forMe) },
  ].filter((section) => section.list.length > 0);

  return sections.map((section) => {
    const fresh = section.list.filter((item) => isUnread(item, openedSeenAt, meId)).length;
    return (
      <section key={section.id} aria-labelledby={section.id} className="flex flex-col gap-3">
        <h2
          id={section.id}
          className="flex flex-wrap items-baseline gap-x-2 font-display text-lg leading-6 font-medium"
        >
          {section.title}
          {fresh > 0 && (
            <span className="font-sans text-sm leading-5 font-medium text-stone">
              · {copy.newCount(fresh)}
            </span>
          )}
        </h2>
        <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3 [&>li]:grid">
          {section.list.map((item) => (
            <li key={item.id}>
              <AnnouncementCard
                item={item}
                unread={isUnread(item, openedSeenAt, meId)}
                meId={meId}
                now={now}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  });
}
