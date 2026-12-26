import { escapeHtml, renderMarkdownLite } from "./markdown";
import { searchKey } from "./people";

// The Canto Diário's texts: their address, their state, what is missing
// before publishing, and the body as HTML. Shared by the editor and the
// public pages.

/** `text_kind` in the database: Mensagem de um sábado, Meditação, Lição, Música. */
export type TextKind = "sermon" | "meditation" | "lesson" | "music";
export const TEXT_KINDS: readonly TextKind[] = ["sermon", "meditation", "lesson", "music"];

export type TextStatus = "draft" | "review" | "published";
export type TextState = "draft" | "review" | "scheduled" | "published";

/** Published with a future date = scheduled: visitors don't see it yet. */
export function textState(
  text: { status: TextStatus; publishAt: Date | null },
  now: Date,
): TextState {
  if (text.status !== "published") return text.status;
  return text.publishAt !== null && text.publishAt > now ? "scheduled" : "published";
}

/** "O silêncio também ora" → "o-silencio-tambem-ora": the text's address, at most 60 characters. */
export function slugify(title: string): string {
  const slug = searchKey(title)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= 60) return slug || "texto";
  const cut = slug.slice(0, 61);
  return cut.slice(0, Math.max(cut.lastIndexOf("-"), 20)).replace(/-+$/, "");
}

/** `slug`, or "slug-2", "slug-3"… when others already use it. */
export function freeSlug(slug: string, taken: readonly string[]): string {
  if (!taken.includes(slug)) return slug;
  for (let n = 2; ; n++) if (!taken.includes(`${slug}-${n}`)) return `${slug}-${n}`;
}

const QUOTE = /^>\s?(.*)$/;

/** The body in parts: paragraphs of markdown and highlighted sentences ("> …"). */
export function textParts(body: string): { kind: "text" | "quote"; content: string }[] {
  const parts: { kind: "text" | "quote"; content: string }[] = [];
  for (const chunk of body.replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    if (chunk.trim() === "") continue;
    const lines = chunk.trim().split("\n");
    if (lines.every((line) => QUOTE.test(line))) {
      parts.push({ kind: "quote", content: lines.map((l) => QUOTE.exec(l)?.[1] ?? "").join(" ").trim() });
    } else parts.push({ kind: "text", content: chunk.trim() });
  }
  return parts;
}

/** The body as safe HTML: markdown lite, and each highlighted sentence as a quote. */
export function renderText(body: string): string {
  return textParts(body)
    .map(({ kind, content }) =>
      kind === "quote"
        ? `<blockquote>${escapeHtml(content)}</blockquote>`
        : renderMarkdownLite(content),
    )
    .join("");
}

/** The sentences offered for the image to share: the chosen one, then the highlighted ones. */
export function shareQuotes(text: { quote: string; body: string; summary: string }): string[] {
  const quotes = [
    text.quote.trim(),
    ...textParts(text.body).filter((p) => p.kind === "quote").map((p) => p.content),
    text.summary.trim(),
  ];
  return [...new Set(quotes.filter((q) => q !== "" && q.length <= 180))];
}

export type TextCheck = "author" | "title" | "summary" | "body" | "alt";

/**
 * "Antes de publicar": what is done and what is missing. The author's
 * permission only warns (without it the text goes out unsigned); the
 * others keep the button closed, like the CHECK in the table.
 */
export function textChecks(text: {
  title: string;
  summary: string;
  body: string;
  imagePath: string | null;
  imageAlt: string;
  authorAllows: boolean;
}): { check: TextCheck; ok: boolean; blocks: boolean }[] {
  const filled = (value: string) => value.trim() !== "";
  return [
    { check: "author", ok: text.authorAllows, blocks: false },
    { check: "title", ok: filled(text.title), blocks: true },
    { check: "summary", ok: filled(text.summary), blocks: true },
    { check: "body", ok: filled(text.body), blocks: true },
    ...(text.imagePath
      ? [{ check: "alt" as const, ok: filled(text.imageAlt), blocks: true }]
      : []),
  ];
}
