import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CrumbLink } from "@/components/CrumbLink";
import { atTime, BigDay, LinkButton } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { Conversation } from "@/components/public/Conversation";
import { ReaderMessageForm } from "@/components/public/ReaderMessageForm";
import { ShareButton } from "@/components/public/ShareButton";
import { Byline } from "@/components/public/TextCard";
import { wrap } from "@/components/public/wrap";
import { TextBody } from "@/components/TextBody";
import { firstName } from "@/lib/domain/people";
import { messageLine, nextCelebrations, publicTitle } from "@/lib/domain/public-days";
import { shareQuotes } from "@/lib/domain/texts";
import { loadPublicAgenda } from "@/lib/queries/agenda";
import { loadPublicText, loadPublicTexts, loadSiteTexts } from "@/lib/queries/public-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages;
type Props = PageProps<"/canto-diario/[slug]">;

/** What WhatsApp shows for the link: the title, the sentence, the text's image. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const text = await loadPublicText((await params).slug);
  if (!text) return { title: `${t.nav.diary} · ${t.app.name}` };
  return {
    title: `${text.title} · ${t.nav.diary}`,
    description: text.summary,
    openGraph: {
      type: "article",
      title: text.title,
      description: text.summary,
      siteName: t.app.name,
      locale: "pt_BR",
      images: [text.image?.url ?? { url: "/compartilhar-canto.png", width: 1200, height: 630 }],
    },
  };
}

// A text of the Canto Diário, made to be read: one column, large letters,
// then the series, the next Saturday, and a way to talk about it.
export default function TextPage({ params }: Props) {
  return (
    <div className={cn(wrap, "py-10 lg:py-14")}>
      <div className="mx-auto max-w-[740px]">
        <CrumbLink href="/canto-diario">{t.nav.diary}</CrumbLink>
        <Suspense fallback={<Loading />}>
          <Text params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function Text({ params }: Pick<Props, "params">) {
  await connection();
  const { slug } = await params;
  const [text, words] = await Promise.all([loadPublicText(slug), loadSiteTexts()]);
  if (!text) notFound();
  const signature = text.author ? copy.signedBy(text.author) : t.nav.diary;
  return (
    <>
      <article>
        <header className="hero-in border-b border-line pb-6">
          <p className="mt-4 font-bold text-gold-text">{t.texts.kinds[text.kind]}</p>
          <h1 className="mt-1 font-display text-[2.5rem] leading-[1.1] text-balance lg:text-[3.5rem]">
            {text.title}
          </h1>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <Byline text={text} extra={copy.minutes(text.minutes)} />
            <ShareButton
              path={`/canto-diario/${text.slug}`}
              message={copy.textMessage(text.title)}
              quotes={shareQuotes(text)}
              signature={signature}
            />
          </div>
        </header>
        {text.image && (
          <Image
            src={text.image.url}
            alt={text.image.alt}
            width={1480}
            height={833}
            unoptimized
            className="mt-7 h-auto w-full rounded-lg"
          />
        )}
        <TextBody body={text.body} className="mt-7" />
      </article>
      {text.series && <SeriesNav slug={slug} series={text.series} />}
      <NextSaturday />
      {words.comments_open === "sim" ? (
        <Suspense fallback={<Loading />}>
          <Conversation textId={text.id} slug={slug} />
        </Suspense>
      ) : (
        <ReaderMessageForm slug={slug} author={text.author && firstName(text.author)} />
      )}
    </>
  );
}

/** "Texto 2 de 4 da série …", the one before and the one after. */
async function SeriesNav({ slug, series }: { slug: string; series: { slug: string; name: string } }) {
  const list = (await loadPublicTexts()).filter((x) => x.series?.slug === series.slug).reverse();
  const here = list.findIndex((x) => x.slug === slug);
  if (here < 0) return null;
  const before = list[here - 1];
  const after = list[here + 1];
  return (
    <nav aria-label={series.name} className="mt-10">
      <p>
        {copy.inSeries(here + 1, list.length)}{" "}
        <Link
          href={`/canto-diario/serie/${series.slug}`}
          className="font-bold text-primary underline underline-offset-4"
        >
          {series.name}
        </Link>
      </p>
      {(before || after) && (
        <div className="mt-3 flex justify-between gap-6 border-y border-line py-4">
          {[before, after].map((text, i) =>
            text ? (
              <Link
                key={text.id}
                href={`/canto-diario/${text.slug}`}
                className={cn("min-h-11 hover:underline", i === 1 && "ml-auto text-right")}
              >
                <span className="block text-sm text-soft">{i === 0 ? copy.before : copy.after}</span>
                <b>{text.title}</b>
              </Link>
            ) : null,
          )}
        </div>
      )}
    </nav>
  );
}

async function NextSaturday() {
  const { events } = await loadPublicAgenda();
  const next = nextCelebrations(events, new Date())[0];
  if (!next) return null;
  return (
    <section className="reveal mt-10 flex flex-wrap items-center gap-x-10 gap-y-4 rounded-lg bg-papyrus px-6 py-6">
      <BigDay date={next.startsAt} s={64} S={72} />
      <div className="min-w-0 grow">
        <h2 className="text-lg font-extrabold">{copy.nextSaturday}</h2>
        <p className="font-display text-[1.4rem] leading-tight">{publicTitle(next)}</p>
        <p>{[messageLine(next.highlights), atTime(next.startsAt)].filter(Boolean).join(", ")}</p>
      </div>
      <LinkButton href={`/agenda/${next.id}`} className="bg-transparent">
        {copy.seeCelebration}
      </LinkButton>
    </section>
  );
}
