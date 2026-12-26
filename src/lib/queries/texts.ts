import "server-only";
import { textState, type TextKind, type TextState, type TextStatus } from "@/lib/domain/texts";
import { createClient } from "@/lib/supabase/server";

/** A text in Comunicação's lists. */
export type TextRow = {
  id: string;
  slug: string;
  kind: TextKind;
  title: string;
  state: TextState;
  author: string | null;
  series: string | null;
  /** The Saturday it goes with. */
  eventAt: Date | null;
  publishAt: Date | null;
  submittedAt: Date | null;
  featured: boolean;
};

/** A public image's address in the bucket `publico`. */
export function publicImageUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/publico/${path}`;
}

/** The texts I may read (RLS: mine, or all for who publishes), the newest first. */
export async function loadTexts(now: Date): Promise<TextRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("texts")
    .select(
      "id, slug, kind, title, status, publish_at, submitted_at, featured, author:people!texts_author_id_fkey(name), series:text_series(name), event:events(starts_at)",
    )
    .order("publish_at", { ascending: false, nullsFirst: true })
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Texts: ${error.message}`);
  return data.map((row) => {
    const publishAt = row.publish_at ? new Date(row.publish_at) : null;
    return {
      id: row.id,
      slug: row.slug,
      kind: row.kind,
      title: row.title,
      state: textState({ status: row.status, publishAt }, now),
      author: row.author?.name ?? null,
      series: row.series?.name ?? null,
      eventAt: row.event ? new Date(row.event.starts_at) : null,
      publishAt,
      submittedAt: row.submitted_at ? new Date(row.submitted_at) : null,
      featured: row.featured,
    };
  });
}

export type TextNote = {
  id: string;
  quote: string;
  body: string;
  author: string | null;
  authorId: string | null;
  createdAt: Date;
};

export type TextDetail = {
  id: string;
  slug: string;
  kind: TextKind;
  title: string;
  summary: string;
  body: string;
  quote: string;
  status: TextStatus;
  state: TextState;
  authorId: string | null;
  author: string | null;
  /** The author agreed to show their name and photo to visitors. */
  authorAllows: boolean;
  seriesId: string | null;
  eventId: string | null;
  imagePath: string | null;
  imageAlt: string;
  featured: boolean;
  publishAt: Date | null;
  createdBy: string | null;
  notes: TextNote[];
};

export async function loadText(id: string, now: Date): Promise<TextDetail | null> {
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("texts")
    .select(
      "*, author:people!texts_author_id_fkey(name, public_author_at), notes:text_notes(id, quote, body, created_at, author_id, author:people(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Text: ${error.message}`);
  if (!row) return null;
  const publishAt = row.publish_at ? new Date(row.publish_at) : null;
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    body: row.body,
    quote: row.quote,
    status: row.status,
    state: textState({ status: row.status, publishAt }, now),
    authorId: row.author_id,
    author: row.author?.name ?? null,
    authorAllows: Boolean(row.author?.public_author_at),
    seriesId: row.series_id,
    eventId: row.event_id,
    imagePath: row.image_path,
    imageAlt: row.image_alt,
    featured: row.featured,
    publishAt,
    createdBy: row.created_by,
    notes: row.notes
      .map((note) => ({
        id: note.id,
        quote: note.quote,
        body: note.body,
        author: note.author?.name ?? null,
        authorId: note.author_id,
        createdAt: new Date(note.created_at),
      }))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
  };
}

export type TextOptions = {
  people: { id: string; name: string }[];
  series: { id: string; name: string }[];
  saturdays: { id: string; startsAt: Date; theme: string | null }[];
};

/** What the editor offers: who signs, the series, and the celebrations around now. */
export async function loadTextOptions(now: Date): Promise<TextOptions> {
  const supabase = await createClient();
  const weeks = (n: number) => new Date(now.getTime() + n * 7 * 24 * 60 * 60 * 1000).toISOString();
  const [people, series, events] = await Promise.all([
    supabase.from("people").select("id, name").eq("active", true).order("name"),
    supabase.from("text_series").select("id, name").is("archived_at", null).order("name"),
    supabase
      .from("events")
      .select("id, starts_at, message_theme, category:event_categories!inner(is_worship)")
      .eq("category.is_worship", true)
      .eq("status", "scheduled")
      .is("proposed_at", null)
      .gte("starts_at", weeks(-26))
      .lt("starts_at", weeks(16))
      .order("starts_at", { ascending: false }),
  ]);
  for (const r of [people, series, events]) {
    if (r.error) throw new Error(`Text options: ${r.error.message}`);
  }
  return {
    people: people.data ?? [],
    series: series.data ?? [],
    saturdays: (events.data ?? []).map((e) => ({
      id: e.id,
      startsAt: new Date(e.starts_at),
      theme: e.message_theme,
    })),
  };
}

export type ReaderMessage = {
  id: string;
  name: string;
  contact: string;
  body: string;
  createdAt: Date;
  done: boolean;
  textTitle: string | null;
};
export type WaitingComment = {
  id: string;
  name: string;
  body: string;
  createdAt: Date;
  approved: boolean;
  textTitle: string;
};

/** What readers wrote: private messages and comments (who publishes texts: RLS). */
export async function loadReaders(): Promise<{
  messages: ReaderMessage[];
  comments: WaitingComment[];
}> {
  const supabase = await createClient();
  const [messages, comments, names] = await Promise.all([
    supabase
      .from("reader_messages")
      .select("id, name, contact, body, created_at, done_at, text:texts(title)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("reader_comments")
      .select("id, body, created_at, approved_at, user_id, text:texts(title)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.rpc("reader_names"),
  ]);
  for (const r of [messages, comments, names]) {
    if (r.error) throw new Error(`Readers: ${r.error.message}`);
  }
  const nameOf = new Map((names.data ?? []).map((n) => [n.user_id, n.name]));
  return {
    messages: (messages.data ?? []).map((m) => ({
      id: m.id,
      name: m.name,
      contact: m.contact,
      body: m.body,
      createdAt: new Date(m.created_at),
      done: m.done_at !== null,
      textTitle: m.text?.title ?? null,
    })),
    comments: (comments.data ?? []).map((c) => ({
      id: c.id,
      name: nameOf.get(c.user_id) ?? "",
      body: c.body,
      createdAt: new Date(c.created_at),
      approved: c.approved_at !== null,
      textTitle: c.text?.title ?? "",
    })),
  };
}
