import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { TextEditor } from "@/components/TextEditor";
import { TextReview } from "@/components/TextReview";
import { getAccess } from "@/lib/auth";
import { loadText, loadTextOptions, publicImageUrl } from "@/lib/queries/texts";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.diary} · ${t.app.name}` };

type Props = PageProps<"/gestao/comunicacao/textos/[id]">;

// One text of the Canto Diário: writing it, or reviewing it (who publishes,
// once it was sent, or with ?rever=1; ?editar=1 goes back to writing).
export default function TextPage(props: Props) {
  return (
    <>
      <BackLink fallbackHref="/gestao/comunicacao" />
      <Suspense fallback={<Loading />}>
        <One {...props} />
      </Suspense>
    </>
  );
}

async function One({ params, searchParams }: Props) {
  const [access, { id }, query] = await Promise.all([getAccess(), params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const now = new Date();
  const text = await loadText(id, now);
  if (!text) notFound();
  const imageUrl = text.imagePath ? publicImageUrl(text.imagePath) : null;
  const canPublish = access.publishesTexts;
  const reviewing =
    canPublish && query.editar !== "1" && (query.rever === "1" || text.status !== "draft");
  if (reviewing || (text.status === "published" && !canPublish)) {
    if (!canPublish) return <p>{t.texts.alreadyPublished}</p>;
    return <TextReview text={text} imageUrl={imageUrl} now={now} meId={access.personId} />;
  }
  return (
    <TextEditor
      text={text}
      options={await loadTextOptions(now)}
      imageUrl={imageUrl}
      canPublish={canPublish}
    />
  );
}
