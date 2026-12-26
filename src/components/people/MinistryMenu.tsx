"use client";

import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, SlidersHorizontal, Users } from "lucide-react";
import { ErrorText } from "@/components/kit";
import { RowMenu } from "@/components/RowMenu";
import { useAction } from "@/components/useAction";
import { archiveMinistry } from "@/lib/actions/ministries";
import { t } from "@/i18n/pt-BR";

const { teams: copy } = t;

/** A ministry's "⋯": its team, its functions, and archiving. */
export function MinistryMenu({
  id,
  name,
  archived,
  canArchive,
}: {
  id: string;
  name: string;
  archived: boolean;
  /** Louvor and Mídia stay: they have pages of their own. */
  canArchive: boolean;
}) {
  const router = useRouter();
  const { error, run } = useAction();
  return (
    <span className="relative z-[1] flex flex-col items-end">
      <RowMenu
        of={name}
        actions={[
          {
            label: copy.openTeam,
            icon: Users,
            onSelect: () => router.push(`/gestao/pessoas/ministerios/${id}`),
          },
          !archived && {
            label: copy.configure,
            icon: SlidersHorizontal,
            onSelect: () => router.push(`/gestao/pessoas/ministerios/${id}/editar`),
          },
          canArchive && {
            label: archived ? copy.restore : copy.archive,
            icon: archived ? ArchiveRestore : Archive,
            onSelect: () => run(() => archiveMinistry(id, !archived)),
          },
        ]}
      />
      {error && <ErrorText>{error}</ErrorText>}
    </span>
  );
}
