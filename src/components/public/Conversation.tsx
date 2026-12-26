import { PersonAvatar } from "@/components/PersonName";
import { CommentForm } from "@/components/public/CommentForm";
import { formatDayMonth } from "@/lib/domain/time";
import { loadPublicComments } from "@/lib/queries/public-texts";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** The approved comments, and mine while they wait. The only part of the page that reads who is here. */
export async function Conversation({ textId, slug }: { textId: string; slug: string }) {
  const supabase = await createClient();
  const [comments, { data }] = await Promise.all([
    loadPublicComments(slug),
    supabase.auth.getClaims(),
  ]);
  const userId = data?.claims?.sub ?? null;
  const [reader, mine] = userId
    ? await Promise.all([
        supabase.from("readers").select("name").eq("user_id", userId).maybeSingle(),
        supabase
          .from("reader_comments")
          .select("id, body, approved_at")
          .eq("text_id", textId)
          .eq("user_id", userId)
          .order("created_at"),
      ])
    : [null, null];

  return (
    <section className="mt-12">
      <h2 className="mb-5 text-section font-extrabold">{t.publicPages.comments.title}</h2>
      {comments.length > 0 && (
        <ul className="mb-8 flex flex-col gap-6">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-4">
              <PersonAvatar name={comment.name} photoPath={null} size="md" />
              <div className="min-w-0">
                <p>
                  <b>{comment.name}</b>{" "}
                  <span className="text-sm text-soft">{formatDayMonth(comment.createdAt)}</span>
                </p>
                <p className="whitespace-pre-line">{comment.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <CommentForm
        textId={textId}
        signedIn={userId !== null}
        name={reader?.data?.name ?? null}
        mine={(mine?.data ?? []).map((c) => ({
          id: c.id,
          body: c.body,
          approved: c.approved_at !== null,
        }))}
      />
    </section>
  );
}
