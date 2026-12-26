import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Empty, LinkButton, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { BigLambda } from "@/components/Logo";
import { PersonAvatar } from "@/components/PersonName";
import { TextCard } from "@/components/public/TextCard";
import { wrap } from "@/components/public/wrap";
import { TEXT_KINDS } from "@/lib/domain/texts";
import { formatDayMonth } from "@/lib/domain/time";
import {
  loadPublicSeries,
  loadPublicTexts,
  loadSiteTexts,
  type PublicText,
} from "@/lib/queries/public-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages;
type Props = PageProps<"/canto-diario">;
const PAGE = 8;

export const metadata: Metadata = {
  title: `${t.nav.diary} · ${t.app.name}`,
  description: copy.diaryDescription,
};

// The Canto Diário: the text in front, the others by kind, the series and
// who writes. ?tipo= filters, ?ate= shows more.
export default function DiaryPage({ searchParams }: Props) {
  return (
    <div className={cn(wrap, "py-10 lg:py-16")}>
      <h1 className="font-display text-[2.5rem] leading-tight lg:text-[3.25rem]">{t.nav.diary}</h1>
      <Suspense fallback={<Loading />}>
        <Diary searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Diary({ searchParams }: Pick<Props, "searchParams">) {
  await connection();
  const [params, texts, series, words] = await Promise.all([
    searchParams,
    loadPublicTexts(),
    loadPublicSeries(),
    loadSiteTexts(),
  ]);
  const kind = TEXT_KINDS.find((k) => k === params.tipo) ?? null;
  const shown = Math.max(PAGE, Math.min(Number(params.ate) || PAGE, 200));
  const list = kind ? texts.filter((text) => text.kind === kind) : texts;
  const featured = texts.find((text) => text.featured);
  const href = (next: { tipo?: string | null; ate?: number }) => {
    const query = new URLSearchParams();
    const tipo = next.tipo === undefined ? kind : next.tipo;
    if (tipo) query.set("tipo", tipo);
    if (next.ate) query.set("ate", String(next.ate));
    const text = query.toString();
    return `/canto-diario${text ? `?${text}` : ""}`;
  };
  const authors = [
    ...new Map(
      texts.flatMap((x) => (x.author ? [[x.author, x.authorCaption] as const] : [])),
    ),
  ].sort(([a], [b]) => a.localeCompare(b, "pt-BR"));

  return (
    <>
      {words.diary_intro && <p className="mt-1">{words.diary_intro}</p>}
      {featured && !kind && <Featured text={featured} />}
      {texts.length === 0 ? (
        <div className="mt-8">
          <Empty>{copy.noTexts}</Empty>
        </div>
      ) : (
        <div className="mt-10 grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div>
            <nav aria-label={copy.kinds} className="mb-8 flex flex-wrap gap-2">
              {[null, ...TEXT_KINDS].map((k) => (
                <Link
                  key={k ?? "all"}
                  href={href({ tipo: k })}
                  scroll={false}
                  aria-current={k === kind ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-md border-[1.5px] px-4 font-bold",
                    k === kind
                      ? "border-primary bg-primary text-on-primary"
                      : "border-line hover:border-primary",
                  )}
                >
                  {k ? t.texts.kindsPlural[k] : copy.allKinds}
                </Link>
              ))}
            </nav>
            {list.length === 0 ? (
              <Empty>{copy.noneOfKind}</Empty>
            ) : (
              <ul className="flex flex-col">
                {list.slice(0, shown).map((text) => (
                  <li
                    key={text.id}
                    className="reveal border-b border-line py-7 first:pt-0"
                  >
                    <TextCard text={text} />
                  </li>
                ))}
              </ul>
            )}
            {list.length > shown && (
              <LinkButton href={href({ ate: shown + PAGE })} scroll={false} className="mt-7">
                {copy.moreTexts}
              </LinkButton>
            )}
          </div>
          <aside className="flex flex-col gap-10">
            {series.length > 0 && (
              <section>
                <SectionTitle className="mb-3">{copy.series}</SectionTitle>
                <ul className="border-b border-line">
                  {series.map((one) => (
                    <li key={one.slug} className="relative border-t border-line py-3.5">
                      <h3 className="font-display text-[1.35rem] leading-tight">
                        <Link
                          href={`/canto-diario/serie/${one.slug}`}
                          className="after:absolute after:inset-0 hover:underline"
                        >
                          {one.name}
                        </Link>
                      </h3>
                      <p className="text-sm text-soft">
                        {copy.seriesTexts(one.texts, one.next && formatDayMonth(one.next.at))}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {authors.length > 0 && (
              <section>
                <SectionTitle className="mb-4">{copy.authors}</SectionTitle>
                <ul className="flex flex-col gap-4">
                  {authors.map(([name, caption]) => (
                    <li key={name} className="flex items-center gap-3">
                      <PersonAvatar name={name} photoPath={null} size="md" />
                      <span className="leading-snug">
                        <b>{name}</b>
                        {caption && <span className="block text-sm text-soft">{caption}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

function Featured({ text }: { text: PublicText }) {
  return (
    <article className="relative mt-8 overflow-hidden rounded-xl bg-band px-6 py-9 text-on-band lg:px-14 lg:py-14">
      <BigLambda className="-top-[14%] -left-16 h-[130%]" />
      <div className="hero-in relative">
        <p className="font-bold text-band-label">{copy.featured}</p>
        <h2 className="nm mt-3" style={{ "--s": 48, "--S": 72 } as React.CSSProperties}>
          <Link href={`/canto-diario/${text.slug}`} className="after:absolute after:-inset-14">
            {text.title}
          </Link>
        </h2>
        <p className="mt-4 max-w-prose text-lg">{text.summary}</p>
        <p className="mt-4">
          {[text.author && copy.by(text.author), copy.minutes(text.minutes)]
            .filter(Boolean)
            .join(". ")}
        </p>
      </div>
    </article>
  );
}
