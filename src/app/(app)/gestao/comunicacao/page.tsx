import { Suspense } from "react";
import type { Metadata } from "next";
import { Megaphone, PenLine } from "lucide-react";
import { AnnouncementAdminList } from "@/components/AnnouncementAdminList";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { Empty, LinkButton, PageHead, Rows, SectionTitle, Segments } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { ManageGate } from "@/components/ManageGate";
import { ReadersPanel } from "@/components/ReadersPanel";
import { StateTag } from "@/components/StateBar";
import { StatusMessage } from "@/components/StatusMessage";
import { ActionButton } from "@/components/useAction";
import { createText } from "@/lib/actions/texts";
import { getAccess, requirePerson } from "@/lib/auth";
import { publishedAgo } from "@/lib/domain/announcements";
import { formatDayMonth } from "@/lib/domain/time";
import { loadEditorAnnouncements } from "@/lib/queries/announcement-editor";
import { loadAnnouncementFeed } from "@/lib/queries/announcements";
import { loadReaders, loadTexts, type TextRow } from "@/lib/queries/texts";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.communication} · ${t.app.name}` };

type Props = PageProps<"/gestao/comunicacao">;
const BASE = "/gestao/comunicacao";
const { texts: copy } = t;

// Gestão · Comunicação: the Canto Diário's texts, the avisos, and what
// readers wrote. Every leader may write a text or read the avisos; who
// publishes them is another question, answered by each part (and by RLS).
export default function CommunicationPage({ searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <>
          <PageHead title={t.nav.communication} />
          <Loading />
        </>
      }
    >
      <ManageGate area={["communication", "texts"]}>
        <Body searchParams={searchParams} />
      </ManageGate>
    </Suspense>
  );
}

async function Body({ searchParams }: Pick<Props, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  const readers = params.ver === "leitores" && access.publishesTexts;
  const notices = params.ver === "avisos" || (!access.writesTexts && !readers);
  return (
    <>
      <PageHead title={t.nav.communication}>
        {notices
          ? access.editsCommunication && (
              <LinkButton href={`${BASE}/avisos/novo`} variant="default">
                <Megaphone aria-hidden />
                {t.avisosEditor.newAviso}
              </LinkButton>
            )
          : access.writesTexts &&
            !readers && (
              <ActionButton action={createText.bind(null, null)}>
                <PenLine aria-hidden />
                {copy.write}
              </ActionButton>
            )}
      </PageHead>
      <div className="mb-7 flex flex-col items-start gap-5">
        <StatusMessage params={params} />
        {access.writesTexts && (
          <Segments
            label={copy.tabsLabel}
            items={[
              { href: BASE, label: copy.tabs.texts, active: !notices && !readers },
              { href: `${BASE}?ver=avisos`, label: copy.tabs.notices, active: notices },
              ...(access.publishesTexts
                ? [{ href: `${BASE}?ver=leitores`, label: copy.tabs.readers, active: readers }]
                : []),
            ]}
          />
        )}
      </div>
      {readers ? <Readers /> : notices ? <Notices edits={access.editsCommunication} /> : <Texts />}
    </>
  );
}

async function Texts() {
  const access = await getAccess();
  const now = new Date();
  const texts = await loadTexts(now);
  if (texts.length === 0) return <Empty>{copy.empty}</Empty>;
  const of = (state: TextRow["state"]) => texts.filter((text) => text.state === state);
  const sections = [
    { title: access.publishesTexts ? copy.waiting : copy.waitingMine, rows: of("review") },
    { title: copy.drafts, rows: of("draft") },
    { title: copy.scheduled, rows: of("scheduled").toReversed() },
    { title: copy.published, rows: of("published") },
  ].filter((section) => section.rows.length > 0);
  return (
    <div className="flex max-w-5xl flex-col gap-10">
      {sections.map(({ title, rows }) => (
        <section key={title}>
          <SectionTitle className="mb-3">{title}</SectionTitle>
          <Rows>
            {rows.map((text) => (
              <li key={text.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <h3 className="font-display text-[22px] leading-snug">
                    {text.title || copy.noTitle}
                  </h3>
                  <p className="text-sm text-soft">{lineOf(text)}</p>
                </div>
                <StateTag state={text.state}>
                  {text.state === "review" && text.submittedAt
                    ? copy.sent(publishedAgo(text.submittedAt, now))
                    : text.featured
                      ? copy.featured
                      : copy.states[text.state]}
                </StateTag>
                <LinkButton
                  href={`${BASE}/textos/${text.id}`}
                  variant={text.state === "review" && access.publishesTexts ? "default" : "outline"}
                  aria-label={`${t.kit.open}: ${text.title || copy.noTitle}`}
                >
                  {text.state === "review" && access.publishesTexts ? copy.review : t.kit.open}
                </LinkButton>
              </li>
            ))}
          </Rows>
        </section>
      ))}
    </div>
  );
}

/** "Meditação de Débora. Série Salmos para a semana. 18 de outubro" */
function lineOf(text: TextRow): string {
  return [
    [copy.kindsShort[text.kind], text.author && copy.by(text.author)].filter(Boolean).join(" "),
    text.series && copy.seriesOf(text.series),
    text.publishAt
      ? formatDayMonth(text.publishAt)
      : text.eventAt && copy.ofSaturday(formatDayMonth(text.eventAt)),
  ]
    .filter(Boolean)
    .join(". ");
}

async function Notices({ edits }: { edits: boolean }) {
  const person = await requirePerson();
  const now = new Date();
  if (edits) return <AnnouncementAdminList items={await loadEditorAnnouncements(now)} now={now} />;
  const feed = await loadAnnouncementFeed(person.id);
  return (
    <div className="max-w-3xl">
      <p className="mb-4 text-soft">{t.avisosEditor.readOnlyIntro}</p>
      <Rows>
        {feed.items.map((item) => (
          <li key={item.id}>
            <AnnouncementCard item={item} unread={false} now={now} />
          </li>
        ))}
      </Rows>
    </div>
  );
}

async function Readers() {
  const { messages, comments } = await loadReaders();
  return <ReadersPanel messages={messages} comments={comments} />;
}
