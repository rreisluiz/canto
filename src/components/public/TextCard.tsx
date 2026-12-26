import Link from "next/link";
import { PersonAvatar } from "@/components/PersonName";
import { formatDayMonth } from "@/lib/domain/time";
import type { PublicText } from "@/lib/queries/public-texts";
import { t } from "@/i18n/pt-BR";

/** Who signs and when: "Débora, 18 de outubro". Without permission to sign, only the date. */
export function Byline({ text, extra }: { text: PublicText; extra?: string }) {
  const when = [formatDayMonth(text.publishAt), extra].filter(Boolean).join(". ");
  if (!text.author) return <p className="text-sm text-soft">{when}</p>;
  return (
    <p className="flex items-center gap-3">
      <PersonAvatar name={text.author} photoPath={null} size="md" />
      <span className="leading-snug">
        <b>{text.author}</b>
        <span className="block text-sm text-soft">{when}</span>
      </span>
    </p>
  );
}

/** A text in a list: its kind, its name, a sentence, who wrote it. */
export function TextCard({ text, level = 2 }: { text: PublicText; level?: 2 | 3 }) {
  const Title = level === 2 ? "h2" : "h3";
  return (
    <article className="relative">
      <p className="text-sm font-bold text-gold-text">{t.texts.kinds[text.kind]}</p>
      <Title className="mt-1 font-display text-[1.65rem] leading-tight">
        <Link href={`/canto-diario/${text.slug}`} className="after:absolute after:inset-0">
          <span className="draw-line">{text.title}</span>
        </Link>
      </Title>
      <p className="mt-2 mb-3 max-w-prose">{text.summary}</p>
      <Byline text={text} />
    </article>
  );
}
