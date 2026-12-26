import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AdminGate } from "@/components/AdminGate";
import { CrumbLink } from "@/components/CrumbLink";
import { PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { TemplateEditor } from "@/components/TemplateEditor";
import { loadOtherTemplate } from "@/lib/queries/template";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.modelos;
type Props = PageProps<"/gestao/configuracoes/modelos/[id]">;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// One model: its program, counted from OTHER_TEMPLATE_START. Events made
// from it later get the items, shifted to their own start.
export default function OtherTemplatePage({ params }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminGate part="templates">
        <OtherTemplate params={params} />
      </AdminGate>
    </Suspense>
  );
}

async function OtherTemplate({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const data = z.uuid().safeParse(id).success ? await loadOtherTemplate(id) : null;
  if (!data) notFound();
  if (data.fixed) redirect("/gestao/configuracoes/celebracao");
  return (
    <>
      <PageHead
        above={<CrumbLink href="/gestao/configuracoes/modelos">{copy.title}</CrumbLink>}
        title={data.name}
        className="mb-4"
      />
      <p className="mb-7 max-w-prose text-soft">{copy.editorIntro(data.startTime)}</p>
      <div className="max-w-4xl">
        <TemplateEditor
          templateId={data.id}
          startTime={data.startTime}
          items={data.items}
          types={data.types}
          positions={data.positions}
        />
      </div>
    </>
  );
}
