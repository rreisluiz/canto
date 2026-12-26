import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronRight, Clock } from "lucide-react";
import { CrumbLink } from "@/components/CrumbLink";
import { LinkButton } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { ShareButton } from "@/components/public/ShareButton";
import { wrap } from "@/components/public/wrap";
import { formatDayMonth } from "@/lib/domain/time";
import { loadPublicSeries, loadPublicTexts } from "@/lib/queries/public-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages;
type Props = PageProps<"/canto-diario/serie/[slug]">;

const load = async (params: Props["params"]) => {
  const { slug } = await params;
  const [series, texts] = await Promise.all([loadPublicSeries(), loadPublicTexts()]);
  const one = series.find((s) => s.slug === slug);
  // The first one written is number 1.
  return one ? { ...one, list: texts.filter((x) => x.series?.slug === slug).reverse() } : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const series = await load(params);
  return {
    title: `${series?.name ?? t.nav.diary} · ${t.app.name}`,
    description: series?.description || copy.diaryDescription,
  };
}

// A series: its texts in reading order, and the next one with its day.
export default function SeriesPage({ params }: Props) {
  return (
    <div className={cn(wrap, "py-10 lg:py-14")}>
      <div className="mx-auto max-w-[820px]">
        <CrumbLink href="/canto-diario">{t.nav.diary}</CrumbLink>
        <Suspense fallback={<Loading />}>
          <Series params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function Series({ params }: Pick<Props, "params">) {
  await connection();
  const series = await load(params);
  if (!series) notFound();
  const { list, next } = series;
  return (
    <>
      <h1 className="mt-3 font-display text-[2.5rem] leading-tight lg:text-[3.25rem]">
        {series.name}
      </h1>
      {series.description && <p className="mt-2 text-lg">{series.description}</p>}
      <ol className="mt-8 border-b border-line">
        {list.map((text, i) => (
          <li key={text.id} className="relative flex items-center gap-5 border-t border-line py-4">
            <span className="w-9 shrink-0 text-[1.75rem] font-extrabold text-primary">{i + 1}</span>
            <div className="min-w-0 grow">
              <h2 className="font-display text-[1.5rem] leading-tight">
                <Link
                  href={`/canto-diario/${text.slug}`}
                  className="after:absolute after:inset-0 hover:underline"
                >
                  {text.title}
                </Link>
              </h2>
              <p className="text-sm text-soft">{formatDayMonth(text.publishAt)}</p>
            </div>
            <ChevronRight aria-hidden className="size-6 shrink-0 text-soft" />
          </li>
        ))}
        {next && (
          <li className="flex items-center gap-5 border-t border-line py-4 text-soft">
            <span className="w-9 shrink-0 text-[1.75rem] font-extrabold">{list.length + 1}</span>
            <div className="min-w-0 grow">
              <h2 className="font-display text-[1.5rem] leading-tight">{next.title}</h2>
              <p className="text-sm">{copy.comesOn(formatDayMonth(next.at))}</p>
            </div>
            <Clock aria-hidden className="size-6 shrink-0" />
          </li>
        )}
      </ol>
      <div className="mt-7 flex flex-wrap gap-3">
        {list[0] && (
          <LinkButton href={`/canto-diario/${list[0].slug}`} variant="default">
            {copy.startReading}
          </LinkButton>
        )}
        <ShareButton
          path={`/canto-diario/serie/${series.slug}`}
          message={copy.seriesMessage(series.name)}
          quotes={[series.name]}
          signature={copy.seriesSignature}
          label={copy.shareSeries}
        />
      </div>
    </>
  );
}
