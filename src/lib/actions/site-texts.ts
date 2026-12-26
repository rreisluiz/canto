"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { instagramAccount, SITE_TEXT_KEYS, type SiteTexts } from "@/lib/domain/site-texts";
import { PUBLIC_TEXTS_TAG } from "@/lib/queries/tags";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** "Guardar" on the public page's texts: all of them at once. */
export async function saveSiteTexts(raw: SiteTexts): Promise<string | null> {
  const parsed = z.record(z.string(), z.string().max(2000)).safeParse(raw);
  if (!parsed.success) return t.kit.failed;
  const access = await getAccess();
  if (!canConfigure(access, "texts") && !access.publishesTexts) return t.kit.notAllowed;
  const link = parsed.data.map_url?.trim() ?? "";
  if (link !== "" && !link.startsWith("https://")) return t.siteTexts.badLink;
  const instagram = parsed.data.instagram?.trim() ?? "";
  if (instagram !== "" && !instagramAccount(instagram)) return t.siteTexts.badInstagram;

  const supabase = await createClient();
  const { error } = await supabase.from("site_texts").upsert(
    SITE_TEXT_KEYS.map((key) => ({
      key,
      body: (parsed.data[key] ?? "").trim(),
      updated_at: new Date().toISOString(),
      updated_by: access.personId,
    })),
  );
  if (error) return t.kit.failed;
  updateTag(PUBLIC_TEXTS_TAG);
  refresh();
  return null;
}
