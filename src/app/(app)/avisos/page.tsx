import { Suspense } from "react";
import type { Metadata } from "next";
import { AnnouncementFeed } from "@/components/AnnouncementFeed";
import { PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { requirePerson } from "@/lib/auth";
import { loadAnnouncementFeed } from "@/lib/queries/announcements";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.announcements.title} · ${t.app.name}` };

// Avisos (Step 5.3, mockup "Avisos"): "Para você" and "Comunidade". The
// title shows at once; the session and the avisos stream in behind this
// page's own Suspense. Opening it marks them as seen.
export default function AnnouncementsPage() {
  return (
    <>
      <PageHead title={t.announcements.title} />
      <Suspense fallback={<Loading />}>
        <Feed />
      </Suspense>
    </>
  );
}

async function Feed() {
  const person = await requirePerson();
  const feed = await loadAnnouncementFeed(person.id);
  return (
    <AnnouncementFeed
      items={feed.items}
      seenAt={feed.seenAt}
      unread={feed.unread}
      meId={person.id}
      now={new Date()}
    />
  );
}
