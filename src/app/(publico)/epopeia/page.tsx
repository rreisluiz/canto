import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ListOrdered, MapPin } from "lucide-react";
import { atTime, dayParts, goldButton, LinkButton, RowDay, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { BigLambda } from "@/components/Logo";
import { CommunityFacts } from "@/components/public/CommunityFacts";
import { PublicProgram } from "@/components/public/PublicProgram";
import { ShareButton } from "@/components/public/ShareButton";
import { TextCard } from "@/components/public/TextCard";
import { wrap } from "@/components/public/wrap";
import { buttonVariants } from "@/components/ui/button";
import { messageLine, nextCelebrations, publicTitle, worshipLine } from "@/lib/domain/public-days";
import { aboutParts, mapHref } from "@/lib/domain/site-texts";
import { formatDateLong, toLocal } from "@/lib/domain/time";
import { loadPublicAgenda, loadPublicEvent, type PublicEvent } from "@/lib/queries/agenda";
import { loadPublicTexts, loadSiteTexts } from "@/lib/queries/public-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages;

export const metadata: Metadata = {
  title: `${copy.homeTitle} · ${t.app.name}`,
  description: copy.homeDescription,
};

// The community's page: the next celebration first, then the Saturdays to
// come, when and where, the newest texts of the Canto Diário, and what a celebration is like.
export default function CommunityPage() {
  return (
    <>
      <h1 className="sr-only">{copy.homeTitle}</h1>
      <Suspense fallback={<div className="min-h-[520px] bg-band" />}>
        <Celebrations />
      </Suspense>
      <Suspense fallback={null}>
        <Community />
      </Suspense>
      <Suspense fallback={<Loading />}>
        <Diary />
      </Suspense>
      <Suspense fallback={null}>
        <About />
      </Suspense>
    </>
  );
}

async function Celebrations() {
  // The clock decides which Saturday is next; the data stays cached.
  await connection();
  const [{ events }, texts] = await Promise.all([loadPublicAgenda(), loadSiteTexts()]);
  const [next, ...later] = nextCelebrations(events, new Date());
  if (!next)
    return (
      <section className="relative overflow-hidden bg-band text-on-band">
        <BigLambda className="-top-[10%] -left-10 h-[130%]" />
        <div className={cn(wrap, "relative py-20")}>
          <p className="nm max-w-[16em]" style={{ "--s": 44, "--S": 72 } as React.CSSProperties}>
            {copy.noCelebration}
          </p>
        </div>
      </section>
    );
  const full = await loadPublicEvent(next.id);
  return (
    <>
      <Hero event={next} program={full?.items ?? []} map={mapHref(texts)} />
      {later.length > 0 && (
        <section className={cn(wrap, "py-14 lg:py-20")}>
          <SectionTitle className="mb-4">{copy.nextSaturdays}</SectionTitle>
          <ul className="grid gap-x-10 lg:grid-cols-3">
            {later.slice(0, 3).map((event) => (
              <li
                key={event.id}
                className="reveal relative flex gap-5 border-t border-line py-5 max-lg:last:border-b"
              >
                <RowDay date={event.startsAt} under="both" />
                <div className="min-w-0 pt-1">
                  <h3 className="font-display text-[1.65rem] leading-tight">
                    <Link
                      href={`/agenda/${event.id}`}
                      className="after:absolute after:inset-0"
                    >
                      <span className="draw-line">{publicTitle(event)}</span>
                    </Link>
                  </h3>
                  <p className="text-sm text-soft">
                    {[messageLine(event.highlights), atTime(event.startsAt)].filter(Boolean).join(", ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Hero({
  event,
  program,
  map,
}: {
  event: PublicEvent;
  program: NonNullable<Awaited<ReturnType<typeof loadPublicEvent>>>["items"];
  map: string | null;
}) {
  const title = publicTitle(event);
  const lines = [messageLine(event.highlights), worshipLine(event.highlights)].filter(Boolean);
  return (
    <section className="relative overflow-hidden bg-band text-on-band">
      <BigLambda className="-top-[12%] -left-16 h-[120%] lg:-left-24" />
      <div
        className={cn(
          wrap,
          "relative grid items-start gap-10 py-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16 lg:py-14",
        )}
      >
        <div className="hero-in">
          <time dateTime={event.startsAt.toISOString()} className="flex items-end gap-4">
            <span
              className="dz text-gold-night"
              style={{ "--s": 128, "--S": 179 } as React.CSSProperties}
            >
              {toLocal(event.startsAt).getDate()}
            </span>
            <span className="pb-2 text-lg leading-snug font-bold lg:text-xl">
              {dayParts.weekday(event.startsAt)}, {dayParts.monthLong(event.startsAt)}
              <br />
              {atTime(event.startsAt)}
            </span>
          </time>
          <h2
            className="nm mt-5 text-balance"
            style={{ "--s": 54, "--S": 88 } as React.CSSProperties}
          >
            {title}
          </h2>
          {lines.length > 0 && (
            <p className="mt-5 text-lg leading-relaxed">
              {lines.map((line) => (
                <span key={line} className="block">
                  {line}.
                </span>
              ))}
            </p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            {map && (
              <a
                href={map}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants(), goldButton)}
              >
                <MapPin aria-hidden />
                {copy.directions}
                <span className="sr-only"> {t.common.opensInNewTab}</span>
              </a>
            )}
            <ShareButton
              onBand
              path={`/agenda/${event.id}`}
              message={copy.inviteMessage(title, formatDateLong(event.startsAt), atTime(event.startsAt))}
              quotes={[title]}
              signature={copy.inviteSignature(formatDateLong(event.startsAt), atTime(event.startsAt))}
            />
          </div>
        </div>
        <div className="hero-late rounded-xl bg-papyrus p-6 text-ink lg:p-8">
          <h2 className="mb-5 text-section font-extrabold">{copy.program}</h2>
          {program.length > 0 ? (
            <>
              <PublicProgram items={program} now={new Date()} max={7} />
              {program.length > 7 && (
                <LinkButton href={`/agenda/${event.id}`} className="mt-5 bg-transparent">
                  {copy.wholeProgram}
                </LinkButton>
              )}
            </>
          ) : (
            <p>{copy.programSoon}</p>
          )}
        </div>
      </div>
    </section>
  );
}

/** When, where and the Instagram, before the visitor has to look for them. */
async function Community() {
  const texts = await loadSiteTexts();
  return (
    <div className={wrap}>
      <CommunityFacts texts={texts} className="border-t border-line py-10 text-lg" />
    </div>
  );
}

async function Diary() {
  // The dates are TZDates, built on `new Date()`.
  await connection();
  const [texts, words] = await Promise.all([loadPublicTexts(), loadSiteTexts()]);
  if (texts.length === 0) return null;
  return (
    <section className="bg-sunken">
      <div className={cn(wrap, "py-14 lg:py-20")}>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <h2 className="font-display text-[2rem] leading-tight">{t.nav.diary}</h2>
            {words.diary_intro && <p>{words.diary_intro}</p>}
          </div>
          <LinkButton href="/canto-diario">{copy.readAll}</LinkButton>
        </div>
        <ul className="grid gap-x-12 gap-y-10 lg:grid-cols-3">
          {texts.slice(0, 3).map((text) => (
            <li key={text.id} className="reveal">
              <TextCard text={text} level={3} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

async function About() {
  await connection();
  const [texts, { events }] = await Promise.all([loadSiteTexts(), loadPublicAgenda()]);
  const parts = aboutParts(texts);
  const next = nextCelebrations(events, new Date())[0];
  if (parts.length === 0) return null;
  return (
    <section className={cn(wrap, "grid gap-10 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16 lg:py-20")}>
      <div className="flex flex-col items-start gap-3">
        <h2 className="text-[2rem] leading-tight font-extrabold tracking-tight">
          {texts.about_title || copy.aboutTitle}
        </h2>
        {texts.about_intro && <p>{texts.about_intro}</p>}
        {next?.published && (
          <LinkButton href={`/agenda/${next.id}`} className="mt-2">
            <ListOrdered aria-hidden />
            {copy.seeProgram}
          </LinkButton>
        )}
      </div>
      <dl className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
        {parts.map((part) => (
          <div key={part.body} className="reveal">
            <dt className="font-extrabold">{part.title}</dt>
            <dd className="mt-1 whitespace-pre-line">{part.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
