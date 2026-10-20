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
const notice = "rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone";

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
        <AdminGate>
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
          className="font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
        >
          {copy.saturday}
        </Link>
      </p>
    );
  }
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{copy.editorTitle(data.name)}</h1>
      <p className="-mt-2 max-w-2xl text-[15px] leading-[22px] text-stone">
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
