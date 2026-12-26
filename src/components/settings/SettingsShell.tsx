import { Suspense } from "react";
import { AdminGate } from "@/components/AdminGate";
import { CrumbLink } from "@/components/CrumbLink";
import { PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import type { ConfigPart } from "@/lib/domain/access";
import { t } from "@/i18n/pt-BR";

/**
 * The frame of a Configurações page: the way back, the title, what it is
 * for, and the check of who configures this part (`canConfigure`).
 */
export function SettingsShell({
  part,
  title,
  intro,
  action,
  up = { href: "/gestao/configuracoes", label: t.nav.settings },
  children,
}: {
  part: ConfigPart;
  title: string;
  intro?: string;
  action?: React.ReactNode;
  up?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHead
        above={<CrumbLink href={up.href}>{up.label}</CrumbLink>}
        title={title}
        className="mb-4"
      >
        {action}
      </PageHead>
      {intro && <p className="mb-7 max-w-prose text-soft">{intro}</p>}
      <Suspense fallback={<Loading />}>
        <AdminGate part={part}>{children}</AdminGate>
      </Suspense>
    </>
  );
}
