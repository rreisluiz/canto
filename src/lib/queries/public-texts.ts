import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { NO_SITE_TEXTS, toSiteTexts, type SiteTexts } from "@/lib/domain/site-texts";
import type { TextKind } from "@/lib/domain/texts";
import { publicImageUrl } from "@/lib/queries/texts";
import { PUBLIC_TEXTS_TAG } from "@/lib/queries/tags";
import { createPublicClient } from "@/lib/supabase/public";

// The Canto Diário and the public page's own words, as visitors read them:
// no session, cached for everyone for 5 minutes and cleared at once by the
// actions that change them (PUBLIC_TEXTS_TAG).
const FIVE_MINUTES = { stale: 300, revalidate: 300, expire: 3600 };

/** A published text. `author` is null while the person hasn't agreed to sign in public. */
export type PublicText = {
  id: string;
  slug: string;
  kind: TextKind;
  title: string;
  summary: string;
  quote: string;
  image: { url: string; alt: string } | null;
  featured: boolean;
  publishAt: Date;
  author: string | null;
  authorCaption: string | null;
  series: { slug: string; name: string } | null;
  minutes: number;
};

export type PublicSeries = {
  slug: string;
  name: string;
  description: string;
  texts: number;
  next: { title: string; at: Date } | null;
};

export type PublicComment = { id: string; name: string; body: string; createdAt: Date };

/**
 * A database that hasn't received the texts' migration yet answers "no such
 * function / table": the pages then open without texts instead of breaking.
 * Any other error is real.
 */
function notThereYet(error: { code?: string; message: string } | null, what: string): boolean {
  if (!error) return false;
  if (["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code ?? "")) return true;
  throw new Error(`${what}: ${error.message}`);
}

type Row = {
  id: string;
  slug: string;
  kind: TextKind;
  title: string;
  summary: string;
  body: string;
  quote: string;
  image_path: string | null;
  image_alt: string;
  featured: boolean;
  publish_at: string;
  author: string | null;
  author_caption: string | null;
  series_slug: string | null;
  series_name: string | null;
  minutes: number;
};

const toText = (row: Row): PublicText => ({
  id: row.id,
  slug: row.slug,
  kind: row.kind,
  title: row.title,
  summary: row.summary,
  quote: row.quote,
  image: row.image_path ? { url: publicImageUrl(row.image_path), alt: row.image_alt } : null,
  featured: row.featured,
  publishAt: new Date(row.publish_at),
  author: row.author,
  authorCaption: row.author_caption,
  series:
    row.series_slug && row.series_name ? { slug: row.series_slug, name: row.series_name } : null,
  minutes: row.minutes,
});

/** Every published text (up to 200), the newest first, without their bodies. */
export async function loadPublicTexts(): Promise<PublicText[]> {
  "use cache";
  cacheLife(FIVE_MINUTES);
  cacheTag(PUBLIC_TEXTS_TAG);
  const { data, error } = await createPublicClient().rpc("public_texts", { how_many: 200 });
  if (notThereYet(error, "Public texts")) return [];
  return (data ?? []).map(toText);
}

/** One published text with its body, or null. */
export async function loadPublicText(slug: string): Promise<(PublicText & { body: string }) | null> {
  "use cache";
  cacheLife(FIVE_MINUTES);
  cacheTag(PUBLIC_TEXTS_TAG);
  const { data, error } = await createPublicClient().rpc("public_texts", { one_slug: slug });
  if (notThereYet(error, "Public text")) return null;
  const row = data?.[0];
  return row ? { ...toText(row), body: row.body } : null;
}

/** The series with something published, the most recent first. */
export async function loadPublicSeries(): Promise<PublicSeries[]> {
  "use cache";
  cacheLife(FIVE_MINUTES);
  cacheTag(PUBLIC_TEXTS_TAG);
  const { data, error } = await createPublicClient().rpc("public_text_series");
  if (notThereYet(error, "Public series")) return [];
  return (data ?? []).map((row) => ({
    slug: row.slug,
    name: row.name,
    description: row.description,
    texts: row.texts,
    // The generated types don't know these two can be null.
    next: (row.next_at as string | null)
      ? { title: row.next_title, at: new Date(row.next_at) }
      : null,
  }));
}

/** The words edited in Configurações, Textos da página pública. */
export async function loadSiteTexts(): Promise<SiteTexts> {
  "use cache";
  cacheLife(FIVE_MINUTES);
  cacheTag(PUBLIC_TEXTS_TAG);
  const { data, error } = await createPublicClient().from("site_texts").select("key, body");
  if (notThereYet(error, "Site texts")) return NO_SITE_TEXTS;
  return toSiteTexts(data ?? []);
}

/** The approved comments of a text (none while comments are closed). */
export async function loadPublicComments(slug: string): Promise<PublicComment[]> {
  "use cache";
  cacheLife(FIVE_MINUTES);
  cacheTag(PUBLIC_TEXTS_TAG);
  const { data, error } = await createPublicClient().rpc("public_comments", { of_slug: slug });
  if (notThereYet(error, "Public comments")) return [];
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    body: row.body,
    createdAt: new Date(row.created_at),
  }));
}
