import "server-only";
import { toAnswerLink, type AnswerLink } from "@/lib/domain/answer-link";
import { createPublicClient } from "@/lib/supabase/public";

/** The escala behind a personal link, or null. Never cached: the answer must be the last one. */
export async function loadAnswerLink(token: string): Promise<AnswerLink | null> {
  if (!/^[\w-]{10,64}$/.test(token)) return null;
  const { data, error } = await createPublicClient().rpc("answer_link_open", { t: token });
  if (error) throw new Error(`Answer link: ${error.message}`);
  return toAnswerLink(data);
}
