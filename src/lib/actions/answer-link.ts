"use server";

import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

const input = z.object({
  token: z.string().regex(/^[\w-]{10,64}$/),
  answer: z.enum(["confirmed", "declined"]),
  reason: z.string().trim().max(280).optional(),
});

/** "Confirmo", "Não posso" and the note, from the personal link: no login, the token is the key. */
export async function replyByLink(raw: z.input<typeof input>): Promise<string | null> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return t.kit.failed;
  const { token, answer, reason } = parsed.data;
  const { data, error } = await createPublicClient().rpc("answer_link_reply", {
    t: token,
    answer,
    ...(reason ? { reason } : {}),
  });
  if (error || !data) return t.kit.failed;
  refreshWithAgenda();
  return null;
}
