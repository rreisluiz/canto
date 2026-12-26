import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { MapPin } from "lucide-react";
import { z } from "zod";
import { AttachmentChips } from "@/components/AttachmentChips";
import { CrumbLink } from "@/components/CrumbLink";
import { atTime, BigDay, Empty, Facts, goldButton, Notice, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { BigLambda } from "@/components/Logo";
import { PublicProgram } from "@/components/public/PublicProgram";
import { ShareButton } from "@/components/public/ShareButton";
import { wrap } from "@/components/public/wrap";
import { buttonVariants } from "@/components/ui/button";
import { messageLine, publicTitle, worshipLine } from "@/lib/domain/public-days";
import { mapHref } from "@/lib/domain/site-texts";
import { formatDateLong, formatTimeRange } from "@/lib/domain/time";
import { loadPublicEvent } from "@/lib/queries/agenda";
import { loadSiteTexts } from "@/lib/queries/public-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.agenda;
type Props = PageProps<"/agenda/[id]">;

const load = async (params: Props["params"]) => {
  const { id } = await params;
  return z.uuid().safeParse(id).success ? loadPublicEvent(id) : null;
};

/** What WhatsApp shows for the link: the theme, the day and who speaks. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load(params);
  await connection();
  if (!found) return { title: `${copy.title} · ${t.app.name}` };
  const { event } = found;
  return {
    title: `${publicTitle(event)} · ${t.app.name}`,
    description: [
      `${formatDateLong(event.startsAt)}, ${atTime(event.startsAt)}`,
      messageLine(event.highlights),
    ]
      .filter(Boolean)
      .join(". "),
  };
}

// A public event for visitors: the day, the theme, who brings the message
// and the worship, and the public program once it is published. 404 for
// anything that isn't public. No team names, photos or contacts.
export default function PublicEventPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className={cn(wrap, "py-10")}>
          <Loading />
        </div>
      }
    >
      <PublicEvent params={params} />
    </Suspense>
  );
}

async function PublicEvent({ params }: Pick<Props, "params">) {
  await connection();
  const [found, texts] = await Promise.all([load(params), loadSiteTexts()]);
  if (!found) notFound();
  const { event, items, files } = found;
  const cancelled = event.status === "cancelled";
  const title = publicTitle(event);
  const map = mapHref(texts);
  const { passage, summary, series } = event.highlights;
  const facts = [
    passage && { label: t.dayContext.passage, value: passage },
    series && { label: t.dayContext.series, value: series },
  ].filter((fact) => !!fact);

  return (
    <article>
      <header className="relative overflow-hidden bg-band text-on-band">
        <BigLambda className="-top-[12%] -right-24 h-[125%]" />
        <div className={cn(wrap, "relative py-8 lg:py-12")}>
          <CrumbLink href="/agenda">
            {copy.title}
          </CrumbLink>
          <div className="hero-in mt-4 grid items-end gap-x-12 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)]">
            <BigDay
              date={event.startsAt}
              s={95}
              S={112}
              className="text-gold-night"
              captionClassName="text-on-band"
            />
            <div>
              <h1
                className={cn("nm text-balance", cancelled && "line-through")}
                style={{ "--s": 48, "--S": 80 } as React.CSSProperties}
              >
                {title}
              </h1>
              <p className="mt-3 text-lg">
                {[
                  formatTimeRange(event.startsAt, event.endsAt),
                  event.locationName,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {!cancelled && (
                <p className="text-lg">
                  {[messageLine(event.highlights), worshipLine(event.highlights)]
                    .filter(Boolean)
                    .join(". ")}
                </p>
              )}
            </div>
          </div>
          {!cancelled && (
            <div className="mt-7 flex flex-wrap gap-3">
              {map && (
                <a
                  href={map}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonVariants(), goldButton)}
                >
                  <MapPin aria-hidden />
                  {t.publicPages.directions}
                  <span className="sr-only"> {t.common.opensInNewTab}</span>
                </a>
              )}
              <ShareButton
                onBand
                path={`/agenda/${event.id}`}
                message={t.publicPages.inviteMessage(
                  title,
                  formatDateLong(event.startsAt),
                  atTime(event.startsAt),
                )}
                quotes={[title]}
                signature={t.publicPages.inviteSignature(
                  formatDateLong(event.startsAt),
                  atTime(event.startsAt),
                )}
              />
            </div>
          )}
        </div>
      </header>

      <div className={cn(wrap, "py-10 lg:py-14")}>
        <div className="flex max-w-[860px] flex-col gap-8">
          {cancelled && <Notice tone="danger">{copy.cancelled(event.cancelReason)}</Notice>}
          {!cancelled && facts.length > 0 && <Facts items={facts} />}
          {!cancelled && summary && <p className="max-w-prose text-lg">{summary}</p>}
          <AttachmentChips items={files} />
          {!cancelled && (
            <section>
              <SectionTitle className="mb-5">{copy.program}</SectionTitle>
              {items.length > 0 ? (
                <PublicProgram items={items} now={new Date()} detailed />
              ) : (
                <Empty>{event.published ? copy.noProgram : copy.inPreparationHint}</Empty>
              )}
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
