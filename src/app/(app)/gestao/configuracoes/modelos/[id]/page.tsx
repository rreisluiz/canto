import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { TemplateEditor } from "@/components/TemplateEditor";
import { loadOtherTemplate } from "@/lib/queries/template";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.modelos;
const notice = "rounded-lg border border-line bg-surface p-4 text-base  text-soft";

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Configurações · Modelos › one template (Step 7.6, admin): its program in
// the Slice 3 template editor, counting from OTHER_TEMPLATE_START. Events
// made from it later get the items, shifted to their own start; the events
// that exist never change.
export default function OtherTemplatePage({ params }: PageProps<"/gestao/configuracoes/modelos/[id]">) {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes/modelos" />
      <Suspense fallback={<Loading />}>
        <AdminGate part="templates">
          <OtherTemplate params={params} />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function OtherTemplate({ params }: Pick<PageProps<"/gestao/configuracoes/modelos/[id]">, "params">) {
  const { id } = await params;
  const data = z.uuid().safeParse(id).success ? await loadOtherTemplate(id) : null;
  if (!data) return <p className={notice}>{copy.notFound}</p>;
  if (data.fixed) {
    return (
      <p className={notice}>
        <Link
          href="/gestao/configuracoes/celebracao"
          className="font-bold text-primary underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
        >
          {copy.saturday}
        </Link>
      </p>
    );
  }
  return (
    <>
      <h1 className="text-title font-extrabold tracking-tight">{copy.editorTitle(data.name)}</h1>
      <p className="-mt-2 max-w-2xl text-base text-soft">
        {copy.editorIntro(data.startTime)}
      </p>
      <TemplateEditor
        templateId={data.id}
        startTime={data.startTime}
        items={data.items}
        types={data.types}
        positions={data.positions}
      />
    </>
  );
}
